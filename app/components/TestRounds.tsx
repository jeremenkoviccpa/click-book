"use client";

import { deciderName } from "@/lib/locked";
import { SCORECARD } from "@/lib/method";
import { ANSWER_TEXT, canStartRound, newRound, overallReading, PEOPLE_PER_ROUND, readRound, ROUND_RULES, scoreHistory } from "@/lib/rounds";
import { approachTitle } from "@/lib/story";
import { noteText, uid } from "@/lib/sprint";
import { canDecide } from "@/lib/team";
import type { ScoreAnswer, Sprint, TestRound } from "@/lib/types";
import { useMe, type Update } from "./useSprint";

const ANSWERS: ScoreAnswer[] = ["yes", "maybe", "not-yet"];

/** The test log: one card per round, the scorecard over time, and the stop rule. */
export function TestRounds({ sprint, update }: { sprint: Sprint; update: Update }) {
  const { me } = useMe();
  const rounds = sprint.tests ?? [];
  const start = canStartRound(sprint);
  const decider = deciderName(sprint);
  const overall = overallReading(rounds);
  const setRound = (id: string, f: (r: TestRound) => void) =>
    update((d) => { const r = d.tests?.find((x) => x.id === id); if (r) f(r); });
  return (
    <section className="rounds">
      <h2>Test rounds</h2>
      <p className="muted small">
        A round is a few days: book the customer sessions first so the date is real, make a realistic fake, then talk to about {PEOPLE_PER_ROUND} people one at a time.
        Fill in the scorecard from what they did, change one thing, and go again.
      </p>
      <ul className="rules">
        {ROUND_RULES.map((r) => <li key={r.id}><strong>{r.rule}.</strong> <span className="muted">{r.why}</span></li>)}
      </ul>

      {!start.ok && (
        <div className="card goahead">
          <div className="flag warn">! {start.reason}</div>
          {sprint.topBet && (
            <GoAheadForm sprint={sprint} update={update} canGive={canDecide(sprint, me)} decider={decider} />
          )}
        </div>
      )}
      {sprint.testGoAhead && (
        <p className="muted small">Go-ahead to test the drafted top bet: {sprint.testGoAhead.by}, {sprint.testGoAhead.at} ({sprint.testGoAhead.how}).</p>
      )}

      {rounds.length > 0 && <ScoreHistory sprint={sprint} />}
      {rounds.length > 0 && <div className={`flag ${overall.verdict === "clicks" ? "ok" : overall.verdict === "clear-no" ? "" : "warn"}`}>{overall.text}</div>}

      {rounds.map((r) => (
        <RoundCard key={r.id} sprint={sprint} round={r} set={(f) => setRound(r.id, f)}
          remove={() => update((d) => { d.tests = (d.tests ?? []).filter((x) => x.id !== r.id).map((x, i) => ({ ...x, n: i + 1 })); })} />
      ))}

      <button className="primary" disabled={!start.ok} title={start.reason ?? ""}
        onClick={() => update((d) => { (d.tests ??= []).push(newRound(d)); })}>
        + Start round {rounds.length + 1}{rounds.length === 0 ? ": test the pitch" : ""}
      </button>
    </section>
  );
}

function GoAheadForm({ sprint, update, canGive, decider }: { sprint: Sprint; update: Update; canGive: boolean; decider: string }) {
  const bet = approachTitle(noteText(sprint, "options", sprint.topBet));
  return (
    <div className="small">
      <p>Testing costs customers' time and ours, so it starts on {decider}'s call. Record the go-ahead when {decider} gives it: in the review packet, in a message or on a call.</p>
      <form className="row" onSubmit={(e) => {
        e.preventDefault();
        const how = (new FormData(e.currentTarget).get("how") as string)?.trim();
        if (!how) return;
        update((d) => { d.testGoAhead = { by: deciderName(d), at: new Date().toISOString().slice(0, 10), how }; });
      }}>
        <input name="how" placeholder={`How ${decider} said go, e.g. "Teams message, Dec 16"`} aria-label="How the Decider gave the go-ahead" disabled={!canGive} />
        <button disabled={!canGive}>{decider} says go: test “{bet}”</button>
      </form>
    </div>
  );
}

/** The six questions: the sprint's guess, then each round. */
function ScoreHistory({ sprint }: { sprint: Sprint }) {
  const rows = scoreHistory(sprint);
  const rounds = sprint.tests ?? [];
  return (
    <table className="score-history">
      <thead>
        <tr><th /><th className="muted">Guess</th>{rounds.map((r) => <th key={r.id}>Round {r.n}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className={row.id === "click" ? "click" : ""}>
            <td>{row.q}</td>
            <td className={`muted ${row.guess ?? ""}`}>{row.guess ? ANSWER_TEXT[row.guess] : "–"}</td>
            {row.rounds.map((a, i) => <td key={i} className={a ?? ""}>{a ? ANSWER_TEXT[a] : "–"}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RoundCard({ sprint, round: r, set, remove }: { sprint: Sprint; round: TestRound; set: (f: (r: TestRound) => void) => void; remove: () => void }) {
  const reading = readRound(r);
  const bet = approachTitle(noteText(sprint, "options", sprint.topBet));
  const backup = approachTitle(noteText(sprint, "options", sprint.backup));
  const field = (k: "risk" | "prototype" | "versus" | "ask" | "change", label: string, ph: string, rows = 2) => (
    <label>{label}<textarea rows={rows} value={r[k]} placeholder={ph} onChange={(e) => set((x) => { x[k] = e.target.value; })} /></label>
  );
  return (
    <div className={`card round ${r.done ? "done" : ""}`}>
      <div className="round-head">
        <strong>Round {r.n}</strong>
        <input type="date" value={r.date} onChange={(e) => set((x) => { x.date = e.target.value; })} aria-label="Session day" />
        <select value={r.shows} onChange={(e) => set((x) => { x.shows = e.target.value as TestRound["shows"]; })} aria-label="Which approach">
          <option value="bet">Top bet{bet ? `: ${bet}` : ""}</option>
          {backup && <option value="backup">Backup: {backup}</option>}
          {backup && <option value="both">Both, side by side</option>}
        </select>
        <span className="spacer" />
        <label className="check small"><input type="checkbox" checked={!!r.done} onChange={(e) => set((x) => { x.done = e.target.checked; })} /> Round done</label>
        <button className="mini" onClick={remove} title="Delete this round">×</button>
      </div>
      <p className="muted small">Testing: “{r.hypothesis}”</p>
      <div className="round-grid">
        {field("risk", "Biggest risk this round", "The one thing that would sink it if we're wrong")}
        {field("prototype", "What we show", r.n === 1 ? "The pitch: a page or deck showing how they'd find it and why they'd try it" : "Linked mock-ups, a page, a deck")}
        {field("versus", "Next to", "What they use today, or a second version of ours")}
        {field("ask", "What we ask them to do", "Sign up, book a demo, pay a deposit")}
      </div>

      <h4>Sessions <span className="muted small">{reading.text}</span></h4>
      <table className="sessions">
        <thead><tr><th>Who (a label, not a name)</th><th>What they did</th><th>Took the ask?</th><th>Moment worth keeping</th><th /></tr></thead>
        <tbody>
          {r.interviews.map((iv) => (
            <tr key={iv.id}>
              <td><input value={iv.who} onChange={(e) => set((x) => { const z = x.interviews.find((q) => q.id === iv.id); if (z) z.who = e.target.value; })} aria-label="Who" /></td>
              <td><input value={iv.did} onChange={(e) => set((x) => { const z = x.interviews.find((q) => q.id === iv.id); if (z) z.did = e.target.value; })} aria-label="What they did" /></td>
              <td className="took">
                {([[true, "Yes"], [false, "No"]] as const).map(([v, l]) => (
                  <button key={l} className={`chip-btn ${iv.committed === v ? "on" : ""}`} onClick={() => set((x) => { const z = x.interviews.find((q) => q.id === iv.id); if (z) z.committed = z.committed === v ? undefined : v; })}>{l}</button>
                ))}
              </td>
              <td><input value={iv.reaction ?? ""} onChange={(e) => set((x) => { const z = x.interviews.find((q) => q.id === iv.id); if (z) z.reaction = e.target.value; })} aria-label="Reaction" /></td>
              <td><button className="mini" onClick={() => set((x) => { x.interviews = x.interviews.filter((q) => q.id !== iv.id); })} title="Remove">×</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="mini" onClick={() => set((x) => { x.interviews.push({ id: uid("iv"), who: "", did: "" }); })}>+ Add a session</button>

      <h4>Scorecard after this round</h4>
      <div className="scorecard">
        {SCORECARD.map((q) => (
          <div key={q.id} className="sc-row">
            <span>{q.q}</span>
            {ANSWERS.map((a) => (
              <button key={a} className={`chip-btn ${r.scorecard[q.id] === a ? "on" : ""}`} onClick={() => set((x) => { if (x.scorecard[q.id] === a) delete x.scorecard[q.id]; else x.scorecard[q.id] = a; })}>{ANSWER_TEXT[a]}</button>
            ))}
          </div>
        ))}
      </div>
      <p className="muted small">A miss on one line doesn't sink the rest. Read it line by line: often only one part needs to change.</p>
      {field("change", "What we change before the next round", "One thing: the customer, a differentiator, the approach (the backup is ready), or how we show it", 2)}
    </div>
  );
}
