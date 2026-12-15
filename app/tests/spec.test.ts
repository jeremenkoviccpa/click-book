// Acceptance checks from the product spec (v2.0, section 13), one block per line where the
// check is about logic rather than layout. Fictional data only.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAxisOrder, rankOnAxis } from "@/lib/chart";
import { advantagesGate, competitionGate, customLensGate, hypothesisGate, optionsGate, stepGate } from "@/lib/gates";
import { offlineMessage, READY_ITEMS } from "@/lib/prep";
import { PAGE_INTROS, overallStatus, decidedLine } from "@/lib/report";
import { canStartRound, newRound, overallReading, readRound, scoreHistory, scorecardStarted } from "@/lib/rounds";
import { breakAfter, clock, dayPlan, DAY_TARGET_END, stepSlot } from "@/lib/schedule";
import { approachColor, approachLetter, approaches, assignLetters, lensWins, newSprint } from "@/lib/sprint";
import { STEPS } from "@/lib/steps";
import { canDecide, castVote, visibleNotes } from "@/lib/team";
import type { BoardKey, NoteTag, Sprint, TestRound } from "@/lib/types";

function addNote(s: Sprint, board: BoardKey, id: string, text: string, opts: { pick?: boolean; tag?: NoteTag; votes?: number } = {}) {
  s.boards[board].notes.push({ id, text, source: "me", votes: opts.votes ?? 0, tag: opts.tag });
  if (opts.pick) s.boards[board].picked.push(id);
}

/** A fictional sprint: a bike-repair service. */
function sprint(): Sprint {
  const s = newSprint("Spoke");
  s.setup.project = "Spoke";
  s.setup.decider = "Ada";
  addNote(s, "options", "o1", "Repair van: we come to your door", { pick: true, tag: "known" });
  addNote(s, "options", "o2", "Repair kits by post with video calls", { pick: true, tag: "form" });
  addNote(s, "options", "o3", "Office fleets first", { pick: true, tag: "customer" });
  addNote(s, "options", "o4", "Plan B: train cafe staff to fix flats", { pick: true, tag: "plan-b" });
  s.topBet = "o1";
  s.backup = "o2";
  return s;
}

const ALL_KEYS = ["customer", "problem", "advantages", "competitors", "differentiators", "principles", "options", "criteria", "bet"] as const;

describe("1. the days fit the clock", () => {
  it("runs Day 1 and Day 2 between 10:00 and 15:30 with two breaks each", () => {
    const days = dayPlan("two-day");
    expect(days).toHaveLength(2);
    for (const d of days) {
      expect(clock(d.start)).toBe("10:00");
      expect(d.end).toBeLessThanOrEqual(DAY_TARGET_END);
      expect(d.items.filter((i) => i.kind === "break")).toHaveLength(2);
    }
    expect(days[0].items.at(-1)).toMatchObject({ kind: "step", step: { key: "manifesto" } });
  });
  it("puts the breaks where the book does", () => {
    expect(stepSlot("two-day", 7)).toMatchObject({ day: 1, start: 12 * 60 });
    expect(stepSlot("two-day", 10)).toMatchObject({ day: 1, start: 14 * 60 });
    expect(stepSlot("two-day", 15)).toMatchObject({ day: 2, start: 11 * 60 + 30 });
    expect(stepSlot("two-day", 17)).toMatchObject({ day: 2, start: 14 * 60 });
    expect(breakAfter("two-day", "pick")?.minutes).toBe(60);
    expect(breakAfter("two-day", "manifesto")).toBeUndefined();
  });
  it("leaves setup before the days and test rounds after them", () => {
    expect(stepSlot("two-day", 0)).toBeUndefined();
    expect(stepSlot("two-day", 20)).toBeUndefined();
  });
  it("keeps the single-day formats to one day", () => {
    for (const f of ["one-day", "differentiation", "opportunity"] as const) expect(dayPlan(f)).toHaveLength(1);
  });
});

describe("2. notes stay anonymous", () => {
  it("shows a teammate nothing of anyone else's notes while writing, and no author after", () => {
    const s = newSprint();
    s.setup.mode = "team";
    s.participants = [{ id: "a", name: "Ada", role: "decider" }, { id: "b", name: "Lin", role: "member" }];
    s.boards.customer.notes.push({ id: "n1", text: "Cyclists", source: "me", votes: 0, authorId: "a" });
    s.boards.customer.notes.push({ id: "n2", text: "Couriers", source: "me", votes: 0, authorId: "b" });
    expect(visibleNotes(s, "customer", "b").map((n) => n.id)).toEqual(["n2"]);
    s.boards.customer.phase = "vote";
    expect(visibleNotes(s, "customer", "b")).toHaveLength(2);
  });
  it("never prints an author field in the app's note markup", () => {
    const board = readFileSync(new URL("../components/NoteBoard.tsx", import.meta.url), "utf8");
    expect(board).not.toMatch(/\{\s*n\.authorId\s*\}/);
  });
});

describe("3–4. votes advise, the Decider decides", () => {
  it("picks nothing when votes come in, and the Decider can pick the note with the fewest", () => {
    const s = newSprint();
    addNote(s, "customer", "x", "Commuters");
    addNote(s, "customer", "y", "Students");
    addNote(s, "customer", "z", "Couriers");
    const b = s.boards.customer;
    for (const [id, n] of [["x", 3], ["y", 2], ["z", 1]] as const) for (let i = 0; i < n; i++) castVote(s, b, id, "me", 1, 10);
    expect(b.picked).toEqual([]);
    b.picked = ["z"];
    expect(b.picked).toEqual(["z"]);
  });
  it("lets only the Decider pick in a team", () => {
    const s = newSprint();
    s.setup.mode = "team";
    s.participants = [{ id: "a", name: "Ada", role: "decider" }, { id: "b", name: "Lin", role: "member" }, { id: "c", name: "Kai", role: "facilitator" }];
    expect(canDecide(s, "a")).toBe(true);
    expect(canDecide(s, "b")).toBe(false);
    expect(canDecide(s, "c")).toBe(false);
  });
});

describe("5. one advantage per group", () => {
  it("blocks two capabilities and passes one of each", () => {
    const s = newSprint();
    addNote(s, "advantages", "a1", "Bike mechanics on staff", { pick: true, tag: "capability" });
    addNote(s, "advantages", "a2", "Our own van fleet", { pick: true, tag: "capability" });
    addNote(s, "advantages", "a3", "Flats happen on the way to work", { pick: true, tag: "insight" });
    expect(advantagesGate(s).blocks.join(" ")).toMatch(/only one capability/);
    expect(advantagesGate(s).blocks.join(" ")).toMatch(/one motivation/);
    s.boards.advantages.picked = ["a1", "a3"];
    addNote(s, "advantages", "a4", "We ride every day", { pick: true, tag: "motivation" });
    expect(advantagesGate(s).blocks).toEqual([]);
    expect(stepGate(s, 4).blocks).toEqual([]);
  });
});

describe("6. competition", () => {
  it("warns on an empty list", () => {
    expect(competitionGate(newSprint()).blocks[0]).toMatch(/empty list usually means/);
  });
  it("accepts 'do nothing' as a kept competitor", () => {
    const s = newSprint();
    addNote(s, "competition", "k1", "Bike shop", { pick: true, tag: "direct" });
    addNote(s, "competition", "k2", "Fix it yourself with a video", { pick: true, tag: "substitute" });
    addNote(s, "competition", "k3", "Ride on a slow puncture", { pick: true, tag: "nothing" });
    s.boards.competition.gorillaId = "k1";
    expect(competitionGate(s).blocks).toEqual([]);
  });
});

describe("8. options", () => {
  it("blocks at two approaches and when the kinds don't mix", () => {
    const s = newSprint();
    addNote(s, "options", "o1", "Repair van", { pick: true, tag: "known" });
    addNote(s, "options", "o2", "Repair van with a booking app", { pick: true, tag: "known" });
    const blocks = optionsGate(s).blocks.join(" ");
    expect(blocks).toMatch(/Keep 3 to 7 approaches \(now 2\)/);
    expect(blocks).toMatch(/Add at least one of each/);
  });
});

describe("9. letters stay with approaches", () => {
  it("keeps every letter after another approach is dropped, before and after letters are handed out", () => {
    const s = sprint();
    expect(approaches(s).map((o) => approachLetter(s, o.id))).toEqual(["A", "B", "C", "D"]);
    s.boards.options.picked = ["o1", "o3", "o4"];
    expect(approaches(s).map((o) => approachLetter(s, o.id))).toEqual(["A", "C", "D"]);
    assignLetters(s);
    s.boards.options.notes = s.boards.options.notes.filter((n) => n.id !== "o2");
    expect(approaches(s).map((o) => approachLetter(s, o.id))).toEqual(["A", "C", "D"]);
    expect(approachColor(s, "o3")).not.toBe(approachColor(s, "o1"));
  });
  it("never hands out the same letter twice", () => {
    const s = sprint();
    s.boards.options.notes[3].letter = "A";
    assignLetters(s);
    const letters = approaches(s).map((o) => approachLetter(s, o.id));
    expect(new Set(letters).size).toBe(letters.length);
  });
});

describe("10. no computed winner", () => {
  it("counts top-right landings for the zoom-out but never sets the bet", () => {
    const s = sprint();
    s.topBet = null;
    s.lenses[0].positions = { o3: { x: 90, y: 90 } };
    expect(lensWins(s).o3).toBe(1);
    expect(s.topBet).toBeNull();
  });
});

describe("placing by comparison", () => {
  it("swaps order on one axis and keeps the spacing the team chose", () => {
    const pos = { a: { x: 80, y: 10 }, b: { x: 40, y: 20 }, c: { x: 20, y: 30 } };
    expect(rankOnAxis(["a", "b", "c"], pos, "x")).toEqual(["a", "b", "c"]);
    const next = applyAxisOrder(["b", "a", "c"], pos, "x");
    expect(next.b.x).toBe(80);
    expect(next.a.x).toBe(40);
    expect(next.a.y).toBe(10);
  });
  it("spreads evenly when nothing is placed yet", () => {
    const next = applyAxisOrder(["a", "b", "c"], {}, "y");
    expect([next.a.y, next.b.y, next.c.y]).toEqual([85, 50, 15]);
  });
});

describe("custom charts", () => {
  it("asks for two to four, nudging at one", () => {
    const s = sprint();
    s.pickedCriteria = ["Works the same day", "Cheap to run"];
    s.lenses.push({ id: "c1", name: "x", builtin: false, x: { low: "", high: "" }, y: { low: "", high: "" }, positions: {} });
    expect(customLensGate(s).blocks).toEqual([]);
    expect(customLensGate(s).warns.join(" ")).toMatch(/Only 1 custom chart/);
    for (let i = 2; i <= 5; i++) s.lenses.push({ id: `c${i}`, name: "x", builtin: false, x: { low: "", high: "" }, y: { low: "", high: "" }, positions: {} });
    expect(customLensGate(s).blocks.join(" ")).toMatch(/2 to 4 custom charts \(now 5\)/);
  });
});

describe("12. the scorecard starts empty", () => {
  it("has no answers and no rounds in a new sprint", () => {
    const s = newSprint();
    expect(s.hypothesis.scorecard).toEqual({});
    expect(s.tests ?? []).toEqual([]);
    expect(scorecardStarted(s)).toBe(false);
    expect(decidedLine(s, "hypothesis")).toMatch(/^Untested/);
  });
  it("treats sprint-time answers as a guess and rounds as the scorecard", () => {
    const s = sprint();
    s.hypothesis.scorecard = { switch: "not-yet" };
    expect(scorecardStarted(s)).toBe(false);
    expect(decidedLine(s, "hypothesis")).toMatch(/Our guess: least sure about will they switch/);
    s.tests = [{ ...newRound(s), scorecard: { click: "maybe" } }];
    expect(scorecardStarted(s)).toBe(true);
    expect(scoreHistory(s).find((r) => r.id === "switch")).toMatchObject({ guess: "not-yet", rounds: [undefined] });
    expect(decidedLine(s, "hypothesis")).toBe("After round 1: it may click.");
  });
});

describe("13. drafted is never decided", () => {
  it("counts drafted calls on page 1 and holds the sprint open until they're confirmed", () => {
    const s = sprint();
    s.decided = { customer: { by: "Ada", at: "x" }, problem: { by: "Ada", at: "x" } };
    s.drafted = Object.fromEntries(ALL_KEYS.filter((k) => k !== "customer" && k !== "problem").map((k) => [k, { by: "x", at: "y" }]));
    expect(overallStatus(s)).toBe("2 of 9 calls decided by Ada; 7 drafted, Ada to confirm");
    expect(hypothesisGate(s).blocks[0]).toMatch(/^7 calls are drafted, not decided/);
    expect(stepGate(s, 19).blocks).toHaveLength(1);
    s.decided = Object.fromEntries(ALL_KEYS.map((k) => [k, { by: "Ada", at: "x" }]));
    expect(overallStatus(s)).toBe("Decided by Ada");
    expect(hypothesisGate(s).blocks).toEqual([]);
  });
  it("won't start a test round on a drafted top bet without the Decider's go-ahead", () => {
    const s = sprint();
    s.drafted = { bet: { by: "x", at: "y" } };
    expect(canStartRound(s)).toMatchObject({ ok: false });
    expect(canStartRound(s).reason).toMatch(/Ada's go-ahead/);
    s.testGoAhead = { by: "Ada", at: "2026-12-16", how: "chat message" };
    expect(canStartRound(s).ok).toBe(true);
    s.testGoAhead = undefined;
    s.decided = { bet: { by: "Ada", at: "x" } };
    expect(canStartRound(s).ok).toBe(true);
  });
});

describe("14. the result is never called a plan", () => {
  it("keeps 'plan' out of the report's page intros", () => {
    for (const p of Object.values(PAGE_INTROS)) expect(`${p.title} ${p.what}`).not.toMatch(/\bplan\b/i);
  });
  it("keeps 'plan' out of the step outputs for the sprint's result", () => {
    for (const s of STEPS.filter((x) => ["decide", "hypothesis"].includes(x.key))) expect(s.output).not.toMatch(/\bplan\b/i);
  });
});

describe("before the sprint", () => {
  it("has the five readiness checks and an offline note in plain words", () => {
    expect(READY_ITEMS.map((r) => r.id)).toEqual(["decider", "team", "facilitator", "time", "offline"]);
    const s = sprint();
    s.setup.dates = "Tue 16 and Wed 17 Dec";
    s.setup.urgentContact = "Lin on 555 0100";
    const msg = offlineMessage(s);
    expect(msg).toMatch(/Tue 16 and Wed 17 Dec fully focused on Spoke/);
    expect(msg).toMatch(/please contact Lin on 555 0100/);
  });
});

describe("test rounds", () => {
  const round = (did: Array<boolean | undefined>): TestRound => ({
    ...newRound(sprint()),
    interviews: did.map((c, i) => ({ id: `i${i}`, who: `Person ${i}`, did: "tried it", committed: c })),
  });
  it("seeds round 1 from the first-test draft and aims at the pitch", () => {
    const s = sprint();
    s.testPlan = { source: "edited", assumption: "Riders will book a van", experiment: "A booking page", versus: "The bike shop", recruit: "", script: "", signal: "They book a slot", schedule: "", next: "" };
    const r = newRound(s, new Date("2026-12-18T00:00:00Z"));
    expect(r).toMatchObject({ n: 1, date: "2026-12-18", risk: "Riders will book a van", versus: "The bike shop", ask: "They book a slot" });
    expect(r.prototype).toMatch(/^The pitch first/);
  });
  it("reads a round from what people did", () => {
    expect(readRound(round([false, false, false])).verdict).toBe("clear-no");
    expect(readRound(round([true, false, false, false])).verdict).toBe("mixed");
    expect(readRound(round([true, true, true, false])).verdict).toBe("clicks");
    expect(readRound(round([undefined])).verdict).toBe("none");
  });
  it("waits for 5 people before calling it, and needs the latest round to hold", () => {
    expect(overallReading([round([true, true, true])]).verdict).toBe("early");
    expect(overallReading([round([false, false, false]), round([false, false])]).verdict).toBe("clear-no");
    expect(overallReading([round([false, false, false, false]), round([true, true, true, true])]).verdict).toBe("keep-going");
    expect(overallReading([round([true, false, false, false]), round([true, true, true, true])]).verdict).toBe("clicks");
  });
});

describe("approach colours", () => {
  it("gives every letter from A to J its own colour", async () => {
    const { OPTION_COLORS } = await import("@/lib/method");
    expect(new Set(OPTION_COLORS).size).toBe(OPTION_COLORS.length);
    expect(OPTION_COLORS.length).toBeGreaterThanOrEqual(10);
  });
});

describe("report honesty checks", () => {
  it("lists every drafted call on the confirm page, and none that are decided", async () => {
    const { draftedCalls } = await import("@/lib/report");
    const { DECISIONS, decisionState } = await import("@/lib/decider");
    const { newSprint } = await import("@/lib/sprint");
    const s = newSprint();
    s.setup.decider = "Ada";
    s.drafted = { advantages: { by: "notes", at: "2026-01-01T00:00:00.000Z" }, principles: { by: "notes", at: "2026-01-01T00:00:00.000Z" } };
    const want = DECISIONS.filter((d) => decisionState(s, [d.key]) === "drafted").map((d) => d.key);
    expect(draftedCalls(s).map((c) => c.key)).toEqual(want);
    expect(want).toContain("advantages");
    expect(draftedCalls(s).every((c) => c.answer.trim().length > 0)).toBe(true);
  });

  it("flags placements a small nudge would flip, closest first", async () => {
    const { closeCalls } = await import("@/lib/report");
    const { newSprint } = await import("@/lib/sprint");
    const s = newSprint();
    s.boards.options.notes = [
      { id: "a", text: "Alpha: one", votes: 0 }, { id: "b", text: "Beta: two", votes: 0 }, { id: "c", text: "Gamma: three", votes: 0 },
    ] as typeof s.boards.options.notes;
    s.boards.options.picked = ["a", "b", "c"];
    s.lenses = [{ ...s.lenses[0], positions: { a: { x: 55, y: 80 }, b: { x: 70, y: 48 }, c: { x: 90, y: 90 } } }];
    const calls = closeCalls(s);
    expect(calls.map((c) => [c.name, c.inside, c.by])).toEqual([["Beta", false, 2], ["Alpha", true, 5]]);
  });
});
