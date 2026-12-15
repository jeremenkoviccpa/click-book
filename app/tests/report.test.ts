import { describe, expect, it } from "vitest";
import {
  approachName, approachRest, decidedLine, lensCharts, lensWhat, NEXT_LINE, PAGE_INTROS, pageOne, plainReasons, winBars, withArticle,
} from "@/lib/report";
import { labelClashes, layoutLabels, wrapText, type LabelItem } from "@/lib/labels";
import { newSprint, uid } from "@/lib/sprint";

/** A finished sprint shaped like a real one: Tuesday Dec 15 2026, solo, Decider Nick. */
function finished() {
  const s = newSprint("Nearby");
  s.updatedAt = "2026-12-15T11:00:00.000Z";
  s.setup.decider = "Nick";
  s.setup.locked = { customer: "People looking for a place to eat or drink through TikTok and Instagram", problem: "They switch between five apps to pick a place." };
  const [a, b, c] = [uid("n"), uid("n"), uid("n")];
  s.boards.options.notes.push(
    { id: a, text: "The city map: every nearby place people are posting about, with its videos, distance, open-now and rating in one look", source: "me", votes: 3 },
    { id: b, text: "Tonight's pick: the app opens on one nearby, open-now place, also as a 5pm push", source: "me", votes: 2 },
    { id: c, text: "Weekly digest: every Friday, the five places the most people posted", source: "rival", votes: 1 },
  );
  s.boards.options.picked = [a, b, c];
  s.topBet = a;
  s.backup = b;
  s.lenses[0].positions = { [a]: { x: 80, y: 80 }, [b]: { x: 70, y: 70 }, [c]: { x: 30, y: 60 } };
  s.lenses[1].positions = { [a]: { x: 90, y: 90 }, [b]: { x: 40, y: 70 }, [c]: { x: 60, y: 60 } };
  s.summaries[a] = { why: "It shows every place people are posting about near you, so you pick in one look. Then more.", how: "" };
  return { s, a, b, c };
}

describe("page 1: the sprint's own outputs", () => {
  it("holds the hypothesis, the bet and backup with one-line summaries, and the chart", () => {
    const { s } = finished();
    const one = pageOne(s);
    expect(one.hypothesis).toMatch(/^If we help /);
    expect(one.bet).toEqual({ letter: "A", name: "The city map", summary: "It shows every place people are posting about near you, so you pick in one look." });
    expect(one.backup?.name).toBe("Tonight's pick");
    expect(one.backup?.summary).toMatch(/^The app opens on one nearby/);
    expect(one.chart).toBe(false);
  });

  it("has no generated lines: no why, risk, fallback or next steps", () => {
    const one = pageOne(finished().s) as Record<string, unknown>;
    expect(Object.keys(one).sort()).toEqual(["backup", "bet", "chart", "complete", "hypothesis"]);
  });

  it("ends at the hypothesis with one line pointing to a Design Sprint", () => {
    expect(NEXT_LINE).toBe("Next: test the hypothesis with a Design Sprint");
    expect(Object.keys(PAGE_INTROS)).not.toContain("test");
    expect(Object.keys(PAGE_INTROS)).not.toContain("rounds");
    expect(JSON.stringify(PAGE_INTROS)).not.toMatch(/test round|5 people|five people|customers fill/i);
  });
});

describe("exercise pages", () => {
  it("has an intro line for every page, in our own short words", () => {
    for (const p of Object.values(PAGE_INTROS)) {
      expect(p.what.split(" ").length).toBeLessThanOrEqual(22);
    }
  });

  it("has a decided line for every page", () => {
    const { s } = finished();
    for (const k of Object.keys(PAGE_INTROS) as Array<keyof typeof PAGE_INTROS>) expect(decidedLine(s, k)).toBeTruthy();
  });

  it("counts wins per approach across every lens, most first", () => {
    const { s, a, b, c } = finished();
    const bars = winBars(s);
    expect(bars.map((x) => x.id)).toEqual([a, b, c]);
    expect(bars[0]).toMatchObject({ name: "The city map", wins: 2, of: 4, bet: true });
    expect(bars[1]).toMatchObject({ wins: 1, backup: true });
  });

  it("adds the differentiation chart as the last lens when there is one", () => {
    const { s, a } = finished();
    expect(lensCharts(s).length).toBe(4);
    s.axes = ["fast", "easy"];
    s.diffLensPositions = { [a]: { x: 90, y: 90 } };
    const ls = lensCharts(s);
    expect(ls.length).toBe(5);
    expect(ls[4]).toMatchObject({ day1: true, name: "Differentiation chart", x: { low: "Slow", high: "Fast" } });
    expect(winBars(s)[0]).toMatchObject({ wins: 3, of: 5 });
  });
});

describe("plain wording", () => {
  it("picks a or an", () => {
    expect(withArticle("engineer who wants to ship")).toBe("an engineer who wants to ship");
    expect(withArticle("customer advocate")).toBe("a customer advocate");
    expect(withArticle("user")).toBe("a user");
    expect(lensWhat(lensCharts(finished().s)[1])).toMatch(/^Through the eyes of an engineer/);
  });

  it("takes bracketed asides out of the Decider's reasons", () => {
    expect(plainReasons("GeoTok is the closest rival (it also needs more than one post), so we win on counts.")).toEqual([
      "GeoTok is the closest rival, so we win on counts.",
    ]);
  });
});

describe("names and steps", () => {
  it("takes the name before the colon and never clips it", () => {
    expect(approachName("The city map: every nearby place")).toBe("The city map");
    const long = "One very long approach name with many words that has no colon at all";
    expect(approachName(long)).toBe(long);
    expect(approachRest("If the app does not grow: sell restaurants a weekly report")).toBe("Sell restaurants a weekly report.");
  });
});

describe("chart labels", () => {
  it("wraps on spaces without cutting words", () => {
    const lines = wrapText("Searching TikTok and Instagram (including TikTok's new Must Eat guide), then saving posts", 28);
    expect(lines.every((l) => l.length <= 28)).toBe(true);
    expect(lines.join(" ")).toBe("Searching TikTok and Instagram (including TikTok's new Must Eat guide), then saving posts");
  });

  it("places crowded labels with no overlaps", () => {
    // Seven approaches bunched in one corner, like a real lens chart.
    const pts = [[85, 80], [70, 85], [60, 65], [55, 60], [55, 75], [75, 70], [45, 80]];
    const items: LabelItem[] = pts.map(([x, y], i) => ({
      id: `o${i}`, cx: 80 + x * 9, cy: 14 + (100 - y) * 5.2, r: 10, fontSize: 16, lines: [["The city map", "Tonight's pick", "Share to Nearby", "Group pick", "Swipe feed", "Ask box", "Weekly digest"][i]],
    }));
    const placed = layoutLabels(items, { x: 80, y: 14, w: 900, h: 520 });
    expect(labelClashes(items, placed)).toBe(0);
    for (const p of placed) {
      expect(p.box.x).toBeGreaterThanOrEqual(80);
      expect(p.box.x + p.box.w).toBeLessThanOrEqual(980);
    }
  });
});
