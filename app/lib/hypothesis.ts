import { asSlot, isLightEdit, isLocked, lockedText } from "./locked";
import { approaches, competitors, firstPick, noteText, scaleById } from "./sprint";
export { SLOT_MAX_WORDS as HYPOTHESIS_SLOT_MAX };
import type { HypothesisSlot, Sprint } from "./types";

export const SLOT_LABELS: Record<HypothesisSlot, string> = {
  customer: "customer",
  problem: "problem",
  approach: "approach",
  competitors: "competitors",
  differentiation: "differentiators",
};

export const SLOT_SOURCE_STEP: Record<HypothesisSlot, number> = {
  customer: 2,
  problem: 3,
  approach: 18,
  competitors: 5,
  differentiation: 9,
};

/** "a", "a and b", "a, b and c" */
export function joinList(items: string[]): string {
  const xs = items.map((x) => x.trim()).filter(Boolean);
  if (xs.length <= 1) return xs[0] ?? "";
  return `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

/** Lowercase the first letter unless it looks like a name or acronym. */
export function lowerFirst(s: string): string {
  const t = s.trim();
  if (!t) return t;
  if (/^[A-Z]{2,}/.test(t)) return t;
  return t[0].toLowerCase() + t.slice(1);
}

const stripEndPunct = (s: string) => s.trim().replace(/[.!?;:,]+$/, "");

/** Each slot should read at a glance; the whole sentence fits in one breath. */
export const SLOT_MAX_WORDS = 8;
export const SENTENCE_MAX_WORDS = 45;

const wordCount = (t: string) => (t.trim().match(/\S+/g) ?? []).length;

/**
 * A shorter slot in the same words: asides in brackets go, a long list keeps its first two
 * items, and long phrases are cut at a natural break (a comma, "that", "with"…) when the part
 * before it still says something (2 to 8 words). If no break works, the slot stays as it is
 * and gets a warning instead of a clipped phrase.
 */
export function shortenSlot(text: string, max = SLOT_MAX_WORDS, cutPhrases = true): string {
  let t = text.replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
  if (wordCount(t) <= max) return t;
  const items = t.split(/,\s+|\s+and\s+/);
  if (items.length >= 3 && items.slice(0, 2).every((x) => wordCount(x) <= 4)) {
    const two = `${items[0]}, ${items[1]} and others`;
    if (wordCount(two) <= max) return two;
  }
  if (!cutPhrases) return t;
  const breaks = /,\s+|\s+—\s+|\s+(?:that|which|who|with|through|by|so|because|plus)\s+/g;
  let best = "";
  for (const m of t.matchAll(breaks)) {
    const head = t.slice(0, m.index).trim();
    const n = wordCount(head);
    if (n >= 2 && n <= max && n > wordCount(best)) best = head;
  }
  return best || t;
}

export interface SlotWarning {
  slot: HypothesisSlot;
  words: number;
}

export interface AssembledHypothesis {
  /** Slots as they read in the sentence: shortened to about 8 words where that keeps the meaning. */
  slots: Record<HypothesisSlot, string>;
  /** The slots before shortening, kept as detail. */
  longSlots: Record<HypothesisSlot, string>;
  /** The full-length sentence, shown under the short one when they differ. */
  long: string;
  /** Slots still over the cap after shortening. */
  warnings: SlotWarning[];
  /** Words in the short sentence. */
  words: number;
  /** Value derived from earlier steps, before overrides. */
  derived: Record<HypothesisSlot, string>;
  missing: HypothesisSlot[];
  /** Overrides ignored because they change the meaning of locked Decider input. */
  rejected: HypothesisSlot[];
  sentence: string;
  /**
   * The sentence with the rejected rewordings in, for the Decider to accept or not. The sentence
   * itself keeps the Decider's words; this is only ever shown as a proposal.
   */
  proposed?: string;
}

/** An override for a locked slot is used only if it's a light (grammar) edit of the Decider's words. */
export function overrideAllowed(s: Sprint, k: HypothesisSlot, value: string): boolean {
  if ((k === "customer" || k === "problem") && isLocked(s, k)) return isLightEdit(lockedText(s, k), value);
  return true;
}

export function deriveSlots(s: Sprint): Record<HypothesisSlot, string> {
  const [xId, yId] = s.axes;
  const diffs = [scaleById(s, xId), scaleById(s, yId)]
    .filter((x): x is NonNullable<typeof x> => !!x)
    .map((x) => lowerFirst(x.right));
  // Fall back to the first kept approach only if the Decider has not picked a top bet.
  const approach = noteText(s, "options", s.topBet) || "";
  const basic = (k: "customer" | "problem") => (isLocked(s, k) ? asSlot(lockedText(s, k)) : lowerFirst(stripEndPunct(firstPick(s, k))));
  return {
    customer: basic("customer"),
    problem: basic("problem"),
    approach: lowerFirst(stripEndPunct(approach)),
    competitors: joinList(competitors(s).map((c) => stripEndPunct(c.text))),
    differentiation: joinList(diffs),
  };
}

export function assembleHypothesis(s: Sprint): AssembledHypothesis {
  const derived = deriveSlots(s);
  const slots = { ...derived };
  const rejected: HypothesisSlot[] = [];
  for (const k of Object.keys(slots) as HypothesisSlot[]) {
    const o = s.hypothesis.overrides[k];
    if (o === undefined || o.trim() === "") continue;
    if (!overrideAllowed(s, k, o)) { rejected.push(k); continue; }
    slots[k] = stripEndPunct(o);
  }
  const missing = (Object.keys(slots) as HypothesisSlot[]).filter((k) => !slots[k]);
  const longSlots = { ...slots };
  const short = { ...slots };
  for (const k of Object.keys(short) as HypothesisSlot[]) {
    if (!short[k]) continue;
    // Cutting a customer, problem or differentiator at a clause can change who or what it is, so
    // those only lose asides here; the coach rewrites them and the warning stays until it does.
    let cut = shortenSlot(short[k], SLOT_MAX_WORDS, k === "approach" || k === "competitors");
    // The approach is best known by its title ("The pantry app: a daily pick…" → "the pantry app").
    if (k === "approach" && !s.hypothesis.overrides.approach?.trim()) {
      const title = noteText(s, "options", s.topBet).split(/:\s| — /)[0];
      if (title && wordCount(title) <= SLOT_MAX_WORDS) cut = lowerFirst(stripEndPunct(title));
    }
    // The Decider's words may only lose asides, never meaning.
    if ((k === "customer" || k === "problem") && isLocked(s, k) && !isLightEdit(lockedText(s, k), cut)) cut = short[k];
    short[k] = cut;
  }
  const build = (sl: Record<HypothesisSlot, string>) => {
    const f = (k: HypothesisSlot) => sl[k] || `[${SLOT_LABELS[k]}]`;
    return (
      `If we help ${f("customer")} solve ${f("problem")} with ${f("approach")}, ` +
      `they will choose it over ${f("competitors")} because our solution is ${f("differentiation")}.`
    );
  };
  const sentence = build(short);
  const warnings = (Object.keys(short) as HypothesisSlot[])
    .map((k) => ({ slot: k, words: wordCount(short[k]) }))
    .filter((w) => w.words > SLOT_MAX_WORDS);
  const proposed = rejected.length
    ? build({ ...short, ...Object.fromEntries(rejected.map((k) => [k, stripEndPunct(s.hypothesis.overrides[k] ?? "")])) })
    : undefined;
  return { slots: short, longSlots, derived, missing, rejected, sentence, proposed, long: build(longSlots), warnings, words: wordCount(sentence) };
}

/** True when the sprint has approaches but no top bet: UI nudges the user to step 17. */
export function needsTopBet(s: Sprint): boolean {
  return approaches(s).length > 0 && !s.topBet;
}
