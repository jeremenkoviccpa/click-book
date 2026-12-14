import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { keywordStats, siteStats } from "@/lib/ahrefs";
import { citedSources, collectSources, competitorNote, compactNumber, domainOf, keywordLine, matchApproachIds, researchNotes, statsLine, toIndexes, type ResearchBlock } from "@/lib/research";
import { newSprint } from "@/lib/sprint";
import type { ResearchResult } from "@/lib/types";
import { builtInTestPlan, riskiestAssumption, testPlanText, weakestParts } from "@/lib/testplan";

// Shaped like a Messages API response that used the web_search tool.
const blocks: ResearchBlock[] = [
  { type: "server_tool_use", id: "s1", name: "web_search", input: { query: "find trending restaurants nearby app" } },
  {
    type: "web_search_tool_result",
    content: [
      { type: "web_search_result", url: "https://www.beliapp.com/?utm_source=x", title: "Beli" },
      { type: "web_search_result", url: "https://techcrunch.com/2025/tiktok-nearby", title: "TikTok adds Nearby feed" },
      { type: "web_search_result", url: "https://example.com/unused", title: "Unused page" },
    ],
  },
  { type: "text", text: "TikTok now has a nearby feed.", citations: [{ type: "web_search_result_location", url: "https://techcrunch.com/2025/tiktok-nearby", title: "TikTok adds Nearby feed" }] },
  { type: "text", text: " Beli ranks places from friends' lists.", citations: [{ type: "web_search_result_location", url: "https://www.beliapp.com/", title: "Beli" }] },
  { type: "web_search_tool_result", content: { type: "web_search_tool_result_error", error_code: "max_uses_exceeded" } },
];

describe("web research parsing", () => {
  it("lists cited pages first, without duplicates or tracking params", () => {
    const sources = collectSources(blocks);
    expect(sources.map((s) => s.title)).toEqual(["TikTok adds Nearby feed", "Beli", "Unused page"]);
    expect(sources).toHaveLength(3);
  });

  it("marks each finding with the numbers of its sources", () => {
    const sources = collectSources(blocks);
    expect(researchNotes(blocks, sources)).toBe("TikTok now has a nearby feed. [1] Beli ranks places from friends' lists. [2]");
  });

  it("drops source numbers that don't exist and converts to 0-based", () => {
    const sources = collectSources(blocks);
    expect(toIndexes([1, 3, 3, 9, 0, 2.5], sources)).toEqual([0, 2]);
  });

  it("formats domains, numbers and notes", () => {
    expect(domainOf("https://www.Beliapp.com/x")).toBe("beliapp.com");
    expect(domainOf("maps.google.com")).toBe("maps.google.com");
    expect(compactNumber(1_234_567)).toBe("1.2M");
    expect(compactNumber(45_600)).toBe("46k");
    expect(compactNumber(undefined)).toBe("–");
    expect(statsLine({ domain: "beliapp.com", orgTraffic: 52_000, orgKeywords: 1800, domainRating: 61.4 })).toBe("beliapp.com: 52k organic visits/mo · 1.8k keywords · DR 61");
    expect(keywordLine({ keyword: "restaurants near me", country: "us", volume: 2_400_000, difficulty: 45, cpc: 120 })).toBe('"restaurants near me" (US) · 2.4M searches/mo · KD 45 · $1.20 CPC');
    expect(competitorNote({ name: "Beli", kind: "direct", what: "Ranked lists from friends", angle: "", sources: [] })).toBe("Beli: Ranked lists from friends");
  });
});

describe("Ahrefs client", () => {
  const calls: string[] = [];
  const fakeFetch = (async (url: string | URL) => {
    const u = String(url);
    calls.push(u);
    if (u.includes("/site-explorer/metrics")) return new Response(JSON.stringify({ metrics: { org_traffic: 52000, org_keywords: 1800 } }));
    if (u.includes("/site-explorer/domain-rating")) return new Response(JSON.stringify({ domain_rating: { domain_rating: 61.4, ahrefs_rank: 1000 } }));
    if (u.includes("/keywords-explorer/overview")) return new Response(JSON.stringify({ keywords: [{ keyword: "trending restaurants", volume: 9000, difficulty: 12, cpc: 80, traffic_potential: 15000 }] }));
    return new Response(JSON.stringify({ error: "nope" }), { status: 403 });
  }) as typeof fetch;

  beforeEach(() => { process.env.AHREFS_API_KEY = "test-key"; calls.length = 0; });
  afterEach(() => { delete process.env.AHREFS_API_KEY; });

  it("reads organic traffic, keywords and Domain Rating for a site", async () => {
    expect(await siteStats("beliapp.com", fakeFetch)).toEqual({ domain: "beliapp.com", orgTraffic: 52000, orgKeywords: 1800, domainRating: 61.4 });
    expect(calls[0]).toContain("target=beliapp.com");
    expect(calls[0]).toMatch(/date=\d{4}-\d{2}-\d{2}/);
  });

  it("asks for the needed columns, dedupes keywords and falls back to us", async () => {
    const r = await keywordStats(["Trending restaurants", "trending restaurants ", ""], "usa", fakeFetch);
    expect(r.stats).toEqual([{ keyword: "trending restaurants", country: "us", volume: 9000, difficulty: 12, cpc: 80, trafficPotential: 15000 }]);
    const u = new URL(calls[0]);
    expect(u.searchParams.get("select")).toBe("keyword,volume,difficulty,cpc,traffic_potential");
    expect(u.searchParams.get("keywords")).toBe("trending restaurants");
  });

  it("reports errors instead of throwing", async () => {
    const failing = (async () => new Response(JSON.stringify({ error: "Insufficient plan" }), { status: 403 })) as unknown as typeof fetch;
    expect((await siteStats("x.com", failing)).error).toBe("HTTP 403: Insufficient plan");
    expect((await keywordStats(["a"], "us", failing)).error).toBe("HTTP 403: Insufficient plan");
  });
});

describe("first test plan", () => {
  function sprint() {
    const s = newSprint("Closish");
    s.boards.customer.notes = [{ id: "c", text: "Young city locals", source: "me", votes: 0 }];
    s.boards.customer.picked = ["c"];
    s.boards.competition.notes = [{ id: "g", text: "TikTok search", source: "me", votes: 0 }];
    s.boards.competition.picked = ["g"];
    s.boards.competition.gorillaId = "g";
    s.boards.options.notes = [
      { id: "a", text: "Live trend map", source: "me", votes: 0 },
      { id: "b", text: "Weekly hot drop", source: "me", votes: 0 },
    ];
    s.boards.options.picked = ["a", "b"];
    s.topBet = "a";
    s.backup = "b";
    return s;
  }

  it("aims at the weakest scorecard answer, with a sensible tie order", () => {
    const s = sprint();
    expect(weakestParts(s)[0]).toBe("switch"); // all unanswered: switching risk first
    s.hypothesis.scorecard = { switch: "yes", click: "not-yet", customer: "maybe" };
    expect(weakestParts(s).slice(0, 2)).toEqual(["click", "customer"]);
    expect(riskiestAssumption(s)).toBe("Young city locals understand live trend map at first glance and want to try it.");
  });

  it("names the gorilla and the backup in the built-in plan", () => {
    const p = builtInTestPlan(sprint());
    expect(p.assumption).toBe("Young city locals will choose live trend map over TikTok search.");
    expect(p.versus).toContain("TikTok search");
    expect(p.experiment).toContain("Weekly hot drop");
    expect(p.recruit).toContain("5 young city locals");
    expect(testPlanText(p)).toContain("Success signal\nPass: at least 3 of 5");
  });
});

describe("matchApproachIds", () => {
  const known = [{ id: "n_a1", text: "Tonight's pick" }, { id: "n_b2", text: "Share to Closish" }];
  it("matches exact, bracketed, spaced and text ids", () => {
    expect(matchApproachIds(["n_a1", "[n_b2]"], known)).toEqual(["n_a1", "n_b2"]);
    expect(matchApproachIds([" N_B2 ", "tonight's pick"], known)).toEqual(["n_b2", "n_a1"]);
  });
  it("falls back to list order when nothing matches and counts agree", () => {
    expect(matchApproachIds(["A", "B"], known)).toEqual(["n_a1", "n_b2"]);
  });
  it("leaves unknown ids undefined and never maps two results to one option", () => {
    expect(matchApproachIds(["n_a1", "n_a1", "zzz"], known)).toEqual(["n_a1", undefined, undefined]);
  });
});

describe("citedSources", () => {
  const src = (n: number) => ({ title: `t${n}`, url: `https://site${n}.com/page` });
  it("keeps only sources the findings point at, deduped, in cited order", () => {
    const comp = { kind: "competition", at: "", model: "", summary: "", ahrefs: false, notes: [], sources: [src(0), src(1), src(2), src(3)],
      competitors: [{ name: "A", kind: "direct", what: "", angle: "", sources: [2, 0] }, { name: "B", kind: "nothing", what: "", angle: "", sources: [2] }] } as unknown as ResearchResult;
    const app = { kind: "approaches", at: "", model: "", summary: "", ahrefs: false, notes: [], sources: [src(2), src(5)],
      approaches: [{ optionId: "x", customer: "", pragmatic: "", growth: "", money: "", lookalikes: [], keywords: [], sources: [0, 1, 9] }] } as unknown as ResearchResult;
    expect(citedSources([comp, undefined, app]).map((s) => s.url)).toEqual(["https://site2.com/page", "https://site0.com/page", "https://site5.com/page"]);
  });
});
