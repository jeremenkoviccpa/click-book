import { describe, expect, it } from "vitest";
import { builtInVerdict, clampWords, countWords, fitVerdict, missedLenses, shortName, toBullets, VERDICT_MAX_WORDS, verdictLines } from "@/lib/verdict";
import { newSprint, uid } from "@/lib/sprint";

function done() {
  const s = newSprint("Closish");
  s.setup.decider = "Nick";
  s.setup.locked = { customer: "People looking for a place to eat or drink through TikTok and Instagram", problem: "They switch between five apps to pick a place." };
  const a = uid("n");
  const b = uid("n");
  s.boards.options.notes.push(
    { id: a, text: "The Closish map: every nearby place people are posting about, with its videos, distance, open-now and rating in one look", source: "me", votes: 2 },
    { id: b, text: "Tonight's pick: one place to go tonight, near you and open now", source: "me", votes: 1 },
  );
  s.boards.options.picked = [a, b];
  s.topBet = a;
  s.backup = b;
  s.summaries[a] = { why: "It solves the whole switching problem in one screen. It already exists.", how: "Pipeline plus map." };
  s.lenses = [
    { id: "l1", name: "Makes picking a place faster", builtin: false, x: { low: "", high: "" }, y: { low: "", high: "" }, positions: { [a]: { x: 80, y: 90 }, [b]: { x: 70, y: 60 } } },
    { id: "l2", name: "Brings people back next week", builtin: false, x: { low: "", high: "" }, y: { low: "", high: "" }, positions: { [a]: { x: 40, y: 70 }, [b]: { x: 80, y: 80 } } },
  ];
  s.testPlan = { source: "claude", assumption: "", experiment: "Five people pick dinner with Google Maps and with Closish. Timed.", versus: "", recruit: "", script: "", signal: "Pass: 4 of 5 finish faster with Closish. Fail: fewer.", schedule: "", next: "" };
  return { s, a, b };
}

describe("verdict", () => {
  it("has six lines in a fixed order with the agreed labels", () => {
    const lines = verdictLines(done().s);
    expect(lines.map((l) => l.key)).toEqual(["bet", "backup", "why", "weak", "test", "pass"]);
    expect(lines.map((l) => l.label)).toEqual(["Top bet", "Backup", "Why it wins", "Weak spot", "First test", "Pass bar"]);
  });

  it("names the bet and backup by their short names", () => {
    const v = builtInVerdict(done().s);
    expect(v.bet).toBe("The Closish map");
    expect(v.backup).toBe("Tonight's pick");
    expect(shortName("Group pick")).toBe("Group pick");
  });

  it("finds the weak spot in the lenses the top bet misses", () => {
    const { s, a } = done();
    expect(missedLenses(s, a)).toEqual(["Brings people back next week"]);
    expect(builtInVerdict(s).weak).toBe("It falls short on brings people back next week.");
  });

  it("falls back to the least sure part when the bet misses nothing", () => {
    const { s, a } = done();
    s.lenses[1].positions[a] = { x: 90, y: 90 };
    s.hypothesis.scorecard = { switch: "not-yet" };
    expect(builtInVerdict(s).weak).toMatch(/^Not proven yet: /);
  });

  it("takes why, test and pass from the first sentence of the decisions", () => {
    const v = builtInVerdict(done().s);
    expect(v.why).toBe("It solves the whole switching problem in one screen.");
    expect(v.test).toBe("Five people pick dinner with Google Maps and with Closish.");
    expect(v.pass).toBe("4 of 5 finish faster with Closish.");
  });

  it("prefers the written verdict line by line", () => {
    const { s } = done();
    s.verdict = { source: "edited", bet: "", backup: "", why: "One screen instead of five apps.", weak: "", test: "", pass: "" };
    const lines = verdictLines(s);
    expect(lines.find((l) => l.key === "why")?.text).toBe("One screen instead of five apps.");
    expect(lines.find((l) => l.key === "bet")?.text).toBe("The Closish map");
  });

  it("never runs past 120 words, even when the written lines do", () => {
    const { s } = done();
    const long = Array.from({ length: 40 }, (_, i) => `word${i}`).join(" ");
    s.verdict = { source: "edited", bet: "The map", backup: "Tonight's pick", why: long, weak: long, test: long, pass: long };
    const lines = verdictLines(s);
    expect(lines.reduce((n, l) => n + countWords(l.text), 0)).toBeLessThanOrEqual(VERDICT_MAX_WORDS);
    expect(lines).toHaveLength(6);
    expect(fitVerdict([{ key: "why", label: "", text: "short line" }])[0].text).toBe("short line");
  });

  it("clamps at a clause break when it can", () => {
    expect(clampWords("one two three", 5)).toBe("one two three");
    expect(clampWords("It fixes the switching problem, and it already runs live in three cities today", 10)).toBe("It fixes the switching problem…");
  });
});

describe("detail as bullets", () => {
  it("splits sentences and numbered steps", () => {
    expect(toBullets("1. Ask what they did. 2. Time task A. Then task B.")).toEqual(["Ask what they did.", "Time task A.", "Then task B."]);
    expect(toBullets("Pass: 4 of 5 finish faster. Mixed: 3 of 5. Fail: fewer.")).toEqual(["Pass: 4 of 5 finish faster.", "Mixed: 3 of 5.", "Fail: fewer."]);
  });

  it("keeps a single sentence whole and drops empty text", () => {
    expect(toBullets("Offer a $20 gift card for 20 minutes.")).toEqual(["Offer a $20 gift card for 20 minutes."]);
    expect(toBullets("  ")).toEqual([]);
  });
});
