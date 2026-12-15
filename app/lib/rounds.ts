// Test rounds after the sprint. The sprint ends with a guess; customers answer it. Each round
// puts something cheap in front of a handful of people, asks for a real commitment, and fills in
// the scorecard from what they did. Rounds repeat until it clearly clicks or clearly doesn't.

import { isDecided, isDrafted } from "./decider";
import { assembleHypothesis } from "./hypothesis";
import { deciderName } from "./locked";
import { SCORECARD } from "./method";
import { competitors, gorilla, uid } from "./sprint";
import type { ScoreAnswer, Sprint, TestRound } from "./types";

/** What every round should do, in our words. Shown as a checklist when planning a round. */
export const ROUND_RULES: Array<{ id: string; rule: string; why: string }> = [
  { id: "pitch", rule: "Test the pitch first", why: "Round 1 shows how people would find it, understand it and decide to try it. A page or a deck is enough." },
  { id: "risk", rule: "Aim at the biggest risk", why: "List what could sink it and point the round at the top one." },
  { id: "versus", rule: "Put it next to what they use today", why: "People choose between options, so let them compare, or show two versions of ours." },
  { id: "ask", rule: "Ask for something real", why: "A sign-up, a booked demo or a payment says more than any compliment." },
  { id: "did", rule: "Write down what they did", why: "What people do without being asked counts more than the advice they give." },
];

/** People per round in the book's worked example; the stop rule looks at 5 to 15 people overall. */
export const PEOPLE_PER_ROUND = 4;

export interface StartCheck {
  ok: boolean;
  reason?: string;
}

/**
 * A round can't start on a drafted top bet unless the Decider has said go. Drafted answers are
 * guesses made for the Decider; testing one with customers spends their time on our guess.
 */
export function canStartRound(s: Sprint): StartCheck {
  if (!s.topBet) return { ok: false, reason: "Pick a top bet first (Decide step)." };
  if (isDecided(s, "bet")) return { ok: true };
  if (isDrafted(s, "bet") && !s.testGoAhead)
    return { ok: false, reason: `The top bet is drafted, not decided. Get ${deciderName(s)}'s go-ahead before testing it with customers.` };
  return { ok: true };
}

/** A new round, seeded from the first-test draft (round 1) or the last round's change. */
export function newRound(s: Sprint, date = new Date()): TestRound {
  const rounds = s.tests ?? [];
  const tp = s.testPlan;
  const rival = gorilla(s)?.text || competitors(s)[0]?.text || "";
  const last = rounds[rounds.length - 1];
  return {
    id: uid("round"),
    n: rounds.length + 1,
    date: date.toISOString().slice(0, 10),
    shows: "bet",
    risk: rounds.length === 0 ? tp?.assumption ?? "" : "",
    prototype: rounds.length === 0 ? (tp?.experiment ? `The pitch first: ${tp.experiment}` : "The pitch: a page or deck showing how people would find it and why they'd try it") : "",
    versus: tp?.versus ?? rival,
    ask: rounds.length === 0 ? tp?.signal ?? "" : last?.ask ?? "",
    interviews: [],
    scorecard: {},
    change: "",
    hypothesis: assembleHypothesis(s).sentence,
  };
}

export interface RoundReading {
  people: number;
  committed: number;
  /** People whose answer to the ask is known. */
  known: number;
  verdict: "none" | "clear-no" | "mixed" | "clicks";
  text: string;
}

/** What a round's sessions say, from what people did. */
export function readRound(r: TestRound): RoundReading {
  const people = r.interviews.filter((i) => i.who.trim() || i.did.trim()).length;
  const known = r.interviews.filter((i) => i.committed !== undefined).length;
  const committed = r.interviews.filter((i) => i.committed).length;
  if (!known) return { people, committed, known, verdict: "none", text: people ? "Mark who took the ask." : "No sessions logged yet." };
  if (committed === 0) return { people, committed, known, verdict: "clear-no", text: `None of ${known} took the ask. Change one thing before the next round.` };
  if (committed * 2 > known) return { people, committed, known, verdict: "clicks", text: `${committed} of ${known} took the ask.` };
  return { people, committed, known, verdict: "mixed", text: `${committed} of ${known} took the ask. Change one thing and go again.` };
}

export interface OverallReading {
  people: number;
  committed: number;
  rounds: number;
  verdict: "early" | "clear-no" | "keep-going" | "clicks";
  text: string;
}

/**
 * The stop rule across rounds: after 5 to 15 people in the target market, nobody wanting it is
 * a clear no, and most or all wanting it is the signal to build. Anything in between: keep going.
 */
export function overallReading(rounds: TestRound[]): OverallReading {
  const rs = rounds.map(readRound);
  const known = rs.reduce((t, r) => t + r.known, 0);
  const committed = rs.reduce((t, r) => t + r.committed, 0);
  const base = { people: known, committed, rounds: rounds.length };
  if (known < 5) return { ...base, verdict: "early", text: `${known} ${known === 1 ? "person" : "people"} so far. Aim for 5 to 15 before calling it.` };
  if (committed === 0) return { ...base, verdict: "clear-no", text: `None of ${known} wanted it. That's a clear no for this version: switch customer, differentiator or approach (the backup is ready).` };
  // The last round has to hold up, not just the total.
  const latest = rs[rs.length - 1];
  if (committed * 2 > known && latest.verdict === "clicks")
    return { ...base, verdict: "clicks", text: `${committed} of ${known} wanted it, including most of the latest round. It clicks for this group: start building, and keep testing as you go.` };
  return { ...base, verdict: "keep-going", text: `${committed} of ${known} wanted it. Not clear yet: change one thing and run another round.` };
}

export interface ScoreRow {
  id: string;
  q: string;
  guess?: ScoreAnswer;
  rounds: Array<ScoreAnswer | undefined>;
}

/** The scorecard over time: the sprint's guess, then each round's answer. */
export function scoreHistory(s: Sprint): ScoreRow[] {
  const rounds = s.tests ?? [];
  return SCORECARD.map((q) => ({ id: q.id, q: q.q, guess: s.hypothesis.scorecard[q.id], rounds: rounds.map((r) => r.scorecard[q.id]) }));
}

/** True once any round has an answer on the scorecard. Until then the real scorecard is empty. */
export const scorecardStarted = (s: Sprint) => (s.tests ?? []).some((r) => Object.keys(r.scorecard).length > 0);

export const ANSWER_TEXT: Record<ScoreAnswer, string> = { yes: "Yes", maybe: "Maybe", "not-yet": "Not yet" };
