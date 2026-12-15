"use client";

// The Decider's review packet. Each decision point shows the proposals with their votes; the
// Decider taps a pick or writes their own. On screen the picks are saved as a draft and sent
// back as a small file; on paper (PDF) each proposal has a box to tick and lines to write on.
// Applying the picks locks them as "set by the Decider".

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { applyDeciderPicks, checkPicks, decisionPoints, isPicksFile, picksFile, type DecisionPoint } from "@/lib/decider";
import { deciderName, firstSentence } from "@/lib/locked";
import { OPTION_COLORS, OPTION_TAGS, optionLetter } from "@/lib/method";
import { approachBody, approachTitle, storyFor } from "@/lib/story";
import { strengthLabels } from "@/lib/strengths";
import { approaches } from "@/lib/sprint";
import { importSprint } from "@/lib/storage";
import type { DecisionKey, DeciderPick, Sprint } from "@/lib/types";
import { Storyboard } from "./Storyboard";
import { useSprint } from "./useSprint";

const upperFirst = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const TAG_LABEL: Record<string, string> = {
  capability: "Capability", insight: "Insight", motivation: "Motivation",
  direct: "Direct rival", substitute: "Workaround", nothing: "Do nothing",
  differentiate: "Working rule", safeguard: "Safeguard", classic: "Classic", custom: "Our own",
  ...Object.fromEntries(OPTION_TAGS.map((t) => [t.tag, t.label])),
};

function Sheet({ n, total, s, title, ask, status, children }: {
  n: number; total: number; s: Sprint; title: string; ask?: string; status?: string; children: ReactNode;
}) {
  return (
    <section className="rp-page rv-page">
      <header className="rp-head">
        <div className="rp-eyebrow">{s.setup.project} · Decision packet for {deciderName(s)}{status && <span className="rp-status wait">{status}</span>}</div>
        <h1>{title}</h1>
        {ask && <p className="rv-ask">{ask}</p>}
      </header>
      <div className="rp-body">{children}</div>
      <footer className="rp-foot">{n} / {total}</footer>
    </section>
  );
}

/** One decision: proposals to tick, room for the Decider's own answer, and any questions. */
function Point({ s, p, draft, set }: { s: Sprint; p: DecisionPoint; draft?: DeciderPick; set: (f: (d: DeciderPick) => void) => void }) {
  const ids = draft?.ids ?? [];
  const own = draft?.own ?? [];
  const toggle = (id: string) =>
    set((d) => {
      if (d.ids.includes(id)) d.ids = d.ids.filter((x) => x !== id);
      else if (p.max === 1) d.ids = [id];
      else if (d.ids.length + (d.own?.length ?? 0) < p.max) d.ids.push(id);
    });
  const locked = p.decided || !!p.later;
  const many = p.proposals.length > 9;
  return (
    <div className={`rv-point ${many ? "dense" : ""}`}>
      {p.setUpFront && <div className="rv-set">Set by {deciderName(s)} before the sprint: <b>“{p.setUpFront}”</b>. Nothing to pick, unless you want to change it.</div>}
      {p.later && <div className="rv-set">{p.later}</div>}
      <ol className="rv-props">
        {p.proposals.map((o) => {
          const on = ids.includes(o.id);
          const optIndex = p.key === "options" || p.key === "bet" ? approaches(s).findIndex((x) => x.id === o.id) : -1;
          const letter = p.key === "options" ? optionLetter(s.boards.options.notes.findIndex((x) => x.id === o.id)) : undefined;
          return (
            <li key={o.id} className={on ? "on" : ""}>
              <button className="rv-box" disabled={locked} onClick={() => toggle(o.id)} aria-pressed={on} aria-label={`Pick ${o.text}`}>{on ? "✓" : ""}</button>
              <div>
                {letter && <span className="badge" style={{ background: OPTION_COLORS[s.boards.options.notes.findIndex((x) => x.id === o.id) % OPTION_COLORS.length] }}>{letter}</span>}
                <span className="rv-text">{p.key === "options" ? <><b>{approachTitle(o.text)}</b>{approachBody(o.text) !== o.text && <span className="muted">: {approachBody(o.text)}</span>}</> : o.text}</span>
                {o.detail && <span className="muted small"> {o.detail}</span>}
                <span className="rv-meta">
                  {o.tag && TAG_LABEL[o.tag] && <span className="rp-tag">{TAG_LABEL[o.tag]}</span>}
                  {o.proposed && <span className="rp-tag prop">Proposed</span>}
                  {o.votes > 0 && <span className="rv-votes">{"●".repeat(Math.min(o.votes, 8))}</span>}
                  {optIndex >= 0 && p.key === "bet" && <span className="muted small">{strengthLabels(s, o.id).join(", ")}</span>}
                </span>
                {p.key === "competitors" && on && (
                  <label className="rv-gorilla no-print">
                    <input type="radio" name="gorilla" checked={draft?.gorilla === o.id} onChange={() => set((d) => { d.gorilla = o.id; })} /> the one to beat
                  </label>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {!locked && (
        <div className="rv-own">
          <div className="rp-label">Or in your own words</div>
          {[...own, ""].slice(0, Math.max(1, Math.min(p.max, own.length + 1))).map((v, i) => (
            <input key={i} value={v} placeholder="Write your own…" className="no-print-empty"
              onChange={(e) => set((d) => { const o2 = [...(d.own ?? [])]; o2[i] = e.target.value; d.own = o2.filter((x, j) => x.trim() || j < o2.length - 1); })} />
          ))}
          <div className="print-only rv-lines"><span /><span /></div>
        </div>
      )}
      {p.key === "competitors" && !locked && <div className="print-only rv-hint">Circle the one to beat.</div>}
      {p.questions.length > 0 && (
        <div className="rv-questions">
          <div className="rp-label">Questions for you</div>
          <ol>{p.questions.map((q) => <li key={q}>{q}</li>)}</ol>
          <textarea rows={2} value={draft?.note ?? ""} placeholder="Your answers" onChange={(e) => set((d) => { d.note = e.target.value; })} />
          <div className="print-only rv-lines"><span /><span /></div>
        </div>
      )}
    </div>
  );
}

export function ReviewView({ id }: { id: string }) {
  const { sprint: s, missing, update } = useSprint(id);
  const file = useRef<HTMLInputElement>(null);
  const picksIn = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [msg, setMsg] = useState("");

  if (missing)
    return (
      <main className="center">
        <p>This sprint isn’t saved in this browser yet. Open its JSON file to see the decision packet.</p>
        <div className="row">
          <button className="primary" onClick={() => file.current?.click()}>Open sprint file</button>
          <Link className="btn" href="/">Back</Link>
        </div>
        <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            const imported = importSprint(await f.text());
            if (imported.id === id) window.location.reload();
            else router.push(`/sprint/${imported.id}/review`);
          } catch { /* not a sprint file */ }
        }} />
      </main>
    );
  if (!s) return <main className="center muted">Loading…</main>;

  const name = deciderName(s);
  const points = decisionPoints(s);
  const draft = s.reviewDraft ?? {};
  const setPick = (key: DecisionKey) => (f: (d: DeciderPick) => void) =>
    update((d) => {
      const cur: DeciderPick = { ids: [], ...(d.reviewDraft?.[key] ?? {}) };
      f(cur);
      d.reviewDraft = { ...(d.reviewDraft ?? {}), [key]: cur };
    });
  const answered = Object.fromEntries(Object.entries(draft).filter(([, p]) => p && (p.ids.length || p.own?.some((x) => x.trim())))) as Partial<Record<DecisionKey, DeciderPick>>;
  const problems = checkPicks(s, answered);

  const download = () => {
    const blob = new Blob([JSON.stringify(picksFile(s, answered), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${s.setup.project || "sprint"}-${name}-picks.json`.replace(/\s+/g, "-").toLowerCase();
    a.click();
  };
  const applyHere = (picks: Partial<Record<DecisionKey, DeciderPick>>) => {
    const errs = checkPicks(s, picks);
    if (errs.length) return setMsg(errs.map((e) => `${e.key}: ${e.text}`).join(" "));
    update((d) => { applyDeciderPicks(d, picks); d.reviewDraft = {}; });
    setMsg(`Applied and locked as set by ${name}.`);
  };

  const pages: Array<(n: number, t: number) => ReactNode> = [];
  const opts = s.boards.options.notes;

  pages.push((n, t) => (
    <Sheet key="cover" n={n} total={t} s={s} title={`${name}, these calls are yours`}>
      <div className="rv-cover">
        <p>Everything in this packet is a proposal. Nothing is decided until you pick it. For each page, tick the proposals you want or write your own. Your picks come back into the sprint locked, marked as set by you, and the report says “Decided by {name}” only for those.</p>
        <ol className="rv-index">
          {points.map((p) => (
            <li key={p.key}><b>{p.title}</b>: {p.decided ? `decided${p.setUpFront ? " before the sprint" : ""}` : p.later ? "after the lenses" : p.ask}</li>
          ))}
        </ol>
        <p className="muted">Day 2 approaches are different paths for the whole company, not features of today’s app. Each has a one-page sketch at the end of this packet.</p>
        <p><b>Sending it back.</b> On the web page: tap your picks, then “Send my picks”. On paper: tick the boxes, write anything of your own on the lines, and send a photo. Or talk it through on a 45-minute call.</p>
      </div>
    </Sheet>
  ));
  for (const p of points)
    pages.push((n, t) => (
      <Sheet key={p.key} n={n} total={t} s={s} title={`${p.day === 1 ? "Day 1" : "Day 2"} · ${p.title}`} ask={p.ask}
        status={p.decided ? undefined : p.later ? "After the lenses" : `Proposed, waiting for ${name}`}>
        <Point s={s} p={p} draft={draft[p.key]} set={setPick(p.key)} />
      </Sheet>
    ));
  opts.forEach((o, i) => {
    const sm = s.summaries[o.id];
    const labels = strengthLabels(s, o.id);
    pages.push((n, t) => (
      <Sheet key={`opt-${o.id}`} n={n} total={t} s={s} title={`Approach ${optionLetter(i)}: ${approachTitle(o.text)}`} ask={upperFirst(approachBody(o.text))}>
        <div className="rv-onepager">
          <p className="rv-why"><span className="rp-label">Why it could work</span>{sm?.why ? firstSentence(sm.why) : "No one-line why yet."}</p>
          <Storyboard panels={storyFor(s, o.id)} doodle={sm?.doodle} height={300} />
          <div className="rp-strengths">
            <span className="rp-label">Proposed strengths</span>
            {labels.map((l) => <span key={l} className="rp-tag strength">{l}</span>)}
            {o.tag && <span className="rp-tag kind">{TAG_LABEL[o.tag]}</span>}
          </div>
        </div>
      </Sheet>
    ));
  });

  return (
    <div className="report review">
      <div className="no-print rp-bar">
        <Link href={`/sprint/${s.id}`}>← Back to sprint</Link>
        <span className="muted small">{pages.length} pages · {Object.keys(answered).length} of {points.filter((p) => !p.decided && !p.later).length} answered</span>
        {problems.length > 0 && <span className="flag warn small">{problems.map((e) => `${e.key}: ${e.text}`).join(" ")}</span>}
        <button onClick={download} disabled={!Object.keys(answered).length}>Send my picks (file)</button>
        <button onClick={() => applyHere(answered)} disabled={!Object.keys(answered).length || problems.length > 0}>Apply picks here</button>
        <button onClick={() => picksIn.current?.click()}>Import {name}’s picks</button>
        <button className="primary" onClick={() => window.print()}>Download PDF</button>
        <input ref={picksIn} type="file" accept="application/json" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            const data = JSON.parse(await f.text());
            if (!isPicksFile(data) || data.sprintId !== s.id) return setMsg("That file isn't a picks file for this sprint.");
            applyHere(data.picks);
          } catch { setMsg("Couldn't read that file."); }
        }} />
        {msg && <span className="small">{msg}</span>}
      </div>
      {pages.map((render, i) => <div key={i} data-page={`review-${i + 1}`}>{render(i + 1, pages.length)}</div>)}
    </div>
  );
}
