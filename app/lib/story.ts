// Approach one-pagers (step 14): a title, one sentence on why it's good that names the problem
// and one differentiator, and a three-panel storyboard (where the customer is, what they see,
// what they do). The built-in storyboard is a starting draft to edit or replace with a doodle.

import { contentWords, firstSentence } from "./locked";
import { firstPick, gorilla, noteText, scaleById } from "./sprint";
import type { Sprint } from "./types";

export const STORY_PANELS = ["Where they are", "What they see", "What they do"] as const;

const clean = (t: string) => t.replace(/\s+/g, " ").trim();
const words = (t: string, n: number) => clean(t).split(" ").slice(0, n).join(" ");

/** The approach's title: the part before the colon. */
export const approachTitle = (text: string) => clean(text).split(/:\s| — /)[0];

/** What comes after the title, or the whole text when there's no colon. */
export function approachBody(text: string): string {
  const t = clean(text);
  const title = approachTitle(t);
  const rest = t.slice(title.length).replace(/^[:\s—-]+/, "");
  return rest || t;
}

/** A first storyboard from the sprint's own words. */
export function builtInStory(s: Sprint, optionId: string): [string, string, string] {
  const problem = firstSentence(firstPick(s, "problem")).replace(/\([^)]*\)/g, "").replace(/[.!?]$/, "");
  const body = approachBody(noteText(s, "options", optionId));
  const g = gorilla(s)?.text;
  return [
    clean(`The moment it hurts: ${words(problem.charAt(0).toLowerCase() + problem.slice(1), 14)}`),
    clean(`They see ${words(body.charAt(0).toLowerCase() + body.slice(1), 16)}`),
    g ? `They act on it right away, without opening ${words(g, 6)}` : "They act on it right away",
  ];
}

const COMMON = new Set(["people", "place", "places", "thing", "things", "make", "makes", "more", "less", "every", "need", "needs", "your", "their", "they", "them", "what", "when", "with", "into"]);
const keyWords = (t: string) => contentWords(t).filter((w) => w.length >= 4 && !COMMON.has(w));
const shares = (a: string, b: string) => {
  const bw = keyWords(b);
  return keyWords(a).some((w) => bw.some((x) => x === w || (w.length >= 5 && (x.startsWith(w.slice(0, 5)) || w.startsWith(x.slice(0, 5))))));
};

export interface WhyCheck {
  ok: boolean;
  issues: string[];
}

/** One sentence that names the problem and one of the two picked differentiators. */
export function checkWhy(s: Sprint, why: string): WhyCheck {
  const t = clean(why);
  const issues: string[] = [];
  if (!t) return { ok: false, issues: ["Write one sentence on why it's a good idea."] };
  const sentences = t.split(/(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean);
  if (sentences.length > 1) issues.push("Keep it to one sentence.");
  const problem = firstPick(s, "problem");
  if (problem && !shares(t, problem)) issues.push("Name the problem it solves.");
  const diffs = [scaleById(s, s.axes[0]), scaleById(s, s.axes[1])].filter(Boolean).map((x) => x!.right);
  if (diffs.length && !diffs.some((d) => shares(t, d))) issues.push(`Tie it to a differentiator: ${diffs.map((d) => `“${d}”`).join(" or ")}.`);
  return { ok: issues.length === 0, issues };
}

/** The storyboard to show: the written panels, else the built-in draft. */
export function storyFor(s: Sprint, optionId: string): [string, string, string] {
  const own = s.summaries[optionId]?.story;
  const draft = builtInStory(s, optionId);
  return own ? (own.map((p, i) => clean(p) || draft[i]) as [string, string, string]) : draft;
}
