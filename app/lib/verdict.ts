// The verdict: the first thing anyone reads after a sprint. Six lines, 120 words at most:
// what we bet on, the fallback, why it wins, where it's weak, the first test and the bar it
// has to clear. Everything else in the sprint is the detail behind these lines.

import { firstSentence } from "./locked";
import { weakestParts, riskiestAssumption } from "./testplan";
import { builtInPlain, summaryDigest } from "./summary";
import { noteText } from "./sprint";
import { SCORECARD } from "./method";
import type { Sprint, VerdictSummary } from "./types";

export const VERDICT_MAX_WORDS = 120;

export type VerdictKey = "bet" | "backup" | "why" | "weak" | "test" | "pass";

export const VERDICT_LABELS: Record<VerdictKey, string> = {
  bet: "Top bet",
  backup: "Backup",
  why: "Why it wins",
  weak: "Weak spot",
  test: "First test",
  pass: "Pass bar",
};

const ORDER: VerdictKey[] = ["bet", "backup", "why", "weak", "test", "pass"];

/** Per-line word budgets for the built-in verdict; they add up to under 120. */
const BUDGET: Record<VerdictKey, number> = { bet: 12, backup: 12, why: 22, weak: 22, test: 24, pass: 24 };

export interface VerdictLine {
  key: VerdictKey;
  label: string;
  text: string;
}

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

/** "The Closish map: every nearby place…" → "The Closish map". Short texts stay whole. */
export function shortName(text: string): string {
  const t = clean(text);
  if (countWords(t) <= 8) return t.replace(/[.]$/, "");
  const head = t.split(/:\s| — | - |, /)[0];
  return countWords(head) <= 8 ? head : clampWords(head, 8);
}

/** Lenses (including the day 1 chart) where the top bet doesn't land top-right. */
export function missedLenses(s: Sprint, optionId = s.topBet): string[] {
  if (!optionId) return [];
  const out = s.lenses.filter((l) => {
    const p = l.positions[optionId];
    return !(p && p.x > 50 && p.y > 50);
  }).map((l) => l.name);
  const d = s.diffLensPositions[optionId];
  if (s.axes[0] && s.axes[1] && !(d && d.x > 50 && d.y > 50)) out.push("the day 1 chart");
  return out;
}

const lower = (t: string) => (/^[A-Z]{2,}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

export function builtInVerdict(s: Sprint): Omit<VerdictSummary, "source"> {
  const plain = builtInPlain(s);
  const p = { ...plain, ...Object.fromEntries(Object.entries(s.plain ?? {}).filter(([, v]) => v)) };
  const missed = missedLenses(s);
  const weak = missed.length
    ? `It falls short on ${missed.slice(0, 2).map(lower).join(" and ")}.`
    : s.topBet ? `Not proven yet: ${lower(riskiestAssumption(s, weakestParts(s)[0]))}` : "";
  return {
    bet: shortName(noteText(s, "options", s.topBet)),
    backup: shortName(noteText(s, "options", s.backup)),
    why: firstSentence(p.why ?? ""),
    weak,
    test: firstSentence(p.test ?? ""),
    pass: firstSentence(p.pass ?? ""),
  };
}

/** The six lines, each from the written verdict when there is one, else built in, all within 120 words. */
export function verdictLines(s: Sprint): VerdictLine[] {
  const fallback = builtInVerdict(s);
  const written = s.verdict;
  const lines = ORDER.map((key) => {
    const own = clean(written?.[key] ?? "");
    const text = own || clampWords(fallback[key], BUDGET[key]);
    return { key, label: VERDICT_LABELS[key], text };
  }).filter((l) => l.text);
  return fitVerdict(lines);
}

/** Trim the longest lines, one word at a time, until the whole verdict is within 120 words. */
export function fitVerdict(lines: VerdictLine[], max = VERDICT_MAX_WORDS): VerdictLine[] {
  const out = lines.map((l) => ({ ...l }));
  const total = () => out.reduce((n, l) => n + countWords(l.text), 0);
  let guard = 400;
  while (total() > max && guard-- > 0) {
    const longest = out.reduce((a, b) => (countWords(b.text) > countWords(a.text) ? b : a));
    longest.text = clampWords(longest.text.replace(/…$/, ""), countWords(longest.text) - 1);
  }
  return out;
}

export const verdictWordCount = (s: Sprint) => verdictLines(s).reduce((n, l) => n + countWords(l.text), 0);

/** What Claude writes the verdict from. */
export function verdictDigest(s: Sprint): string {
  const card = s.hypothesis.scorecard;
  const missed = missedLenses(s);
  return [
    summaryDigest(s),
    `Backup: ${noteText(s, "options", s.backup)}`,
    s.decisionNote ? `Why the Decider chose it: ${s.decisionNote}` : "",
    missed.length ? `Where the top bet falls short: ${missed.join("; ")}` : "",
    `How sure the team is: ${SCORECARD.map((q) => `${q.q} ${card[q.id] ?? "unanswered"}`).join("; ")}`,
  ].filter(Boolean).join("\n");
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
