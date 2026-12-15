"use client";

import { useEffect, useState } from "react";
import type { CoachResponse } from "@/lib/coach";
import { localPushback } from "@/lib/coach";
import { decisionForBoard, isDecided } from "@/lib/decider";
import { deciderName, isLocked } from "@/lib/locked";
import { decisionsDigest, uid } from "@/lib/sprint";
import { boardPhase, canDecide, canDrive, castVote, isTeam, myVotes, visibleNotes, votesUsed, writtenCounts } from "@/lib/team";
import type { BoardKey, BoardPhase, NoteTag, Sprint } from "@/lib/types";
import { coach, useMe, type Update } from "./useSprint";

export interface TagDef {
  tag: NoteTag;
  label: string;
  hint: string;
}

interface Props {
  board: BoardKey;
  sprint: Sprint;
  update: Update;
  tags?: TagDef[];
  /** one: single pick; perTag: one pick per tag; many: min..max picks */
  pick: { mode: "one" } | { mode: "perTag" } | { mode: "many"; min: number; max: number };
  gorilla?: boolean;
  placeholder?: string;
  votesPerPerson?: number;
  /** Show every note in one grid with its tag on the note, instead of a column per tag. */
  flat?: boolean;
  /** Extra limit on picks, e.g. a 4th principle only with the Decider's OK. */
  maxPicks?: number;
  /** Offer the 5-minute group rewording timer once picks exist (principles). */
  reword?: boolean;
}

export function NoteBoard({ board, sprint, update, tags, pick, gorilla, placeholder, votesPerPerson = 3, flat, maxPicks, reword }: Props) {
  const b = sprint.boards[board];
  const { me } = useMe();
  const team = isTeam(sprint);
  const phase = boardPhase(b);
  const notes = visibleNotes(sprint, board, me);
  const decider = canDecide(sprint, me);
  const driver = canDrive(sprint, me);
  // Team mode: writing is open only before the reveal; picks only after the votes are shown.
  const canWrite = !team || phase === "write";
  const canVote = !team || phase === "vote";
  // Once the real Decider has picked (live or in the review packet), the picks are locked.
  const deciderLocked = isDecided(sprint, decisionForBoard(board));
  const canPick = decider && (!team || phase === "decide") && !deciderLocked;
  const showTotals = !team || phase === "decide";
  const [text, setText] = useState("");
  const [tagState, setTag] = useState<NoteTag | undefined>(tags?.[0]?.tag);
  // Guard against a tag left over from another board.
  const tag = tagState && tags?.some((t) => t.tag === tagState) ? tagState : tags?.[0]?.tag;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  const budget = votesPerPerson * Math.max(1, tags && pick.mode === "perTag" ? tags.length : 1);
  const votesLeft = budget - votesUsed(sprint, b, me);

  const add = () => {
    const t = text.trim();
    if (!t) return;
    const id = uid("n");
    update((d) => {
      const bd = d.boards[board];
      bd.notes.push({ id, text: t, source: "me", tag, votes: 0, ...(team ? { authorId: me } : {}) });
      // Instant local pushback for the new note.
      bd.pushback = [...bd.pushback.filter((p) => p.noteId !== id), ...localPushback(board, [{ id, text: t, tag }])];
    });
    setText("");
  };

  const askRivals = async () => {
    setBusy(true);
    setError("");
    const mine = b.notes.filter((n) => n.source === "me").map((n) => ({ id: n.id, text: n.text, tag: n.tag }));
    const res =
      (await coach<CoachResponse>({ task: "rivals", board, notes: mine, digest: decisionsDigest(sprint), locked: isLocked(sprint, board) })) ??
      (await import("@/lib/coach")).builtInResponse({ task: "rivals", board, notes: mine, digest: decisionsDigest(sprint) });
    if (res.error) setError(res.error);
    update((d) => {
      const bd = d.boards[board];
      // Replace earlier rival notes that weren't picked or voted, so asking again gives fresh ideas.
      bd.notes = bd.notes.filter((n) => n.source !== "rival" || n.votes > 0 || bd.picked.includes(n.id));
      for (const r of res.rivals) bd.notes.push({ id: uid("r"), text: r.text, source: "rival", rival: r.rival, why: r.why, tag: r.tag, votes: 0 });
      bd.pushback = res.pushback;
      bd.rivalSource = res.source;
    });
    setBusy(false);
  };

  const vote = (id: string, delta: 1 | -1) =>
    update((d) => {
      castVote(d, d.boards[board], id, me, delta, budget);
    });

  const setPhase = (ph: BoardPhase) =>
    update((d) => {
      d.boards[board].phase = ph;
    });

  const togglePick = (id: string) =>
    update((d) => {
      const bd = d.boards[board];
      const n = bd.notes.find((x) => x.id === id);
      if (!n) return;
      if (bd.picked.includes(id)) {
        bd.picked = bd.picked.filter((x) => x !== id);
        if (bd.gorillaId === id) bd.gorillaId = undefined;
        return;
      }
      if (pick.mode === "one") bd.picked = [id];
      else if (pick.mode === "perTag") {
        bd.picked = bd.picked.filter((p) => bd.notes.find((x) => x.id === p)?.tag !== n.tag);
        bd.picked.push(id);
      } else {
        if (bd.picked.length >= Math.min(pick.max, maxPicks ?? pick.max)) return;
        bd.picked.push(id);
      }
    });

  const remove = (id: string) =>
    update((d) => {
      const bd = d.boards[board];
      bd.notes = bd.notes.filter((n) => n.id !== id);
      bd.picked = bd.picked.filter((p) => p !== id);
      bd.pushback = bd.pushback.filter((p) => p.noteId !== id);
      if (bd.gorillaId === id) bd.gorillaId = undefined;
    });

  const saveEdit = (id: string, value: string) =>
    update((d) => {
      const bd = d.boards[board];
      const n = bd.notes.find((x) => x.id === id);
      if (!n || !value.trim()) return;
      n.text = value.trim();
      bd.pushback = [...bd.pushback.filter((p) => p.noteId !== id), ...localPushback(board, [{ id, text: n.text, tag: n.tag }])];
    });

  const dismiss = (noteId?: string) =>
    update((d) => {
      d.boards[board].pushback = d.boards[board].pushback.filter((p) => p.noteId !== noteId);
    });

  // Team mode: pushback is private coaching for the note's author, and only while writing.
  const pushback = team ? (phase === "write" ? b.pushback.filter((p) => notes.some((n) => n.id === p.noteId)) : []) : b.pushback;
  const mayEdit = (authorId?: string) => !team || (phase === "write" && authorId === me) || driver;

  type Group = { key: string; label?: string; hint?: string; notes: typeof b.notes };
  const groups: Group[] = tags && !flat
    ? [
        ...tags.map((t): Group => ({ key: t.tag, label: t.label, hint: t.hint, notes: notes.filter((n) => n.tag === t.tag) })),
        { key: "untagged", label: "Untagged", hint: "", notes: notes.filter((n) => !n.tag) },
      ].filter((g) => g.key !== "untagged" || g.notes.length)
    : [{ key: "all", notes }];

  const pickHint = deciderLocked
    ? `Picked by ${deciderName(sprint)} · locked`
    : pick.mode === "one" ? "Decider: pick one." : pick.mode === "perTag" ? "Decider: pick one in each column." : `Decider: keep ${pick.min} to ${Math.min(pick.max, maxPicks ?? pick.max)}.`;
  const setNoteTag = (id: string, t: NoteTag) =>
    update((d) => {
      const n = d.boards[board].notes.find((x) => x.id === id);
      if (n) n.tag = t;
    });

  return (
    <div className="board">
      {team ? (
        <TeamBar sprint={sprint} board={board} phase={phase} driver={driver} votesLeft={votesLeft} pickHint={pickHint} setPhase={setPhase} />
      ) : (
        <div className="nv-steps">
          <span>1 · Write alone</span><span>2 · Rivals</span><span>3 · Vote ({Math.max(0, votesLeft)} dots left)</span><span>4 · {pickHint}</span>
        </div>
      )}

      <DecideTools sprint={sprint} board={board} update={update} decider={decider && !deciderLocked && (!team || phase === "decide")} driver={!team || driver} reword={!!reword} />

      {canWrite && <div className="composer">
        {tags && (
          <select value={tag} onChange={(e) => setTag(e.target.value as NoteTag)} aria-label="Note type">
            {tags.map((t) => <option key={t.tag} value={t.tag}>{t.label}</option>)}
          </select>
        )}
        <input
          value={text}
          placeholder={placeholder ?? "Write one answer per note, then press Enter"}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          aria-label="New note"
        />
        <button onClick={add}>Add note</button>
        {(!team || driver) && (
          <button className="accent" onClick={askRivals} disabled={busy} title={team ? "Rival notes stay hidden until the reveal, like everyone else's" : ""}>
            {busy ? "Rivals thinking…" : "Ask the rivals"}
          </button>
        )}
      </div>}
      {error && <div className="muted small">{error}</div>}
      {deciderLocked && <div className="card locked small">Set by {deciderName(sprint)} (Decider) · locked. Notes can still be added for the record; the picks stay as the Decider made them.</div>}
      {b.rivalSource && <div className="muted small">Rival ideas from {b.rivalSource === "claude" ? "Claude" : "built-in prompts"}.</div>}

      {pushback.length > 0 && (
        <div className="pushback">
          <strong>Facilitator pushback</strong>
          {pushback.map((p, i) => {
            const n = b.notes.find((x) => x.id === p.noteId);
            return (
              <div key={i} className="pb-item">
                {n && <q>{n.text}</q>} {p.issue} <em>Try: {p.suggestion}</em>
                <span className="pb-actions">
                  {n && mayEdit(n.authorId) && <button className="link" onClick={() => setEditing(n.id)}>Rewrite</button>}
                  <button className="link" onClick={() => dismiss(p.noteId)}>Keep anyway</button>
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className={`columns cols-${groups.length}`}>
        {groups.map((g) => (
          <div key={g.key} className="col">
            {g.label && <div className="col-head">{g.label}<span className="muted small">{g.hint}</span></div>}
            {g.notes.length === 0 && <div className="empty">{team && phase === "write" ? "Your notes appear here. Nobody else can see them yet." : "No notes yet."}</div>}
            {g.notes.map((n) => {
              const picked = b.picked.includes(n.id);
              const flagged = b.pushback.some((p) => p.noteId === n.id);
              return (
                <div key={n.id} className={`sticky ${n.source} ${picked ? "picked" : ""} ${flagged ? "flagged" : ""}`}>
                  {editing === n.id ? (
                    <input
                      autoFocus
                      defaultValue={n.text}
                      onBlur={(e) => { saveEdit(n.id, e.target.value); setEditing(null); }}
                      onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                      aria-label="Edit note"
                    />
                  ) : (
                    <div className="sticky-text" onDoubleClick={() => mayEdit(n.authorId) && setEditing(n.id)}>{n.text}</div>
                  )}
                  {n.source !== "me" && <div className="rival">{n.rival}{n.why ? `: ${n.why}` : ""}</div>}
                  {flat && tags && (
                    mayEdit(n.authorId) ? (
                      <select className="note-tag" value={n.tag ?? ""} onChange={(e) => setNoteTag(n.id, e.target.value as NoteTag)} aria-label="Kind of approach">
                        <option value="" disabled>Kind?</option>
                        {tags.map((t) => <option key={t.tag} value={t.tag} title={t.hint}>{t.label}</option>)}
                      </select>
                    ) : n.tag && <span className="note-tag">{tags.find((t) => t.tag === n.tag)?.label}</span>
                  )}
                  {n.links && n.links.length > 0 && (
                    <div className="cites">
                      {n.links.slice(0, 4).map((l, i) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" title={l.title}>[{i + 1}]</a>)}
                    </div>
                  )}
                  <div className="sticky-foot">
                    {(() => {
                      const shown = showTotals ? n.votes : myVotes(n, me);
                      return <span className="dots" aria-label={`${shown} ${showTotals ? "votes" : "of your votes"}`}>{"●".repeat(shown)}</span>;
                    })()}
                    {canVote && <button className="mini" onClick={() => vote(n.id, 1)} title="Add a vote">+●</button>}
                    {canVote && (team ? myVotes(n, me) : n.votes) > 0 && <button className="mini" onClick={() => vote(n.id, -1)} title="Remove a vote">−</button>}
                    <span className="spacer" />
                    {gorilla && picked && canPick && (
                      <button
                        className={`mini ${b.gorillaId === n.id ? "on" : ""}`}
                        onClick={() => update((d) => { d.boards[board].gorillaId = d.boards[board].gorillaId === n.id ? undefined : n.id; })}
                        title="Mark as the 800-pound gorilla"
                      >🦍</button>
                    )}
                    {gorilla && picked && !canPick && b.gorillaId === n.id && <span title="The 800-pound gorilla">🦍</span>}
                    {canPick ? (
                      <button className={`mini pick ${picked ? "on" : ""}`} onClick={() => togglePick(n.id)}>{picked ? "✓ Picked" : "Pick"}</button>
                    ) : (
                      picked && <span className="mini pick on">✓ Picked</span>
                    )}
                    {mayEdit(n.authorId) && <button className="mini" onClick={() => setEditing(n.id)} title="Edit">✎</button>}
                    {mayEdit(n.authorId) && <button className="mini" onClick={() => remove(n.id)} title="Delete">×</button>}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Minutes and seconds left on a short clock that started at `at`. */
function useLeft(at: number | undefined, minutes: number): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!at) return;
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [at]);
  return at ? at + minutes * 60_000 - now : 0;
}

const mmss = (ms: number) => {
  const t = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

export const DEBATE_MIN = 5;
export const REWORD_MIN = 5;

/**
 * The Decider's short debate (only when they're unsure, only about the top notes) and the
 * 5-minute cap on rewording picks as a group.
 */
function DecideTools({ sprint, board, update, decider, driver, reword }: {
  sprint: Sprint; board: BoardKey; update: Update; decider: boolean; driver: boolean; reword: boolean;
}) {
  const b = sprint.boards[board];
  const debateLeft = useLeft(b.debateAt, DEBATE_MIN);
  const rewordLeft = useLeft(b.rewordAt, REWORD_MIN);
  const top = [...b.notes].filter((n) => n.votes > 0).sort((x, y) => y.votes - x.votes).slice(0, 3);
  const set = (f: (bd: typeof b) => void) => update((d) => f(d.boards[board]));
  const showDebate = decider && b.notes.length > 1;
  const showReword = reword && driver && b.picked.length > 0;
  if (!showDebate && !b.debateAt && !showReword && !b.rewordAt) return null;
  return (
    <div className="decide-tools">
      {b.debateAt ? (
        <div className={`mini-clock ${debateLeft <= 0 ? "over" : ""}`}>
          <strong>Short debate · {debateLeft > 0 ? `${mmss(debateLeft)} left` : "time's up, the Decider picks now"}</strong>
          <span className="muted small"> Talk only about the top notes{top.length ? `: ${top.map((n) => `“${n.text}”`).join(", ")}` : ""}.</span>
          {decider && <button className="link small" onClick={() => set((bd) => { bd.debateAt = undefined; })}>End debate</button>}
        </div>
      ) : showDebate && (
        <button onClick={() => set((bd) => { bd.debateAt = Date.now(); })} title="Only if you're unsure. A few minutes, top notes only.">Unsure? Call a {DEBATE_MIN}-minute debate</button>
      )}
      {b.rewordAt ? (
        <div className={`mini-clock ${rewordLeft <= 0 ? "over" : ""}`}>
          <strong>Rewording together · {rewordLeft > 0 ? `${mmss(rewordLeft)} left` : "time's up: keep the wording you have and move on"}</strong>
          {driver && <button className="link small" onClick={() => set((bd) => { bd.rewordAt = undefined; })}>Done</button>}
        </div>
      ) : showReword && (
        <button onClick={() => set((bd) => { bd.rewordAt = Date.now(); })} title="Group wordsmithing pays off for a few minutes, then stops helping.">Reword together ({REWORD_MIN} min at most)</button>
      )}
    </div>
  );
}

const PHASE_STEPS: { phase: BoardPhase; label: string }[] = [
  { phase: "write", label: "Write alone" },
  { phase: "vote", label: "Reveal + silent vote" },
  { phase: "decide", label: "Decider picks" },
];

/** Team mode status bar: who has written, which phase we're in, and the Facilitator's controls. */
function TeamBar({ sprint, board, phase, driver, votesLeft, pickHint, setPhase }: {
  sprint: Sprint; board: BoardKey; phase: BoardPhase; driver: boolean; votesLeft: number; pickHint: string; setPhase: (p: BoardPhase) => void;
}) {
  const counts = writtenCounts(sprint, board);
  const b = sprint.boards[board];
  const voters = new Set(b.notes.flatMap((n) => Object.keys(n.voters ?? {})));
  return (
    <div className="teambar">
      <div className="nv-steps">
        {PHASE_STEPS.map((p, i) => (
          <span key={p.phase} className={p.phase === phase ? "on" : ""}>{i + 1} · {p.label}</span>
        ))}
      </div>
      <div className="teambar-row">
        <div className="people">
          {sprint.participants.map((p) => (
            <span key={p.id} className="person">
              {p.name}
              <span className="muted small">
                {phase === "write" ? ` ${counts[p.id]} note${counts[p.id] === 1 ? "" : "s"}` : phase === "vote" ? (voters.has(p.id) ? " voted" : " …") : ""}
              </span>
            </span>
          ))}
        </div>
        <span className="spacer" />
        {phase === "vote" && <span className="muted small">{Math.max(0, votesLeft)} of your dots left · votes stay hidden until the Decider's turn</span>}
        {phase === "decide" && <span className="muted small">{pickHint}</span>}
        {driver && phase === "write" && <button className="primary" onClick={() => setPhase("vote")}>Reveal notes, start voting</button>}
        {driver && phase === "vote" && <button className="primary" onClick={() => setPhase("decide")}>Show votes, hand to the Decider</button>}
        {driver && phase !== "write" && <button className="link small" onClick={() => setPhase("write")}>Back to writing</button>}
      </div>
    </div>
  );
}
