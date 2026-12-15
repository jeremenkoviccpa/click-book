// Step 15: one to four positive labels per approach, voted on before the lenses. The lenses
// lean on them: a dot is only placed off-centre when a label or a research finding backs it,
// and the placement records which one.

import { contentWords } from "./locked";
import { approaches, uid } from "./sprint";
import type { Lens, Note, OptionTag, Sprint, Strength } from "./types";

export const MAX_STRENGTHS = 4;

/** The labels that count for an approach: the kept ones, else the top-voted (at most 4). */
export function strengthLabels(s: Sprint, optionId: string): string[] {
  const all = (s.strengths?.[optionId] ?? []).filter((x) => x.text.trim());
  const kept = all.filter((x) => x.picked);
  const list = kept.length ? kept : [...all].sort((a, b) => b.votes - a.votes).filter((x, i) => i < MAX_STRENGTHS && (x.votes > 0 || all.length <= MAX_STRENGTHS));
  return list.slice(0, MAX_STRENGTHS).map((x) => x.text.trim());
}

const SUGGEST: Record<OptionTag, string[]> = {
  form: ["Easy to try", "Reaches people where they already are"],
  customer: ["Clear buyer", "Money sooner"],
  "plan-b": ["Uses what we already built", "Money without consumer growth"],
  "new-competitor": ["Easy to adopt", "Hard for big players to copy"],
  known: ["Already built", "Fast to test"],
  feature: ["Cheap to build"],
};

/** Built-in label ideas from the approach's kind. Claude can do better; these get the vote started. */
export function suggestStrengths(option: Note): Strength[] {
  const ideas = SUGGEST[(option.tag as OptionTag) ?? "known"] ?? SUGGEST.known;
  return ideas.map((text) => ({ id: uid("st"), text, votes: 0, source: "rival" as const }));
}

/** Words that tie a label to the good end of a lens axis. */
const SIGNALS: Array<{ axis: RegExp; label: RegExp }> = [
  { axis: /\bcheap|cost|expensive\b/i, label: /\bcheap|low[- ]cost|already (built|live|have)|uses what we|no new build|pipeline\b/i },
  { axis: /\bfast to build|slow to build|quick\b/i, label: /\bfast|quick|already (built|live)|uses what we|days\b/i },
  { axis: /\beasy to use|hard to use\b/i, label: /\beasy|simple|no install|one tap|effortless|where they already are\b/i },
  { axis: /\bfix(es)? for the problem|solves?\b/i, label: /\bfix|solves?|whole problem|one screen|at the moment\b/i },
  { axis: /\bpotential customers|audience|reach\b/i, label: /\baudience|reach|viral|partners?|where they already are|big|many\b/i },
  { axis: /\badopt\b/i, label: /\badopt|no install|easy to try|link|shar(e|ed|ing)|where they already are\b/i },
  { axis: /\blong[- ]term value|value\b/i, label: /\bmoney|revenue|pays?|recurring|clear buyer|value|data\b/i },
  { axis: /\bcopy\b/i, label: /\bhard (for .+ )?to copy|unique|only we|data\b/i },
  { axis: /\bback|weekly|return\b/i, label: /\bback|weekly|habit|daily|return\b/i },
  { axis: /\binstall\b/i, label: /\bno install|link|web|browser|dm\b/i },
];

/** True when a label speaks for the good end of an axis. */
export function labelFits(label: string, axisHigh: string): boolean {
  for (const sig of SIGNALS) if (sig.axis.test(axisHigh) && sig.label.test(label)) return true;
  const a = new Set(contentWords(axisHigh).filter((w) => w.length >= 4));
  return contentWords(label).some((w) => w.length >= 4 && a.has(w));
}

const RESEARCH_FIELD: Record<string, "customer" | "pragmatic" | "growth" | "money"> = {
  customer: "customer",
  pragmatic: "pragmatic",
  growth: "growth",
  money: "money",
};

/** The research note for an approach on one of the four standard lenses, if any. */
export function researchFor(s: Sprint, lensId: string, optionId: string): string {
  const f = RESEARCH_FIELD[lensId];
  if (!f) return "";
  return s.research?.approaches?.approaches?.find((a) => a.optionId === optionId)?.[f]?.trim() ?? "";
}

export interface Placement {
  x: number;
  y: number;
  cite?: string;
}

/**
 * Where the evidence puts an approach on a lens. Each label that fits an axis moves the dot a
 * step towards the good end; research on a standard lens counts as evidence too. No evidence:
 * the dot stays in the middle and has no citation.
 */
export function suggestPlacement(s: Sprint, lens: Pick<Lens, "id" | "x" | "y">, optionId: string): Placement {
  const labels = strengthLabels(s, optionId);
  const xs = labels.filter((l) => labelFits(l, lens.x.high));
  const ys = labels.filter((l) => labelFits(l, lens.y.high));
  const step = (n: number) => Math.min(90, 50 + n * 20);
  const research = researchFor(s, lens.id, optionId);
  const cites = [...new Set([...xs, ...ys])].map((l) => `Strength: ${l}`);
  if (!cites.length && research) cites.push(`Research: ${research.split(/(?<=[.!?])\s/)[0]}`);
  return { x: xs.length ? step(xs.length) : 50, y: ys.length ? step(ys.length) : 50, cite: cites.length ? cites.join(" · ") : undefined };
}

/** Approaches placed off-centre on a lens with nothing cited behind the placement. */
export function uncitedPlacements(s: Sprint, lens: Lens): Note[] {
  return approaches(s).filter((o) => {
    const p = lens.positions[o.id];
    if (!p || (p.x === 50 && p.y === 50)) return false;
    return !lens.cites?.[o.id]?.trim();
  });
}
