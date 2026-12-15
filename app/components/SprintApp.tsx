"use client";

import { stepStatus } from "@/lib/decider";
import { stepGate } from "@/lib/gates";
import { breakAfter, clock, dayPlan, stepSlot } from "@/lib/schedule";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LAST_CORE_STEP, liveSteps, nextStep, PHASES, prevStep, STEPS, timeLabel, getStep, type Phase } from "@/lib/steps";
import { canDrive, isTeam, participant, ROLE_LABEL, SOLO_ID } from "@/lib/team";
import type { Sprint, StepStatus } from "@/lib/types";
import { Timer } from "./Timer";
import { MeContext, useIdentity, useSprint } from "./useSprint";
import { StepBody } from "./StepBody";

const ICON: Record<StepStatus, string> = { todo: "○", active: "◐", done: "●", skipped: "↷" };

export function SprintApp({ id }: { id: string }) {
  const { sprint, update, missing } = useSprint(id);
  const ident = useIdentity(id);
  const [ai, setAi] = useState<{ ai: boolean; model: string } | null>(null);
  useEffect(() => {
    fetch("/api/coach").then((r) => r.json()).then(setAi).catch(() => setAi({ ai: false, model: "" }));
  }, []);

  // Start each step at the top of the page.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  useEffect(() => { window.scrollTo(0, 0); }, [sprint?.current]);

  if (missing)
    return (
      <main className="center">
        <p>This sprint isn't saved in this browser.</p>
        <Link href="/">Back to sprints</Link>
      </main>
    );
  if (!sprint || !ident.ready) return <main className="center muted">Loading…</main>;

  const team = isTeam(sprint);
  const meP = participant(sprint, ident.me);
  // Team mode with a roster: everyone says who they are first. Setup stays open while the roster is empty.
  if (team && sprint.participants.length > 0 && !meP) return <JoinGate sprint={sprint} choose={ident.choose} />;
  const me = team ? ident.me ?? "" : SOLO_ID;
  const drive = canDrive(sprint, me) || (team && sprint.participants.length === 0);

  const step = getStep(sprint.current);
  const live = new Set(liveSteps(sprint.setup.format));
  const go = (n: number) =>
    drive && update((d) => {
      if (d.status[d.current] === "active") d.status[d.current] = "todo";
      d.current = n;
      if (d.status[n] === "todo") d.status[n] = "active";
    });
  const finish = (how: "done" | "skipped") =>
    drive && update((d) => {
      d.status[d.current] = how;
      // A break or the end of Day 1 follows some steps: every screen shows it until someone ends it.
      const key = getStep(d.current).key;
      const brk = live.has(d.current) ? breakAfter(d.setup.format, key) : undefined;
      const dayEnd = d.setup.format === "two-day" && key === "manifesto";
      if (how === "done" && (brk || dayEnd)) d.breakTimer = { after: key, minutes: brk?.minutes ?? 0, startedAt: Date.now() };
      const nx = nextStep(d.current);
      if (nx !== null) {
        d.current = nx;
        if (d.status[nx] === "todo") d.status[nx] = "active";
      }
    });

  const gate = stepGate(sprint, step.n);
  const plan = dayPlan(sprint.setup.format);
  const breakRow = (key: string) => {
    for (const d of plan) for (const it of d.items) if (it.kind === "break" && it.brk.after === key) return { ...it.brk, start: it.start, end: it.end };
    return undefined;
  };
  const phases = Object.keys(PHASES) as Phase[];
  const done = STEPS.filter((s) => sprint.status[s.n] === "done").length;

  return (
    <MeContext.Provider value={{ me, choose: ident.choose }}>
    <div className="shell">
      <aside className="sidebar">
        <Link href="/" className="brand">Foundation Sprint</Link>
        <div className="sprint-name">{sprint.name}</div>
        <div className="progress"><span style={{ width: `${(done / STEPS.length) * 100}%` }} /></div>
        <nav>
          {phases.map((ph) => (
            <div key={ph} className="phase">
              <div className="phase-label">{PHASES[ph].label} <span>{PHASES[ph].day}</span></div>
              {STEPS.filter((s) => s.phase === ph).map((s) => {
                const slot = stepSlot(sprint.setup.format, s.n);
                const brk = breakRow(s.key);
                return (
                <div key={s.n}>
                <button
                  key={s.n}
                  className={`navstep ${s.n === sprint.current ? "current" : ""} st-${sprint.status[s.n]} ${live.has(s.n) || s.optional ? "" : "offplan"}`}
                  onClick={() => go(s.n)}
                  disabled={!drive}
                  title={!drive ? "The Facilitator moves the group between steps" : live.has(s.n) || s.optional ? "" : "Not in this sprint format (homework or skipped), still open"}
                >
                  <span className="icon">{ICON[sprint.status[s.n]]}</span>
                  <span className="num">{s.n}</span>
                  <span className="t">{s.title}</span>
                  <span className="min" title={s.minutes ? `${s.minutes} min` : ""}>{slot ? `${plan.length > 1 ? `D${slot.day} ` : ""}${clock(slot.start)}` : s.minutes ? `${s.minutes}′` : ""}</span>
                </button>
                {brk && <div className="navbreak"><span>☕</span><span>{brk.label}, {brk.minutes} min</span><span className="min">{clock(brk.start)}</span></div>}
                {s.key === "manifesto" && plan.length > 1 && <div className="navbreak day"><span>☾</span><span>End of Day 1</span><span className="min">{clock(plan[0].end)}</span></div>}
                </div>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          {team && meP && (
            <div className="whoami">
              <div><strong>{meP.name}</strong> · {ROLE_LABEL[meP.role]}</div>
              <button className="link small" onClick={() => ident.choose(null)}>Switch person</button>
            </div>
          )}
          <Link href={`/sprint/${sprint.id}/report`} className="btn primary">Sprint report</Link>
          <Link href={`/sprint/${sprint.id}/review`} className="btn">Decider review</Link>
          <Link href={`/sprint/${sprint.id}/print`} className="btn">Print one-pager</Link>
          <div className="muted small">{ai ? (ai.ai ? `AI rivals: ${ai.model}` : "Built-in prompts (no API key)") : ""}</div>
        </div>
      </aside>

      <main className="main">
        {sprint.breakTimer && <BreakPanel sprint={sprint} end={() => update((d) => { d.breakTimer = undefined; })} canEnd={drive} />}
        <header className="step-head">
          <div className="crumbs">
            {PHASES[step.phase].day} · {step.optional ? `Step ${step.n} (optional)` : `Step ${step.n} of ${LAST_CORE_STEP} · ${timeLabel(step)}`} · Output: {step.output}
          </div>
          <h1>{step.title}{(() => { const st = stepStatus(sprint, step.key); return st && <span className={`step-status ${st.state}`}>{st.text}</span>; })()}</h1>
          <p className="explain">{step.explain}</p>
          {step.prompts.length > 0 && (
            <ul className="prompts">
              {step.prompts.map((p) => <li key={p}>{p}</li>)}
            </ul>
          )}
          <Timer step={step} sprint={sprint} update={update} />
        </header>

        <section className="step-body">
          <StepBody step={step} sprint={sprint} update={update} go={go} />
        </section>

        {(gate.blocks.length > 0 || gate.warns.length > 0) && (
          <div className="gate">
            {gate.blocks.map((b) => <div key={b} className="flag">Before moving on: {b}</div>)}
            {gate.warns.map((w) => <div key={w} className="flag warn">! {w}</div>)}
          </div>
        )}
        <footer className="step-foot">
          {drive ? (
            <>
              <button disabled={prevStep(step.n) === null} onClick={() => go(prevStep(step.n)!)}>← Back</button>
              <span className="spacer" />
              <button onClick={() => finish("skipped")}>Skip for now</button>
              <button className="primary" disabled={gate.blocks.length > 0} title={gate.blocks.join(" ")} onClick={() => finish("done")}>
                {nextStep(step.n) === null ? "Mark done" : `Done, next: ${getStep(nextStep(step.n)!).title} →`}
              </button>
            </>
          ) : (
            <span className="muted">The Facilitator moves the group to the next step. Your screen follows along.</span>
          )}
        </footer>
      </main>
    </div>
    </MeContext.Provider>
  );
}

/** A break or the end of Day 1, shown on every screen until the Facilitator ends it. */
function BreakPanel({ sprint, end, canEnd }: { sprint: Sprint; end: () => void; canEnd: boolean }) {
  const b = sprint.breakTimer!;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  if (b.minutes === 0)
    return (
      <div className="breakpanel day">
        <div><strong>That's Day 1.</strong> Print the Mini Manifesto and put it where everyone can see it tomorrow. Day 2 starts at 10:00 with the approaches.</div>
        {canEnd && <button className="primary" onClick={end}>Start Day 2</button>}
      </div>
    );
  const left = b.startedAt + b.minutes * 60_000 - now;
  const mm = Math.max(0, Math.ceil(left / 60_000));
  const brk = breakAfter(sprint.setup.format, b.after);
  return (
    <div className="breakpanel">
      <div>
        <strong>{brk?.label ?? "Break"}: {b.minutes} minutes.</strong> Step away from the screen, stretch, get a snack.{" "}
        {left > 0 ? <span className="muted">{mm} min left.</span> : <span>Time to start again.</span>}
      </div>
      {canEnd && <button className={left > 0 ? "" : "primary"} onClick={end}>{left > 0 ? "End the break early" : "Back to work"}</button>}
    </div>
  );
}

/** Team mode: pick who you are in this tab. */
function JoinGate({ sprint, choose }: { sprint: Sprint; choose: (id: string) => void }) {
  return (
    <main className="center join">
      <div className="brand">Foundation Sprint</div>
      <h1>{sprint.name}</h1>
      <p className="muted">Who's at this screen? Each person uses their own tab or device, so their notes and votes stay private until the reveal.</p>
      <div className="join-list">
        {sprint.participants.map((p) => (
          <button key={p.id} onClick={() => choose(p.id)}>
            <strong>{p.name}</strong>
            <span className="muted small">{ROLE_LABEL[p.role]}</span>
          </button>
        ))}
      </div>
      <Link href="/" className="muted small">Back to sprints</Link>
    </main>
  );
}
