// Team mode rules, kept pure so they can be tested and later run on a server.
// In solo mode every function falls back to the single-user behaviour.

import type { Board, BoardKey, BoardPhase, Note, Participant, Role, Scale, Sprint } from "./types";

/** The id used for the one person in solo mode. */
export const SOLO_ID = "me";
export const MAX_TEAM = 5;

export const ROLE_LABEL: Record<Role, string> = { decider: "Decider", facilitator: "Facilitator", member: "Team member" };

export const isTeam = (s: Sprint) => s.setup.mode === "team";

export const participant = (s: Sprint, id: string | null | undefined): Participant | undefined =>
  id ? s.participants.find((p) => p.id === id) : undefined;

export const deciderOf = (s: Sprint) => s.participants.find((p) => p.role === "decider");

/** Only the Decider makes the final picks. */
export function canDecide(s: Sprint, me: string | null): boolean {
  if (!isTeam(s)) return true;
  return participant(s, me)?.role === "decider";
}

/** The Facilitator and the Decider move the group between steps and phases. */
export function canDrive(s: Sprint, me: string | null): boolean {
  if (!isTeam(s)) return true;
  const role = participant(s, me)?.role;
  return role === "facilitator" || role === "decider";
}

export const boardPhase = (b: Board): BoardPhase => b.phase ?? "write";

/** Stable pseudo-random order, so the order of notes doesn't reveal who wrote them. */
function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Notes this person may see. Team mode, writing phase: only your own notes (the rivals' too
 * stay hidden, so nobody anchors on them). After the reveal: everything, shuffled.
 */
export function visibleNotes(s: Sprint, key: BoardKey, me: string | null): Note[] {
  const b = s.boards[key];
  if (!isTeam(s)) return b.notes;
  if (boardPhase(b) === "write") return b.notes.filter((n) => n.authorId === me);
  return [...b.notes].sort((a, z) => hash(a.id) - hash(z.id));
}

/** How many notes each participant has written on a board: counts only, never text. */
export function writtenCounts(s: Sprint, key: BoardKey): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of s.participants) out[p.id] = 0;
  for (const n of s.boards[key].notes) if (n.authorId && n.authorId in out) out[n.authorId] += 1;
  return out;
}

export const myVotes = (n: Note, me: string | null) => (me ? n.voters?.[me] ?? 0 : 0);

/** Dots this person has spent on a board. Solo mode counts every vote. */
export function votesUsed(s: Sprint, b: Board, me: string | null): number {
  if (!isTeam(s)) return b.notes.reduce((t, n) => t + n.votes, 0);
  return b.notes.reduce((t, n) => t + myVotes(n, me), 0);
}

/** Add or remove one of my dots. Returns false when the move isn't allowed. */
export function castVote(s: Sprint, b: Board, noteId: string, me: string, delta: 1 | -1, budget: number): boolean {
  const n = b.notes.find((x) => x.id === noteId);
  if (!n) return false;
  if (!isTeam(s)) {
    if (delta > 0 && votesUsed(s, b, me) >= budget) return false;
    n.votes = Math.max(0, n.votes + delta);
    return true;
  }
  if (boardPhase(b) !== "vote") return false;
  const mine = myVotes(n, me);
  if (delta > 0 && votesUsed(s, b, me) >= budget) return false;
  if (delta < 0 && mine === 0) return false;
  n.voters = { ...(n.voters ?? {}), [me]: mine + delta };
  if (n.voters[me] === 0) delete n.voters[me];
  n.votes = Object.values(n.voters).reduce((t, v) => t + v, 0);
  return true;
}

export function median(values: number[]): number {
  if (!values.length) return 50;
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2);
}

/** My own slider value: my score in team mode, the shared score in solo mode. */
export function myScore(s: Sprint, sc: Scale, me: string | null, entity: string): number {
  if (isTeam(s) && me) return sc.byPerson?.[me]?.[entity] ?? sc.scores[entity] ?? 50;
  return sc.scores[entity] ?? 50;
}

/** Set my score. In team mode the shared score becomes the median of everyone who scored it. */
export function setScore(s: Sprint, sc: Scale, me: string, entity: string, v: number) {
  if (!isTeam(s)) {
    sc.scores[entity] = v;
    return;
  }
  sc.byPerson = { ...(sc.byPerson ?? {}), [me]: { ...(sc.byPerson?.[me] ?? {}), [entity]: v } };
  const all = Object.values(sc.byPerson).map((m) => m[entity]).filter((x): x is number => typeof x === "number");
  sc.scores[entity] = median(all);
}

/** How many people have scored anything on this scale. */
export const scorers = (sc: Scale) => Object.keys(sc.byPerson ?? {}).length;

/** Team top-6 voting: scale id -> number of people who voted for it. */
export function scaleVoteCounts(s: Sprint): Record<string, number> {
  const out: Record<string, number> = {};
  const lists = isTeam(s) ? Object.values(s.scaleVotesBy ?? {}) : [s.scaleVotes];
  for (const list of lists) for (const id of list) out[id] = (out[id] ?? 0) + 1;
  return out;
}

export function myScaleVotes(s: Sprint, me: string | null): string[] {
  if (!isTeam(s)) return s.scaleVotes;
  return (me && s.scaleVotesBy?.[me]) || [];
}

export function toggleScaleVote(s: Sprint, me: string, id: string, max = 6) {
  const cur = myScaleVotes(s, me);
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < max ? [...cur, id] : cur;
  if (isTeam(s)) s.scaleVotesBy = { ...(s.scaleVotesBy ?? {}), [me]: next };
  else s.scaleVotes = next;
}

/** Give someone a role. There is only ever one Decider and one Facilitator. */
export function assignRole(s: Sprint, id: string, role: Role) {
  for (const p of s.participants) {
    if (p.id === id) p.role = role;
    else if (role !== "member" && p.role === role) p.role = "member";
  }
  syncSetupNames(s);
}

/** Keep the setup's Decider and team text in step with the roster (used by the one-pager). */
export function syncSetupNames(s: Sprint) {
  if (!isTeam(s)) return;
  s.setup.decider = deciderOf(s)?.name ?? "";
  s.setup.team = s.participants.map((p) => p.name).join(", ");
}
