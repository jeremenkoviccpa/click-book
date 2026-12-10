"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { liveSteps, nextStep, PHASES, prevStep, STEPS, timeLabel, getStep, type Phase } from "@/lib/steps";
import type { StepStatus } from "@/lib/types";
import { Timer } from "./Timer";
import { useSprint } from "./useSprint";
import { StepBody } from "./StepBody";

const ICON: Record<StepStatus, string> = { todo: "○", active: "◐", done: "●", skipped: "↷" };

export function SprintApp({ id }: { id: string }) {
  const { sprint, update, missing } = useSprint(id);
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
  if (!sprint) return <main className="center muted">Loading…</main>;

  const step = getStep(sprint.current);
  const live = new Set(liveSteps(sprint.setup.format));
  const go = (n: number) =>
    update((d) => {
      if (d.status[d.current] === "active") d.status[d.current] = "todo";
      d.current = n;
      if (d.status[n] === "todo") d.status[n] = "active";
    });
  const finish = (how: "done" | "skipped") =>
    update((d) => {
      d.status[d.current] = how;
      const nx = nextStep(d.current);
      if (nx !== null) {
        d.current = nx;
        if (d.status[nx] === "todo") d.status[nx] = "active";
      }
    });

  const phases = Object.keys(PHASES) as Phase[];
  const done = STEPS.filter((s) => sprint.status[s.n] === "done").length;

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href="/" className="brand">Foundation Sprint</Link>
        <div className="sprint-name">{sprint.name}</div>
        <div className="progress"><span style={{ width: `${(done / STEPS.length) * 100}%` }} /></div>
        <nav>
          {phases.map((ph) => (
            <div key={ph} className="phase">
              <div className="phase-label">{PHASES[ph].label} <span>{PHASES[ph].day}</span></div>
              {STEPS.filter((s) => s.phase === ph).map((s) => (
                <button
                  key={s.n}
                  className={`navstep ${s.n === sprint.current ? "current" : ""} st-${sprint.status[s.n]} ${live.has(s.n) || s.optional ? "" : "offplan"}`}
                  onClick={() => go(s.n)}
                  title={live.has(s.n) || s.optional ? "" : "Not in this sprint format (homework or skipped), still open"}
                >
                  <span className="icon">{ICON[sprint.status[s.n]]}</span>
                  <span className="num">{s.n}</span>
                  <span className="t">{s.title}</span>
                  <span className="min">{s.minutes ? `${s.minutes}′` : ""}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <Link href={`/sprint/${sprint.id}/print`} className="btn">Print one-pager</Link>
          <div className="muted small">{ai ? (ai.ai ? `AI rivals: ${ai.model}` : "Built-in prompts (no API key)") : ""}</div>
        </div>
      </aside>

      <main className="main">
        <header className="step-head">
          <div className="crumbs">
            {PHASES[step.phase].day} · {step.optional ? `Step ${step.n} (optional)` : `Step ${step.n} of 18 · ${timeLabel(step)}`} · Output: {step.output}
          </div>
          <h1>{step.title}</h1>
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

        <footer className="step-foot">
          <button disabled={prevStep(step.n) === null} onClick={() => go(prevStep(step.n)!)}>← Back</button>
          <span className="spacer" />
          <button onClick={() => finish("skipped")}>Skip for now</button>
          <button className="primary" onClick={() => finish("done")}>
            {nextStep(step.n) === null ? "Mark done" : `Done, next: ${getStep(nextStep(step.n)!).title} →`}
          </button>
        </footer>
      </main>
    </div>
  );
}
