// The first test after the sprint: take the part of the Founding Hypothesis the team is least
// sure about and design one small, fast experiment around it. Built-in version here; the coach
// route asks Claude for a sharper one when a key is set.

import { assembleHypothesis } from "./hypothesis";
import { SCORECARD } from "./method";
import { competitors, gorilla, noteText } from "./sprint";
import type { ScoreAnswer, Sprint, TestPlan } from "./types";

const WEAKNESS: Record<ScoreAnswer | "unset", number> = { "not-yet": 0, maybe: 1, unset: 2, yes: 3 };
/** When answers tie, test the thing that sinks the product fastest first. */
const PRIORITY = ["switch", "problem", "customer", "click", "differentiation", "approach"];

/** Scorecard ids from least to most sure. */
export function weakestParts(s: Sprint): string[] {
  const card = s.hypothesis.scorecard;
  return SCORECARD.map((q) => q.id).sort((a, b) => {
    const d = WEAKNESS[card[a] ?? "unset"] - WEAKNESS[card[b] ?? "unset"];
    return d || PRIORITY.indexOf(a) - PRIORITY.indexOf(b);
  });
}

/** The riskiest assumption, as a sentence someone could prove wrong. */
export function riskiestAssumption(s: Sprint, part = weakestParts(s)[0]): string {
  const { slots } = assembleHypothesis(s);
  const customer = slots.customer || "our customer";
  const problem = slots.problem || "the problem";
  const approach = slots.approach || "our top bet";
  const rival = gorilla(s)?.text || competitors(s)[0]?.text || "what they use today";
  const diff = slots.differentiation || "different";
  switch (part) {
    case "customer":
      return `${cap(customer)} feel this problem often and strongly enough to look for something better.`;
    case "problem":
      return `${cap(problem)} hurts enough that ${customer} want it fixed now, not someday.`;
    case "approach":
      return `${cap(approach)} actually fixes ${problem}.`;
    case "differentiation":
      return `${cap(customer)} notice and care that it's ${diff}.`;
    case "click":
      return `${cap(customer)} understand ${approach} at first glance and want to try it.`;
    case "switch":
    default:
      return `${cap(customer)} will choose ${approach} over ${rival}.`;
  }
}

export function builtInTestPlan(s: Sprint): TestPlan {
  const { slots } = assembleHypothesis(s);
  const customer = slots.customer || "people from your target customer group";
  const approach = slots.approach || "the top bet";
  const backup = noteText(s, "options", s.backup);
  const rival = gorilla(s)?.text || competitors(s)[0]?.text || "the way they solve it today";
  return {
    source: "built-in",
    assumption: riskiestAssumption(s),
    experiment: `A realistic fake of ${approach}: a clickable prototype or landing page that looks real and shows the key moment working.${backup ? ` Make a rough version of the backup (${backup}) too, so you learn which one wins.` : ""}`,
    versus: `${cap(rival)}. In each session, ask people to do the same real task with it and with your prototype.`,
    recruit: `5 ${customer} who ran into the problem in the last two weeks. Find them where they already spend time, and screen with one question about the last time it happened.`,
    script: [
      "1. Ask about the last time they had the problem: what they did and how long it took.",
      `2. Have them try ${rival} first, then the prototype, on one real task each.`,
      "3. Watch and stay quiet. Note where they hesitate or get confused.",
      "4. Ask which they'd use next time, and why.",
      "5. Make the ask (see the success signal) and record what they do, not what they say.",
    ].join("\n"),
    signal: "Pass: at least 3 of 5 take a real action (leave an email for early access, pre-pay, book, or ask when they can use it). Fail: fewer than 2 do.",
    schedule: "Days 1–2: build the prototype. Day 3: recruit and book sessions. Day 4: five 30-minute sessions. Day 5: review together and decide.",
    next: "Pass: test the next weakest part of the hypothesis. Mixed: change one thing (a differentiator, the message or the backup) and repeat. Fail: go back to the 2x2 or the approaches, or switch to the backup.",
  };
}

export const TEST_PLAN_FIELDS: Array<{ key: keyof Omit<TestPlan, "source">; label: string; rows: number }> = [
  { key: "assumption", label: "Riskiest assumption", rows: 2 },
  { key: "experiment", label: "What we'll build or fake", rows: 4 },
  { key: "versus", label: "Compared against", rows: 3 },
  { key: "recruit", label: "Who we'll test with", rows: 4 },
  { key: "script", label: "Session script", rows: 7 },
  { key: "signal", label: "Success signal", rows: 3 },
  { key: "schedule", label: "Schedule", rows: 3 },
  { key: "next", label: "After the test", rows: 3 },
];

/** Plain text for copying into a doc or message. */
export function testPlanText(p: TestPlan): string {
  return TEST_PLAN_FIELDS.map((f) => `${f.label}\n${p[f.key]}`).join("\n\n");
}

function cap(t: string) {
  return t ? t[0].toUpperCase() + t.slice(1) : t;
}
