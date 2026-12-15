// Method constants: scales, lenses, tags, scorecard. Short method labels only.

import type { AdvantageTag, CompetitorTag, Lens, OptionTag, PrincipleTag, Scale, ScoreAnswer } from "./types";

export const CLASSIC_SCALES: Array<Pick<Scale, "id" | "left" | "right">> = [
  { id: "fast", left: "Slow", right: "Fast" },
  { id: "easy", left: "Difficult", right: "Easy" },
  { id: "free", left: "Expensive", right: "Free" },
  { id: "focused", left: "Unfocused", right: "Focused" },
  { id: "simple", left: "Complicated", right: "Simple" },
  { id: "integrated", left: "Siloed", right: "Integrated" },
  { id: "automatic", left: "Manual", right: "Automatic" },
  { id: "smart", left: "Not so smart", right: "Smart" },
];

export const ADVANTAGE_TAGS: Array<{ tag: AdvantageTag; label: string; hint: string }> = [
  { tag: "capability", label: "Capability", hint: "Something you can do that few others can" },
  { tag: "insight", label: "Insight", hint: "Something you understand that others miss" },
  { tag: "motivation", label: "Motivation", hint: "The specific reason this team cares" },
];

export const COMPETITOR_TAGS: Array<{ tag: CompetitorTag; label: string; hint: string }> = [
  { tag: "direct", label: "Direct", hint: "Solves the same problem for the same people" },
  { tag: "substitute", label: "Workaround", hint: "What people cobble together today" },
  { tag: "nothing", label: "Do nothing", hint: "Living with the problem" },
];

export const PRINCIPLE_TAGS: Array<{ tag: PrincipleTag; label: string; hint: string }> = [
  { tag: "differentiate", label: "Differentiate", hint: "Makes a differentiator real day to day" },
  { tag: "safeguard", label: "Safeguard", hint: "Stops success from causing harm" },
];

export const OPTION_TAGS: Array<{ tag: OptionTag; label: string; hint: string }> = [
  { tag: "form", label: "Another form", hint: "A different shape for the solution: app, website, service, content, a mix" },
  { tag: "customer", label: "Another customer", hint: "Start with a different group of people" },
  { tag: "plan-b", label: "If plan A fails", hint: "What we'd do if the main plan didn't work" },
  { tag: "new-competitor", label: "New rival's way", hint: "How a brand-new competitor would attack the problem" },
  { tag: "known", label: "Known path", hint: "Already on the table, obvious or boring is fine" },
  { tag: "feature", label: "Feature", hint: "A feature of today's product, not a path for the company" },
];

/** At least one of each before the options step is done. */
export const REQUIRED_OPTION_TAGS: OptionTag[] = ["form", "customer", "plan-b"];

export const DEFAULT_LENSES: Array<Omit<Lens, "positions">> = [
  {
    id: "customer",
    name: "Customer lens",
    rival: "Customer advocate",
    builtin: true,
    x: { low: "Just okay fix for the problem", high: "Perfect fix for the problem" },
    y: { low: "Hard to use", high: "Easy to use" },
  },
  {
    id: "pragmatic",
    name: "Pragmatic lens",
    rival: "Engineer who wants to ship",
    builtin: true,
    x: { low: "Slow to build", high: "Fast to build" },
    y: { low: "Expensive to build", high: "Cheap to build" },
  },
  {
    id: "growth",
    name: "Growth lens",
    rival: "Growth marketer",
    builtin: true,
    x: { low: "Fewer potential customers", high: "More potential customers" },
    y: { low: "Hard to adopt", high: "Easy to adopt" },
  },
  {
    id: "money",
    name: "Money lens",
    rival: "Finance expert",
    builtin: true,
    x: { low: "Fewer potential customers", high: "More potential customers" },
    y: { low: "Less long-term value", high: "More long-term value" },
  },
];

export const SCORECARD: Array<{ id: string; q: string }> = [
  { id: "customer", q: "Right customer?" },
  { id: "problem", q: "Right problem?" },
  { id: "approach", q: "Right approach?" },
  { id: "switch", q: "Will they switch?" },
  { id: "differentiation", q: "Right differentiation?" },
  { id: "click", q: "Does it click?" },
];

export const ANSWER_TEXT: Record<ScoreAnswer, string> = { yes: "Yes", maybe: "Maybe", "not-yet": "Not yet" };

/** Colours/letters for approaches on the lens charts. */
// One colour per letter. Dropped approaches keep their letter, so a board can run past G:
// keep this list longer than the seven approaches a sprint may keep, or two letters share a colour.
export const OPTION_COLORS = ["#e4572e", "#2e86ab", "#4c9f38", "#a23b72", "#f18f01", "#6a4c93", "#3d5a80", "#8a5a44", "#d9739a", "#5b6268"];
export const optionLetter = (i: number) => String.fromCharCode(65 + i);
