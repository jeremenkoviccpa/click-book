import { asSlot, isLightEdit, isLocked, lockedText } from "./locked";
import { approaches, competitors, firstPick, noteText, scaleById } from "./sprint";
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
  approach: 17,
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

export interface AssembledHypothesis {
  slots: Record<HypothesisSlot, string>;
  /** Value derived from earlier steps, before overrides. */
  derived: Record<HypothesisSlot, string>;
  missing: HypothesisSlot[];
  /** Overrides ignored because they change the meaning of locked Decider input. */
  rejected: HypothesisSlot[];
  sentence: string;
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
  const f = (k: HypothesisSlot) => slots[k] || `[${SLOT_LABELS[k]}]`;
  const sentence =
    `If we help ${f("customer")} solve ${f("problem")} with ${f("approach")}, ` +
    `they will choose it over ${f("competitors")} because our solution is ${f("differentiation")}.`;
  return { slots, derived, missing, rejected, sentence };
}

/** True when the sprint has approaches but no top bet: UI nudges the user to step 17. */
export function needsTopBet(s: Sprint): boolean {
  return approaches(s).length > 0 && !s.topBet;
}
