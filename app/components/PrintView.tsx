"use client";

import Link from "next/link";
import { assembleHypothesis } from "@/lib/hypothesis";
import { OPTION_COLORS, optionLetter, SCORECARD } from "@/lib/method";
import { advantage, approaches, competitors, firstPick, gorilla, lensWins, noteText, pickedNotes, scaleById } from "@/lib/sprint";
import { citedSources, statsLine } from "@/lib/research";
import { deciderName, isLocked } from "@/lib/locked";
import { plainLines } from "@/lib/summary";
import { TEST_PLAN_FIELDS } from "@/lib/testplan";
import { DiffQuad } from "./StepBody";
import { Quad } from "./Quad";
import { useSprint } from "./useSprint";

/** Printable one-page summary of the whole sprint (A4 landscape). */
export function PrintView({ id }: { id: string }) {
  const { sprint: s, missing } = useSprint(id);
  if (missing) return <main className="center">Sprint not found in this browser. <Link href="/">Back</Link></main>;
  if (!s) return <main className="center muted">Loading…</main>;

  const h = assembleHypothesis(s);
  const opts = approaches(s);
  const wins = lensWins(s);
  const g = gorilla(s);
  const x = scaleById(s, s.axes[0]);
  const y = scaleById(s, s.axes[1]);
  const pos = (positions: Record<string, { x: number; y: number }>) =>
    opts.map((o, i) => ({ id: o.id, label: "", x: positions[o.id]?.x ?? 50, y: positions[o.id]?.y ?? 50, color: OPTION_COLORS[i % OPTION_COLORS.length], mark: optionLetter(i) }));

  return (
    <div className="print-page">
      <div className="no-print print-bar">
        <Link href={`/sprint/${s.id}`}>← Back to sprint</Link>
        <button className="primary" onClick={() => window.print()}>Print / Save as PDF</button>
      </div>
      <article className="onepager">
        <header>
          <div>
            <div className="eyebrow">Foundation Sprint</div>
            <h1>{s.setup.project}</h1>
          </div>
          <div className="meta">Decider: {s.setup.decider || "n/a"}{s.setup.standIn ? ` · ${s.setup.standIn}` : ""} · {s.setup.mode === "team" && s.setup.team ? `Team: ${s.setup.team}` : s.setup.mode} · {new Date(s.updatedAt).toLocaleDateString()}</div>
        </header>

        {plainLines(s).length > 0 && (
          <section className="op-plain">
            <div className="eyebrow">In plain English</div>
            <ul>
              {plainLines(s).map((l) => <li key={l.key}><b>{l.label}:</b> {l.text}</li>)}
            </ul>
          </section>
        )}

        <section className="op-hypo">
          <div className="eyebrow">Founding Hypothesis</div>
          <p>{h.sentence}</p>
        </section>

        <div className="op-grid">
          <section>
            <h2>The Basics</h2>
            <dl>
              <dt>Customer</dt><dd>{firstPick(s, "customer") || "n/a"}{isLocked(s, "customer") && <span className="set-by"> · set by {deciderName(s)}</span>}</dd>
              <dt>Problem</dt><dd>{firstPick(s, "problem") || "n/a"}{isLocked(s, "problem") && <span className="set-by"> · set by {deciderName(s)}</span>}</dd>
              <dt>Capability</dt><dd>{advantage(s, "capability") || "n/a"}</dd>
              <dt>Insight</dt><dd>{advantage(s, "insight") || "n/a"}</dd>
              <dt>Motivation</dt><dd>{advantage(s, "motivation") || "n/a"}</dd>
              <dt>Gorilla</dt><dd>{g?.text || "n/a"}</dd>
              <dt>Alternatives</dt><dd>{competitors(s).filter((c) => c.id !== g?.id).map((c) => c.text).join(" · ") || "n/a"}</dd>
            </dl>
          </section>

          <section>
            <h2>Mini Manifesto</h2>
            <DiffQuad sprint={s} compact size={250} />
            <ol className="principles small">
              {pickedNotes(s, "principles").map((p) => <li key={p.id}>{p.text}</li>)}
            </ol>
          </section>

          <section>
            <h2>Approaches</h2>
            <ul className="approaches">
              {opts.map((o, i) => (
                <li key={o.id} className={o.id === s.topBet ? "bet" : o.id === s.backup ? "backup" : ""}>
                  <span className="badge" style={{ background: OPTION_COLORS[i % OPTION_COLORS.length] }}>{optionLetter(i)}</span>
                  <div>
                    <strong>{o.text}</strong>
                    {o.id === s.topBet && <span className="tag">top bet</span>}
                    {o.id === s.backup && <span className="tag alt">backup</span>}
                    <span className="muted"> · {wins[o.id]} wins</span>
                    {s.summaries[o.id]?.why && <div className="why">{s.summaries[o.id].why}</div>}
                  </div>
                </li>
              ))}
            </ul>
            {s.decisionNote && <p className="small"><em>{s.decisionNote}</em></p>}
            <h2>Scorecard</h2>
            <div className="sc-print">
              {SCORECARD.map((q) => {
                const a = s.hypothesis.scorecard[q.id];
                return <span key={q.id} className={`sc ${a ?? ""}`}>{q.q} <b>{a === "not-yet" ? "Not yet" : a ? a[0].toUpperCase() + a.slice(1) : "?"}</b></span>;
              })}
            </div>
          </section>
        </div>

        <section className="op-lenses">
          <h2>Magic Lenses</h2>
          <div className="lens-row">
            {s.lenses.map((l) => (
              <Quad key={l.id} title={l.name} xLow={l.x.low} xHigh={l.x.high} yLow={l.y.low} yHigh={l.y.high} points={pos(l.positions)} size={190} compact />
            ))}
            {x && y && <Quad title={`Day 1: ${x.right} × ${y.right}`} xLow={x.left} xHigh={x.right} yLow={y.left} yHigh={y.right} points={pos(s.diffLensPositions)} size={190} compact />}
          </div>
        </section>
        <footer className="small muted">Top bet: {noteText(s, "options", s.topBet) || "n/a"} · Backup: {noteText(s, "options", s.backup) || "n/a"}</footer>
      </article>

      {(s.testPlan || s.research?.competition || s.research?.approaches) && (
        <article className="onepager page2">
          <header>
            <div>
              <div className="brand">Foundation Sprint</div>
              <h1>{s.name}: first test</h1>
            </div>
          </header>
          {s.testPlan && (
            <section className="tp-print">
              {TEST_PLAN_FIELDS.map((f) => (
                <div key={f.key} className={f.key === "assumption" ? "tp-main" : ""}>
                  <h2>{f.label}</h2>
                  <p>{s.testPlan![f.key]}</p>
                </div>
              ))}
            </section>
          )}
          {s.research?.competition?.competitors && (
            <section>
              <h2>Competition on the web</h2>
              <p className="small">{s.research.competition.summary}</p>
              <p className="small muted">What the research found, for context. The competitors the Decider picked are under The Basics.</p>
              <ul className="small research-print">
                {s.research.competition.competitors.map((c) => (
                  <li key={c.name}><b>{c.name}</b> ({c.kind}): {c.angle}{c.stats && !c.stats.error ? ` · ${statsLine(c.stats)}` : ""}</li>
                ))}
              </ul>
            </section>
          )}
          {s.research?.approaches?.approaches && (
            <section>
              <h2>Evidence by approach</h2>
              <p className="small">{s.research.approaches.summary}</p>
            </section>
          )}
          {(s.research?.competition || s.research?.approaches) && (
            <footer className="small muted">
              Sources cited: {citedSources([s.research?.competition, s.research?.approaches]).slice(0, 16).map((x) => x.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)).join(" · ") || "none"}
            </footer>
          )}
        </article>
      )}
    </div>
  );
}
