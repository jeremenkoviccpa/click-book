import { describe, expect, it } from "vitest";
import { builtInPlain, plainLines, plainProblems, sprintTerms } from "@/lib/summary";
import { newSprint, uid } from "@/lib/sprint";

function done() {
  const s = newSprint("Closish");
  s.setup.decider = "Nick";
  s.setup.locked = { customer: "People looking for a place to eat or drink through TikTok and Instagram", problem: "They switch between five apps to pick a place." };
  const id = uid("n");
  s.boards.options.notes.push({ id, text: "One map with every trending place, its videos, distance, rating and open-now", source: "me", votes: 2 });
  s.boards.options.picked = [id];
  s.topBet = id;
  s.summaries[id] = { why: "It is the whole problem in one screen. It already exists.", how: "Pipeline plus map." };
  s.testPlan = { source: "claude", assumption: "", experiment: "Five people pick dinner with Google Maps and with Closish. Timed.", versus: "", recruit: "", script: "", signal: "Pass: 3 of 5 pick a Closish place and tap directions. Fail: fewer.", schedule: "", next: "" };
  return s;
}

describe("plain-English summary", () => {
  it("has six short lines in a fixed order", () => {
    const lines = plainLines(done());
    expect(lines.map((l) => l.key)).toEqual(["who", "problem", "build", "why", "test", "pass"]);
    expect(lines.map((l) => l.label)).toEqual(["Who it's for", "The problem", "What we'd build first", "Why that first", "The first test", "It passes if"]);
  });

  it("uses the Decider's customer and problem word for word", () => {
    const lines = plainLines(done());
    expect(lines[0].text).toBe("People looking for a place to eat or drink through TikTok and Instagram");
    expect(lines[1].text).toBe("They switch between five apps to pick a place.");
  });

  it("builds the other lines from the decisions when Claude hasn't written them", () => {
    const p = builtInPlain(done());
    expect(p.build).toMatch(/^One map/);
    expect(p.why).toBe("It is the whole problem in one screen.");
    expect(p.test).toBe("Five people pick dinner with Google Maps and with Closish.");
    expect(p.pass).toBe("3 of 5 pick a Closish place and tap directions.");
  });

  it("prefers the written summary and falls back per line", () => {
    const s = done();
    s.plain = { source: "claude", build: "The Closish map", why: "", test: "Five dinners, two ways", pass: "Three of five pick ours" };
    const lines = plainLines(s);
    expect(lines.find((l) => l.key === "build")!.text).toBe("The Closish map");
    expect(lines.find((l) => l.key === "why")!.text).toBe("It is the whole problem in one screen.");
  });

  it("finds workshop words and leaves plain ones alone", () => {
    expect(sprintTerms("Top bet: tonight's pick, 5 of 7 lenses, see the 2x2")).toEqual(expect.arrayContaining(["lens", "top bet", "2x2"]));
    expect(sprintTerms("It won 6 wins on the customer chart")).toContain("wins");
    expect(sprintTerms("Backup plan for the Decider")).toEqual(expect.arrayContaining(["backup", "Decider"]));
    expect(sprintTerms("Three of five people pick our place and tap directions")).toEqual([]);
    expect(sprintTerms("Pick the winner")).toEqual([]);
  });

  it("flags summary lines that use workshop words", () => {
    const s = done();
    s.plain = { source: "edited", build: "Our top bet, the map", why: "It wins on 6 of 7 lenses", test: "x", pass: "y" };
    expect(plainProblems(s).map((p) => p.key)).toEqual(["build", "why"]);
  });

  it("has no workshop words in the built-in labels", () => {
    for (const l of plainLines(done())) expect(sprintTerms(l.label)).toEqual([]);
  });
});
