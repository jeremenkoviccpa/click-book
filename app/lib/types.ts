// Core data model for one Foundation Sprint. Everything is plain JSON so it can live
// in localStorage now and move to Supabase later without reshaping.

export type StepStatus = "todo" | "active" | "done" | "skipped";

export type SprintFormat = "two-day" | "one-day" | "differentiation" | "opportunity";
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

// ---------- First test ----------

export interface TestPlan {
  source: "claude" | "built-in" | "edited";
  /** The part of the hypothesis we're least sure about. */
  assumption: string;
  /** What we build or fake to test it. */
  experiment: string;
  /** What we put next to it so people compare, usually the gorilla. */
  versus: string;
  /** Who, how many and where we find them. */
  recruit: string;
  /** What we ask or watch for in each session. */
  script: string;
  /** What people have to do for us to call it a pass. */
  signal: string;
  /** When each part happens. */
  schedule: string;
  /** What we do after: pass, mixed, fail. */
  next: string;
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

/** The one-paragraph, no-jargon version of the sprint at the top of the print view. */
export interface PlainSummary {
  source: "claude" | "built-in" | "edited";
  /** What we'd build first, in plain words. */
  build: string;
  why: string;
  test: string;
  pass: string;
}

/** The six-line verdict that opens the one-pager. Empty lines fall back to the built-in ones. */
export interface VerdictSummary {
  source: "claude" | "built-in" | "edited";
  bet: string;
  backup: string;
  why: string;
  weak: string;
  test: string;
  pass: string;
}

// ---------- Test rounds (after the sprint) ----------

/** One person in a test round and what they did. */
export interface Interview {
  id: string;
  /** A label, not a full name: "Ops lead, 40-seat restaurant". */
  who: string;
  /** What they did with the prototype, in plain words. */
  did: string;
  /** Did they take the ask (sign up, book, pay)? Undefined until known. */
  committed?: boolean;
  /** A moment worth remembering: what they said or did unprompted. */
  reaction?: string;
}

/** One short round of testing the hypothesis with real customers. */
export interface TestRound {
  id: string;
  n: number;
  /** Day the customer sessions happen, ISO date. */
  date: string;
  /** Which approach this round shows: the top bet, the backup or both. */
  shows: "bet" | "backup" | "both";
  /** The biggest risk this round goes after. */
  risk: string;
  /** What we put in front of people: a page, a deck, linked mock-ups. */
  prototype: string;
  /** What it sits next to: the real alternative or a second version of ours. */
  versus: string;
  /** What we ask people to do: sign up, book a demo, pay. */
  ask: string;
  interviews: Interview[];
  /** The six questions, answered from this round's sessions. */
  scorecard: Record<string, ScoreAnswer>;
  /** What we change in the hypothesis after this round. */
  change: string;
  /** The hypothesis sentence this round tested. */
  hypothesis: string;
  done?: boolean;
}

/** The Decider's go-ahead to test a top bet that is still drafted. */
export interface GoAhead {
  by: string;
  at: string;
  how: string;
}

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
    /**
     * Customer and problem as the Decider stated them before the sprint. When set they are
     * locked: kept word for word (light grammar only), never replaced by a rival or a model
     * rewrite, and every later step builds on them.
     */
    locked?: Partial<Record<LockedField, string>>;
    /** Who runs the first test's sessions day to day. Shares prep and follow-up with the Decider. */
    testLead?: string;
    /** Who actually made the picks when the Decider wasn't in the room, e.g. "Claude as a stand-in, for review". */
    standIn?: string;
    /** Where the Decider replies besides the PDF, e.g. a chat tool. */
    replyChannel?: string;
    /** When the Decider is asked to answer by, as it should read on the confirm page ("Thu Dec 17"). */
    replyBy?: string;
    /** The two sprint days in plain words, e.g. "Tue 16 and Wed 17 Dec". */
    dates?: string;
    /** Who people can reach for anything urgent while the team is offline. */
    urgentContact?: string;
    /** Before-the-sprint checklist, by item id. */
    ready?: Record<string, boolean>;
  };
  /** Team mode roster. Empty in solo mode. */
  participants: Participant[];
  current: number;
  status: Record<number, StepStatus>;
  timers: Record<number, TimerState>;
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
  /** Next-step owners typed in the report, by step position. */
  stepOwners?: Record<number, string>;
  /** The Decider allowed a 4th principle. */
  allowFourthPrinciple?: boolean;
  /** Step numbering version: 2 added Strengths as step 15. */
  stepsVersion?: number;
  /** A break in progress, so every screen shows it. */
  breakTimer?: { after: string; minutes: number; startedAt: number };
  /** Votes on lens criteria (criterion text -> dots). */
  criteriaVotes?: Record<string, number>;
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
    /**
     * The team's guess before any testing. The real scorecard stays empty at the end of the
     * sprint and is answered round by round in `tests`.
     */
    scorecard: Record<string, ScoreAnswer>;
  };
  /** Test rounds after the sprint, oldest first. */
  tests?: TestRound[];
  /** The Decider's go-ahead to start testing a drafted top bet. */
  testGoAhead?: GoAhead;
  /** Old free-text test plan; kept so earlier saves still show it. */
  loops: string;
  testPlan?: TestPlan;
  plain?: PlainSummary;
  verdict?: VerdictSummary;
  research?: Partial<Record<ResearchResult["kind"], ResearchResult>>;
}
