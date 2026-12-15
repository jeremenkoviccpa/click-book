// The sprint as a list of steps. Explanations are written for this app in our own
// words; no text from the book is copied here.

import type { BoardKey, SprintPart } from "./types";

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
  | "hypothesis";

export type Phase = "setup" | "basics" | "differentiation" | "approach" | "hypothesis";

export interface StepDef {
  n: number;
  key: string;
  title: string;
  phase: Phase;
  kind: StepKind;
  output: string;
  board?: BoardKey;
  /** Short facilitator explanation, in our own words. */
  explain: string;
  /** Questions the facilitator asks during the step. */
  prompts: string[];
  optional?: boolean;
}

export const PHASES: Record<Phase, { label: string }> = {
  setup: { label: "Setup" },
  basics: { label: "Basics" },
  differentiation: { label: "Differentiation" },
  approach: { label: "Approach" },
  hypothesis: { label: "Hypothesis" },
};

export const STEPS: StepDef[] = [
  {
    n: 0,
    key: "setup",
    title: "Setup",
    phase: "setup",
    kind: "setup",
    output: "Project and Decider",
    explain:
      "Name the project and the person who has the final say (the Decider). If you're alone, that's you, and I'll play the other voices in the room.",
    prompts: [
      "Which project is this sprint for?",
      "Who makes the final call when opinions split?",
    ],
  },
  {
    n: 1,
    key: "reset",
    title: "Reset",
    phase: "setup",
    kind: "reset",
    output: "Ground rules",
    explain:
      "Two habits make this work. Aim for a rough first answer you can test, not a perfect plan. Think on your own before comparing notes, so the loudest idea doesn't win by default.",
    prompts: [
      "What would make this sprint a success for you?",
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
    output: "Basics card",
    explain:
      "Here's everything you decided in the Basics on one card. Read it out loud. If something sounds off, jump back and fix it now, while it's cheap to change.",
    prompts: ["Does this card describe a business you'd want to work on?"],
  },
  {
    n: 7,
    key: "classic",
    title: "Classic differentiators",
    phase: "differentiation",
    kind: "classic",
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
    output: "3 principles",
    explain:
      "Turn the chart into three working rules: one for each differentiator, so it shows up in day-to-day choices, and one safeguard that stops success from hurting customers or anyone else. Skip slogans, because they don't help anyone decide. A fourth needs the Decider's OK.",
    prompts: [
      "What would you tell a new hire so the product stays on the top-right?",
      "If this works wildly well, who could get hurt, and what rule prevents that?",
    ],
  },
  {
    n: 12,
    key: "manifesto",
    title: "Mini Manifesto",
    phase: "differentiation",
    kind: "manifesto",
    output: "Mini Manifesto",
    explain:
      "Your chart and principles on one page. This closes Differentiation. Keep it in view and use it to settle arguments about the approaches.",
    prompts: ["Would you be proud to show this page to a customer?"],
  },
  {
    n: 13,
    key: "options",
    title: "Options",
    phase: "approach",
    kind: "board",
    board: "options",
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
    output: "2 to 4 custom charts + the differentiation chart",
    explain:
      "Look back at the strengths labels and add anything else that has to be true for this to click, especially the scary risks. Vote quietly; the Decider picks the two that matter most. They become the axes of your first custom chart. Build two to four charts in all, then drop the approaches onto your differentiation 2x2 as one more lens.",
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
    output: "Bet + backup",
    explain:
      "Step back and look at every chart together. Does one approach keep landing top-right? Does one lens matter more than the rest? Then the Decider picks a top bet and a backup to switch to if the first one stalls.",
    prompts: ["Which approach would you regret not trying first?"],
  },
  {
    n: 19,
    key: "hypothesis",
    title: "Founding Hypothesis",
    phase: "hypothesis",
    kind: "hypothesis",
    output: "Hypothesis + scorecard",
    explain:
      "Everything you picked folds into one sentence. Treat it as a bet, not a plan to defend. Keep each slot short and edit any that reads awkwardly. Then answer the scorecard honestly. This is where the sprint ends; testing the hypothesis comes next, in a Design Sprint.",
    prompts: ["Which part of the sentence are you least sure about?"],
  },
];

export const LAST_CORE_STEP = 19;

/** Version of the numbering above. 2 inserted Strengths as step 15; 3 ended at the hypothesis (no test step). */
export const STEPS_VERSION = 3;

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

/** The ways to run only part of the sprint, for the Setup page. */
export const PARTS: Array<{ part: SprintPart; label: string }> = [
  { part: "all", label: "The whole sprint: Basics, Differentiation, Approach, Hypothesis" },
  { part: "differentiation", label: "Only Differentiation: the approach is already fixed" },
  { part: "approach", label: "Only Approach: comparing paths for a product whose difference is settled" },
];

/** Steps in the part being run; the rest stay open in the sidebar, shown as outside this run. */
export function liveSteps(part: SprintPart = "all"): number[] {
  const all = STEPS.map((s) => s.n);
  switch (part) {
    case "all":
      return all;
    case "differentiation":
      return all.filter((n) => n <= 12);
    case "approach":
      return all.filter((n) => n <= 1 || n >= 13);
  }
}
