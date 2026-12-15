// The sprint as a timetable: which steps run on which day, at what time, and where the breaks
// fall. Days start at 10:00, breaks come every 60 to 90 minutes, and each day leaves room to
// run over. Setup happens before the sprint; test rounds happen after it.

import { liveSteps, STEPS, type StepDef } from "./steps";
import type { SprintFormat } from "./types";

export const DAY_START = 10 * 60;
/** Each day is blocked 10:00 to 16:00; the plan aims to finish by 15:30 so overruns fit. */
export const DAY_END = 16 * 60;
export const DAY_TARGET_END = 15 * 60 + 30;

export interface BreakDef {
  /** The step key the break follows. */
  after: string;
  minutes: number;
  label: string;
}

/** Breaks in a two-day sprint: mid-morning and lunch on each day. */
export const BREAKS: BreakDef[] = [
  { after: "basics", minutes: 30, label: "Break" },
  { after: "pick", minutes: 60, label: "Lunch" },
  { after: "summaries", minutes: 30, label: "Break" },
  { after: "lenses", minutes: 60, label: "Lunch" },
];

/** The one-day sprint squeezes both halves into a long day, so its breaks sit differently. */
const ONE_DAY_BREAKS: BreakDef[] = [
  { after: "pick", minutes: 30, label: "Break" },
  { after: "manifesto", minutes: 60, label: "Lunch" },
  { after: "lenses", minutes: 30, label: "Break" },
];

export const breaksFor = (format: SprintFormat): BreakDef[] => (format === "one-day" ? ONE_DAY_BREAKS : BREAKS);

/** In the full sprint, Day 1 ends with the Mini Manifesto. */
const DAY_ONE_LAST = "manifesto";

export type PlanItem =
  | { kind: "step"; step: StepDef; start: number; end: number }
  | { kind: "break"; brk: BreakDef; start: number; end: number };

export interface PlanDay {
  day: number;
  items: PlanItem[];
  start: number;
  end: number;
}

/** "10:00" from minutes after midnight. */
export const clock = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, "0")}`;

/** After a break the next block starts on the nearest quarter hour, the way people plan a day. */
const quarter = (min: number) => Math.round(min / 15) * 15;

/** Steps run inside the sprint days. Setup is before; test rounds are after. */
const inDay = (s: StepDef) => s.phase !== "after" && s.key !== "setup";

/** The timetable for a format: one or two days of steps and breaks. */
export function dayPlan(format: SprintFormat): PlanDay[] {
  const live = new Set(liveSteps(format));
  const steps = STEPS.filter((s) => live.has(s.n) && inDay(s));
  const twoDays = format === "two-day";
  const days: PlanDay[] = [];
  let cur: PlanDay = { day: 1, items: [], start: DAY_START, end: DAY_START };
  let t = DAY_START;
  for (const s of steps) {
    cur.items.push({ kind: "step", step: s, start: t, end: t + s.minutes });
    t += s.minutes;
    if (twoDays && s.key === DAY_ONE_LAST) {
      cur.end = t;
      days.push(cur);
      cur = { day: 2, items: [], start: DAY_START, end: DAY_START };
      t = DAY_START;
      continue;
    }
    const brk = breaksFor(format).find((b) => b.after === s.key);
    if (brk && s !== steps[steps.length - 1]) {
      const end = quarter(t + brk.minutes);
      cur.items.push({ kind: "break", brk, start: t, end });
      t = end;
    }
  }
  cur.end = t;
  if (cur.items.length) days.push(cur);
  return days;
}

/** Where a step sits in the plan: its day and start time. Undefined for steps outside the days. */
export function stepSlot(format: SprintFormat, n: number): { day: number; start: number; end: number } | undefined {
  for (const d of dayPlan(format)) {
    for (const it of d.items) if (it.kind === "step" && it.step.n === n) return { day: d.day, start: it.start, end: it.end };
  }
  return undefined;
}

/** The break that follows a step in this format, if any. */
export function breakAfter(format: SprintFormat, stepKey: string): BreakDef | undefined {
  for (const d of dayPlan(format)) {
    for (const it of d.items) if (it.kind === "break" && it.brk.after === stepKey) return it.brk;
  }
  return undefined;
}

/** Minutes of work and of breaks in a day. */
export function dayTotals(d: PlanDay): { work: number; breaks: number } {
  let work = 0;
  let breaks = 0;
  for (const it of d.items) {
    if (it.kind === "step") work += it.end - it.start;
    else breaks += it.end - it.start;
  }
  return { work, breaks };
}

/** Which part of a step is running, from the minutes spent so far. */
export function currentPart(step: StepDef, elapsedMin: number): { index: number; label: string; left: number } | undefined {
  if (!step.parts?.length) return undefined;
  let t = 0;
  for (let i = 0; i < step.parts.length; i++) {
    t += step.parts[i].minutes;
    if (elapsedMin < t || i === step.parts.length - 1) return { index: i, label: step.parts[i].label, left: t - elapsedMin };
  }
  return undefined;
}
