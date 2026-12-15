// What a step needs before "Done" moves on. Skipping is always allowed; Done is held until the
// step has what the method asks for. Each check explains itself in one line.

import { looksLikeFeature } from "./coach";
import { DECISIONS, decisionDef, isDrafted } from "./decider";
import { deciderName } from "./locked";
import { ADVANTAGE_TAGS, OPTION_TAGS, REQUIRED_OPTION_TAGS } from "./method";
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

/** Exactly one capability, one insight and one motivation: three slots, not the top three by votes. */
export function advantagesGate(s: Sprint): GateResult {
  const kept = pickedNotes(s, "advantages");
  const blocks: string[] = [];
  for (const t of ADVANTAGE_TAGS) {
    const n = kept.filter((k) => k.tag === t.tag).length;
    if (n !== 1) blocks.push(n === 0 ? `Keep one ${t.label.toLowerCase()}.` : `Keep only one ${t.label.toLowerCase()} (now ${n}).`);
  }
  return { blocks, warns: [] };
}

/** The competition step: a workaround and "do nothing" must at least be on the board. */
export function competitionGate(s: Sprint): GateResult {
  const notes = s.boards.competition.notes;
  const blocks: string[] = [];
  if (!notes.length) blocks.push("Nothing listed yet. An empty list usually means the problem isn't real; if customers truly have no answer today, write 'do nothing'.");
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

/** Most teams build two to four charts of their own; one is allowed with a nudge. */
export const CUSTOM_LENS_MIN = 2;
export const CUSTOM_LENS_MAX = 4;

export function customLensGate(s: Sprint): GateResult {
  const custom = s.lenses.filter((l) => !l.builtin).length;
  const blocks: string[] = [];
  const warns: string[] = [];
  if (s.pickedCriteria.length !== 2) blocks.push("The Decider picks 2 criteria.");
  if (custom < 1 || custom > CUSTOM_LENS_MAX) blocks.push(`Build ${CUSTOM_LENS_MIN} to ${CUSTOM_LENS_MAX} custom charts (now ${custom}).`);
  else if (custom < CUSTOM_LENS_MIN) warns.push(`Only ${custom} custom chart. Most teams need ${CUSTOM_LENS_MIN} to ${CUSTOM_LENS_MAX} to see a pattern; try one more from another risk.`);
  const placed = approaches(s).filter((o) => s.diffLensPositions[o.id]).length;
  if (s.axes[0] && s.axes[1] && approaches(s).length && placed === 0) warns.push("Place the approaches on the differentiation chart too: it's one more lens.");
  return { blocks, warns };
}

/**
 * The sprint is complete only when the Decider has made the calls. Drafted answers (made for
 * the Decider, not by them) hold the last step until the Decider confirms them.
 */
export function hypothesisGate(s: Sprint): GateResult {
  const drafted = DECISIONS.filter((d) => isDrafted(s, d.key)).map((d) => decisionDef(d.key).title.toLowerCase());
  const blocks: string[] = [];
  if (drafted.length)
    blocks.push(`${drafted.length} ${drafted.length === 1 ? "call is" : "calls are"} drafted, not decided (${drafted.join(", ")}). ${deciderName(s)} confirms them in the review packet or a 45-minute call before the sprint counts as complete.`);
  return { blocks, warns: [] };
}

/** The checks for a step, by its key. Steps without checks always pass. */
export function stepGate(s: Sprint, n: number): GateResult {
  switch (getStep(n).key) {
    case "advantages": return advantagesGate(s);
    case "competition": return competitionGate(s);
    case "principles": return principlesGate(s);
    case "options": return optionsGate(s);
    case "strengths": return strengthsGate(s);
    case "customLenses": return customLensGate(s);
    case "hypothesis": return hypothesisGate(s);
    default: return { blocks: [], warns: [] };
  }
}
