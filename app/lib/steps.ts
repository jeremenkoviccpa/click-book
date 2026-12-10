// The sprint as a list of steps. Explanations are written for this app in our own
// words; no text from the book is copied here.

import type { BoardKey, SprintFormat } from "./types";

export type StepKind =
  | "setup"
  | "reset"
  | "board"
  | "basics"
  | "classic"
  | "custom"
  | "pick"
  | "chart"
  | "manifesto"
  | "summaries"
  | "lenses"
  | "customLenses"
  | "decide"
  | "hypothesis"
  | "test";

export type Phase = "setup" | "basics" | "differentiation" | "approach" | "after";

export interface StepDef {
  n: number;
  key: string;
  title: string;
  phase: Phase;
  kind: StepKind;
  /** Suggested minutes. 0 = no timer (optional step). */
  minutes: number;
  /** Upper bound when the book gives a range. */
  maxMinutes?: number;
  output: string;
  board?: BoardKey;
  /** Short facilitator explanation, in our own words. */
  explain: string;
  /** Questions the facilitator asks during the step. */
  prompts: string[];
  optional?: boolean;
}

export const PHASES: Record<Phase, { label: string; day: string }> = {
  setup: { label: "Setup", day: "Before" },
  basics: { label: "Basics", day: "Day 1 · morning" },
  differentiation: { label: "Differentiation", day: "Day 1 · afternoon" },
  approach: { label: "Approach", day: "Day 2" },
  after: { label: "Next", day: "After the sprint" },
};

export const STEPS: StepDef[] = [
  {
    n: 0,
    key: "setup",
    title: "Setup",
    phase: "setup",
    kind: "setup",
    minutes: 5,
    output: "Sprint plan",
    explain:
      "Decide who has the final say and how you'll run this. One person owns every decision (the Decider). If you're alone, that's you, and I'll play the other voices in the room.",
    prompts: [
      "Which project is this sprint for?",
      "Who makes the final call when opinions split?",
      "Two full days, one day with the Basics done as homework, or only half of the sprint?",
    ],
  },
  {
    n: 1,
    key: "reset",
    title: "Reset",
    phase: "setup",
    kind: "reset",
    minutes: 10,
    output: "Ground rules",
    explain:
      "Two habits make this work. Aim for a rough first answer you can test, not a perfect plan. Think on your own before comparing notes, so the loudest idea doesn't win by default.",
    prompts: [
      "What would make these two days a success for you?",
      "What's the decision you keep postponing on this project?",
    ],
  },
  {
    n: 2,
    key: "customer",
    title: "Customer",
    phase: "basics",
    kind: "board",
    board: "customer",
    minutes: 15,
    output: "1 customer",
    explain:
      "Name the people you're building for in words your mum would understand. A short, concrete group beats a pile of demographics. If it wouldn't survive a common-sense check, it's not your customer yet.",
    prompts: [
      "Who has this problem most painfully today?",
      "Who would be upset if your product disappeared tomorrow?",
      "Could you find ten of them by Friday? Where?",
    ],
  },
  {
    n: 3,
    key: "problem",
    title: "Problem",
    phase: "basics",
    kind: "board",
    board: "problem",
    minutes: 15,
    output: "1 problem statement",
    explain:
      "Write down the problem from the customer's side. Real problems already cost people time or money. If nobody is working around it today, be suspicious.",
    prompts: [
      "What does the customer already spend time or money on to deal with this?",
      "What happens if they do nothing?",
      "How would they describe it in their own words?",
    ],
  },
  {
    n: 4,
    key: "advantages",
    title: "Advantages",
    phase: "basics",
    kind: "board",
    board: "advantages",
    minutes: 15,
    output: "3 advantages",
    explain:
      "List why your team is the right one for this problem, in three kinds: something you can do that few can (capability), something you understand that others miss (insight), and the specific reason you care (motivation). Pick one of each.",
    prompts: [
      "What can this team build or do that a random competitor can't?",
      "What do you know about these customers that surprised you?",
      "Why this problem, out of all the ones you could take on?",
    ],
  },
  {
    n: 5,
    key: "competition",
    title: "Competition",
    phase: "basics",
    kind: "board",
    board: "competition",
    minutes: 15,
    output: "3 to 5 competitors + the gorilla",
    explain:
      "Think about everything the customer could choose instead: direct rivals, homemade workarounds, and simply doing nothing. Then name the single biggest alternative, the one you most need to beat.",
    prompts: [
      "What does the customer use today, even if it's clumsy?",
      "Who would a new competitor copy if they started tomorrow?",
      "What's the strongest alternative, the one everybody already knows?",
    ],
  },
  {
    n: 6,
    key: "basics",
    title: "Basics one-pager",
    phase: "basics",
    kind: "basics",
    minutes: 2,
    output: "Basics card",
    explain:
      "Here's everything you decided this morning on one card. Read it out loud. If something sounds off, jump back and fix it now. It's cheap to change today.",
    prompts: ["Does this card describe a business you'd want to work on?"],
  },
  {
    n: 7,
    key: "classic",
    title: "Classic differentiators",
    phase: "differentiation",
    kind: "classic",
    minutes: 20,
    output: "Scored sliders",
    explain:
      "Score where your finished product could realistically land against each competitor on eight common scales. Be optimistic but honest. Picture the best version you could really ship, not today's prototype and not a fantasy.",
    prompts: [
      "If everything goes well, where does the product end up on this scale?",
      "Where would a fair customer put the competitor?",
    ],
  },
  {
    n: 8,
    key: "custom",
    title: "Custom differentiators",
    phase: "differentiation",
    kind: "custom",
    minutes: 30,
    output: "Custom sliders",
    explain:
      "The common scales rarely tell the whole story. Invent your own: a good thing customers want on the right and its weak opposite on the left, chosen so you shine and the others struggle. Then score them like before.",
    prompts: [
      "What do customers care about that nobody measures yet?",
      "Where does your insight let you do something the gorilla can't?",
    ],
  },
  {
    n: 9,
    key: "pick",
    title: "Pick differentiators",
    phase: "differentiation",
    kind: "pick",
    minutes: 5,
    output: "2 axes",
    explain:
      "Vote for the six scales that matter most to customers, then the Decider picks two to try first. You can swap them on the chart in the next step.",
    prompts: ["Which two would a customer notice in the first minute?"],
  },
  {
    n: 10,
    key: "chart",
    title: "2x2 chart",
    phase: "differentiation",
    kind: "chart",
    minutes: 45,
    output: "Differentiation 2x2",
    explain:
      "Put your two scales on a chart. You want to sit alone in the top-right with the competitors clearly elsewhere. Try other pairs until it looks like that, and keep the placements honest. I'll flag anything that looks wishful.",
    prompts: [
      "Is anyone else close to the top-right corner?",
      "Would a customer agree with where you put the gorilla?",
    ],
  },
  {
    n: 11,
    key: "principles",
    title: "Principles",
    phase: "differentiation",
    kind: "board",
    board: "principles",
    minutes: 45,
    output: "~3 principles",
    explain:
      "Turn the chart into working rules. Write practical advice that makes your two differentiators real in day-to-day choices, plus one safeguard that stops success from hurting customers or anyone else. Skip slogans, because they don't help anyone decide.",
    prompts: [
      "What would you tell a new hire on day one so the product stays on the top-right?",
      "If this works wildly well, who could get hurt, and what rule prevents that?",
    ],
  },
  {
    n: 12,
    key: "manifesto",
    title: "Mini Manifesto",
    phase: "differentiation",
    kind: "manifesto",
    minutes: 2,
    output: "Mini Manifesto",
    explain:
      "Your chart and principles on one page. This is the end of day one. Print it, stick it on the wall and use it to settle arguments tomorrow.",
    prompts: ["Would you be proud to show this page to a customer?"],
  },
  {
    n: 13,
    key: "options",
    title: "Options",
    phase: "approach",
    kind: "board",
    board: "options",
    minutes: 30,
    output: "3 to 7 approaches",
    explain:
      "List different ways to bring the product to life. Start with what's already on your mind, then stretch: what if plan A can't be built? How would a fresh startup do it? What if the customer were someone else? Obvious options are welcome.",
    prompts: [
      "What's plan A, and what would you do if it failed?",
      "How would a new competitor attack the same problem?",
      "Is there a different customer who'd want this more?",
    ],
  },
  {
    n: 14,
    key: "summaries",
    title: "Approach summaries",
    phase: "approach",
    kind: "summaries",
    minutes: 30,
    output: "Summaries",
    explain:
      "Write one small page per approach so everyone means the same thing by its name: a title, one sentence on why it's a good idea (mention the problem and your edge), and a rough sketch of how it might work.",
    prompts: ["Could someone who missed the sprint explain this approach after reading it?"],
  },
  {
    n: 15,
    key: "lenses",
    title: "Magic Lenses",
    phase: "approach",
    kind: "lenses",
    minutes: 45,
    maxMinutes: 60,
    output: "4 charts",
    explain:
      "Look at the approaches through four rival experts: the customer advocate, the pragmatic builder, the growth marketer and the money person. Place each approach relative to the others, one axis at a time. Rename the axes if they don't fit.",
    prompts: [
      "Is this one higher or lower than that one on this axis?",
      "Which expert would object most loudly to the current favourite?",
    ],
  },
  {
    n: 16,
    key: "customLenses",
    title: "Custom lenses",
    phase: "approach",
    kind: "customLenses",
    minutes: 40,
    output: "Custom charts",
    explain:
      "List what has to be true for this to click, especially the scary risks. The Decider picks the two that matter most, and you build 2 to 4 charts of your own from them. Then drop the approaches onto yesterday's 2x2 as one more lens.",
    prompts: [
      "What's the riskiest assumption in each approach?",
      "Which criterion would you bet the company on?",
    ],
  },
  {
    n: 17,
    key: "decide",
    title: "Decide",
    phase: "approach",
    kind: "decide",
    minutes: 15,
    output: "Bet + backup",
    explain:
      "Step back and look at every chart together. Does one approach keep landing top-right? Does one lens matter more than the rest? Then the Decider picks a top bet and a backup to switch to if the first one stalls.",
    prompts: ["Which approach would you regret not trying first?"],
  },
  {
    n: 18,
    key: "hypothesis",
    title: "Founding Hypothesis",
    phase: "approach",
    kind: "hypothesis",
    minutes: 15,
    output: "Hypothesis",
    explain:
      "Everything you picked folds into one sentence. Treat it as a bet to test, not a plan to defend. Edit any slot that reads awkwardly, then rate how sure you are about each part.",
    prompts: ["Which part of the sentence are you least sure about? Test that first."],
  },
  {
    n: 19,
    key: "test",
    title: "First test",
    phase: "after",
    kind: "test",
    minutes: 30,
    output: "Test plan",
    explain:
      "The sprint ends in a bet, so plan how to check it. Pick the part of the hypothesis you're least sure about and design one small experiment for next week: a realistic fake, about five real customers, side by side with the gorilla, judged by what people do rather than what they say.",
    prompts: ["What would a customer have to do (pay, sign up, book) to convince you?", "Which answer on the scorecard worries you most?"],
  },
];

export const LAST_CORE_STEP = 19;

export function getStep(n: number): StepDef {
  const s = STEPS.find((x) => x.n === n);
  if (!s) throw new Error(`Unknown step ${n}`);
  return s;
}

export function stepByKey(key: string): StepDef | undefined {
  return STEPS.find((s) => s.key === key);
}

export function nextStep(n: number): number | null {
  const i = STEPS.findIndex((s) => s.n === n);
  return i >= 0 && i < STEPS.length - 1 ? STEPS[i + 1].n : null;
}

export function prevStep(n: number): number | null {
  const i = STEPS.findIndex((s) => s.n === n);
  return i > 0 ? STEPS[i - 1].n : null;
}

export function stepsInPhase(phase: Phase): StepDef[] {
  return STEPS.filter((s) => s.phase === phase);
}

/** Steps the chosen format runs live; the rest are still reachable (homework or skipped). */
export function liveSteps(format: SprintFormat): number[] {
  const all = STEPS.filter((s) => !s.optional).map((s) => s.n);
  switch (format) {
    case "two-day":
      return all;
    case "one-day":
      // Basics (2-6) done as homework beforehand.
      return all.filter((n) => n < 2 || n > 6);
    case "differentiation":
      return all.filter((n) => n <= 12);
    case "opportunity":
      return all.filter((n) => n <= 1 || n >= 13);
  }
}

export function suggestedMinutes(format: SprintFormat): number {
  const live = new Set(liveSteps(format));
  return STEPS.filter((s) => live.has(s.n)).reduce((sum, s) => sum + s.minutes, 0);
}

export function timeLabel(s: StepDef): string {
  if (!s.minutes) return "optional";
  return s.maxMinutes ? `${s.minutes}–${s.maxMinutes} min` : `${s.minutes} min`;
}
