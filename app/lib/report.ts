// The sprint report: one page per exercise, in sprint order, each opening with one line on what
// the exercise is and one line on what was decided. Page 1 is for someone who wasn't in the
// room: four plain lines and dated next steps, no method words. Everything here is pure so the
// report view and the tests read the same data.

import { assembleHypothesis } from "./hypothesis";
import { deciderName, firstSentence } from "./locked";
import { SCORECARD } from "./method";
import { advantage, approachLetter, approaches, competitors, firstPick, gorilla, lensWins, noteText, pickedNotes, scaleById } from "./sprint";
import { plainLines, sprintTerms } from "./summary";
import { riskiestAssumption, weakestParts } from "./testplan";
import { missedLenses, toBullets } from "./verdict";
import { chartFlags, diffPoints } from "./chart";
import { DECISIONS, decisionState, stateText, statusLine, isDrafted } from "./decider";
import type { DecisionKey, Lens, Note, Scale, Sprint } from "./types";

const clean = (t: string) => t.replace(/\s+/g, " ").trim();
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);
/** Lower-case the first letter unless the first word looks like a name ("Google Maps", "GeoTok"). */
const lowerStart = (t: string) => (/^(?:[A-Z][a-z]+\s+[A-Z]|[A-Z]{2}|[A-Z][a-z]*[A-Z])/.test(t) ? t : t.replace(/^./, (c) => c.toLowerCase()));
const endDot = (t: string) => (t && !/[.!?…]$/.test(t) ? `${t}.` : t);

/**
 * An approach's name for charts and lists: the part before the colon ("The Closish map: every…"
 * → "The Closish map"). Never clipped; a name with no short head stays whole and wraps.
 */
export function approachName(text: string): string {
  const t = clean(text);
  const head = t.split(/:\s| — /)[0];
  return head.split(" ").length <= 8 ? head.replace(/[.]$/, "") : t;
}

/** What follows the name: "The Closish map: every nearby place…" → "Every nearby place…". */
export function approachRest(text: string): string {
  const t = clean(text);
  const name = approachName(t);
  const rest = t.slice(name.length).replace(/^[:\s—-]+/, "");
  return rest ? endDot(rest[0].toUpperCase() + rest.slice(1)) : endDot(t);
}

/** "a", "a and b", "a, b and c" */
export const listJoin = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

// ---------- page 1: plain words only ----------

/**
 * Swap method words for plain ones, for the page a newcomer reads. Names of approaches stay as
 * they are; anything the swaps can't fix is caught by `pageOneProblems`.
 */
export function plainify(s: Sprint, text: string): string {
  const bet = approachName(noteText(s, "options", s.topBet)) || "the first idea";
  const backup = approachName(noteText(s, "options", s.backup)) || "the second idea";
  return clean(text)
    .replace(/\bthe top[- ]bet\b/gi, bet)
    .replace(/\btop[- ]bet\b/gi, bet)
    .replace(/\bthe backup\b/gi, backup)
    .replace(/\bbackup\b/gi, backup)
    .replace(/\b(the )?2\s*x\s*2( chart)?\b/gi, "how we stand apart")
    .replace(/\b(the )?(founding )?hypothesis\b/gi, "our main assumption")
    .replace(/\bthe gorilla\b/gi, gorilla(s)?.text ?? "the biggest rival")
    .replace(/\bdifferentiators?\b/gi, "what makes us different")
    .replace(/\bthe decider\b/gi, deciderName(s));
}

export interface PlainVerdictLine {
  key: "build" | "why" | "risk" | "fallback";
  label: string;
  text: string;
}

/** The verdict in four plain lines: what we build, why, the risk, and what we do if it fails. */
export function plainVerdict(s: Sprint): PlainVerdictLine[] {
  const plain = Object.fromEntries(plainLines(s).map((l) => [l.key, l.text]));
  const build = plain.build || noteText(s, "options", s.topBet);
  const note = firstSentence(s.decisionNote ?? "");
  const problem = firstSentence(firstPick(s, "problem")).replace(/[.!?]$/, "");
  const why = s.verdict?.why || plain.why || (note && !sprintTerms(note).length ? note : "") || (problem ? `It answers the problem: ${lowerStart(problem)}` : "");
  const written = clean(s.verdict?.weak ?? "");
  const risk = written && !sprintTerms(written).length
    ? written
    : s.topBet ? `Not proven yet: ${riskiestAssumption(s, weakestParts(s)[0]).replace(/^./, (c) => c.toLowerCase())}` : "";
  const backupText = noteText(s, "options", s.backup);
  const fallback = backupText ? `We switch to ${/^[^:]{1,40}:/.test(backupText) ? backupText : lowerStart(backupText)}` : "";
  const lines: PlainVerdictLine[] = [
    { key: "build", label: "The bet", text: endDot(firstSentence(build)) },
    { key: "why", label: "Why", text: endDot(firstSentence(why)) },
    { key: "risk", label: "The risk", text: endDot(firstSentence(risk)) },
    { key: "fallback", label: "If it doesn't work", text: endDot(fallback) },
  ];
  return lines.map((l) => ({ ...l, text: plainify(s, l.text) })).filter((l) => l.text);
}

export interface NextStep {
  what: string;
  detail?: string;
  owner: string;
  /** Workdays after the sprint, 1-based. `to` is set for a span. */
  from: number;
  to?: number;
  date: string;
}

export interface ScheduleItem {
  from: number;
  to?: number;
  text: string;
  /** Calendar dates, when the plan names them ("Dec 16 to 18"). */
  on?: { from: Date; to?: Date };
  /** An owner named in the plan ("… (Lin)"). */
  owner?: string;
}

const MONTH_RE = "(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*";

/** "Dec 16 to 18: Build it (Lin). Dec 22: Decide (Ada)." → dated items with owners. */
export function parseDatedSchedule(text: string, start: Date): ScheduleItem[] {
  const parts = clean(text).split(/(?<=[.;])\s+(?=[A-Z][a-z]{2,8}\s+\d)/);
  const re = new RegExp(`^${MONTH_RE}\\s+(\\d{1,2})(?:\\s*(?:to|–|—|-)\\s*(?:${MONTH_RE}\\s+)?(\\d{1,2}))?\\s*[:,.–—-]?\\s*(.+?)[.;]?$`, "i");
  const out: ScheduleItem[] = [];
  for (const part of parts) {
    const m = part.match(re);
    if (!m) continue;
    const month = MONTHS.findIndex((x) => x.toLowerCase() === m[1].slice(0, 3).toLowerCase());
    const month2 = m[3] ? MONTHS.findIndex((x) => x.toLowerCase() === m[3].slice(0, 3).toLowerCase()) : month;
    const year = (mo: number) => start.getUTCFullYear() + (mo < start.getUTCMonth() ? 1 : 0);
    const from = new Date(Date.UTC(year(month), month, Number(m[2])));
    const to = m[4] ? new Date(Date.UTC(year(month2), month2, Number(m[4]))) : undefined;
    let body = m[5].trim();
    const own = body.match(/^(.*?)\s*\(([^()]{2,40})\)$/);
    if (own) body = own[1];
    const days = (d: Date) => Math.max(1, Math.round((d.getTime() - Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate())) / 86400000));
    out.push({ from: days(from), to: to ? days(to) : undefined, text: cap(body), on: { from, to }, owner: own?.[2].trim() });
  }
  return out;
}

/** "Day 1 recruit… Days 2 to 4 run… Day 5: decide." → dated items. Text without day numbers gives nothing. */
export function parseSchedule(text: string): ScheduleItem[] {
  const parts = clean(text).split(/(?<=[.;])\s+(?=Days?\s+\d)/i);
  const out: ScheduleItem[] = [];
  for (const part of parts) {
    const m = part.match(/^Days?\s+(\d+)(?:\s*(?:to|–|—|-|and|&)\s*(\d+))?\s*[:,.–—-]?\s*(.+?)[.;]?$/i);
    if (!m) continue;
    const from = Number(m[1]);
    const to = m[2] ? Number(m[2]) : undefined;
    out.push({ from, to: to && to !== from ? to : undefined, text: cap(m[3].trim()) });
  }
  return out;
}

/** The date `n` workdays after `start` (Monday to Friday), in UTC. */
export function addWorkdays(start: Date, n: number): Date {
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return d;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const dayLabel = (d: Date) => `${DAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;

function dateRange(start: Date, from: number, to?: number): string {
  const a = addWorkdays(start, from);
  if (!to) return dayLabel(a);
  return `${dayLabel(a)} – ${dayLabel(addWorkdays(start, to))}`;
}

/** Who runs the test: the named test lead, else the facilitator, else the Decider (solo runs). */
export function testOwner(s: Sprint): string {
  return s.setup.testLead?.trim() || s.participants.find((p) => p.role === "facilitator")?.name || deciderName(s);
}

/** "Nick + Nemanja"; one name when both are the same person. */
export function jointOwner(s: Sprint): string {
  const names = [deciderName(s), testOwner(s)];
  return names[0] === names[1] ? names[0] : names.join(" + ");
}

/** What kind of step it is decides who owns it. */
export function stepKind(text: string): "decide" | "run" | "shared" {
  if (/\b(decide|score|review)\b/i.test(text)) return "decide";
  if (/\b(run|hold|do)\b.*\bsessions?\b|\binterviews?\b/i.test(text)) return "run";
  return "shared";
}

const sentences = (t: string) => clean(t).split(/(?<=[.!?])\s+/).filter(Boolean);

/**
 * A step may carry its reason ("…, since the 71% open rate…"). A figure in that reason must be
 * explained from where the sprint got it: the reason is swapped for the setup sentence that holds
 * the same figures. A figure we can't trace is dropped with its reason, never shown bare.
 */
export function explainFigures(s: Sprint, text: string): { text: string; why?: string } {
  const m = clean(text).match(/^(.*?),\s+(?:since|because)\s+(.+)$/i);
  if (!m) return { text };
  const figures = m[2].match(/\d+(?:[.,]\d+)?%/g);
  if (!figures) return { text };
  const source = sentences(s.setup.context).find((x) => figures.every((f) => x.includes(f)));
  return {
    text: endDot(m[1]),
    why: source ? `Why, from the app today: ${lowerStart(source.replace(/\s+yet(?=[.!?]$)/, ""))}` : undefined,
  };
}

/** The step's sentence for "Pass: …" / "Fail: …" in the after-the-test text. */
function outcome(text: string, word: "pass" | "mixed" | "fail"): string {
  const m = clean(text).match(new RegExp(`\\b${word}:\\s*([^]*?)(?=\\s+(?:pass|mixed|fail):|$)`, "i"));
  return m ? firstSentence(m[1].trim()) : "";
}

const BUILT_IN_SCHEDULE: ScheduleItem[] = [
  { from: 1, to: 2, text: "Build the test version" },
  { from: 3, text: "Find and book five people" },
  { from: 4, text: "Run the sessions" },
  { from: 5, text: "Score the results and decide" },
];

/**
 * Three to five concrete steps, each with an owner and a date, taken from the first test plan:
 * the schedule's days become dates counted in workdays from the sprint, and the last step is
 * what happens after the test.
 */
export function nextSteps(s: Sprint, start = new Date(s.updatedAt)): NextStep[] {
  const tp = s.testPlan;
  if (!tp) return [];
  const owners = { decide: deciderName(s), run: testOwner(s), shared: jointOwner(s) };
  const dated = parseDatedSchedule(tp.schedule, start);
  const parsed = dated.length >= 2 ? dated : parseSchedule(tp.schedule);
  const items = (parsed.length >= 2 ? parsed : BUILT_IN_SCHEDULE).slice(0, 4);
  const pass = clean(plainLines(s).find((l) => l.key === "pass")?.text ?? outcome(tp.signal, "pass"));
  const steps: NextStep[] = items.map((it) => {
    const kind = stepKind(it.text);
    const decides = kind === "decide";
    let detail: string | undefined;
    if (decides && pass) detail = `It passes if ${pass.replace(/^./, (c) => c.toLowerCase())}`;
    else if (/\brecruit|book|find\b/i.test(it.text)) detail = `Who: ${lowerStart(firstSentence(tp.recruit))}`;
    else if (/\bsessions?\b/i.test(it.text)) detail = `Compared with: ${firstSentence(tp.versus)}`;
    else if (/\bbuild|prototype|fake\b/i.test(it.text)) detail = firstSentence(tp.experiment);
    return {
      what: endDot(it.text),
      detail: detail ? endDot(detail) : undefined,
      owner: it.owner ?? owners[kind],
      from: it.from,
      to: it.to,
      date: it.on ? (it.on.to ? `${dayLabel(it.on.from)} – ${dayLabel(it.on.to)}` : dayLabel(it.on.from)) : dateRange(start, it.from, it.to),
    };
  });
  const after = outcome(tp.next, "pass");
  if (after) {
    const lastDated = items.filter((i) => i.on).map((i) => (i.on!.to ?? i.on!.from).getTime());
    const last = Math.max(...items.map((i) => i.to ?? i.from));
    const fail = outcome(tp.next, "fail");
    const { text, why } = explainFigures(s, after);
    const detail = [why && endDot(why), fail && `If it fails: ${fail.replace(/^./, (c) => c.toLowerCase())}`].filter(Boolean).join(" ");
    steps.push({
      what: `If it passes: ${text.replace(/^./, (c) => c.toLowerCase())}`,
      detail: detail || undefined,
      owner: owners.shared,
      from: last + 1,
      date: `From ${dayLabel(lastDated.length ? addWorkdays(new Date(Math.max(...lastDated)), 1) : addWorkdays(start, last + 1))}`,
    });
  }
  return steps.slice(0, 5).map((st) => ({ ...st, what: plainify(s, st.what), detail: st.detail && plainify(s, st.detail) }));
}

/** Method words left on page 1, for the test and for a warning in the view. */
export function pageOneProblems(s: Sprint): string[] {
  const texts = [...plainVerdict(s).map((l) => l.text), ...nextSteps(s).flatMap((n) => [n.what, n.detail ?? ""])];
  return texts.flatMap((t) => sprintTerms(t).map((term) => `${term}: ${t}`));
}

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
  | "hypothesis"
  | "test"
  | "rounds";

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
  hypothesis: { title: "Founding Hypothesis", what: "Everything we decided, in one sentence we can prove wrong. Customers fill in the scorecard, not us." },
  test: { title: "Test round 1", what: "The smallest, fastest test of the part we are least sure about. It shows the pitch before anything is built." },
  rounds: { title: "Test rounds", what: "What customers did in each round, and the scorecard they filled in for us." },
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

/** Every lens in sprint order, with the day 1 chart last (it counts as a lens). */
export function lensCharts(s: Sprint): LensChart[] {
  const out: LensChart[] = s.lenses.map((l) => ({ id: l.id, name: l.name, rival: l.rival, x: l.x, y: l.y, positions: l.positions, custom: !l.builtin, day1: false, placedBy: l.placedBy?.trim() || undefined }));
  const x = scaleById(s, s.axes[0]);
  const y = scaleById(s, s.axes[1]);
  if (x && y && Object.keys(s.diffLensPositions).length)
    out.push({
      id: "day1",
      name: "Day 1 chart",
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
      const rounds = s.tests ?? [];
      if (rounds.some((r) => Object.keys(r.scorecard).length)) {
        const last = [...rounds].reverse().find((r) => Object.keys(r.scorecard).length)!;
        const click = last.scorecard.click;
        return `After round ${last.n}: ${click === "yes" ? "it clicks" : click === "maybe" ? "it may click" : "it doesn't click yet"}.`;
      }
      const card = s.hypothesis.scorecard;
      const unsure = SCORECARD.filter((q) => card[q.id] === "not-yet").map((q) => q.q.replace(/\?$/, "").toLowerCase());
      return unsure.length
        ? `Untested. Our guess: least sure about ${listJoin(unsure)}, so that is what round 1 checks.`
        : "Untested. Customers answer the scorecard in the test rounds.";
    }
    case "test": {
      const tp = s.testPlan;
      if (!tp) return "No test planned yet.";
      const pass = plainLines(s).find((l) => l.key === "pass")?.text || outcome(tp.signal, "pass") || firstSentence(tp.signal);
      return `It passes if ${lowerStart(pass)}`;
    }
    case "rounds": {
      const rounds = s.tests ?? [];
      return rounds.length ? `${rounds.length} round${rounds.length === 1 ? "" : "s"} so far.` : "No rounds yet.";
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

/** "1. Ask… 2. Task A… Time it. 3. …" → one item per numbered step; sentences inside a step stay together. */
export function numberedSteps(text: string): string[] {
  const t = clean(text);
  if (!/(^|\s)1\.\s/.test(t)) return t ? [t] : [];
  return t.split(/(?:^|\s+)\d+\.\s+/).map((x) => x.trim()).filter(Boolean);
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
  test: ["bet"],
  rounds: ["bet"],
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
  if (open) parts.push(`${open} proposed, waiting for ${name}`);
  return parts.join("; ");
}

/** Owner for a next step: what was typed in the report, else the role-based default. */
export function ownerFor(s: Sprint, index: number, fallback: string): string {
  return s.stepOwners?.[index]?.trim() || fallback;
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
