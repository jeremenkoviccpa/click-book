// Decider input that the sprint must not change. When the Decider states the customer or
// the problem up front, the app keeps their words: no rival replaces it, no model narrows
// it, and the hypothesis may only touch its grammar.

import type { BoardKey, LockedField, Sprint } from "./types";

export const LOCKABLE: LockedField[] = ["customer", "problem"];

export function lockedText(s: Sprint, field: LockedField): string {
  return s.setup.locked?.[field]?.trim() ?? "";
}

export function isLocked(s: Sprint, board: BoardKey | LockedField): board is LockedField {
  return (LOCKABLE as string[]).includes(board) && !!lockedText(s, board as LockedField);
}

/** Name of the Decider without any note in brackets, e.g. "Nick". */
export function deciderName(s: Sprint): string {
  return s.setup.decider.replace(/\s*\(.*\)\s*$/, "").trim() || "the Decider";
}

const STOP = new Set(
  "a an the and or but to of in on at for from by with as is are was were be been it its it's they them their there this that these those so if then than all any each".split(" "),
);

/** Content words, lowercased, without punctuation. Text in brackets is left out unless asked: it's an aside. */
export function contentWords(text: string, withAsides = false): string[] {
  return (withAsides ? text.replace(/[()]/g, " ") : text.replace(/\([^)]*\)/g, " "))
    .toLowerCase()
    .replace(/[’']/g, "'")
    .split(/[^a-z0-9']+/)
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter((w) => w && !STOP.has(w));
}

const sameWord = (a: string, b: string) => a === b || (a.length >= 4 && b.startsWith(a)) || (b.length >= 4 && a.startsWith(b));

/** The first sentence, which is the statement itself; later sentences are commentary. */
/** Abbreviations whose dot doesn't end a sentence. */
const ABBREV = /\b(incl|e\.g|i\.e|vs|etc|approx|esp)\.$/i;

export function firstSentence(text: string): string {
  const t = text.trim();
  const re = /[.!?](?=\s|$)/g;
  for (let m = re.exec(t); m; m = re.exec(t)) {
    const head = t.slice(0, m.index + 1);
    // Skip a dot inside brackets or after an abbreviation ("TikTok search (incl. Must Eat)").
    const open = (head.match(/\(/g) ?? []).length > (head.match(/\)/g) ?? []).length;
    if (!open && !ABBREV.test(head)) return head;
  }
  return t;
}

/**
 * True when `edited` only changes the grammar of `original`: every content word of its
 * first sentence is still there (word forms may change: switch → switching), and at most
 * one word is added that the Decider never wrote (words from their bracketed asides may be
 * moved into the sentence). Narrowing ("…who save spots every week") adds words, so it
 * fails; so does dropping part of the statement.
 */
export function isLightEdit(original: string, edited: string): boolean {
  const want = contentWords(firstSentence(original));
  const theirs = contentWords(original, true);
  const have = contentWords(edited);
  if (!want.length || !have.length) return false;
  const kept = want.every((w) => have.some((h) => sameWord(w, h)));
  const added = have.filter((h) => !theirs.some((w) => sameWord(w, h)));
  return kept && added.length <= 1;
}

/** Light grammar for a slot: first sentence, no end punctuation, lower-case start unless it's a name. */
export function asSlot(text: string): string {
  const t = firstSentence(text).replace(/[.!?;:,]+$/, "").trim();
  if (!t || /^[A-Z]{2,}/.test(t)) return t;
  return t[0].toLowerCase() + t.slice(1);
}
