import { describe, expect, it } from "vitest";
import { assembleHypothesis, joinList, lowerFirst, needsTopBet } from "@/lib/hypothesis";
import { newSprint } from "@/lib/sprint";
import { chartFlags, diffPoints } from "@/lib/chart";
import { localPushback } from "@/lib/coach";
import type { BoardKey, NoteTag, Sprint } from "@/lib/types";

function addNote(s: Sprint, board: BoardKey, id: string, text: string, opts: { pick?: boolean; tag?: NoteTag } = {}) {
  s.boards[board].notes.push({ id, text, source: "me", votes: 0, tag: opts.tag });
  if (opts.pick) s.boards[board].picked.push(id);
}

function filledSprint(): Sprint {
  const s = newSprint("Closish");
  addNote(s, "customer", "c1", "Young locals in big cities who pick spots from TikTok", { pick: true });
  addNote(s, "customer", "c2", "Tourists");
  addNote(s, "problem", "p1", "Finding a trending place nearby takes 30 minutes of app-hopping.", { pick: true });
  addNote(s, "competition", "k1", "Google Maps", { pick: true, tag: "direct" });
  addNote(s, "competition", "k2", "TikTok search", { pick: true, tag: "direct" });
  addNote(s, "competition", "k3", "Saved lists in a group chat", { pick: true, tag: "substitute" });
  s.boards.competition.gorillaId = "k2";
  addNote(s, "options", "o1", "Live map of trending spots", { pick: true });
  addNote(s, "options", "o2", "Weekly 'what's hot' newsletter", { pick: true });
  s.topBet = "o1";
  s.backup = "o2";
  s.axes = ["fast", "smart"];
  return s;
}

describe("hypothesis assembly", () => {
  it("fills every slot from earlier decisions", () => {
    const h = assembleHypothesis(filledSprint());
    expect(h.missing).toEqual([]);
    expect(h.long).toBe(
      "If we help young locals in big cities who pick spots from TikTok solve finding a trending place nearby takes 30 minutes of app-hopping " +
        "with live map of trending spots, they will choose it over TikTok search, Google Maps and Saved lists in a group chat " +
        "because our solution is fast and smart.",
    );
    // The short sentence keeps the first two competitors; the full list stays in the long version.
    expect(h.slots.competitors).toBe("TikTok search, Google Maps and others");
  });

  it("puts the gorilla first among competitors", () => {
    const h = assembleHypothesis(filledSprint());
    expect(h.slots.competitors.startsWith("TikTok search")).toBe(true);
  });

  it("uses custom scale labels as differentiators", () => {
    const s = filledSprint();
    s.scales.push({ id: "fresh", left: "Stale lists", right: "Trending this week", custom: true, scores: { us: 90 } });
    s.axes = ["fresh", "fast"];
    expect(assembleHypothesis(s).slots.differentiation).toBe("trending this week and fast");
  });

  it("overrides win over derived values; blank overrides fall back", () => {
    const s = filledSprint();
    s.hypothesis.overrides = { customer: "Gen Z foodies in NYC", problem: "   " };
    const h = assembleHypothesis(s);
    expect(h.slots.customer).toBe("Gen Z foodies in NYC");
    expect(h.slots.problem).toBe(h.derived.problem);
    expect(h.derived.customer).toMatch(/^young locals/);
  });

  it("marks missing slots with placeholders", () => {
    const h = assembleHypothesis(newSprint("Empty"));
    expect(h.missing).toEqual(["customer", "problem", "approach", "competitors", "differentiation"]);
    expect(h.sentence).toBe(
      "If we help [customer] solve [problem] with [approach], they will choose it over [competitors] because our solution is [differentiators].",
    );
  });

  it("follows the top bet, not the first option", () => {
    const s = filledSprint();
    s.topBet = "o2";
    expect(assembleHypothesis(s).slots.approach).toBe("weekly 'what's hot' newsletter");
    s.topBet = null;
    expect(assembleHypothesis(s).missing).toContain("approach");
    expect(needsTopBet(s)).toBe(true);
  });

  it("edits to earlier notes flow through", () => {
    const s = filledSprint();
    s.boards.customer.notes[0].text = "Couples planning a date night";
    expect(assembleHypothesis(s).slots.customer).toBe("couples planning a date night");
  });
});

describe("helpers", () => {
  it("joins lists in plain English", () => {
    expect(joinList([])).toBe("");
    expect(joinList(["a"])).toBe("a");
    expect(joinList(["a", "b"])).toBe("a and b");
    expect(joinList(["a", " ", "b", "c"])).toBe("a, b and c");
  });
  it("lowercases first letters but keeps acronyms", () => {
    expect(lowerFirst("Fast")).toBe("fast");
    expect(lowerFirst("NYC locals")).toBe("NYC locals");
  });
});

describe("2x2 checks and pushback", () => {
  it("flags a crowded top-right and approves a clean one", () => {
    const s = filledSprint();
    const fast = s.scales.find((x) => x.id === "fast")!;
    const smart = s.scales.find((x) => x.id === "smart")!;
    Object.assign(fast.scores, { us: 85, k1: 40, k2: 75, k3: 20 });
    Object.assign(smart.scores, { us: 85, k1: 70, k2: 70, k3: 15 });
    expect(chartFlags(diffPoints(s)).some((f) => f.text.includes("TikTok search"))).toBe(true);
    smart.scores.k2 = 30;
    smart.scores.k1 = 35;
    expect(chartFlags(diffPoints(s))[0].level).toBe("ok");
  });

  it("pushes back on vague customers and 'better' differentiators", () => {
    expect(localPushback("customer", [{ id: "1", text: "Users" }])).toHaveLength(1);
    expect(localPushback("customer", [{ id: "1", text: "Young locals who pick spots from TikTok" }])).toHaveLength(0);
    expect(localPushback("scale", [{ id: "1", text: "Better UX" }])).toHaveLength(1);
    expect(localPushback("problem", [{ id: "1", text: "There is no app for finding trending places" }])).toHaveLength(1);
  });
});
