// The plain-English summary at the top of the print view: who it's for, the problem,
// what we'd build first and why, the first test and what counts as a pass. Written for
// someone who never sat in the sprint, so no method words.

import { firstSentence } from "./locked";
import { decisionsDigest, firstPick, noteText } from "./sprint";
import type { PlainSummary, Sprint } from "./types";

/** Method words a reader outside the sprint wouldn't know. */
export const SPRINT_TERMS: Array<[RegExp, string]> = [
  [/\blens(es)?\b/i, "lens"],
  [/\b\d+\s*(of|\/)\s*\d+\s*(lens(es)?|wins?|charts?)\b/i, "lens score"],
  [/\bwins?\s+on\b|\b\d+\s+wins?\b/i, "wins"],
  [/\btop[- ]bet\b/i, "top bet"],
  [/\bbackup\b/i, "backup"],
  [/\b2\s*x\s*2\b/i, "2x2"],
  [/\bdecider\b/i, "Decider"],
  [/\bfounding hypothesis\b|\bhypothesis\b/i, "hypothesis"],
  [/\bnote[- ]and[- ]vote\b/i, "note-and-vote"],
  [/\bdifferentiators?\b/i, "differentiator"],
  [/\bmini manifesto\b|\bmanifesto\b/i, "manifesto"],
  [/\bscorecard\b/i, "scorecard"],
  [/\bgorilla\b/i, "gorilla"],
  [/\bsprint\b/i, "sprint"],
  [/\bmagic\b/i, "magic"],
];

export function sprintTerms(text: string): string[] {
  return SPRINT_TERMS.filter(([re]) => re.test(text)).map(([, name]) => name);
}

export interface PlainLine {
  key: "who" | "problem" | "build" | "why" | "test" | "pass";
  label: string;
  text: string;
}

const LABELS: Record<PlainLine["key"], string> = {
  who: "Who it's for",
  problem: "The problem",
  build: "What we'd build first",
  why: "Why that first",
  test: "The first test",
  pass: "It passes if",
};

const clean = (t: string) => t.replace(/\s+/g, " ").trim();

/** Built from the sprint's own decisions when Claude hasn't written one. */
export function builtInPlain(s: Sprint): Omit<PlainSummary, "source"> {
  const bet = s.topBet ? s.summaries[s.topBet] : undefined;
  return {
    build: clean(noteText(s, "options", s.topBet)),
    why: clean(firstSentence(bet?.why ?? "")),
    test: clean(firstSentence(s.testPlan?.experiment ?? "")),
    pass: clean(firstSentence(s.testPlan?.signal ?? "").replace(/^pass:\s*/i, "")),
  };
}

/**
 * The six lines. Who and problem are always the sprint's own customer and problem (the
 * Decider's words when they were set up front), never a rewrite.
 */
export function plainLines(s: Sprint): PlainLine[] {
  const fallback = builtInPlain(s);
  const p = s.plain ?? { ...fallback, source: "built-in" as const };
  const pick = (k: keyof typeof fallback) => clean(p[k] || fallback[k]);
  const lines: PlainLine[] = [
    { key: "who", label: LABELS.who, text: clean(firstPick(s, "customer")) },
    { key: "problem", label: LABELS.problem, text: clean(firstPick(s, "problem")) },
    { key: "build", label: LABELS.build, text: pick("build") },
    { key: "why", label: LABELS.why, text: pick("why") },
    { key: "test", label: LABELS.test, text: pick("test") },
    { key: "pass", label: LABELS.pass, text: pick("pass") },
  ];
  return lines.filter((l) => l.text);
}

/** Lines that still use method words, so the UI can flag them. */
export function plainProblems(s: Sprint): Array<{ key: PlainLine["key"]; terms: string[] }> {
  return plainLines(s)
    .map((l) => ({ key: l.key, terms: sprintTerms(l.text) }))
    .filter((x) => x.terms.length);
}

/** What the plain summary is written from. */
export function summaryDigest(s: Sprint): string {
  const bet = s.topBet ? s.summaries[s.topBet] : undefined;
  return [
    decisionsDigest(s),
    bet ? `Why this first: ${bet.why} How: ${bet.how}` : "",
    s.testPlan ? `First test: ${s.testPlan.experiment} Compared against: ${s.testPlan.versus} Who: ${s.testPlan.recruit} Pass: ${s.testPlan.signal}` : "",
  ].filter(Boolean).join("\n");
}
