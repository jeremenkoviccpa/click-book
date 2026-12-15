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
  | "strengths"
  | "lenses"
  | "customLenses"
  | "decide"
  | "hypothesis"
  | "test";

export interface StepPart {
  label: string;
  minutes: number;
}

/** The silent Note-and-Vote rhythm for a 15-minute step: write, vote, then the Decider picks. */
const NOTE_AND_VOTE: StepPart[] = [
  { label: "Write alone", minutes: 5 },
  { label: "Silent vote", minutes: 5 },
  { label: "Short debate if needed, Decider picks", minutes: 5 },
];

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
  /** Timed parts inside the step, in order. Their minutes add up to `minutes`. */
  parts?: StepPart[];
  /** A quick fill-in page with no timebox of its own (it closes the block before it). */
  fillIn?: boolean;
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
    minutes: 30,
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
    parts: NOTE_AND_VOTE,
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
    parts: NOTE_AND_VOTE,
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
    parts: NOTE_AND_VOTE,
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
    parts: NOTE_AND_VOTE,
    output: "3 to 5 competitors + the gorilla",
    explain:
      "Think about everything the customer could choose instead: direct rivals, homemade workarounds, and simply doing nothing. Put at least one workaround and one 'do nothing' on the board, even if you don't keep them. Then name the single biggest alternative, the one you most need to beat.",
    prompts: [
      "What does the customer use today, even if it's clumsy?",
      "What happens if they just carry on as they are?",
      "When the problem shows up, which one do they open first? That's usually the one to beat.",
    ],
  },
  {
    n: 6,
    key: "basics",
    title: "Basics one-pager",
    phase: "basics",
    kind: "basics",
    minutes: 0,
    fillIn: true,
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
    parts: [
      { label: "Write your own scales", minutes: 20 },
      { label: "Score them", minutes: 10 },
    ],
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
    parts: [
      { label: "Write, vote, Decider picks", minutes: 40 },
      { label: "Reword together (5 min at most)", minutes: 5 },
    ],
    output: "3 principles",
    explain:
      "Turn the chart into three working rules: one for each differentiator, so it shows up in day-to-day choices, and one safeguard that stops success from hurting customers or anyone else. Skip slogans, because they don't help anyone decide. A fourth needs the Decider's OK.",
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
    minutes: 0,
    fillIn: true,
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
      "List different paths for the whole project, not features of one product. Mix the kinds: another form of the solution (an app, a website, a service, content, a mix), another customer to start with, what you'd do if plan A failed, and how a brand-new rival would go after the same problem. Paths you already know count too. Features only make sense here when the company and customer are settled and the Decider is picking the next product bet.",
    prompts: [
      "What form could this take besides the one you have in mind?",
      "Which other customer could you start with?",
      "If plan A failed tomorrow, what would you do instead?",
      "How would a new competitor attack the same problem?",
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
      "Write one small page per approach so everyone means the same thing by its name: a title, one sentence on why it's a good idea (name the problem and one of your differentiators), and a three-panel sketch: where the customer is, what they see, what they do. Swap in your own doodle if you have one.",
    prompts: ["Could someone who missed the sprint explain this approach after reading it?"],
  },
  {
    n: 15,
    key: "strengths",
    title: "Strengths",
    phase: "approach",
    kind: "strengths",
    minutes: 30,
    parts: [
      { label: "Letters and colours", minutes: 10 },
      { label: "Label each approach alone", minutes: 20 },
    ],
    output: "A letter, a colour and 1 to 4 labels per approach",
    explain:
      "First give each approach a letter and a colour. They stay the same on every chart, so patterns are easy to spot. Then, each on your own, give each approach one to four short positive labels, like 'cheap to build' or 'reaches people where they already are'. Vote on them, keep the best. The lenses lean on these labels, so every dot on a chart has a reason behind it.",
    prompts: ["What is this approach genuinely good at?", "Which label would a sceptic still accept?"],
  },
  {
    n: 16,
    key: "lenses",
    title: "Magic Lenses",
    phase: "approach",
    kind: "lenses",
    minutes: 60,
    parts: [
      { label: "Set up the four charts", minutes: 15 },
      { label: "Place the approaches, one axis at a time", minutes: 45 },
    ],
    output: "4 charts",
    explain:
      "Look at the approaches through four rival experts: the customer advocate, the pragmatic builder, the growth marketer and the money person. Place each approach relative to the others, one axis at a time. Rename the axes if they don't fit.",
    prompts: [
      "Is this one higher or lower than that one on this axis?",
      "Which expert would object most loudly to the current favourite?",
    ],
  },
  {
    n: 17,
    key: "customLenses",
    title: "Custom lenses",
    phase: "approach",
    kind: "customLenses",
    minutes: 45,
    parts: [
      { label: "Review the labels, Decider picks 2", minutes: 5 },
      { label: "Build your own charts", minutes: 30 },
      { label: "Place them on the Day 1 chart", minutes: 10 },
    ],
    output: "2 to 4 custom charts + the Day 1 chart",
    explain:
      "Look back at the strengths labels and add anything else that has to be true for this to click, especially the scary risks. Vote quietly; the Decider picks the two that matter most. They become the axes of your first custom chart. Build two to four charts in all, then drop the approaches onto yesterday's 2x2 as one more lens.",
    prompts: [
      "What's the riskiest assumption in each approach?",
      "Which criterion would you bet the company on?",
    ],
  },
  {
    n: 18,
    key: "decide",
    title: "Decide",
    phase: "approach",
    kind: "decide",
    minutes: 15,
    parts: [
      { label: "Zoom out", minutes: 10 },
      { label: "Decider picks", minutes: 5 },
    ],
    output: "Bet + backup",
    explain:
      "Step back and look at every chart together. Does one approach keep landing top-right? Does one lens matter more than the rest? Then the Decider picks a top bet and a backup to switch to if the first one stalls.",
    prompts: ["Which approach would you regret not trying first?"],
  },
  {
    n: 19,
    key: "hypothesis",
    title: "Founding Hypothesis",
    phase: "approach",
    kind: "hypothesis",
    minutes: 15,
    output: "Hypothesis",
    explain:
      "Everything you picked folds into one sentence. Treat it as a bet to test, not a plan to defend. Edit any slot that reads awkwardly. The scorecard under it stays empty until customers have reacted; for now, just mark your guess so the first test aims at the weakest part.",
    prompts: ["Which part of the sentence are you least sure about? Test that first."],
  },
  {
    n: 20,
    key: "test",
    title: "Test rounds",
    phase: "after",
    kind: "test",
    minutes: 30,
    output: "Test rounds and a scorecard per round",
    explain:
      "The sprint ends in a bet, so check it with customers in short rounds. Start with the pitch: how people would find it, understand it and decide to try it. Aim each round at the biggest risk, put it next to what they use today, and ask for something real (a sign-up, a booking, a payment). Fill in the scorecard after every round, change one thing, and go again until it clearly clicks or clearly doesn't.",
    prompts: ["What would a customer have to do (pay, sign up, book) to convince you?", "Which answer on the scorecard worries you most?"],
  },
];

export const LAST_CORE_STEP = 20;

/** Version of the numbering above. 2 inserted Strengths as step 15. */
export const STEPS_VERSION = 2;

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
  if (!s.minutes) return s.fillIn ? "a few minutes" : "optional";
  return s.maxMinutes ? `${s.minutes}–${s.maxMinutes} min` : `${s.minutes} min`;
}
