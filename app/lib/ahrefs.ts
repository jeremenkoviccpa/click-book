// Ahrefs API v3, server only. Used to put real search numbers next to what Claude finds on
// the web: how much organic traffic a competitor gets and how many people search for a need.
// Every call is optional: without AHREFS_API_KEY, or on any error, research still works.

import type { KeywordStat, SiteStats } from "./types";

const BASE = "https://api.ahrefs.com/v3";

export const ahrefsEnabled = () => !!process.env.AHREFS_API_KEY;

type FetchLike = typeof fetch;

async function call<T>(path: string, params: Record<string, string>, f: FetchLike = fetch): Promise<T> {
  const url = `${BASE}${path}?${new URLSearchParams({ ...params, output: "json" })}`;
  const r = await f(url, {
    headers: { Authorization: `Bearer ${process.env.AHREFS_API_KEY}`, Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) {
    let detail = "";
    try {
      const j = (await r.json()) as { error?: string };
      detail = j.error ? `: ${j.error}` : "";
    } catch {
      /* not json */
    }
    throw new Error(`HTTP ${r.status}${detail}`);
  }
  return (await r.json()) as T;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Organic traffic, keywords and Domain Rating for a site. */
export async function siteStats(domain: string, f: FetchLike = fetch): Promise<SiteStats> {
  try {
    const [m, dr] = await Promise.all([
      call<{ metrics: { org_traffic?: number; org_keywords?: number } }>("/site-explorer/metrics", { target: domain, date: today(), mode: "subdomains" }, f),
      call<{ domain_rating: { domain_rating?: number } }>("/site-explorer/domain-rating", { target: domain, date: today() }, f).catch(() => null),
    ]);
    return { domain, orgTraffic: m.metrics?.org_traffic, orgKeywords: m.metrics?.org_keywords, domainRating: dr?.domain_rating?.domain_rating };
  } catch (e) {
    return { domain, error: e instanceof Error ? e.message : "request failed" };
  }
}

/** Monthly search volume, difficulty and CPC for a few keywords in one country. */
export async function keywordStats(keywords: string[], country: string, f: FetchLike = fetch): Promise<{ stats: KeywordStat[]; error?: string }> {
  const list = [...new Set(keywords.map((k) => k.trim().toLowerCase()).filter(Boolean))].slice(0, 20);
  if (!list.length) return { stats: [] };
  const cc = /^[a-z]{2}$/i.test(country) ? country.toLowerCase() : "us";
  try {
    const r = await call<{ keywords: Array<{ keyword: string; volume?: number; difficulty?: number; cpc?: number | null; traffic_potential?: number }> }>(
      "/keywords-explorer/overview",
      { select: "keyword,volume,difficulty,cpc,traffic_potential", country: cc, keywords: list.join(",") },
      f,
    );
    return {
      stats: (r.keywords ?? []).map((k) => ({
        keyword: k.keyword,
        country: cc,
        volume: k.volume,
        difficulty: k.difficulty,
        cpc: k.cpc ?? undefined,
        trafficPotential: k.traffic_potential,
      })),
    };
  } catch (e) {
    return { stats: [], error: e instanceof Error ? e.message : "request failed" };
  }
}
