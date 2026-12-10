import { describe, expect, it } from "vitest";
import { getStep, liveSteps, nextStep, prevStep, STEPS, stepByKey, suggestedMinutes, timeLabel } from "@/lib/steps";
import { CLASSIC_SCALES, DEFAULT_LENSES } from "@/lib/method";

// The README table: step number -> default minutes. Step 19 (first test) was optional in the
// README; Nick asked for the test plan as part of v1, so it has a 30-minute timebox now.
const README_MINUTES: Record<number, number> = {
  0: 5, 1: 10, 2: 15, 3: 15, 4: 15, 5: 15, 6: 2, 7: 20, 8: 30, 9: 5,
  10: 45, 11: 45, 12: 2, 13: 30, 14: 30, 15: 45, 16: 40, 17: 15, 18: 15, 19: 30,
};

describe("step config", () => {
  it("has steps 0 to 19 in order with unique keys", () => {
    expect(STEPS.map((s) => s.n)).toEqual(Array.from({ length: 20 }, (_, i) => i));
    expect(new Set(STEPS.map((s) => s.key)).size).toBe(STEPS.length);
  });

  it("matches the README's suggested times", () => {
    for (const s of STEPS) expect(s.minutes, `step ${s.n} ${s.title}`).toBe(README_MINUTES[s.n]);
    expect(getStep(15).maxMinutes).toBe(60);
    expect(timeLabel(getStep(15))).toBe("45–60 min");
    expect(timeLabel(getStep(19))).toBe("30 min");
  });

  it("has no optional steps: the first test is part of the flow", () => {
    expect(STEPS.filter((s) => s.optional)).toEqual([]);
    expect(stepByKey("test")?.n).toBe(19);
  });

  it("maps the six Note-and-Vote steps to boards", () => {
    const boards = STEPS.filter((s) => s.kind === "board").map((s) => [s.n, s.board]);
    expect(boards).toEqual([
      [2, "customer"], [3, "problem"], [4, "advantages"], [5, "competition"], [11, "principles"], [13, "options"],
    ]);
  });

  it("every step explains itself and asks at least one question", () => {
    for (const s of STEPS) {
      expect(s.explain.length, `step ${s.n}`).toBeGreaterThan(40);
      expect(s.prompts.length, `step ${s.n}`).toBeGreaterThan(0);
      expect(s.output).toBeTruthy();
    }
  });

  it("phases follow the sprint order", () => {
    const order = ["setup", "basics", "differentiation", "approach", "after"];
    const idx = STEPS.map((s) => order.indexOf(s.phase));
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
    expect(getStep(12).phase).toBe("differentiation"); // Mini Manifesto ends day 1
    expect(getStep(13).phase).toBe("approach");
  });

  it("navigates next/prev and looks up by key", () => {
    expect(nextStep(0)).toBe(1);
    expect(nextStep(19)).toBeNull();
    expect(prevStep(0)).toBeNull();
    expect(prevStep(10)).toBe(9);
    expect(stepByKey("hypothesis")?.n).toBe(18);
    expect(() => getStep(42)).toThrow();
  });

  it("formats decide which steps run live", () => {
    expect(liveSteps("two-day")).toEqual(Array.from({ length: 20 }, (_, i) => i));
    expect(liveSteps("one-day")).not.toContain(3);
    expect(liveSteps("one-day")).toContain(7);
    expect(Math.max(...liveSteps("differentiation"))).toBe(12);
    expect(liveSteps("opportunity")).toEqual([0, 1, 13, 14, 15, 16, 17, 18, 19]);
    expect(suggestedMinutes("two-day")).toBe(Object.values(README_MINUTES).reduce((a, b) => a + b, 0));
    expect(suggestedMinutes("one-day")).toBeLessThan(suggestedMinutes("two-day"));
  });

  it("has 8 classic scales and 4 magic lenses", () => {
    expect(CLASSIC_SCALES.map((s) => s.right)).toEqual(["Fast", "Easy", "Free", "Focused", "Simple", "Integrated", "Automatic", "Smart"]);
    expect(DEFAULT_LENSES.map((l) => l.id)).toEqual(["customer", "pragmatic", "growth", "money"]);
  });
});
