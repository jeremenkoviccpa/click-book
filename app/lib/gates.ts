// What a step needs before "Done" moves on. Skipping is always allowed; Done is held until the
// step has what the method asks for. Each check explains itself in one line.

import { looksLikeFeature } from "./coach";
import { OPTION_TAGS, REQUIRED_OPTION_TAGS } from "./method";
import { approaches, pickedNotes } from "./sprint";
import { strengthLabels } from "./strengths";
import { getStep } from "./steps";
import type { Note, OptionTag, Sprint } from "./types";

export interface GateResult {
  /** Problems that hold the step. */
  blocks: string[];
  /** Things worth a second look that don't hold the step. */
  warns: string[];
}

const label = (t: OptionTag) => OPTION_TAGS.find((x) => x.tag === t)?.label.toLowerCase() ?? t;

/** An option counts as a feature when it's tagged so, or reads like one. */
export const isFeature = (n: Note) => n.tag === "feature" || (!n.tag && looksLikeFeature(n.text)) || (n.tag === "known" && looksLikeFeature(n.text));

export interface OptionSpread {
  counts: Record<OptionTag, number>;
  missing: OptionTag[];
  features: number;
  total: number;
}

/** The mix of kinds among the kept options (or all options when none are kept yet). */
export function optionSpread(s: Sprint): OptionSpread {
  const kept = pickedNotes(s, "options");
  const pool = kept.length ? kept : s.boards.options.notes;
  const counts = Object.fromEntries(OPTION_TAGS.map((t) => [t.tag, 0])) as Record<OptionTag, number>;
  for (const n of pool) if (n.tag && n.tag in counts) counts[n.tag as OptionTag]++;
  return {
    counts,
    missing: REQUIRED_OPTION_TAGS.filter((t) => counts[t] === 0),
    features: pool.filter(isFeature).length,
    total: pool.length,
  };
}

export function optionsGate(s: Sprint): GateResult {
  const kept = pickedNotes(s, "options").length;
  const spread = optionSpread(s);
  const blocks: string[] = [];
  const warns: string[] = [];
  if (kept < 3 || kept > 7) blocks.push(`Keep 3 to 7 approaches (now ${kept}).`);
  if (spread.missing.length) blocks.push(`Add at least one of each: ${spread.missing.map(label).join(", ")}.`);
  if (spread.total && spread.features * 2 > spread.total)
    warns.push(`${spread.features} of ${spread.total} read like features of today's product. Options should be different paths for the company, unless it and the customer are settled.`);
  return { blocks, warns };
}

/** The competition step: a workaround and "do nothing" must at least be on the board. */
export function competitionGate(s: Sprint): GateResult {
  const notes = s.boards.competition.notes;
  const blocks: string[] = [];
  if (!notes.some((n) => n.tag === "nothing")) blocks.push("Put a 'do nothing' on the board (carrying on as they are), even if you don't keep it.");
  if (!notes.some((n) => n.tag === "substitute")) blocks.push("Put a workaround on the board (what they cobble together today), even if you don't keep it.");
  const kept = pickedNotes(s, "competition").length;
  if (kept < 3 || kept > 5) blocks.push(`Keep 3 to 5 competitors (now ${kept}).`);
  if (kept && !s.boards.competition.gorillaId) blocks.push("Mark the one to beat: the one customers open first when the problem shows up.");
  return { blocks, warns: [] };
}

export function principlesGate(s: Sprint): GateResult {
  const n = pickedNotes(s, "principles").length;
  const max = s.allowFourthPrinciple ? 4 : 3;
  const blocks: string[] = [];
  if (n < 2) blocks.push("Keep at least 2 principles: one per differentiator, plus a safeguard.");
  if (n > max) blocks.push(`Keep ${max} principles at most${max === 3 ? " (the Decider can allow a fourth)" : ""}.`);
  if (n && !pickedNotes(s, "principles").some((p) => p.tag === "safeguard")) blocks.push("Keep one safeguard.");
  return { blocks, warns: [] };
}

export function strengthsGate(s: Sprint): GateResult {
  const blocks: string[] = [];
  for (const o of approaches(s)) {
    const n = strengthLabels(s, o.id).length;
    if (n < 1) blocks.push(`Give "${o.text.split(":")[0]}" at least one strength.`);
  }
  return { blocks, warns: [] };
}

export function customLensGate(s: Sprint): GateResult {
  const custom = s.lenses.filter((l) => !l.builtin).length;
  const blocks: string[] = [];
  if (s.pickedCriteria.length !== 2) blocks.push("The Decider picks 2 criteria.");
  if (custom < 1 || custom > 3) blocks.push(`Build 1 to 3 custom lenses (now ${custom}).`);
  return { blocks, warns: [] };
}

/** The checks for a step, by its key. Steps without checks always pass. */
export function stepGate(s: Sprint, n: number): GateResult {
  switch (getStep(n).key) {
    case "competition": return competitionGate(s);
    case "principles": return principlesGate(s);
    case "options": return optionsGate(s);
    case "strengths": return strengthsGate(s);
    case "customLenses": return customLensGate(s);
    default: return { blocks: [], warns: [] };
  }
}
