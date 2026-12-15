// Core data model for one Foundation Sprint. Everything is plain JSON so it can live
// in localStorage now and move to Supabase later without reshaping.

export type StepStatus = "todo" | "active" | "done" | "skipped";

/** Which part of the sprint to run: all of it, or only the Differentiation or Approach steps. */
export type SprintPart = "all" | "differentiation" | "approach";
export type SprintMode = "solo" | "team";

/** Team mode: up to 5 people, exactly one Decider, at most one Facilitator. */
export type Role = "decider" | "facilitator" | "member";
export interface Participant {
  id: string;
  name: string;
  role: Role;
}

/** Team Note-and-Vote: write alone, then reveal and vote silently, then the Decider picks. */
export type BoardPhase = "write" | "vote" | "decide";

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
/**
 * Day 2 option types. Options are different paths for the whole project: another form of the
 * solution, another customer to start with, what we'd do if plan A fails, how a new rival would
 * attack, or a known path. "feature" marks an option that is really a feature of today's product.
 */
export type OptionTag = "form" | "customer" | "plan-b" | "new-competitor" | "known" | "feature";
export type NoteTag = AdvantageTag | CompetitorTag | PrincipleTag | OptionTag;

export interface Note {
  id: string;
  text: string;
  /** "me" = written by the user; "rival" = the agent's team of rivals; "research" = found on the web */
  source: "me" | "rival" | "research";
  /** Research notes: where the facts came from. */
  links?: Source[];
  rival?: string;
  why?: string;
  tag?: NoteTag;
  /** Total votes. In team mode this is the sum of `voters`. */
  votes: number;
  /** Team mode: who wrote it. Never shown in the UI; used to hide notes until the reveal. */
  authorId?: string;
  /** Team mode: participant id -> dots that person put on this note. */
  voters?: Record<string, number>;
  /** Why this note was left out, shown on the report next to a dropped approach. */
  dropReason?: string;
  /** Approaches only: the letter it keeps on every chart once letters are handed out. */
  letter?: string;
}

// ---------- Web research ----------

export interface Source {
  title: string;
  url: string;
}

/** Ahrefs numbers for a competitor's site (organic search only). */
export interface SiteStats {
  domain: string;
  orgTraffic?: number;
  orgKeywords?: number;
  domainRating?: number;
  error?: string;
}

export interface KeywordStat {
  keyword: string;
  country: string;
  volume?: number;
  difficulty?: number;
  /** USD cents */
  cpc?: number;
  trafficPotential?: number;
}

export type CompetitorKind = "direct" | "substitute" | "nothing";

export interface CompetitorFinding {
  name: string;
  kind: CompetitorKind;
  /** What it is and how the customer uses it today, one sentence. */
  what: string;
  /** Where it's strong or weak for this customer, one sentence. */
  angle: string;
  domain?: string;
  /** Indexes into the result's sources. */
  sources: number[];
  stats?: SiteStats;
}

/** Evidence for one approach, organised by the four Magic Lenses. */
export interface ApproachEvidence {
  optionId: string;
  customer: string;
  pragmatic: string;
  growth: string;
  money: string;
  /** Things that already exist and look like this approach. */
  lookalikes: string[];
  keywords: KeywordStat[];
  sources: number[];
}

export interface ResearchResult {
  kind: "competition" | "approaches";
  at: string;
  model: string;
  summary: string;
  sources: Source[];
  competitors?: CompetitorFinding[];
  approaches?: ApproachEvidence[];
  /** Whether Ahrefs numbers were fetched. */
  ahrefs: boolean;
  notes: string[];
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
  /** Team mode only. Missing means "write". */
  phase?: BoardPhase;
  /** When the Decider called a short debate (ms since epoch). */
  debateAt?: number;
  /** When the group started rewording the picks together (ms). Capped at 5 minutes. */
  rewordAt?: number;
}

export interface Scale {
  id: string;
  left: string;
  right: string;
  custom: boolean;
  /** entity id ("us" or a competitor note id) -> 0..100 */
  scores: Record<string, number>;
  /** Team mode: participant id -> that person's scores. `scores` holds the median. */
  byPerson?: Record<string, Record<string, number>>;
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
  /** option note id -> the strength label or research the placement rests on. */
  cites?: Record<string, string>;
  /** Who placed the approaches on this chart: the team's own expert, the Decider, or a suggestion. */
  placedBy?: string;
}

export interface ApproachSummary {
  why: string;
  how: string;
  /** Three storyboard panels: where the customer is, what they see, what they do. */
  story?: [string, string, string];
  /** An uploaded doodle (data URL) shown instead of the generated storyboard. */
  doodle?: string;
}

/** A positive label on an approach ("cheap to build"), voted on before the lenses. */
export interface Strength {
  id: string;
  text: string;
  votes: number;
  /** Kept by the Decider. When none are kept, the top-voted labels show. */
  picked?: boolean;
  source?: "me" | "rival" | "research";
}

/** Every point the Decider owns. The packet asks about each one. */
export type DecisionKey =
  | "customer"
  | "problem"
  | "advantages"
  | "competitors"
  | "differentiators"
  | "principles"
  | "options"
  | "criteria"
  | "bet";

export interface DecisionMark {
  by: string;
  at: string;
}

/** What the Decider sends back from the review packet. Ids point at proposals; own = their own words. */
export interface DeciderPick {
  ids: string[];
  own?: string[];
  /** competitors: the one to beat (a note id, or "own:<n>" for their own entry). */
  gorilla?: string;
  /** bet: ids[0] is the top bet, backup the fallback. */
  backup?: string;
  note?: string;
}

export interface DeciderPicks {
  kind: "click-decider-picks";
  version: 1;
  sprintId: string;
  decider: string;
  at: string;
  picks: Partial<Record<DecisionKey, DeciderPick>>;
}

export type ScoreAnswer = "yes" | "maybe" | "not-yet";

export type LockedField = "customer" | "problem";

export type HypothesisSlot = "customer" | "problem" | "approach" | "competitors" | "differentiation";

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
    /** Run only part of the sprint. Missing means the whole sprint. */
    part?: SprintPart;
    context: string;
    /**
     * Customer and problem as the Decider stated them before the sprint. When set they are
     * locked: kept word for word (light grammar only), never replaced by a rival or a model
     * rewrite, and every later step builds on them.
     */
    locked?: Partial<Record<LockedField, string>>;
    /** Older saves only: who made the picks when the Decider wasn't in the room. No longer set by the app. */
    standIn?: string;
    /** Where the Decider replies besides the PDF, e.g. a chat tool. */
    replyChannel?: string;
    /** When the Decider is asked to answer by, as it should read on the confirm page ("Thu Dec 17"). */
    replyBy?: string;
  };
  /** Team mode roster. Empty in solo mode. */
  participants: Participant[];
  current: number;
  status: Record<number, StepStatus>;
  boards: Record<BoardKey, Board>;
  scales: Scale[];
  /** Scale ids voted into the top 6 (solo). */
  scaleVotes: string[];
  /** Team mode: participant id -> that person's top 6 scale ids. */
  scaleVotesBy?: Record<string, string[]>;
  /** Strength labels per approach id (step 15). */
  strengths?: Record<string, Strength[]>;
  /** Decision points answered by someone else for the Decider to confirm. Shown as "Drafted, <Decider> to confirm". */
  drafted?: Partial<Record<DecisionKey, DecisionMark>>;
  /** Short list of what the Decider still has to confirm, shown as the report's last page. */
  toConfirm?: string[];
  /** Decision points the real Decider picked (from the review packet or live). Locked once set. */
  decided?: Partial<Record<DecisionKey, DecisionMark>>;
  /** A question for the Decider on a decision point, shown in the review packet. */
  reviewQuestions?: Partial<Record<DecisionKey, string[]>>;
  /** Picks the Decider has tapped in the review packet but not sent back yet. */
  reviewDraft?: Partial<Record<DecisionKey, DeciderPick>>;
  /** The Decider allowed a 4th principle. */
  allowFourthPrinciple?: boolean;
  /** Step numbering version: 2 added Strengths as step 15; 3 ended the sprint at the hypothesis. */
  stepsVersion?: number;
  /** Votes on lens criteria (criterion text -> dots). */
  criteriaVotes?: Record<string, number>;
  /** [x scale id, y scale id] */
  axes: [string | null, string | null];
  summaries: Record<string, ApproachSummary>;
  criteria: string[];
  /** Criteria the Decider picked for custom lenses. */
  pickedCriteria: string[];
  lenses: Lens[];
  /** Positions of approaches on the differentiation 2x2, used as a lens. */
  diffLensPositions: Record<string, { x: number; y: number }>;
  topBet: string | null;
  backup: string | null;
  decisionNote: string;
  hypothesis: {
    overrides: Partial<Record<HypothesisSlot, string>>;
    /** The scorecard: the team's own answers at the end of the sprint. */
    scorecard: Record<string, ScoreAnswer>;
  };
  research?: Partial<Record<ResearchResult["kind"], ResearchResult>>;
}
