// The sprint report: one page per exercise, in sprint order, each opening with one line on what
// the exercise is and one line on what was decided. Page 1 holds only what the sprint itself
// produced: the Founding Hypothesis, the top bet and backup with their one-line summaries, and
// the differentiation 2x2. No generated prose. Everything here is pure so the report view and
// the tests read the same data.

import { assembleHypothesis } from "./hypothesis";
import { deciderName, firstSentence } from "./locked";
import { advantage, approachLetter, approaches, competitors, firstPick, gorilla, lensWins, noteText, pickedNotes, scaleById } from "./sprint";
import { missedLenses, toBullets } from "./text";
import { chartFlags, diffPoints } from "./chart";
import { DECISIONS, decisionState, deciderAtScreen, stateText, statusLine, isDrafted } from "./decider";
import type { DecisionKey, Lens, Note, Scale, Sprint } from "./types";

const clean = (t: string) => t.replace(/\s+/g, " ").trim();
const endDot = (t: string) => (t && !/[.!?…]$/.test(t) ? `${t}.` : t);

/**
 * An approach's name for charts and lists: the part before the colon ("The city map: every…"
 * → "The city map"). Never clipped; a name with no short head stays whole and wraps.
 */
export function approachName(text: string): string {
  const t = clean(text);
  const head = t.split(/:\s| — /)[0];
  return head.split(" ").length <= 8 ? head.replace(/[.]$/, "") : t;
}

/** What follows the name: "The city map: every nearby place…" → "Every nearby place…". */
export function approachRest(text: string): string {
  const t = clean(text);
  const name = approachName(t);
  const rest = t.slice(name.length).replace(/^[:\s—-]+/, "");
  return rest ? endDot(rest[0].toUpperCase() + rest.slice(1)) : endDot(t);
}

/** "a", "a and b", "a, b and c" */
export const listJoin = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

// ---------- page 1: the sprint's own outputs ----------

export interface BetCard {
  letter: string;
  name: string;
  /** The approach's one-line summary from step 14, else the rest of its own text. */
  summary: string;
}

/** The top bet or backup as page 1 shows it. */
export function betCard(s: Sprint, id: string | null): BetCard | undefined {
  const o = id ? s.boards.options.notes.find((n) => n.id === id) : undefined;
  if (!o) return undefined;
  const why = s.summaries[o.id]?.why?.trim();
  return { letter: approachLetter(s, o.id), name: approachName(o.text), summary: why ? endDot(firstSentence(why)) : approachRest(o.text) };
}

/** Page 1: the hypothesis, the bet and backup, and whether the 2x2 exists. Nothing written by a model. */
export function pageOne(s: Sprint) {
  const h = assembleHypothesis(s);
  return {
    hypothesis: h.sentence,
    complete: h.missing.length === 0,
    bet: betCard(s, s.topBet),
    backup: betCard(s, s.backup),
    chart: diffPoints(s).length > 0,
  };
}

/** The one line after the hypothesis: what comes once the sprint is done. */
export const NEXT_LINE = "Next: test the hypothesis with a Design Sprint";

// ---------- the exercise pages ----------

export type ReportPageKey =
  | "basics"
  | "classic"
  | "custom"
  | "chart"
  | "principles"
  | "approaches"
  | "lenses"
  | "wins"
  | "decide"
  | "hypothesis";

export interface PageIntro {
  title: string;
  /** One line on what the exercise is, in our own words. */
  what: string;
}

export const PAGE_INTROS: Record<ReportPageKey, PageIntro> = {
  basics: { title: "The Basics", what: "Who we serve, what hurts, why we are the ones to fix it, and who we are up against." },
  classic: { title: "Classic differentiators", what: "We rated ourselves and each competitor on eight common ways products differ, like fast or simple." },
  custom: { title: "Custom differentiators", what: "We wrote our own scales, ones where we stand out and the others look ordinary, then picked two." },
  chart: { title: "Differentiation chart", what: "The two picked scales become a chart. We want to sit alone in the top right, far from everyone else." },
  principles: { title: "Principles and Mini Manifesto", what: "A few working rules that keep our difference real, plus safeguards so success does no harm." },
  approaches: { title: "Approaches", what: "Every way we could go after the problem, each with one line on why it could work." },
  lenses: { title: "Magic Lenses", what: "We placed every approach on charts that each look from one angle. Top right is good on both counts." },
  wins: { title: "Magic Lenses: who keeps winning", what: "How many charts put each approach in the top right." },
  decide: { title: "Decide", what: "We looked for the approach that keeps winning, then picked one to bet on and one to fall back on." },
  hypothesis: { title: "Founding Hypothesis", what: "Everything we decided, in one sentence we can prove wrong, with the scorecard we answered at the end." },
};

const right = (sc?: Scale) => sc?.right ?? "";

/** Scales voted into the shortlist, and the two chosen as axes. */
export function scalePicks(s: Sprint) {
  const axes = s.axes.filter((x): x is string => !!x);
  return { voted: new Set(s.scaleVotes), axes: new Set(axes) };
}

/** Our score minus the best competitor's on a scale. */
export function lead(s: Sprint, sc: Scale): number {
  const us = sc.scores.us ?? 50;
  const best = Math.max(...competitors(s).map((c) => sc.scores[c.id]).filter((v): v is number => v !== undefined), 0);
  return us - best;
}

export interface LensChart {
  id: string;
  name: string;
  /** Whose eyes the lens looks through, if any. */
  rival?: string;
  x: Lens["x"];
  y: Lens["y"];
  positions: Lens["positions"];
  custom: boolean;
  day1: boolean;
  /** Who placed the approaches on this chart. */
  placedBy?: string;
}

/** Every lens in sprint order, with the differentiation chart last (it counts as a lens). */
export function lensCharts(s: Sprint): LensChart[] {
  const out: LensChart[] = s.lenses.map((l) => ({ id: l.id, name: l.name, rival: l.rival, x: l.x, y: l.y, positions: l.positions, custom: !l.builtin, day1: false, placedBy: l.placedBy?.trim() || undefined }));
  const x = scaleById(s, s.axes[0]);
  const y = scaleById(s, s.axes[1]);
  if (x && y && Object.keys(s.diffLensPositions).length)
    out.push({
      id: "day1",
      name: "Differentiation chart",
      x: { low: x.left, high: x.right },
      y: { low: y.left, high: y.right },
      positions: s.diffLensPositions,
      custom: false,
      day1: true,
    });
  return out;
}

/** Approaches in the top right of one lens, by name. */
export function lensWinners(s: Sprint, l: LensChart): Note[] {
  return approaches(s).filter((o) => {
    const p = l.positions[o.id];
    return p && p.x > 50 && p.y > 50;
  });
}

export interface WinBar {
  id: string;
  name: string;
  wins: number;
  of: number;
  bet: boolean;
  backup: boolean;
}

/** Wins per approach across all lenses, most first (sprint order on ties). */
export function winBars(s: Sprint): WinBar[] {
  const wins = lensWins(s);
  const of = lensCharts(s).length;
  return approaches(s)
    .map((o, i) => ({ i, bar: { id: o.id, name: approachName(o.text), wins: wins[o.id] ?? 0, of, bet: o.id === s.topBet, backup: o.id === s.backup } }))
    .sort((a, b) => b.bar.wins - a.bar.wins || a.i - b.i)
    .map((x) => x.bar);
}

/** One line per page on what was decided, built from the sprint's own picks. */
export function decidedLine(s: Sprint, key: ReportPageKey): string {
  const names = (ids: Iterable<string>) => [...ids].map((id) => right(scaleById(s, id))).filter(Boolean);
  const { voted, axes } = scalePicks(s);
  switch (key) {
    case "basics": {
      const g = gorilla(s);
      const caps = [advantage(s, "capability"), advantage(s, "insight"), advantage(s, "motivation")].filter(Boolean).length;
      return `${caps} advantages and ${competitors(s).length} competitors kept${g ? `; ${g.text} is the one to beat` : ""}.`;
    }
    case "classic": {
      const picked = s.scales.filter((sc) => !sc.custom && voted.has(sc.id)).map(right);
      const leads = s.scales.filter((sc) => !sc.custom && lead(s, sc) > 0).map(right);
      if (picked.length) return `Shortlisted: ${listJoin(picked)}. We lead the field on ${leads.length} of ${s.scales.filter((x) => !x.custom).length}.`;
      return leads.length ? `We lead the field on ${listJoin(leads)}.` : "We lead on none of the classic scales.";
    }
    case "custom": {
      const ax = names(axes);
      return ax.length === 2 ? `The two picked: “${ax[0]}” and “${ax[1]}”.` : "No pair picked yet.";
    }
    case "chart": {
      const pts = diffPoints(s);
      if (!pts.length) return "No chart yet.";
      const flag = chartFlags(pts)[0];
      return flag.level === "ok" ? `${s.setup.project} sits alone in the top right. No competitor is past the middle on both.` : flag.text;
    }
    case "principles": {
      const ps = pickedNotes(s, "principles");
      const safe = ps.filter((p) => p.tag === "safeguard").length;
      return `${ps.length - safe} working rules and ${safe} safeguard${safe === 1 ? "" : "s"}, with the chart they make the Mini Manifesto.`;
    }
    case "approaches": {
      const kept = approaches(s).length;
      const dropped = s.boards.options.notes.length - kept;
      return `${kept} approaches kept${dropped > 0 ? `, ${dropped} dropped` : ""}.`;
    }
    case "lenses":
    case "wins": {
      const bars = winBars(s);
      if (!bars.length) return "No approaches placed yet.";
      const top = bars.filter((b) => b.wins === bars[0].wins);
      return `${listJoin(top.map((b) => b.name))} ${top.length > 1 ? "win" : "wins"} most: top right on ${bars[0].wins} of ${bars[0].of} charts${top.length > 1 ? " each" : ""}.`;
    }
    case "decide": {
      const bet = approachName(noteText(s, "options", s.topBet));
      const backup = approachName(noteText(s, "options", s.backup));
      if (!bet) return "No top bet picked yet.";
      return `Top bet: ${bet}.${backup ? ` Backup: ${backup}.` : ""}`;
    }
    case "hypothesis": {
      const card = s.hypothesis.scorecard;
      const n = Object.keys(card).length;
      const yes = Object.values(card).filter((a) => a === "yes").length;
      return n ? `Scorecard: ${yes} of ${n} answered yes.` : "Scorecard not answered yet.";
    }
  }
}

/** The lines the lens page opens with. */
export function lensDecided(s: Sprint, l: LensChart): string {
  const w = lensWinners(s, l).map((o) => approachName(o.text));
  const bet = s.topBet && l.positions[s.topBet];
  const betName = approachName(noteText(s, "options", s.topBet));
  const betLine = bet && betName && !(bet.x > 50 && bet.y > 50) ? ` ${betName} misses it.` : "";
  return `${w.length ? `Top right: ${listJoin(w)}.` : "Nothing lands in the top right."}${betLine}`;
}

/** "an engineer", "a customer advocate", "a user". */
export function withArticle(noun: string): string {
  return `${/^[aeio]|^u(?!s|ni|ti)|^hour|^honest/i.test(noun) ? "an" : "a"} ${noun}`;
}

/**
 * The Decider's reasons as plain bullets: asides in brackets come out, so each bullet reads as
 * one straight sentence.
 */
export function plainReasons(text: string): string[] {
  return toBullets(text).map((b) => b.replace(/\s*\([^)]*\)/g, "").replace(/\s+([,.;:])/g, "$1").replace(/\s{2,}/g, " ").trim());
}

export function lensWhat(l: LensChart, s?: Sprint): string {
  if (l.day1) return `Our differentiation chart as a lens: does each approach deliver “${l.x.high}” and “${l.y.high}”?`;
  const who = l.rival ? `Through the eyes of ${withArticle(l.rival.replace(/^./, (c) => c.toLowerCase()))}: ` : s && isDrafted(s, "criteria") ? `From criteria drafted for ${deciderName(s)}: ` : "From the Decider's own criteria: ";
  return `${who}${l.x.high.replace(/^./, (c) => c.toLowerCase())}, and ${l.y.high.replace(/^./, (c) => c.toLowerCase())}?`;
}

/** Customer and problem as the report shows them, with who set them. */
export function basics(s: Sprint) {
  const g = gorilla(s);
  return {
    customer: firstPick(s, "customer"),
    problem: firstPick(s, "problem"),
    capability: advantage(s, "capability"),
    insight: advantage(s, "insight"),
    motivation: advantage(s, "motivation"),
    gorilla: g,
    alternatives: competitors(s).filter((c) => c.id !== g?.id),
  };
}

/** The hypothesis sentence, cleaned for print (no placeholder brackets when parts are missing). */
export function hypothesisSentence(s: Sprint): { sentence: string; complete: boolean } {
  const h = assembleHypothesis(s);
  return { sentence: h.sentence, complete: h.missing.length === 0 };
}

/** Where the top bet falls short, by lens name. */
export const betMisses = (s: Sprint) => missedLenses(s);

/** The Decider's decision points behind each report page. */
export const PAGE_DECISIONS: Partial<Record<ReportPageKey, DecisionKey[]>> = {
  basics: ["customer", "problem", "advantages", "competitors"],
  classic: ["differentiators"],
  custom: ["differentiators"],
  chart: ["differentiators"],
  principles: ["principles"],
  approaches: ["options"],
  lenses: ["criteria"],
  wins: ["options"],
  decide: ["bet"],
  hypothesis: ["customer", "problem", "options", "bet", "differentiators"],
};

/** "Decided by Nick" only where the real Decider made every call behind the page. */
export function pageStatus(s: Sprint, key: ReportPageKey) {
  const keys = PAGE_DECISIONS[key];
  return keys ? statusLine(s, keys) : undefined;
}

/** Page 1's line: how many calls the Decider made, how many are drafted for them, how many are open. */
export function overallStatus(s: Sprint): string {
  const name = deciderName(s);
  const all = DECISIONS.map((d) => d.key);
  const n = all.length;
  const done = all.filter((k) => decisionState(s, [k]) === "decided").length;
  const drafted = all.filter((k) => decisionState(s, [k]) === "drafted").length;
  const open = n - done - drafted;
  if (done === n) return stateText(s, "decided");
  if (!done && !drafted) return stateText(s, "proposed");
  const parts: string[] = [];
  if (done) parts.push(`${done} of ${n} calls decided by ${name}`);
  if (drafted) parts.push(`${drafted}${done ? "" : ` of ${n}`} ${done ? "" : "calls "}drafted, ${name} to confirm`);
  if (open) parts.push(deciderAtScreen(s) ? `${open} still open` : `${open} proposed, waiting for ${name}`);
  return parts.join("; ");
}

/** Workarounds and "do nothing" on the competition board, kept or not, for the Basics page. */
export function alsoConsidered(s: Sprint): Note[] {
  const kept = new Set(s.boards.competition.picked);
  return s.boards.competition.notes.filter((n) => !kept.has(n.id) && (n.tag === "nothing" || n.tag === "substitute"));
}

/** How far a dot is from changing sides: points inside the top right, or points still needed to get in. */
export interface CloseCall { name: string; chart: string; inside: boolean; by: number }

/**
 * The placements a small nudge would flip, closest first. The dots are placed by hand,
 * so the wins count should be read with these in view.
 */
export function closeCalls(s: Sprint, margin = 5): CloseCall[] {
  const out: CloseCall[] = [];
  for (const l of lensCharts(s))
    for (const o of approaches(s)) {
      const p = l.positions[o.id];
      if (!p) continue;
      const inside = p.x > 50 && p.y > 50;
      const by = inside ? Math.min(p.x, p.y) - 50 : Math.max(50 - p.x, 50 - p.y);
      if (by <= margin) out.push({ name: approachName(o.text), chart: l.name, inside, by });
    }
  return out.sort((a, b) => a.by - b.by);
}

/** One line per drafted call, saying what was drafted, for the page the Decider confirms. */
export function draftedCalls(s: Sprint): Array<{ key: DecisionKey; title: string; answer: string }> {
  const quote = (ids: string[]) => ids.map((id) => right(scaleById(s, id))).filter(Boolean).map((x) => `“${x}”`).join(" and ");
  const named = (id?: string | null) => {
    const o = id ? s.boards.options.notes.find((n) => n.id === id) : undefined;
    return o ? `${approachLetter(s, o.id)} (${approachName(o.text)})` : "not picked";
  };
  const answer = (key: DecisionKey): string => {
    switch (key) {
      case "customer": return firstPick(s, "customer");
      case "problem": return firstPick(s, "problem");
      case "advantages": return "One capability, one insight and one motivation, as written on the Basics page";
      case "competitors": {
        const g = gorilla(s);
        const rest = competitors(s).filter((c) => c.id !== g?.id).map((c) => c.text);
        return `${g ? `${g.text} is the one to beat` : "No one to beat picked"}${rest.length ? `; also on the list: ${rest.join(", ")}` : ""}`;
      }
      case "differentiators": return `${quote(s.axes.filter(Boolean) as string[])} as the two scales of our chart`;
      case "principles": return decidedLine(s, "principles").replace(/[.]$/, "");
      case "options": {
        const kept = approaches(s);
        const dropped = s.boards.options.notes.filter((n) => n.text.trim() && !kept.some((k) => k.id === n.id));
        return `${kept.length} approaches to compare (${kept.map((o) => approachLetter(s, o.id)).join(", ")})${dropped.length ? `; dropped: ${dropped.map((o) => `${approachLetter(s, o.id)} (${approachName(o.text)})`).join(", ")}` : ""}`;
      }
      case "criteria": return (s.pickedCriteria ?? []).map((c, i) => (i ? c.replace(/^./, (x) => x.toLowerCase()) : c)).join(", and ");
      case "bet": return `Top bet ${named(s.topBet)}, backup ${named(s.backup)}`;
    }
  };
  return DECISIONS.filter((d) => decisionState(s, [d.key]) === "drafted").map((d) => ({ key: d.key, title: d.title, answer: answer(d.key) }));
}
