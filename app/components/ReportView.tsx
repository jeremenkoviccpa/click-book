"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { deciderName, firstSentence, isLocked } from "@/lib/locked";
import { ANSWER_TEXT, OPTION_TAGS, SCORECARD } from "@/lib/method";
import { strengthLabels } from "@/lib/strengths";
import { assembleHypothesis } from "@/lib/hypothesis";
import { storyFor } from "@/lib/story";
import { Storyboard } from "./Storyboard";
import {
  alsoConsidered, approachName, approachRest, basics, betCard, overallStatus, pageOne, pageStatus, betMisses, decidedLine, hypothesisSentence, lead, lensCharts, lensDecided, lensWhat, plainReasons,
  NEXT_LINE, PAGE_INTROS, closeCalls, draftedCalls, scalePicks, winBars, type ReportPageKey,
} from "@/lib/report";
import { approachColor, approachLetter, approaches, competitors, pickedNotes } from "@/lib/sprint";
import { isDrafted } from "@/lib/decider";
import { importSprint } from "@/lib/storage";

import { diffPoints } from "@/lib/chart";
import type { Sprint } from "@/lib/types";
import { ReportQuad, ScaleStrips, WinBarsChart, type StripEntity } from "./ReportCharts";
import { useSprint } from "./useSprint";

const US = "#e4572e";
const RIVALS = ["#1d1b18", "#2e86ab", "#4c9f38", "#a23b72", "#f18f01", "#6a4c93", "#3d5a80", "#8d99ae"];

/** The red line never says "decided" for an answer the Decider hasn't made. */
const lineLabel = (state?: string) => (state === "drafted" ? "What’s drafted" : state === "proposed" ? "What’s proposed" : "What we decided");

function Page({ n, total, s, intro, decided, label, status, children, className = "" }: {
  n: number; total: number; s: Sprint; intro?: { title: string; what: string }; decided?: string; label?: string; status?: { state: string; text: string }; children: ReactNode; className?: string;
}) {
  return (
    <section className={`rp-page ${className}`}>
      {intro && (
        <header className="rp-head">
          <div className="rp-eyebrow">{s.setup.project} · Sprint report{status && <span className={`rp-status ${status.state}`}>{status.text}</span>}</div>
          <h1>{intro.title}</h1>
          <dl className="rp-lines">
            <dt>What it is</dt><dd>{intro.what}</dd>
            {decided && <><dt className="decided">{label ?? lineLabel(status?.state)}</dt><dd className="decided">{decided}</dd></>}
          </dl>
        </header>
      )}
      <div className="rp-body">{children}</div>
      <footer className="rp-foot">{n} / {total}</footer>
    </section>
  );
}

/** The companies on the differentiator charts, with a legend naming every one. */
function entities(s: Sprint): { ents: StripEntity[]; legend: (scored?: Set<string>) => ReactNode } {
  const comps = competitors(s);
  const g = s.boards.competition.gorillaId;
  const ents: StripEntity[] = [{ id: "us", color: US, us: true }, ...comps.map((c, i) => ({ id: c.id, color: RIVALS[i % RIVALS.length] }))];
  return {
    ents,
    legend: (scored) => (
      <div className="rp-legend">
        <span><i style={{ background: US }} className="big" />{s.setup.project} (us)</span>
        {comps.map((c, i) => (!scored || scored.has(c.id)) && <span key={c.id}><i style={{ background: RIVALS[i % RIVALS.length] }} />{c.text}{c.id === g ? " (the one to beat)" : ""}</span>)}
      </div>
    ),
  };
}

export function ReportView({ id }: { id: string }) {
  const { sprint: s, missing } = useSprint(id);
  const file = useRef<HTMLInputElement>(null);
  const router = useRouter();

  if (missing)
    return (
      <main className="center">
        <p>This sprint isn’t saved in this browser yet. Open its JSON file to see the report.</p>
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
            else router.push(`/sprint/${imported.id}/report`);
          } catch { /* not a sprint file */ }
        }} />
      </main>
    );
  if (!s) return <main className="center muted">Loading…</main>;

  const opts = approaches(s);
  const color = (oid: string) => approachColor(s, oid);
  const lenses = lensCharts(s);
  const b = basics(s);
  const { voted, axes } = scalePicks(s);
  const { ents, legend } = entities(s);
  const strip = (custom: boolean) =>
    s.scales.filter((sc) => sc.custom === custom).map((sc) => ({
      id: sc.id, left: sc.left, right: sc.right, scores: sc.scores, lead: lead(s, sc),
      pick: axes.has(sc.id) ? ("chosen" as const) : voted.has(sc.id) ? ("shortlist" as const) : undefined,
    }));
  /** Who has at least one score on these scales, so the legend never names a colour that isn't drawn. */
  const scoredOn = (custom: boolean) => new Set(s.scales.filter((sc) => sc.custom === custom).flatMap((sc) => Object.keys(sc.scores)));
  const one = pageOne(s);
  const misses = betMisses(s);
  // Close calls that could change the ranking near the top: the bet, the backup, and anyone within one chart of the bet.
  const bars = winBars(s);
  const betWins = bars.find((w) => w.bet)?.wins ?? Math.max(0, ...bars.map((w) => w.wins));
  const contenders = new Set(bars.filter((w) => w.bet || w.backup || w.wins >= betWins - 1).map((w) => w.name));
  const close = closeCalls(s).filter((c) => contenders.has(c.name)).slice(0, 4);
  const restOf = (oid?: string | null) => {
    const text = oid ? opts.find((o) => o.id === oid)?.text : undefined;
    return text ? approachRest(text).replace(/^./, (c) => c.toUpperCase()) : "";
  };
  const h = hypothesisSentence(s);
  const hy = assembleHypothesis(s);
  const date = new Date(s.updatedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const decider = deciderName(s);

  const key = (k: ReportPageKey) => ({ intro: PAGE_INTROS[k], decided: decidedLine(s, k), status: pageStatus(s, k) });
  const pages: Array<{ id: string; render: (n: number, total: number) => ReactNode }> = [];
  const add = (pid: string, render: (n: number, total: number) => ReactNode) => pages.push({ id: pid, render });

  const dp = diffPoints(s);
  const quad = (width: number | undefined, height: number, note: boolean) => {
    const x = s.scales.find((sc) => sc.id === s.axes[0])!;
    const y = s.scales.find((sc) => sc.id === s.axes[1])!;
    return (
      <ReportQuad xLow={x.left} xHigh={x.right} yLow={y.left} yHigh={y.right} width={width} height={height}
        points={dp.map((p, i) => ({ id: p.id, label: p.label, x: p.x, y: p.y, color: p.us ? US : RIVALS[(i - 1) % RIVALS.length], strong: p.us, note: note && p.gorilla ? "the one to beat" : undefined }))} />
    );
  };

  // 1. What the sprint produced, and nothing else: the hypothesis, the bet and backup, the 2x2.
  add("summary", (n, t) => (
    <Page n={n} total={t} s={s} className="rp-summary rp-one">
      <header className="rp-head">
        <div className="rp-eyebrow">{date} · {overallStatus(s)}</div>
        <h1>{s.setup.project}: Foundation Sprint</h1>
      </header>
      <div className="rp-one-grid">
        <div>
          <div className="rp-label">Founding Hypothesis</div>
          <blockquote className="rp-one-hypo">{hy.proposed || one.hypothesis}</blockquote>
          <div className="rp-one-bets">
            {[["Top bet", one.bet, "bet"], ["Backup", one.backup, "backup"]].map(([label, c, cls]) => {
              const card = c as ReturnType<typeof betCard>;
              return (
                <div key={label as string} className={`rp-card ${cls}`}>
                  <div className="rp-label">{label as string}</div>
                  {card ? <><b>{card.letter} · {card.name}</b><div>{card.summary}</div></> : <span className="muted">Not picked yet</span>}
                </div>
              );
            })}
          </div>
          <p className="rp-next"><b>{NEXT_LINE}.</b></p>
        </div>
        <div className="rp-one-chart">
          {one.chart ? quad(560, 470, true) : <p className="muted">No 2x2 yet.</p>}
        </div>
      </div>
    </Page>
  ));

  // 2. The Basics
  add("basics", (n, t) => (
    <Page n={n} total={t} s={s} {...key("basics")}>
      <div className="rp-cols two">
        <div>
          <h2>Customer</h2>
          <p className="rp-big">{b.customer || "Not set"}</p>
          {isLocked(s, "customer") && <p className="muted small">In {decider}’s own words, set before the sprint.</p>}
          <h2>Problem</h2>
          <p className="rp-big">{b.problem || "Not set"}</p>
          {isLocked(s, "problem") && <p className="muted small">In {decider}’s own words, set before the sprint.</p>}
        </div>
        <div>
          <h2>Our advantages</h2>
          <dl className="rp-dl">
            <dt>Capability</dt><dd>{b.capability || "Not set"}</dd>
            <dt>Insight</dt><dd>{b.insight || "Not set"}</dd>
            <dt>Motivation</dt><dd>{b.motivation || "Not set"}</dd>
          </dl>
          <h2>Competition</h2>
          <dl className="rp-dl">
            <dt>The one to beat</dt><dd><b>{b.gorilla?.text ?? "Not picked"}</b></dd>
            <dt>Alternatives</dt>
            <dd><ul>{b.alternatives.map((c) => <li key={c.id}>{c.text}</li>)}</ul></dd>
            {alsoConsidered(s).length > 0 && <><dt>Also considered</dt><dd>{alsoConsidered(s).map((c) => c.text).join(" · ")}</dd></>}
          </dl>
        </div>
      </div>
    </Page>
  ));

  // 3. Classic differentiators
  add("classic", (n, t) => (
    <Page n={n} total={t} s={s} {...key("classic")}>
      {legend(scoredOn(false))}
      <ScaleStrips rows={strip(false)} entities={ents} />
      <p className="rp-note">Shaded rows were voted onto the shortlist. The number on the right is our score minus the best competitor’s, out of 100.</p>
    </Page>
  ));

  // 4. Custom differentiators
  add("custom", (n, t) => (
    <Page n={n} total={t} s={s} {...key("custom")}>
      {legend(scoredOn(true))}
      <ScaleStrips rows={strip(true)} entities={ents} />
      <p className="rp-note">Dark shading: the two picked for the chart. Light shading: shortlisted.</p>
    </Page>
  ));

  // 5. The 2x2
  add("chart", (n, t) => (
    <Page n={n} total={t} s={s} {...key("chart")} className="rp-chartpage">
      {dp.length ? quad(undefined, 560, true) : <p className="muted">No chart yet.</p>}
    </Page>
  ));

  // 6. Principles and the Mini Manifesto
  const principles = pickedNotes(s, "principles");
  add("principles", (n, t) => (
    <Page n={n} total={t} s={s} {...key("principles")}>
      <div className="rp-manifesto">
        <div>
          <h2>Mini Manifesto</h2>
          {dp.length > 0 && quad(720, 600, false)}
        </div>
        <div>
          <h2>Principles</h2>
          <ol className="rp-principles">
            {principles.map((p) => (
              <li key={p.id}>{p.text}<span className={`rp-tag ${p.tag === "safeguard" ? "safe" : ""}`}>{p.tag === "safeguard" ? "Safeguard" : "Working rule"}</span></li>
            ))}
          </ol>
        </div>
      </div>
    </Page>
  ));

  // 7. Approaches
  const all = s.boards.options.notes;
  add("approaches", (n, t) => (
    <Page n={n} total={t} s={s} {...key("approaches")}>
      <ol className="rp-approaches">
        {all.map((o, i) => {
          const kept = opts.some((x) => x.id === o.id);
          const why = s.summaries[o.id]?.why;
          return (
            <li key={o.id} className={kept ? "" : "dropped"}>
              <i style={{ background: kept ? color(o.id) : "#c9c0b0" }} />
              <div>
                <b>{approachLetter(s, o.id)} · {approachName(o.text)}</b>
                {o.id === s.topBet && <span className="rp-tag bet">Top bet</span>}
                {o.id === s.backup && <span className="rp-tag backup">Backup</span>}
                {!kept && <span className="rp-tag">Dropped</span>}
                <div>{!kept && o.dropReason ? `Why not: ${o.dropReason}` : why ? firstSentence(why) : approachRest(o.text)}</div>
              </div>
            </li>
          );
        })}
      </ol>
    </Page>
  ));

  // 7b. One page per approach: title, why, storyboard, strengths
  opts.forEach((o) => {
    // Letters stay with each approach, so a dropped one keeps its gap (A–F, H).
    const letter = approachLetter(s, o.id);
    const sm = s.summaries[o.id];
    const labels = strengthLabels(s, o.id);
    add(`approach-${letter}`, (n, t) => (
      <Page n={n} total={t} s={s} className="rp-onepager"
        intro={{ title: `Approach ${letter}: ${approachName(o.text)}`, what: approachRest(o.text).charAt(0).toUpperCase() + approachRest(o.text).slice(1) }}
        decided={sm?.why ? firstSentence(sm.why) : undefined} label="Why it could work" status={pageStatus(s, "approaches")}>
        <Storyboard panels={storyFor(s, o.id)} doodle={sm?.doodle} height={330} />
        <div className="rp-strengths">
          <span className="rp-label">Strengths</span>
          {labels.length ? labels.map((l) => <span key={l} className="rp-tag strength">{l}</span>) : <span className="muted">None yet</span>}
          {o.tag && <span className="rp-tag kind">{OPTION_TAGS.find((x) => x.tag === o.tag)?.label}</span>}
        </div>
      </Page>
    ));
  });

  // 8. Magic Lenses, one chart per page, then the wins
  const strengthLine = opts.some((o) => strengthLabels(s, o.id).length > 0);
  lenses.forEach((l, i) => {
    add(`lens-${l.id}`, (n, t) => (
      <Page n={n} total={t} s={s} className="rp-chartpage"
        intro={{ title: `${PAGE_INTROS.lenses.title} ${i + 1} of ${lenses.length}: ${l.name}`, what: i === 0 ? `${PAGE_INTROS.lenses.what} ${lensWhat(l, s)}` : lensWhat(l, s) }}
        decided={`${lensDecided(s, l)}${l.placedBy ? ` Placed by ${l.placedBy}.` : ""}`} label="What it shows" status={pageStatus(s, "lenses")}>
        <ReportQuad xLow={l.x.low} xHigh={l.x.high} yLow={l.y.low} yHigh={l.y.high} height={strengthLine ? 520 : 560}
          points={opts.map((o) => ({ id: o.id, label: approachName(o.text), x: l.positions[o.id]?.x ?? 50, y: l.positions[o.id]?.y ?? 50, color: color(o.id), strong: o.id === s.topBet }))} />
        {strengthLine && (
          <div className="rp-lens-strengths">
            {opts.map((o) => strengthLabels(s, o.id).length > 0 && (
              <span key={o.id}><i style={{ background: color(o.id) }} /><b>{approachName(o.text)}:</b> {strengthLabels(s, o.id).join(", ")}</span>
            ))}
          </div>
        )}
      </Page>
    ));
  });
  add("wins", (n, t) => (
    <Page n={n} total={t} s={s} {...key("wins")} label="What it shows">
      <WinBarsChart bars={winBars(s).map((w) => ({ id: w.id, name: w.name, value: w.wins, of: w.of, color: w.bet ? US : w.backup ? "#2e86ab" : "#b8b0a2", tag: w.bet ? "top bet" : w.backup ? "backup" : undefined }))} />
      <p className="rp-note">Charts counted: {lenses.map((l) => l.name).join(" · ")}.</p>
      <p className="rp-note">
        This counts dots placed by hand, so a gap of one chart is a tie, not a win.
        {close.length > 0 && <> Closest calls: {close.map((c) => (c.by === 0 ? `${c.name} sits on the middle line of the ${c.chart}` : `${c.name} ${c.inside ? "is in" : "misses"} on the ${c.chart} by ${c.by} of 100`)).join("; ")}.</>}
      </p>
    </Page>
  ));

  // 9. Decide
  add("decide", (n, t) => (
    <Page n={n} total={t} s={s} {...key("decide")}>
      <div className="rp-cols two">
        <div>
          <div className="rp-card bet"><div className="rp-label">Top bet</div><b>{one.bet?.name ?? "Not picked yet"}</b><div>{restOf(s.topBet)}</div></div>
          <div className="rp-card backup"><div className="rp-label">Backup</div><b>{one.backup?.name ?? "Not picked yet"}</b><div>{restOf(s.backup)}</div></div>
          {misses.length > 0 && <p className="muted small">The top bet misses the top right on: {misses.join(", ")}.</p>}
        </div>
        <div>
          <h2>Why</h2>
          {s.decisionNote ? <ul>{plainReasons(s.decisionNote).map((b, i) => <li key={i}>{b}</li>)}</ul> : <p className="muted">No reason written.</p>}

        </div>
      </div>
    </Page>
  ));

  // 10. Founding Hypothesis
  add("hypothesis", (n, t) => (
    <Page n={n} total={t} s={s} {...key("hypothesis")} label="Where it stands" className="rp-hypo">
      {hy.proposed ? (
        <>
          <blockquote>{hy.proposed}</blockquote>
          <p className="rp-note">Short wording drafted for {decider} to confirm. In {decider}’s own words: “{h.sentence}”</p>
        </>
      ) : <blockquote>{h.sentence}</blockquote>}
      <h2>Scorecard</h2>
      <div className="rp-score">
        {SCORECARD.map((q) => {
          const a = s.hypothesis.scorecard[q.id];
          return <span key={q.id} className={a ?? "unset"}>{q.q} <b>{a ? ANSWER_TEXT[a] : "☐"}</b></span>;
        })}
      </div>
      <p className="rp-next"><b>{NEXT_LINE}.</b></p>
    </Page>
  ));

  // Last: what the Decider still has to confirm, when answers were drafted for them.
  // Every drafted call gets its own line, so ticking this page clears exactly what page 1 counts.
  const calls = draftedCalls(s);
  // The Decider is asked to confirm only the calls the bet rests on; the rest is "tell us if wrong".
  const MUST = ["bet", "differentiators"];
  const mustConfirm = MUST.flatMap((k) => calls.filter((c) => c.key === k));
  const otherCalls = calls.filter((c) => !MUST.includes(c.key));
  const confirm = s.toConfirm?.filter((x) => x.trim()) ?? [];
  // Drafted charts were placed for the Decider, and the bet rests on them.
  const placedFor = isDrafted(s, "bet") && lenses.length > 0;
  if (calls.length || confirm.length || hy.proposed)
    add("confirm", (n, t) => {
      const pageOf = (pid: string) => pages.findIndex((p) => p.id === pid) + 1;
      const first = pageOf(`lens-${lenses[0]?.id}`), last = pageOf("wins");
      return (
        <Page n={n} total={t} s={s} className="rp-confirm"
          intro={{ title: `What ${decider} needs to confirm`, what: `These answers were drafted for ${decider}. Nothing here counts as decided until ${decider} confirms it.` }}>
          <div className="rp-cols two">
            <div>
              <h2>{mustConfirm.length} {mustConfirm.length === 1 ? "thing" : "things"} to confirm</h2>
              <ol className="rp-confirm-list">
                {mustConfirm.map((c) => <li key={c.key}><b>{c.title}.</b> {c.answer}.</li>)}
              </ol>
            </div>
            <div>
              <h2>Only if something is wrong</h2>
              <p className="rp-note">These were also drafted for {decider}. No reply needed unless one is off.</p>
              <ul className="rp-confirm-rest">
                {otherCalls.map((c) => <li key={c.key}><b>{c.title}.</b> {c.answer}.</li>)}
                {confirm.map((c, i) => <li key={i}>{c}</li>)}
                {hy.proposed && <li>The short wording of the customer and problem in the hypothesis, which shortens {decider}’s own words.</li>}
                {placedFor && <li>Where the approaches sit on the {lenses.length} charts{first > 0 && last > 0 ? ` (pages ${first} to ${last})` : ""}. Move any dot you disagree with.</li>}
              </ul>
            </div>
          </div>
          <p className="rp-note">{s.setup.replyBy ? `Please reply by ${s.setup.replyBy}. ` : ""}To reply: tick on the PDF and send a photo{s.setup.replyChannel ? `, reply in ${s.setup.replyChannel}` : ""}, or book a short call.</p>
        </Page>
      );
    });

  return (
    <div className="report">
      <div className="no-print rp-bar">
        <Link href={`/sprint/${s.id}`}>← Back to sprint</Link>
        <span className="muted small">{pages.length} pages · A4 landscape</span>
        <button className="primary" onClick={() => window.print()}>Download PDF</button>
      </div>
      {pages.map((p, i) => <div key={p.id} data-page={p.id}>{p.render(i + 1, pages.length)}</div>)}
    </div>
  );
}
