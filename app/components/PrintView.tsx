"use client";

import Link from "next/link";
import { ANSWER_TEXT, SCORECARD } from "@/lib/method";
import { advantage, approachColor, approachLetter, approaches, competitors, firstPick, gorilla, lensWins, pickedNotes, scaleById } from "@/lib/sprint";
import { citedSources, statsLine } from "@/lib/research";
import { deciderName, firstSentence, isLocked } from "@/lib/locked";
import { NEXT_LINE, pageOne } from "@/lib/report";
import { clampWords, toBullets } from "@/lib/text";
import { DiffQuad } from "./StepBody";
import { Quad } from "./Quad";
import { useSprint } from "./useSprint";

/** Short bullets instead of a paragraph. */
function Bullets({ text, className = "" }: { text: string; className?: string }) {
  const items = toBullets(text);
  if (items.length <= 1) return <p className={className}>{items[0] ?? ""}</p>;
  return <ul className={`bullets ${className}`}>{items.map((b, i) => <li key={i}>{b}</li>)}</ul>;
}

/** Printable sprint: the sprint's outputs on page 1, the detail behind them after (A4 landscape). */
export function PrintView({ id }: { id: string }) {
  const { sprint: s, missing } = useSprint(id);
  if (missing) return <main className="center">Sprint not found in this browser. <Link href="/">Back</Link></main>;
  if (!s) return <main className="center muted">Loading…</main>;

  const one = pageOne(s);
  const card = s.hypothesis.scorecard;
  const opts = approaches(s);
  const wins = lensWins(s);
  const g = gorilla(s);
  const x = scaleById(s, s.axes[0]);
  const y = scaleById(s, s.axes[1]);
  const pos = (positions: Record<string, { x: number; y: number }>) =>
    opts.map((o, i) => ({ id: o.id, label: "", x: positions[o.id]?.x ?? 50, y: positions[o.id]?.y ?? 50, color: approachColor(s, o.id), mark: approachLetter(s, o.id) }));

  return (
    <div className="print-page">
      <div className="no-print print-bar">
        <Link href={`/sprint/${s.id}`}>← Back to sprint</Link>
        <span className="row" style={{ marginTop: 0 }}><Link className="btn" href={`/sprint/${s.id}/report`}>Full sprint report</Link><button className="primary" onClick={() => window.print()}>Print / Save as PDF</button></span>
      </div>
      <article className="onepager verdict-page">
        <header>
          <div>
            <div className="eyebrow">Foundation Sprint</div>
            <h1>{s.setup.project}</h1>
          </div>
          <div className="meta">Decider: {s.setup.decider || "n/a"} · {s.setup.mode === "team" && s.setup.team ? `Team: ${s.setup.team}` : s.setup.mode} · {new Date(s.updatedAt).toLocaleDateString()}</div>
        </header>

        <section className="op-hypo">
          <div className="eyebrow">Founding Hypothesis</div>
          <p>{one.hypothesis}</p>
        </section>
        <div className="op-grid two">
          <section>
            {[["Top bet", one.bet], ["Backup", one.backup]].map(([label, c]) => {
              const b = c as typeof one.bet;
              return (
                <div key={label as string} className="op-bet">
                  <div className="eyebrow">{label as string}</div>
                  {b ? <><strong>{b.letter} · {b.name}</strong><p>{b.summary}</p></> : <p className="muted">Not picked yet</p>}
                </div>
              );
            })}
            <p className="small">Customer: {firstPick(s, "customer") || "n/a"}{isLocked(s, "customer") && <span className="set-by"> · set by {deciderName(s)}</span>}</p>
            <p className="small">Problem: {firstPick(s, "problem") || "n/a"}{isLocked(s, "problem") && <span className="set-by"> · set by {deciderName(s)}</span>}</p>
          </section>
          <section>
            <h2>Differentiation 2x2</h2>
            <DiffQuad sprint={s} compact size={300} />
          </section>
        </div>
        <footer className="small"><strong>{NEXT_LINE}.</strong></footer>
      </article>

      <article className="onepager">
        <div className="op-grid">
          <section>
            <h2>The Basics</h2>
            
            <dl>
              <dt>Capability</dt><dd>{advantage(s, "capability") || "n/a"}</dd>
              <dt>Insight</dt><dd>{advantage(s, "insight") || "n/a"}</dd>
              <dt>Motivation</dt><dd>{advantage(s, "motivation") || "n/a"}</dd>
              <dt>Gorilla</dt><dd>{g?.text || "n/a"}</dd>
              <dt>Alternatives</dt><dd><ul className="bullets">{competitors(s).filter((c) => c.id !== g?.id).map((c) => <li key={c.id}>{c.text}</li>)}</ul></dd>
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
                  <span className="badge" style={{ background: approachColor(s, o.id) }}>{approachLetter(s, o.id)}</span>
                  <div>
                    <strong>{o.text}</strong>
                    {o.id === s.topBet && <span className="tag">top bet</span>}
                    {o.id === s.backup && <span className="tag alt">backup</span>}
                    <span className="muted"> · {wins[o.id]} wins</span>
                    {s.summaries[o.id]?.why && <div className="why">{firstSentence(s.summaries[o.id].why)}</div>}
                  </div>
                </li>
              ))}
            </ul>
            <h2>Scorecard</h2>
            <div className="sc-print">
              {SCORECARD.map((q) => {
                const a = card[q.id];
                return <span key={q.id} className={`sc ${a ?? ""}`}>{q.q} <b>{a ? ANSWER_TEXT[a] : "☐"}</b></span>;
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
            {x && y && <Quad title={`2x2: ${x.right} × ${y.right}`} xLow={x.left} xHigh={x.right} yLow={y.left} yHigh={y.right} points={pos(s.diffLensPositions)} size={190} compact />}
          </div>
        </section>
      </article>

      {(s.research?.competition || s.research?.approaches) && (
        <article className="onepager page2">
          <header>
            <div>
              <div className="brand">Foundation Sprint</div>
              <h1>{s.name}: research</h1>
            </div>
          </header>
          {s.research?.competition?.competitors && (
            <section>
              <h2>Competition on the web</h2>
              <Bullets className="small" text={s.research.competition.summary} />
              <p className="small muted">For context. The competitors the Decider picked are under The Basics.</p>
              <ul className="small research-print">
                {s.research.competition.competitors.map((c) => (
                  <li key={c.name}><b>{c.name}</b> ({c.kind}): {clampWords(c.angle.split(/;\s/)[0], 30)}{c.stats && !c.stats.error ? ` · ${statsLine(c.stats)}` : ""}</li>
                ))}
              </ul>
            </section>
          )}
          {s.research?.approaches?.approaches && (
            <section>
              <h2>Evidence by approach</h2>
              <Bullets className="small" text={s.research.approaches.summary} />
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
