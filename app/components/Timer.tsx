"use client";

import { useEffect, useState } from "react";
import { currentPart } from "@/lib/schedule";
import type { StepDef } from "@/lib/steps";
import type { Sprint } from "@/lib/types";
import type { Update } from "./useSprint";

const fmt = (ms: number) => {
  const neg = ms < 0;
  const t = Math.abs(Math.round(ms / 1000));
  return `${neg ? "+" : ""}${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

/** Suggested timebox for a step. The user can start, pause, extend, reset or hide it. */
export function Timer({ step, sprint, update }: { step: StepDef; sprint: Sprint; update: Update }) {
  const t = sprint.timers[step.n] ?? { extraMin: 0, elapsedMs: 0 };
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!t.runningSince) return;
    const i = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(i);
  }, [t.runningSince]);

  if (!step.minutes) return <div className="timer muted">{step.fillIn ? "A quick fill-in page: read it out, fix anything that sounds off, move on." : "No timebox, take as long as you need"}</div>;

  const totalMs = (step.minutes + t.extraMin) * 60_000;
  const elapsed = t.elapsedMs + (t.runningSince ? now - t.runningSince : 0);
  const left = totalMs - elapsed;
  const set = (patch: Partial<typeof t>) =>
    update((d) => {
      d.timers[step.n] = { ...(d.timers[step.n] ?? { extraMin: 0, elapsedMs: 0 }), ...patch };
    });

  if (t.hidden)
    return (
      <div className="timer muted">
        Suggested {step.minutes} min · <button className="link" onClick={() => set({ hidden: false })}>show timer</button>
      </div>
    );

  const pct = Math.min(100, (elapsed / totalMs) * 100);
  const part = currentPart(step, elapsed / 60_000);
  // Part boundaries as marks on the bar, scaled to the step's own minutes (extra minutes stretch the last part).
  const marks: number[] = [];
  if (step.parts) {
    let acc = 0;
    for (const p of step.parts.slice(0, -1)) { acc += p.minutes; marks.push((acc / (step.minutes + t.extraMin)) * 100); }
  }
  return (
    <div className={`timer ${left < 0 ? "over" : ""}`} aria-label="Step timer">
      <div className="timer-clock">{fmt(left)}</div>
      <div className="timer-body">
        <div className="timer-bar"><span style={{ width: `${pct}%` }} />{marks.map((m) => <i key={m} className="timer-mark" style={{ left: `${m}%` }} />)}</div>
        {step.parts && part && (
          <div className="timer-parts">
            {step.parts.map((p, i) => (
              <span key={p.label} className={i === part.index && elapsed > 0 ? "on" : i < part.index ? "past" : ""}>{i + 1} · {p.label} <b>{p.minutes}′</b></span>
            ))}
          </div>
        )}
        <div className="timer-meta">
          Suggested {step.minutes}
          {step.maxMinutes ? `–${step.maxMinutes}` : ""} min{t.extraMin ? ` + ${t.extraMin}` : ""}
          {left < 0 && " · over time, which is fine if it's useful"}
        </div>
      </div>
      <div className="timer-actions">
        {t.runningSince ? (
          <button onClick={() => set({ elapsedMs: elapsed, runningSince: undefined })}>Pause</button>
        ) : (
          <button className="primary" onClick={() => set({ runningSince: Date.now() })}>{elapsed ? "Resume" : "Start"}</button>
        )}
        <button onClick={() => set({ extraMin: t.extraMin + 5 })} title="Add five minutes">+5 min</button>
        <button onClick={() => set({ elapsedMs: 0, runningSince: undefined, extraMin: 0 })}>Reset</button>
        <button className="link" onClick={() => set({ hidden: true, runningSince: undefined, elapsedMs: elapsed })}>Ignore</button>
      </div>
    </div>
  );
}
