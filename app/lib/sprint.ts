import { isLocked, lockedText } from "./locked";
import { CLASSIC_SCALES, DEFAULT_LENSES, OPTION_COLORS, optionLetter } from "./method";
import { STEPS, STEPS_VERSION } from "./steps";
import type { Board, BoardKey, Note, Sprint } from "./types";

export const uid = (p = "id") => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;

const emptyBoard = (): Board => ({ notes: [], picked: [], pushback: [] });

export function newSprint(name = "Untitled sprint"): Sprint {
  const now = new Date().toISOString();
  const status: Sprint["status"] = {};
  for (const s of STEPS) status[s.n] = "todo";
  status[0] = "active";
  return {
    id: uid("sprint"),
    name,
    createdAt: now,
    updatedAt: now,
    setup: { project: name, decider: "", team: "", mode: "solo", format: "two-day", context: "" },
    participants: [],
    current: 0,
    status,
    timers: {},
    boards: {
      customer: emptyBoard(),
      problem: emptyBoard(),
      advantages: emptyBoard(),
      competition: emptyBoard(),
      principles: emptyBoard(),
      options: emptyBoard(),
    },
    scales: CLASSIC_SCALES.map((s) => ({ ...s, custom: false, scores: { us: 50 } })),
    scaleVotes: [],
    axes: [null, null],
    summaries: {},
    criteria: [],
    pickedCriteria: [],
    lenses: DEFAULT_LENSES.map((l) => ({ ...l, positions: {} })),
    diffLensPositions: {},
    topBet: null,
    backup: null,
    decisionNote: "",
    hypothesis: { overrides: {}, scorecard: {} },
    loops: "",
    strengths: {},
    decided: {},
    stepsVersion: STEPS_VERSION,
  };
}

/**
 * Saves from before Strengths became step 15 number the later steps one lower. Shift their
 * status, timers and current step up by one so they land on the same steps.
 */
export function migrateSteps(s: Sprint): Sprint {
  if ((s.stepsVersion ?? 1) >= STEPS_VERSION) return s;
  const shift = <T,>(rec: Record<number, T> | undefined, fill?: T): Record<number, T> => {
    const out: Record<number, T> = {};
    for (const [k, v] of Object.entries(rec ?? {})) out[Number(k) >= 15 ? Number(k) + 1 : Number(k)] = v;
    if (fill !== undefined && out[15] === undefined) out[15] = fill;
    return out;
  };
  return {
    ...s,
    status: shift(s.status, "todo" as const),
    timers: shift(s.timers),
    current: s.current >= 15 ? s.current + 1 : s.current,
    stepsVersion: STEPS_VERSION,
  };
}

// ---------- selectors ----------

export function pickedNotes(s: Sprint, key: BoardKey): Note[] {
  const b = s.boards[key];
  return b.picked.map((id) => b.notes.find((n) => n.id === id)).filter((n): n is Note => !!n);
}

/** The Decider's pick for a board. Locked Decider input wins over any note. */
export function firstPick(s: Sprint, key: BoardKey): string {
  if (isLocked(s, key)) return lockedText(s, key);
  return pickedNotes(s, key)[0]?.text.trim() ?? "";
}

export function advantage(s: Sprint, tag: "capability" | "insight" | "motivation"): string {
  return pickedNotes(s, "advantages").find((n) => n.tag === tag)?.text ?? "";
}

/** Picked competitors, gorilla first. */
export function competitors(s: Sprint): Note[] {
  const list = pickedNotes(s, "competition");
  const g = s.boards.competition.gorillaId;
  return [...list.filter((n) => n.id === g), ...list.filter((n) => n.id !== g)];
}

export function gorilla(s: Sprint): Note | undefined {
  const g = s.boards.competition.gorillaId;
  return pickedNotes(s, "competition").find((n) => n.id === g);
}

/** Options kept by the Decider (3 to 7 approaches). */
export function approaches(s: Sprint): Note[] {
  return pickedNotes(s, "options");
}

/**
 * The letter an approach keeps on every chart. Once letters are handed out (the first part of
 * the Strengths step) it is stored on the note; before that it follows the approach's place on
 * the options board, so dropping one approach never re-letters the others.
 */
export function approachLetter(s: Sprint, id: string): string {
  const notes = s.boards.options.notes;
  const n = notes.find((x) => x.id === id);
  if (n?.letter) return n.letter;
  const i = notes.findIndex((x) => x.id === id);
  return i >= 0 ? optionLetter(i) : "?";
}

/** The colour that goes with an approach's letter. */
export function approachColor(s: Sprint, id: string): string {
  const l = approachLetter(s, id);
  const i = Math.max(0, l.charCodeAt(0) - 65);
  return OPTION_COLORS[i % OPTION_COLORS.length];
}

/** Store a letter on every kept approach that has none, keeping letters unique. */
export function assignLetters(s: Sprint): boolean {
  const used = new Set(s.boards.options.notes.map((n) => n.letter).filter(Boolean));
  let changed = false;
  for (const o of approaches(s)) {
    if (o.letter) continue;
    let l = approachLetter(s, o.id);
    for (let i = 0; used.has(l) && i < 26; i++) l = optionLetter(i);
    o.letter = l;
    used.add(l);
    changed = true;
  }
  return changed;
}

export function scaleById(s: Sprint, id: string | null) {
  return id ? s.scales.find((x) => x.id === id) : undefined;
}

export function noteText(s: Sprint, key: BoardKey, id: string | null): string {
  if (!id) return "";
  return s.boards[key].notes.find((n) => n.id === id)?.text ?? "";
}

/** How many lenses put each approach in the top-right quadrant. */
export function lensWins(s: Sprint): Record<string, number> {
  const wins: Record<string, number> = {};
  const opts = approaches(s);
  for (const o of opts) wins[o.id] = 0;
  const all = [...s.lenses.map((l) => l.positions), s.diffLensPositions];
  for (const pos of all) {
    for (const o of opts) {
      const p = pos[o.id];
      if (p && p.x > 50 && p.y > 50) wins[o.id] += 1;
    }
  }
  return wins;
}

/** Compact text summary of earlier decisions, sent to the coach as context. */
export function decisionsDigest(s: Sprint): string {
  const lines: string[] = [];
  const add = (k: string, v: string) => v && lines.push(`${k}: ${v}`);
  add("Project", s.setup.project);
  add("Context", s.setup.context);
  const lock = " (set by the Decider: use exactly as written, never narrow it to a segment)";
  add(`Customer${isLocked(s, "customer") ? lock : ""}`, firstPick(s, "customer"));
  add(`Problem${isLocked(s, "problem") ? lock : ""}`, firstPick(s, "problem"));
  add("Capability", advantage(s, "capability"));
  add("Insight", advantage(s, "insight"));
  add("Motivation", advantage(s, "motivation"));
  const comps = competitors(s).map((c) => c.text);
  add("Competitors", comps.join("; "));
  add("Gorilla", gorilla(s)?.text ?? "");
  const [x, y] = s.axes.map((id) => scaleById(s, id));
  if (x && y) add("Differentiators", `${x.right}, ${y.right}`);
  add("Principles", pickedNotes(s, "principles").map((n) => n.text).join("; "));
  add("Approaches", approaches(s).map((n) => n.text).join("; "));
  add("Top bet", noteText(s, "options", s.topBet));
  return lines.join("\n");
}
