"use client";

import { useState } from "react";
import type { CoachResponse } from "@/lib/coach";
import { localPushback } from "@/lib/coach";
import { decisionsDigest, uid } from "@/lib/sprint";
import type { BoardKey, NoteTag, Sprint } from "@/lib/types";
import { coach, type Update } from "./useSprint";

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
}

export function NoteBoard({ board, sprint, update, tags, pick, gorilla, placeholder, votesPerPerson = 3 }: Props) {
  const b = sprint.boards[board];
  const [text, setText] = useState("");
  const [tagState, setTag] = useState<NoteTag | undefined>(tags?.[0]?.tag);
  // Guard against a tag left over from another board.
  const tag = tagState && tags?.some((t) => t.tag === tagState) ? tagState : tags?.[0]?.tag;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  const votesUsed = b.notes.reduce((s, n) => s + n.votes, 0);
  const votesLeft = votesPerPerson * Math.max(1, tags && pick.mode === "perTag" ? tags.length : 1) - votesUsed;

  const add = () => {
    const t = text.trim();
    if (!t) return;
    const id = uid("n");
    update((d) => {
      const bd = d.boards[board];
      bd.notes.push({ id, text: t, source: "me", tag, votes: 0 });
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
      (await coach<CoachResponse>({ task: "rivals", board, notes: mine, digest: decisionsDigest(sprint) })) ??
      (await import("@/lib/coach")).builtInResponse({ task: "rivals", board, notes: mine, digest: decisionsDigest(sprint) });
    if (res.error) setError(res.error);
    update((d) => {
      const bd = d.boards[board];
      // Replace earlier rival notes that weren't picked or voted, so asking again gives fresh ideas.
      bd.notes = bd.notes.filter((n) => n.source === "me" || n.votes > 0 || bd.picked.includes(n.id));
      for (const r of res.rivals) bd.notes.push({ id: uid("r"), text: r.text, source: "rival", rival: r.rival, why: r.why, tag: r.tag, votes: 0 });
      bd.pushback = res.pushback;
      bd.rivalSource = res.source;
    });
    setBusy(false);
  };

  const vote = (id: string, delta: number) =>
    update((d) => {
      const n = d.boards[board].notes.find((x) => x.id === id);
      if (!n) return;
      if (delta > 0 && votesLeft <= 0) return;
      n.votes = Math.max(0, n.votes + delta);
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
        if (bd.picked.length >= pick.max) return;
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

  type Group = { key: string; label?: string; hint?: string; notes: typeof b.notes };
  const groups: Group[] = tags
    ? [
        ...tags.map((t): Group => ({ key: t.tag, label: t.label, hint: t.hint, notes: b.notes.filter((n) => n.tag === t.tag) })),
        { key: "untagged", label: "Untagged", hint: "", notes: b.notes.filter((n) => !n.tag) },
      ].filter((g) => g.key !== "untagged" || g.notes.length)
    : [{ key: "all", notes: b.notes }];

  const pickHint =
    pick.mode === "one" ? "Decider: pick one." : pick.mode === "perTag" ? "Decider: pick one in each column." : `Decider: keep ${pick.min} to ${pick.max}.`;

  return (
    <div className="board">
      <div className="nv-steps">
        <span>1 · Write alone</span><span>2 · Rivals</span><span>3 · Vote ({Math.max(0, votesLeft)} dots left)</span><span>4 · {pickHint}</span>
      </div>

      <div className="composer">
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
        <button className="accent" onClick={askRivals} disabled={busy}>{busy ? "Rivals thinking…" : "Ask the rivals"}</button>
      </div>
      {error && <div className="muted small">{error}</div>}
      {b.rivalSource && <div className="muted small">Rival ideas from {b.rivalSource === "claude" ? "Claude" : "built-in prompts"}.</div>}

      {b.pushback.length > 0 && (
        <div className="pushback">
          <strong>Facilitator pushback</strong>
          {b.pushback.map((p, i) => {
            const n = b.notes.find((x) => x.id === p.noteId);
            return (
              <div key={i} className="pb-item">
                {n && <q>{n.text}</q>} {p.issue} <em>Try: {p.suggestion}</em>
                <span className="pb-actions">
                  {n && <button className="link" onClick={() => setEditing(n.id)}>Rewrite</button>}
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
            {g.notes.length === 0 && <div className="empty">No notes yet.</div>}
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
                    <div className="sticky-text" onDoubleClick={() => setEditing(n.id)}>{n.text}</div>
                  )}
                  {n.source === "rival" && <div className="rival">{n.rival}{n.why ? `: ${n.why}` : ""}</div>}
                  <div className="sticky-foot">
                    <span className="dots" aria-label={`${n.votes} votes`}>{"●".repeat(n.votes)}</span>
                    <button className="mini" onClick={() => vote(n.id, 1)} title="Add a vote">+●</button>
                    {n.votes > 0 && <button className="mini" onClick={() => vote(n.id, -1)} title="Remove a vote">−</button>}
                    <span className="spacer" />
                    {gorilla && picked && (
                      <button
                        className={`mini ${b.gorillaId === n.id ? "on" : ""}`}
                        onClick={() => update((d) => { d.boards[board].gorillaId = d.boards[board].gorillaId === n.id ? undefined : n.id; })}
                        title="Mark as the 800-pound gorilla"
                      >🦍</button>
                    )}
                    <button className={`mini pick ${picked ? "on" : ""}`} onClick={() => togglePick(n.id)}>{picked ? "✓ Picked" : "Pick"}</button>
                    <button className="mini" onClick={() => setEditing(n.id)} title="Edit">✎</button>
                    <button className="mini" onClick={() => remove(n.id)} title="Delete">×</button>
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
