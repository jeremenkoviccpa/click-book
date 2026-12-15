import { describe, expect, it } from "vitest";
import { getStep, LAST_CORE_STEP, liveSteps, nextStep, PHASES, prevStep, STEPS, stepByKey } from "@/lib/steps";
import { CLASSIC_SCALES, DEFAULT_LENSES } from "@/lib/method";

describe("step config", () => {
  it("has steps 0 to 19 in order with unique keys, ending at the hypothesis", () => {
    expect(STEPS.map((s) => s.n)).toEqual(Array.from({ length: 20 }, (_, i) => i));
    expect(new Set(STEPS.map((s) => s.key)).size).toBe(STEPS.length);
    expect(STEPS[STEPS.length - 1].key).toBe("hypothesis");
    expect(LAST_CORE_STEP).toBe(19);
  });

  it("carries no timing: no minutes, parts or clock labels", () => {
    for (const s of STEPS) {
      for (const k of ["minutes", "maxMinutes", "parts", "fillIn"]) expect(s, `step ${s.n}`).not.toHaveProperty(k);
      expect(`${s.explain} ${s.prompts.join(" ")}`, `step ${s.n}`).not.toMatch(/\b\d+\s*min|\bday (one|two|1|2)\b|two days|this morning|yesterday/i);
    }
  });

  it("has no test step and no test plan talk", () => {
    expect(STEPS.filter((s) => s.optional)).toEqual([]);
    expect(stepByKey("test")).toBeUndefined();
    expect(stepByKey("strengths")?.n).toBe(15);
    for (const s of STEPS) expect(`${s.explain} ${s.output}`).not.toMatch(/5 people|five people|test round|first test/i);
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

  it("groups the steps as Basics, Differentiation, Approach, Hypothesis", () => {
    const order = ["setup", "basics", "differentiation", "approach", "hypothesis"];
    const idx = STEPS.map((s) => order.indexOf(s.phase));
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
    expect(Object.values(PHASES).map((p) => p.label)).toEqual(["Setup", "Basics", "Differentiation", "Approach", "Hypothesis"]);
    expect(Object.values(PHASES).every((p) => !("day" in p))).toBe(true);
    expect(getStep(12).phase).toBe("differentiation");
    expect(getStep(13).phase).toBe("approach");
    expect(getStep(19).phase).toBe("hypothesis");
  });

  it("navigates next/prev and looks up by key", () => {
    expect(nextStep(0)).toBe(1);
    expect(nextStep(19)).toBeNull();
    expect(nextStep(14)).toBe(15);
    expect(nextStep(15)).toBe(16);
    expect(prevStep(0)).toBeNull();
    expect(prevStep(10)).toBe(9);
    expect(stepByKey("hypothesis")?.n).toBe(19);
    expect(() => getStep(42)).toThrow();
  });

  it("runs the whole sprint or only part of it", () => {
    expect(liveSteps()).toEqual(Array.from({ length: 20 }, (_, i) => i));
    expect(liveSteps("all")).toEqual(liveSteps());
    expect(Math.max(...liveSteps("differentiation"))).toBe(12);
    expect(liveSteps("approach")).toEqual([0, 1, 13, 14, 15, 16, 17, 18, 19]);
  });

  it("has 8 classic scales and 4 magic lenses", () => {
    expect(CLASSIC_SCALES.map((s) => s.right)).toEqual(["Fast", "Easy", "Free", "Focused", "Simple", "Integrated", "Automatic", "Smart"]);
    expect(DEFAULT_LENSES.map((l) => l.id)).toEqual(["customer", "pragmatic", "growth", "money"]);
  });
});
