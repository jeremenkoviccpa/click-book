// Core data model for one Foundation Sprint. Everything is plain JSON so it can live
// in localStorage now and move to Supabase later without reshaping.

export type StepStatus = "todo" | "active" | "done" | "skipped";

export type SprintFormat = "two-day" | "one-day" | "differentiation" | "opportunity";
export type SprintMode = "solo" | "team";

/** Note-and-Vote boards. Advantages and competition use tags inside one board. */
export type BoardKey =
  | "customer"
  | "problem"
  | "advantages"
  | "competition"
  | "principles"
  | "options";

export type AdvantageTag = "capability" | "insight" | "motivation";
export type CompetitorTag = "direct" | "substitute" | "nothing";
export type PrincipleTag = "differentiate" | "safeguard";
export type NoteTag = AdvantageTag | CompetitorTag | PrincipleTag;

export interface Note {
  id: string;
  text: string;
  /** "me" = written by the user; "rival" = proposed by the agent's team of rivals */
  source: "me" | "rival";
  rival?: string;
  why?: string;
  tag?: NoteTag;
  votes: number;
}

export interface Pushback {
  noteId?: string;
  issue: string;
  suggestion: string;
}

export interface Board {
  notes: Note[];
  /** Note ids the Decider picked. */
  picked: string[];
  /** Competition only: the 800-pound gorilla (a picked note id). */
  gorillaId?: string;
  pushback: Pushback[];
  /** Where the last rivals came from, shown in the UI. */
  rivalSource?: "claude" | "built-in";
}

export interface Scale {
  id: string;
  left: string;
  right: string;
  custom: boolean;
  /** entity id ("us" or a competitor note id) -> 0..100 */
  scores: Record<string, number>;
}

export interface LensAxis {
  low: string;
  high: string;
}

export interface Lens {
  id: string;
  name: string;
  rival?: string;
  builtin: boolean;
  x: LensAxis;
  y: LensAxis;
  /** option note id -> position 0..100 on each axis */
  positions: Record<string, { x: number; y: number }>;
}

export interface ApproachSummary {
  why: string;
  how: string;
}

export type ScoreAnswer = "yes" | "maybe" | "not-yet";

export type HypothesisSlot = "customer" | "problem" | "approach" | "competitors" | "differentiation";

export interface TimerState {
  /** Extra minutes added on top of the suggested time. */
  extraMin: number;
  elapsedMs: number;
  runningSince?: number;
  hidden?: boolean;
}

export interface Sprint {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  setup: {
    project: string;
    decider: string;
    team: string;
    mode: SprintMode;
    format: SprintFormat;
    context: string;
  };
  current: number;
  status: Record<number, StepStatus>;
  timers: Record<number, TimerState>;
  boards: Record<BoardKey, Board>;
  scales: Scale[];
  /** Scale ids voted into the top 6. */
  scaleVotes: string[];
  /** [x scale id, y scale id] */
  axes: [string | null, string | null];
  summaries: Record<string, ApproachSummary>;
  criteria: string[];
  /** Criteria the Decider picked for custom lenses. */
  pickedCriteria: string[];
  lenses: Lens[];
  /** Positions of approaches on the day 1 2x2, used as a lens. */
  diffLensPositions: Record<string, { x: number; y: number }>;
  topBet: string | null;
  backup: string | null;
  decisionNote: string;
  hypothesis: {
    overrides: Partial<Record<HypothesisSlot, string>>;
    scorecard: Record<string, ScoreAnswer>;
  };
  loops: string;
}
