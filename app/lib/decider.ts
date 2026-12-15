// Decider review: every decision the sprint needs from the real Decider, as a packet they can
// answer live or on their own time. Each point lists the proposals (with votes); the Decider
// taps picks or writes their own. Their answers come back locked as "set by the Decider", and
// the report says "Decided by <name>" only for those. Nothing else is presented as decided.

import { deciderName, isLocked, lockedText } from "./locked";
import { approaches, competitors, pickedNotes, uid } from "./sprint";
import type { BoardKey, DecisionKey, DeciderPick, DeciderPicks, Note, Sprint } from "./types";

export interface DecisionDef {
  key: DecisionKey;
  title: string;
  /** What the Decider is asked, in one line. */
  ask: string;
  min: number;
  max: number;
  day: 1 | 2;
  board?: BoardKey;
}

export const DECISIONS: DecisionDef[] = [
  { key: "customer", title: "Customer", ask: "Who are we helping first? Pick one or write your own.", min: 1, max: 1, day: 1, board: "customer" },
  { key: "problem", title: "Problem", ask: "What problem do we solve for them? Pick one or write your own.", min: 1, max: 1, day: 1, board: "problem" },
  { key: "advantages", title: "Advantages", ask: "Why can this team win? Pick one capability, one insight and one motivation.", min: 3, max: 3, day: 1, board: "advantages" },
  { key: "competitors", title: "Competition", ask: "Keep 3 to 5 alternatives, and mark the one to beat: the one customers open first.", min: 3, max: 5, day: 1, board: "competition" },
  { key: "differentiators", title: "Differentiators", ask: "Which two things should customers notice first about us?", min: 2, max: 2, day: 1 },
  { key: "principles", title: "Principles", ask: "Keep about 3 working rules: one per differentiator and one safeguard.", min: 2, max: 4, day: 1, board: "principles" },
  { key: "options", title: "Approaches", ask: "Which 3 to 7 paths should we compare? Mix forms, customers and a plan B.", min: 3, max: 7, day: 2, board: "options" },
  { key: "criteria", title: "Lens criteria", ask: "Which 2 criteria matter most? They become your own lens charts.", min: 2, max: 2, day: 2 },
  { key: "bet", title: "Top bet and backup", ask: "Once the lenses are done: which path first, and which one if it stalls?", min: 1, max: 1, day: 2 },
];

export const decisionDef = (key: DecisionKey) => DECISIONS.find((d) => d.key === key)!;

/** A proposal the Decider can tick. */
export interface Proposal {
  id: string;
  text: string;
  votes: number;
  tag?: string;
  /** Currently kept in the sprint (as a proposal, not as the Decider's pick). */
  proposed: boolean;
  detail?: string;
}

export interface DecisionPoint extends DecisionDef {
  proposals: Proposal[];
  questions: string[];
  decided: boolean;
  drafted: boolean;
  /** Decided earlier by being set up front (customer and problem in the Decider's own words). */
  setUpFront?: string;
  /** Proposals can't be judged yet (the bet needs the lenses). */
  later?: string;
}

const fromNotes = (s: Sprint, board: BoardKey): Proposal[] => {
  const b = s.boards[board];
  return b.notes
    .filter((n) => n.text.trim())
    .map((n) => ({ id: n.id, text: n.text, votes: n.votes, tag: n.tag, proposed: b.picked.includes(n.id) }))
    .sort((a, b) => Number(b.proposed) - Number(a.proposed) || b.votes - a.votes);
};

/** True when the real Decider made this call: in the packet, live, or by setting it up front. */
export function isDecided(s: Sprint, key: DecisionKey): boolean {
  if (s.decided?.[key]) return true;
  if ((key === "customer" || key === "problem") && isLocked(s, key)) return true;
  return false;
}

/** Board keys map to decision points so the boards can lock once the Decider has picked. */
export function decisionForBoard(board: BoardKey): DecisionKey {
  return board === "competition" ? "competitors" : (board as DecisionKey);
}

export function decisionPoints(s: Sprint, which: Array<1 | 2> = [1, 2]): DecisionPoint[] {
  return DECISIONS.filter((d) => which.includes(d.day)).map((d) => {
    let proposals: Proposal[] = [];
    let later: string | undefined;
    if (d.board) proposals = fromNotes(s, d.board);
    if (d.key === "differentiators") {
      const votes = new Set(s.scaleVotes);
      proposals = s.scales
        .map((sc) => ({ id: sc.id, text: sc.right, detail: `instead of “${sc.left}”`, votes: votes.has(sc.id) ? 1 : 0, proposed: s.axes.includes(sc.id), tag: sc.custom ? "custom" : "classic" }))
        .sort((a, b) => Number(b.proposed) - Number(a.proposed) || b.votes - a.votes);
    }
    if (d.key === "criteria") proposals = s.criteria.map((c, i) => ({ id: `c${i}`, text: c, votes: 0, proposed: s.pickedCriteria.includes(c) }));
    if (d.key === "bet") {
      proposals = approaches(s).map((o) => ({ id: o.id, text: o.text, votes: o.votes, proposed: s.topBet === o.id }));
      if (!s.lenses.some((l) => Object.keys(l.positions).length)) later = "Picked after the lenses run on the approaches you keep.";
    }
    const setUpFront = (d.key === "customer" || d.key === "problem") && isLocked(s, d.key) ? lockedText(s, d.key) : undefined;
    return { ...d, proposals, questions: s.reviewQuestions?.[d.key] ?? [], decided: isDecided(s, d.key), drafted: isDrafted(s, d.key), setUpFront, later };
  });
}

export interface PickProblem {
  key: DecisionKey;
  text: string;
}

/** Checks a set of picks against each point's limits before they are applied. */
export function checkPicks(s: Sprint, picks: Partial<Record<DecisionKey, DeciderPick>>): PickProblem[] {
  const out: PickProblem[] = [];
  for (const [key, p] of Object.entries(picks) as Array<[DecisionKey, DeciderPick]>) {
    if (!p) continue;
    const d = decisionDef(key);
    const n = p.ids.length + (p.own?.filter((x) => x.trim()).length ?? 0);
    if (key === "bet") {
      if (n !== 1) out.push({ key, text: "Pick one top bet." });
      continue;
    }
    if (n < d.min || n > d.max) out.push({ key, text: d.min === d.max ? `Pick ${d.min}.` : `Pick ${d.min} to ${d.max} (now ${n}).` });
    if (key === "competitors" && !p.gorilla) out.push({ key, text: "Mark the one to beat." });
  }
  return out;
}

const ownNote = (text: string): Note => ({ id: uid("d"), text: text.trim(), source: "me", votes: 0 });

/**
 * Apply the Decider's picks to the sprint (mutates the draft). Every point they answered is
 * marked decided, which locks it in the app. Customer and problem written or picked by the
 * Decider become locked input, like answers set before the sprint.
 */
export function applyDeciderPicks(s: Sprint, picks: Partial<Record<DecisionKey, DeciderPick>>, at = new Date().toISOString()): DecisionKey[] {
  const by = deciderName(s);
  const applied: DecisionKey[] = [];
  const mark = (k: DecisionKey) => {
    s.decided = { ...(s.decided ?? {}), [k]: { by, at } };
    if (s.drafted?.[k]) delete s.drafted[k];
    applied.push(k);
  };
  for (const [key, p] of Object.entries(picks) as Array<[DecisionKey, DeciderPick]>) {
    if (!p) continue;
    const own = (p.own ?? []).map((x) => x.trim()).filter(Boolean);
    const d = decisionDef(key);
    if (d.board) {
      const b = s.boards[d.board];
      const added = own.map((t, i) => {
        const n = ownNote(t);
        b.notes.push(n);
        return { ref: `own:${i}`, id: n.id };
      });
      const ids = [...p.ids.filter((id) => b.notes.some((n) => n.id === id)), ...added.map((a) => a.id)];
      b.picked = ids;
      if (key === "competitors") b.gorillaId = added.find((a) => a.ref === p.gorilla)?.id ?? (ids.includes(p.gorilla ?? "") ? p.gorilla : undefined);
      if (key === "customer" || key === "problem") {
        const text = b.notes.find((n) => n.id === ids[0])?.text ?? "";
        if (text) s.setup.locked = { ...(s.setup.locked ?? {}), [key]: text };
      }
    }
    if (key === "differentiators") {
      const ids = p.ids.filter((id) => s.scales.some((sc) => sc.id === id));
      for (const t of own) {
        const id = uid("c");
        s.scales.push({ id, left: "The usual way", right: t, custom: true, scores: { us: 50 } });
        ids.push(id);
      }
      s.axes = [ids[0] ?? null, ids[1] ?? null];
    }
    if (key === "criteria") {
      const chosen = p.ids.map((id) => s.criteria[Number(id.replace(/^c/, ""))]).filter(Boolean);
      for (const t of own) if (!s.criteria.includes(t)) s.criteria.push(t);
      s.pickedCriteria = [...chosen, ...own].slice(0, 2);
    }
    if (key === "bet") {
      const opts = new Set(approaches(s).map((o) => o.id));
      s.topBet = opts.has(p.ids[0]) ? p.ids[0] : null;
      s.backup = p.backup && opts.has(p.backup) && p.backup !== s.topBet ? p.backup : null;
      if (p.note) s.decisionNote = p.note;
    }
    mark(key);
  }
  return applied;
}

/** The file the Decider sends back. */
export function picksFile(s: Sprint, picks: Partial<Record<DecisionKey, DeciderPick>>, at = new Date().toISOString()): DeciderPicks {
  return { kind: "click-decider-picks", version: 1, sprintId: s.id, decider: deciderName(s), at, picks };
}

export function isPicksFile(x: unknown): x is DeciderPicks {
  return !!x && typeof x === "object" && (x as DeciderPicks).kind === "click-decider-picks" && !!(x as DeciderPicks).picks;
}

/** Answered for the Decider (drafted) but not confirmed by them yet. */
export function isDrafted(s: Sprint, key: DecisionKey): boolean {
  return !isDecided(s, key) && !!s.drafted?.[key];
}

export type DecisionState = "decided" | "drafted" | "proposed";

/**
 * Solo sprint run by the Decider themselves: the person at the screen is the Decider, so every
 * pick they make is theirs. Not when anything was drafted for them or someone else stood in.
 */
export function deciderAtScreen(s: Sprint): boolean {
  return s.setup.mode !== "team" && !s.setup.standIn?.trim() && !Object.keys(s.drafted ?? {}).length;
}

/** Whether a decision point has an answer in the sprint yet. */
export function hasAnswer(s: Sprint, key: DecisionKey): boolean {
  const d = decisionDef(key);
  switch (key) {
    case "customer":
    case "problem":
      return isLocked(s, key) || s.boards[key as "customer" | "problem"].picked.length > 0;
    case "competitors":
      return competitors(s).length > 0;
    case "differentiators":
      return !!s.axes[0] && !!s.axes[1];
    case "criteria":
      return s.pickedCriteria.length > 0;
    case "bet":
      return !!s.topBet;
    default:
      return !!d.board && s.boards[d.board].picked.length > 0;
  }
}

/** Made by the Decider: in the packet, set up front, or picked live in a solo sprint they ran. */
export function madeByDecider(s: Sprint, key: DecisionKey): boolean {
  return isDecided(s, key) || (deciderAtScreen(s) && hasAnswer(s, key));
}

/** Decided when the Decider made every call; drafted when the rest are drafted answers; else proposed. */
export function decisionState(s: Sprint, keys: DecisionKey[]): DecisionState {
  if (keys.length && keys.every((k) => madeByDecider(s, k))) return "decided";
  if (keys.length && keys.every((k) => madeByDecider(s, k) || isDrafted(s, k))) return "drafted";
  return "proposed";
}

export function stateText(s: Sprint, state: DecisionState): string {
  const name = deciderName(s);
  return state === "decided" ? `Decided by ${name}` : state === "drafted" ? `Drafted, ${name} to confirm` : `Proposed, waiting for ${name}`;
}

/** "Decided by Ada" for points the Decider owns, "Drafted, Ada to confirm" for drafted answers, "Proposed, waiting for Ada" for the rest. */
export function statusLine(s: Sprint, keys: DecisionKey[]): { decided: boolean; state: DecisionState; text: string } {
  const state = decisionState(s, keys);
  return { decided: state === "decided", state, text: stateText(s, state) };
}

/** Kept proposals for a point, for the report when nothing is decided yet. */
export const keptFor = (s: Sprint, key: DecisionKey): Note[] => {
  const d = decisionDef(key);
  if (key === "competitors") return competitors(s);
  return d.board ? pickedNotes(s, d.board) : [];
};

/** The Decider's calls behind each step of the app, for the status chip on the step. */
const STEP_DECISIONS: Record<string, DecisionKey[]> = {
  customer: ["customer"], problem: ["problem"], advantages: ["advantages"], competition: ["competitors"],
  pick: ["differentiators"], chart: ["differentiators"], principles: ["principles"], manifesto: ["principles"],
  options: ["options"], summaries: ["options"], strengths: ["options"],
  lenses: ["criteria"], customLenses: ["criteria"], decide: ["bet"], hypothesis: ["bet"],
};

/** Status for a step, or nothing when no Decider call sits behind it or nothing is set yet. */
export function stepStatus(s: Sprint, stepKey: string): { state: DecisionState; text: string } | undefined {
  const keys = STEP_DECISIONS[stepKey];
  if (!keys) return undefined;
  const state = decisionState(s, keys);
  return state === "proposed" ? undefined : { state, text: stateText(s, state) };
}
