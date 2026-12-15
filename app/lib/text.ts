// Small text helpers shared by the app and the report: word counts, short names, bullets,
// and the method words a reader outside the sprint wouldn't know.

import { firstSentence } from "./locked";
import type { Sprint } from "./types";

const clean = (t: string) => t.replace(/\s+/g, " ").trim();

export const countWords = (t: string) => (clean(t).match(/\S+/g) ?? []).length;

/** Cut to at most `max` words, at a clause break when there is one. */
export function clampWords(text: string, max: number): string {
  const t = clean(text);
  const words = t.split(" ");
  if (words.length <= max) return t;
  const cut = words.slice(0, max).join(" ");
  const clause = cut.match(/^(.{20,}?)[,;:–—](?=[^,;:–—]*$)/);
  return `${(clause ? clause[1] : cut).replace(/[,;:.–—\s]+$/, "")}…`;
}

/** "The city map: every nearby place…" → "The city map". Short texts stay whole. */
export function shortName(text: string): string {
  const t = clean(text);
  if (countWords(t) <= 8) return t.replace(/[.]$/, "");
  const head = t.split(/:\s| — | - |, /)[0];
  return countWords(head) <= 8 ? head : clampWords(head, 8);
}

/** Lenses (including the differentiation chart) where the top bet doesn't land top-right. */
export function missedLenses(s: Sprint, optionId = s.topBet): string[] {
  if (!optionId) return [];
  const out = s.lenses.filter((l) => {
    const p = l.positions[optionId];
    return !(p && p.x > 50 && p.y > 50);
  }).map((l) => l.name);
  const d = s.diffLensPositions[optionId];
  if (s.axes[0] && s.axes[1] && !(d && d.x > 50 && d.y > 50)) out.push("the differentiation chart");
  return out;
}

/**
 * Long text as short bullets for the detail pages: numbered steps and sentences become their
 * own bullets, so no block runs past a few lines.
 */
/** Sentences, without breaking after an abbreviation ("incl.") or inside brackets. */
function splitSentences(x: string): string[] {
  const out: string[] = [];
  let rest = x;
  for (;;) {
    const head = firstSentence(rest);
    if (head.length >= rest.length) break;
    const tail = rest.slice(head.length).trim();
    // Only split where the next sentence starts like one.
    if (!/^["'“(]?[A-Z0-9$]/.test(tail)) {
      const more = splitSentences(tail);
      out.push(`${head} ${more[0] ?? ""}`.trim(), ...more.slice(1));
      return out;
    }
    out.push(head);
    rest = tail;
  }
  if (rest.trim()) out.push(rest.trim());
  return out;
}

export function toBullets(text: string): string[] {
  const t = clean(text);
  if (!t) return [];
  // A step number starts a bullet only at the start or right after a sentence ends ("3 of 5. Fail" is no step).
  const steps = t.split(/(?<=^|[.!?:])\s+(?=\d+\.\s)/).map((x) => x.replace(/^\d+\.\s+/, ""));
  return steps
    .flatMap((x) => splitSentences(x))
    .map((x) => x.trim())
    .filter(Boolean);
}

/** Method words a reader outside the sprint wouldn't know. */
export const SPRINT_TERMS: Array<[RegExp, string]> = [
  [/\blens(es)?\b/i, "lens"],
  [/\b\d+\s*(of|\/)\s*\d+\s*(lens(es)?|wins?|charts?)\b/i, "lens score"],
  [/\bwins?\s+on\b|\b\d+\s+wins?\b/i, "wins"],
  [/\btop[- ]bet\b/i, "top bet"],
  [/\bbackup\b/i, "backup"],
  [/\b2\s*x\s*2\b/i, "2x2"],
  [/\bdecider\b/i, "Decider"],
  [/\bfounding hypothesis\b|\bhypothesis\b/i, "hypothesis"],
  [/\bnote[- ]and[- ]vote\b/i, "note-and-vote"],
  [/\bdifferentiators?\b/i, "differentiator"],
  [/\bmini manifesto\b|\bmanifesto\b/i, "manifesto"],
  [/\bscorecard\b/i, "scorecard"],
  [/\bgorilla\b/i, "gorilla"],
  [/\bsprint\b/i, "sprint"],
  [/\bmagic\b/i, "magic"],
];

export function sprintTerms(text: string): string[] {
  return SPRINT_TERMS.filter(([re]) => re.test(text)).map(([, name]) => name);
}
