"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { applyAxisOrder, chartFlags, diffPoints, rankAxisPairs, rankOnAxis } from "@/lib/chart";
import { builtInResponse, localPushback, type CoachResponse, type ScaleIdea } from "@/lib/coach";
import { assembleHypothesis, SENTENCE_MAX_WORDS, SLOT_LABELS, SLOT_MAX_WORDS, SLOT_SOURCE_STEP } from "@/lib/hypothesis";
import { deciderName, isLocked, lockedText } from "@/lib/locked";
import { builtInPlain, plainLines, plainProblems, sprintTerms, summaryDigest } from "@/lib/summary";
import { builtInVerdict, VERDICT_MAX_WORDS, verdictDigest, verdictLines, verdictWordCount, type VerdictKey } from "@/lib/verdict";
import { ADVANTAGE_TAGS, COMPETITOR_TAGS, OPTION_TAGS, PRINCIPLE_TAGS, SCORECARD } from "@/lib/method";
import { isDecided } from "@/lib/decider";
import { CUSTOM_LENS_MAX, optionSpread } from "@/lib/gates";
import { MAX_STRENGTHS, strengthLabels, suggestPlacement, suggestStrengths, uncitedPlacements } from "@/lib/strengths";
import { approachTitle, builtInStory, checkWhy, STORY_PANELS, storyFor } from "@/lib/story";
import { Storyboard } from "./Storyboard";
import { advantage, approachColor, approachLetter, approaches, assignLetters, competitors, decisionsDigest, firstPick, gorilla, lensWins, noteText, pickedNotes, scaleById, uid } from "@/lib/sprint";
import { liveSteps, suggestedMinutes, type StepDef } from "@/lib/steps";
import { clock, dayPlan, dayTotals, DAY_END } from "@/lib/schedule";
import { offlineMessage, READY_ITEMS, readyCount } from "@/lib/prep";
import { assignRole, canDecide, isTeam, MAX_TEAM, myScaleVotes, myScore, ROLE_LABEL, scaleVoteCounts, scorers, setScore, syncSetupNames, toggleScaleVote } from "@/lib/team";
import type { HypothesisSlot, Lens, Role, Scale, Sprint } from "@/lib/types";
import { NoteBoard } from "./NoteBoard";
import { TestRounds } from "./TestRounds";
import { ApproachResearch, CompetitionResearch } from "./Research";
import { builtInTestPlan, TEST_PLAN_FIELDS, testPlanText, weakestParts } from "@/lib/testplan";
import { researchDigest } from "@/lib/research";
import { Quad, type QuadPoint } from "./Quad";
import { coach, useMe, type Update } from "./useSprint";

/** v1 is solo with the user as Decider. Team mode is built but hidden until it's switched on. */
const TEAM_ENABLED = process.env.NEXT_PUBLIC_TEAM_MODE === "1";

interface P {
  sprint: Sprint;
  update: Update;
  go: (n: number) => void;
}

export function StepBody({ step, ...p }: P & { step: StepDef }) {
  switch (step.kind) {
    case "setup": return <Setup {...p} />;
    case "reset": return <Reset />;
    case "board": return <Board key={step.key} step={step} {...p} />;
    case "basics": return <BasicsCard {...p} />;
    case "classic": return <ScaleTable {...p} custom={false} />;
    case "custom": return <CustomScales {...p} />;
    case "pick": return <PickScales {...p} />;
    case "chart": return <DiffChart {...p} />;
    case "manifesto": return <Manifesto {...p} />;
    case "summaries": return <Summaries {...p} />;
    case "strengths": return <Strengths {...p} />;
    case "lenses": return <Lenses {...p} />;
    case "customLenses": return <CustomLenses {...p} />;
    case "decide": return <Decide {...p} />;
    case "hypothesis": return <Hypothesis {...p} />;
    case "test": return <FirstTest {...p} />;
  }
}

const Missing = ({ what, step, go }: { what: string; step: number; go: (n: number) => void }) => (
  <div className="missing">
    {what} isn't decided yet. <button className="link" onClick={() => go(step)}>Go to step {step}</button>, or carry on and come back later.
  </div>
);

// ---------------- Setup / Reset ----------------

function Setup({ sprint, update }: P) {
  const s = sprint.setup;
  const set = (patch: Partial<Sprint["setup"]>) =>
    update((d) => {
      d.setup = { ...d.setup, ...patch };
      if (patch.project !== undefined) d.name = patch.project || "Untitled sprint";
    });
  const total = suggestedMinutes(s.format);
  return (
    <div className="form">
      <label>Project<input value={s.project} onChange={(e) => set({ project: e.target.value })} placeholder="e.g. Closish" /></label>
      <label>One-line context (optional; helps the rivals)
        <textarea value={s.context} onChange={(e) => set({ context: e.target.value })} rows={2} placeholder="What exists today, what you're unsure about" />
      </label>
      {s.mode === "solo" && <label>Decider<input value={s.decider} onChange={(e) => set({ decider: e.target.value })} placeholder="Who has the final say?" /></label>}
      <fieldset>
        <legend>Already decided by the Decider (optional)</legend>
        <p className="muted small">If the Decider has already said who it's for or what the problem is, write it here in their words. Steps 2 and 3 then use it as is: no rival answers, no rewording, and everything after builds on it.</p>
        <label>Customer<textarea rows={2} value={s.locked?.customer ?? ""} onChange={(e) => set({ locked: { ...s.locked, customer: e.target.value } })} placeholder="Leave empty to decide it in step 2" /></label>
        <label>Problem<textarea rows={2} value={s.locked?.problem ?? ""} onChange={(e) => set({ locked: { ...s.locked, problem: e.target.value } })} placeholder="Leave empty to decide it in step 3" /></label>
        <label>Picks made by someone else? (optional)<input value={s.standIn ?? ""} onChange={(e) => set({ standIn: e.target.value })} placeholder="e.g. proposals drafted by the facilitator, for the Decider to review" /></label>
      </fieldset>
      <fieldset>
        <legend>Mode</legend>
        <label className="radio"><input type="radio" checked={s.mode === "solo"} onChange={() => set({ mode: "solo" })} /> Solo: I'm the Decider and the agent plays the team of rivals</label>
        {(TEAM_ENABLED || s.mode === "team") && (
          <label className="radio"><input type="radio" checked={s.mode === "team"} onChange={() => set({ mode: "team" })} /> Team: up to {MAX_TEAM} people, each on their own screen, with one Decider</label>
        )}
      </fieldset>
      {s.mode === "team" && <Roster sprint={sprint} update={update} />}
      <fieldset>
        <legend>Format</legend>
        {([
          ["two-day", "Two days: the full sprint"],
          ["one-day", "One day: Basics done beforehand as homework"],
          ["differentiation", "Day 1 only: when the approach is already fixed"],
          ["opportunity", "Day 2 only: comparing approaches for a known product"],
        ] as const).map(([v, label]) => (
          <label key={v} className="radio"><input type="radio" checked={s.format === v} onChange={() => set({ format: v })} /> {label}</label>
        ))}
      </fieldset>
      <p className="muted">
        Suggested working time for this format: about {Math.round(total / 6) / 10} hours across {liveSteps(s.format).length} steps, plus breaks. Every timer can be stretched, cut or ignored, and any step can be skipped and revisited.
      </p>
      <DayPlanTable sprint={sprint} />
      <BeforeTheSprint sprint={sprint} update={update} />
    </div>
  );
}

/** The days as a timetable, with breaks, so the team can block the right hours. */
function DayPlanTable({ sprint }: { sprint: Sprint }) {
  const days = dayPlan(sprint.setup.format);
  return (
    <fieldset>
      <legend>The schedule</legend>
      <div className="dayplan">
        {days.map((d) => {
          const tot = dayTotals(d);
          return (
            <div key={d.day} className="dayplan-day">
              <h4>{days.length > 1 ? `Day ${d.day}` : "The day"} <span className="muted small">{clock(d.start)} to {clock(d.end)} · {Math.round(tot.work / 6) / 10} h of work, {tot.breaks} min of breaks</span></h4>
              <table>
                <tbody>
                  {d.items.map((it, i) => it.kind === "step" ? (
                    <tr key={i}><td className="when">{clock(it.start)}</td><td>{it.step.title}</td><td className="muted small">{it.step.minutes ? `${it.step.minutes} min` : "fill in"}</td></tr>
                  ) : (
                    <tr key={i} className="brk"><td className="when">{clock(it.start)}</td><td>{it.brk.label}</td><td className="muted small">{it.end - it.start} min</td></tr>
                  ))}
                </tbody>
              </table>
              {d.end > DAY_END && <div className="flag warn">! This runs past 16:00. Cut talk where it isn't helping, or split it over two days.</div>}
            </div>
          );
        })}
      </div>
      <p className="muted small">Times are a guide. Each day aims to finish by 15:30 so there's room to run over; take a break every 60 to 90 minutes.</p>
    </fieldset>
  );
}

/** What has to be true before Day 1, and the offline note everyone sends. */
function BeforeTheSprint({ sprint, update }: { sprint: Sprint; update: Update }) {
  const s = sprint.setup;
  const msg = offlineMessage(sprint);
  return (
    <fieldset>
      <legend>Before the sprint ({readyCount(sprint)}/{READY_ITEMS.length})</legend>
      {READY_ITEMS.map((r) => (
        <label key={r.id} className="check ready">
          <input type="checkbox" checked={!!s.ready?.[r.id]} onChange={(e) => update((d) => { d.setup.ready = { ...(d.setup.ready ?? {}), [r.id]: e.target.checked }; })} />
          <span><strong>{r.label}</strong> <span className="muted small">{r.why}</span></span>
        </label>
      ))}
      <div className="row">
        <label className="small">Sprint days<input value={s.dates ?? ""} placeholder="e.g. Tue 16 and Wed 17 Dec" onChange={(e) => update((d) => { d.setup.dates = e.target.value; })} /></label>
        <label className="small">For anything urgent, contact<input value={s.urgentContact ?? ""} placeholder="Name and how to reach them" onChange={(e) => update((d) => { d.setup.urgentContact = e.target.value; })} /></label>
      </div>
      <div className="card offline">
        <div className="muted small">Offline note: send it to everyone you work with, and use it as your out-of-office</div>
        <p>{msg}</p>
        <button onClick={() => navigator.clipboard?.writeText(msg)}>Copy note</button>
      </div>
    </fieldset>
  );
}

/** Team roster: names and roles. Whoever builds the roster becomes its first person in this tab. */
function Roster({ sprint, update }: { sprint: Sprint; update: Update }) {
  const { me, choose } = useMe();
  const [name, setName] = useState("");
  const add = () => {
    const n = name.trim();
    if (!n || sprint.participants.length >= MAX_TEAM) return;
    const id = uid("p");
    const first = sprint.participants.length === 0;
    update((d) => {
      // The first person defaults to Decider; everyone after that joins as a team member.
      d.participants.push({ id, name: n, role: first ? "decider" : "member" });
      syncSetupNames(d);
    });
    if (first || !me) choose(id);
    setName("");
  };
  const link = (id: string) => (typeof window === "undefined" ? "" : `${window.location.origin}/sprint/${sprint.id}?as=${id}`);
  return (
    <fieldset className="roster">
      <legend>Team ({sprint.participants.length}/{MAX_TEAM})</legend>
      {sprint.participants.map((p) => (
        <div key={p.id} className="roster-row">
          <input value={p.name} onChange={(e) => update((d) => { const x = d.participants.find((z) => z.id === p.id); if (x) x.name = e.target.value; syncSetupNames(d); })} aria-label="Name" />
          <select value={p.role} onChange={(e) => update((d) => assignRole(d, p.id, e.target.value as Role))} aria-label={`${p.name} role`}>
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
          {p.id === me ? <span className="muted small">this tab</span> : <a className="small" href={link(p.id)} target="_blank" rel="noreferrer">Open as {p.name || "them"} ↗</a>}
          <button className="mini" onClick={() => update((d) => { d.participants = d.participants.filter((z) => z.id !== p.id); syncSetupNames(d); })} title="Remove">×</button>
        </div>
      ))}
      {sprint.participants.length < MAX_TEAM && (
        <div className="composer">
          <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder={sprint.participants.length ? "Add a teammate" : "Your name (you start as the Decider)"} aria-label="Teammate name" />
          <button onClick={add}>Add</button>
        </div>
      )}
      {!sprint.participants.some((p) => p.role === "decider") && sprint.participants.length > 0 && <div className="flag warn">! Pick a Decider: someone has to make the final calls.</div>}
      <p className="muted small">
        Each person works in their own tab and sees only their own notes until the Facilitator reveals them. Votes stay hidden until the Decider's turn,
        and slider scores are combined as the team median. For now sprints live in this browser, so the tabs need to be on this computer; the shared
        backend for separate devices is next.
      </p>
    </fieldset>
  );
}

function Reset() {
  return (
    <div className="cards">
      <div className="card"><h3>Get started, not perfect</h3><p>Today's answers are guesses you'll test next week. A clear wrong answer teaches you more than a vague right one.</p></div>
      <div className="card"><h3>Work alone, together</h3><p>Write your own answers before you see anyone else's, including the rivals'. Then compare, vote quietly and let the Decider choose.</p></div>
      <div className="card"><h3>The Decider decides</h3><p>Votes and rival opinions are advice. When it's time to choose, one person picks and the sprint moves on.</p></div>
      <div className="card"><h3>Time is a guide</h3><p>Each step shows a suggested timebox. Add minutes when the discussion is useful, and skip ahead when it isn't.</p></div>
    </div>
  );
}

// ---------------- Note-and-Vote steps ----------------

/** Steps 2 and 3 when the Decider set the answer up front: shown as is, not up for a vote. */
function LockedBasic({ sprint, field }: { sprint: Sprint; field: "customer" | "problem" }) {
  return (
    <div className="card locked">
      <div className="muted small">Set by {deciderName(sprint)} (Decider) · locked</div>
      <p><strong>{lockedText(sprint, field)}</strong></p>
      <p className="muted small">This is the Decider's own wording, so there are no rival answers here and every later step builds on it. To change it, edit it in Setup.</p>
    </div>
  );
}

function Board({ step, sprint, update }: P & { step: StepDef }) {
  switch (step.board) {
    case "customer":
      if (isLocked(sprint, "customer")) return <LockedBasic sprint={sprint} field="customer" />;
      return <NoteBoard board="customer" sprint={sprint} update={update} pick={{ mode: "one" }} placeholder="Who are you building for? Plain words, one per note" />;
    case "problem":
      if (isLocked(sprint, "problem")) return <LockedBasic sprint={sprint} field="problem" />;
      return <NoteBoard board="problem" sprint={sprint} update={update} pick={{ mode: "one" }} placeholder={`What's the problem for ${firstPick(sprint, "customer") || "them"}?`} />;
    case "advantages":
      return <NoteBoard board="advantages" sprint={sprint} update={update} tags={ADVANTAGE_TAGS} pick={{ mode: "perTag" }} votesPerPerson={2} />;
    case "competition":
      return (
        <>
          <NoteBoard board="competition" sprint={sprint} update={update} tags={COMPETITOR_TAGS} pick={{ mode: "many", min: 3, max: 5 }} gorilla placeholder="One alternative per note: product name, workaround or 'do nothing'" />
          {pickedNotes(sprint, "competition").length > 0 && !sprint.boards.competition.gorillaId && (
            <div className="missing">Which one do customers open first when the problem shows up? Mark it as the 800-pound gorilla (🦍): the one you most need to beat.</div>
          )}
          <CompetitionResearch sprint={sprint} update={update} />
        </>
      );
    case "principles":
      return (
        <>
          <NoteBoard board="principles" sprint={sprint} update={update} tags={PRINCIPLE_TAGS} pick={{ mode: "many", min: 2, max: 4 }} maxPicks={sprint.allowFourthPrinciple ? 4 : 3} reword placeholder="Advice for a new hire: 'When X, we choose Y'" />
          <label className="muted small check">
            <input type="checkbox" checked={!!sprint.allowFourthPrinciple} onChange={(e) => update((d) => { d.allowFourthPrinciple = e.target.checked; })} />
            The Decider allows a fourth principle
          </label>
        </>
      );
    case "options":
      return (
        <>
          <NoteBoard board="options" sprint={sprint} update={update} tags={OPTION_TAGS} flat pick={{ mode: "many", min: 3, max: 7 }} votesPerPerson={4} placeholder="One path per note: a short name, then what it is and how it reaches the customer" />
          <OptionSpreadBar sprint={sprint} />
        </>
      );
    default:
      return null;
  }
}

/** The mix of approach kinds, so the board stays a set of different paths. */
function OptionSpreadBar({ sprint }: { sprint: Sprint }) {
  const sp = optionSpread(sprint);
  if (!sp.total) return null;
  return (
    <div className="spread">
      {OPTION_TAGS.map((t) => (
        <span key={t.tag} className={`chip ${sp.missing.includes(t.tag) ? "need" : ""}`} title={t.hint}>{t.label}: {sp.counts[t.tag]}</span>
      ))}
      <span className="muted small">{pickedNotes(sprint, "options").length ? "Counting the kept approaches." : "Counting every note until the Decider keeps some."}</span>
    </div>
  );
}

function BasicsCard({ sprint, go }: P) {
  const comps = competitors(sprint);
  const g = gorilla(sprint);
  const row = (label: string, value: string, step: number) => (
    <div className="kv">
      <span>{label}</span>
      {value ? <strong>{value}</strong> : <button className="link" onClick={() => go(step)}>Not decided, go to step {step}</button>}
    </div>
  );
  return (
    <div className="card basics">
      <h3>The Basics: {sprint.setup.project}</h3>
      {row(isLocked(sprint, "customer") ? `Customer (set by ${deciderName(sprint)})` : "Customer", firstPick(sprint, "customer"), 2)}
      {row(isLocked(sprint, "problem") ? `Problem (set by ${deciderName(sprint)})` : "Problem", firstPick(sprint, "problem"), 3)}
      {row("Capability", advantage(sprint, "capability"), 4)}
      {row("Insight", advantage(sprint, "insight"), 4)}
      {row("Motivation", advantage(sprint, "motivation"), 4)}
      {row("800-pound gorilla", g?.text ?? "", 5)}
      {row("Other alternatives", comps.filter((c) => c.id !== g?.id).map((c) => c.text).join(" · "), 5)}
    </div>
  );
}

// ---------------- Differentiation ----------------

function ScaleTable({ sprint, update, custom, go }: P & { custom: boolean }) {
  const { me } = useMe();
  const team = isTeam(sprint);
  const comps = competitors(sprint);
  const scales = sprint.scales.filter((s) => s.custom === custom);
  if (!comps.length) return <Missing what="The competition" step={5} go={go} />;
  const set = (scaleId: string, entity: string, v: number) =>
    update((d) => {
      const sc = d.scales.find((x) => x.id === scaleId);
      if (sc) setScore(d, sc, me, entity, v);
    });
  const entities = [{ id: "us", label: sprint.setup.project || "Us", us: true }, ...comps.map((c) => ({ id: c.id, label: c.text, us: false }))];
  return (
    <>
      <div className="legend">
        <span className="chip us">● {sprint.setup.project || "Us"} (realistic best version)</span>
        {comps.map((c) => <span key={c.id} className="chip">{c.id === sprint.boards.competition.gorillaId ? "🦍 " : ""}{c.text}</span>)}
      </div>
      {team && <p className="muted small">Score on your own first. These sliders are yours; the chart uses the team median.</p>}
      {scales.length === 0 && <div className="empty">No custom scales yet.</div>}
    <div className="scales">
      {scales.map((sc) => (
        <div key={sc.id} className="scale">
          <div className="scale-head">
            <span>{sc.left}</span>
            <strong>{sc.left} ↔ {sc.right}</strong>
            {team && <span className="muted small">{scorers(sc)} scored</span>}
            <span>{sc.right}</span>
            {sc.custom && <button className="mini" onClick={() => update((d) => { d.scales = d.scales.filter((x) => x.id !== sc.id); d.scaleVotes = d.scaleVotes.filter((v) => v !== sc.id); for (const k in d.scaleVotesBy ?? {}) d.scaleVotesBy![k] = d.scaleVotesBy![k].filter((v) => v !== sc.id); d.axes = d.axes.map((a) => (a === sc.id ? null : a)) as Sprint["axes"]; })}>×</button>}
          </div>
          {entities.map((e) => (
            <label key={e.id} className={`slider ${e.us ? "us" : ""}`}>
              <span className="who">{e.label}</span>
              <input type="range" min={0} max={100} value={myScore(sprint, sc, me, e.id)} onChange={(ev) => set(sc.id, e.id, Number(ev.target.value))} aria-label={`${e.label} on ${sc.left} to ${sc.right}`} />
              <span className="val" title={team ? `Team median ${sc.scores[e.id] ?? 50}` : ""}>{myScore(sprint, sc, me, e.id)}{team && <span className="muted small"> · team {sc.scores[e.id] ?? 50}</span>}</span>
            </label>
          ))}
        </div>
      ))}
    </div>
    </>
  );
}

function CustomScales(p: P) {
  const { sprint, update } = p;
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [ideas, setIdeas] = useState<ScaleIdea[]>([]);
  const [src, setSrc] = useState("");
  const [busy, setBusy] = useState(false);
  const warn = right ? localPushback("scale", [{ id: "x", text: right }])[0] : undefined;
  const add = (l: string, r: string) => {
    if (!l.trim() || !r.trim()) return;
    update((d) => { d.scales.push({ id: uid("sc"), left: l.trim(), right: r.trim(), custom: true, scores: { us: 50 } }); });
  };
  const suggest = async () => {
    setBusy(true);
    const body = { task: "scales", notes: [], digest: decisionsDigest(sprint), existing: sprint.scales.map((s) => `${s.left} ↔ ${s.right}`) };
    const r = (await coach<CoachResponse>(body)) ?? builtInResponse(body as never);
    setIdeas(r.scales ?? []);
    setSrc(r.source === "claude" ? "Claude" : "built-in prompts");
    setBusy(false);
  };
  return (
    <>
      <div className="composer">
        <input value={left} onChange={(e) => setLeft(e.target.value)} placeholder="Weak opposite (left)" aria-label="Left pole" />
        <span>↔</span>
        <input value={right} onChange={(e) => setRight(e.target.value)} placeholder="Good thing customers want (right)" aria-label="Right pole" onKeyDown={(e) => { if (e.key === "Enter") { add(left, right); setLeft(""); setRight(""); } }} />
        <button onClick={() => { add(left, right); setLeft(""); setRight(""); }}>Add scale</button>
        <button className="accent" onClick={suggest} disabled={busy}>{busy ? "Thinking…" : "Rivals: suggest scales"}</button>
      </div>
      {warn && <div className="pushback"><strong>Facilitator pushback</strong><div className="pb-item">{warn.issue} <em>Try: {warn.suggestion}</em></div></div>}
      {ideas.length > 0 && (
        <div className="ideas">
          <div className="muted small">Suggestions from {src}. Click to add:</div>
          {ideas.map((i) => (
            <button key={i.left + i.right} className="idea" onClick={() => { add(i.left, i.right); setIdeas(ideas.filter((x) => x !== i)); }}>
              <strong>{i.left} ↔ {i.right}</strong><span>{i.why}</span>
            </button>
          ))}
        </div>
      )}
      <ScaleTable {...p} custom />
    </>
  );
}

function PickScales({ sprint, update }: P) {
  const { me } = useMe();
  const team = isTeam(sprint);
  const decider = canDecide(sprint, me);
  const mine = myScaleVotes(sprint, me);
  const counts = scaleVoteCounts(sprint);
  const toggle = (id: string) => update((d) => toggleScaleVote(d, me, id));
  const voted = sprint.scales.filter((s) => counts[s.id]);
  // The Decider chooses from the scales that got votes, most votes first.
  const pool = voted.length ? [...voted].sort((a, b) => counts[b.id] - counts[a.id]) : sprint.scales;
  const best = rankAxisPairs(sprint);
  const setAxis = (i: 0 | 1, id: string) => update((d) => { d.axes[i] = id || null; });
  return (
    <div className="pick">
      <h3>1 · Vote for your top 6 ({mine.length}/6)</h3>
      <div className="scale-chips">
        {sprint.scales.map((s) => (
          <button key={s.id} className={`chip-btn ${mine.includes(s.id) ? "on" : ""}`} onClick={() => toggle(s.id)}>
            {s.left} ↔ <strong>{s.right}</strong> <span className="muted small">us {s.scores.us ?? 50}{team && counts[s.id] ? ` · ${counts[s.id]} vote${counts[s.id] > 1 ? "s" : ""}` : ""}</span>
          </button>
        ))}
      </div>
      <h3>2 · Decider picks two</h3>
      {!decider && <p className="muted small">Waiting for the Decider to pick the two axes.</p>}
      <div className="axis-pick">
        <label>Horizontal axis
          <select disabled={!decider} value={sprint.axes[0] ?? ""} onChange={(e) => setAxis(0, e.target.value)}>
            <option value="">Choose…</option>
            {pool.map((s) => <option key={s.id} value={s.id} disabled={s.id === sprint.axes[1]}>{s.left} ↔ {s.right}</option>)}
          </select>
        </label>
        <label>Vertical axis
          <select disabled={!decider} value={sprint.axes[1] ?? ""} onChange={(e) => setAxis(1, e.target.value)}>
            <option value="">Choose…</option>
            {pool.map((s) => <option key={s.id} value={s.id} disabled={s.id === sprint.axes[0]}>{s.left} ↔ {s.right}</option>)}
          </select>
        </label>
      </div>
      {best.length > 0 && (
        <div className="ideas">
          <div className="muted small">Pairs where your scores leave you most alone in the top-right:</div>
          {best.map((b) => {
            const x = scaleById(sprint, b.x)!, y = scaleById(sprint, b.y)!;
            return (
              <button key={b.x + b.y} className="idea" disabled={!decider} onClick={() => update((d) => { d.axes = [b.x, b.y]; })}>
                <strong>{x.right} × {y.right}</strong><span>nearest competitor {b.score} points away</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DiffChart({ sprint, update, go }: P) {
  const { me } = useMe();
  const decider = canDecide(sprint, me);
  const team = isTeam(sprint);
  const x = scaleById(sprint, sprint.axes[0]);
  const y = scaleById(sprint, sprint.axes[1]);
  if (!x || !y) return <Missing what="The two differentiators" step={9} go={go} />;
  const pts = diffPoints(sprint);
  const flags = chartFlags(pts);
  const swap = () => update((d) => { d.axes = [d.axes[1], d.axes[0]]; });
  const setAxis = (i: 0 | 1, id: string) => update((d) => { d.axes[i] = id; });
  return (
    <div className="chart-step">
      <div className="chart-wrap">
        <Quad
          title={`${x.right} × ${y.right}`}
          xLow={x.left} xHigh={x.right} yLow={y.left} yHigh={y.right}
          points={pts.map<QuadPoint>((p) => ({ ...p }))}
          onMove={(id, vx, vy) => update((d) => {
            const sx = d.scales.find((s) => s.id === d.axes[0]); const sy = d.scales.find((s) => s.id === d.axes[1]);
            if (sx) setScore(d, sx, me, id, vx); if (sy) setScore(d, sy, me, id, vy);
          })}
        />
        <div className="muted small">{team ? "Dots sit at the team median. Dragging one changes your own score, so it moves only as far as the median does." : "Drag any dot to adjust its score. The sliders in steps 7 and 8 update too."}</div>
      </div>
      <div className="chart-side">
        <div className="axis-pick">
          <label>Horizontal<select disabled={!decider} value={x.id} onChange={(e) => setAxis(0, e.target.value)}>{sprint.scales.map((s) => <option key={s.id} value={s.id} disabled={s.id === y.id}>{s.left} ↔ {s.right}</option>)}</select></label>
          <label>Vertical<select disabled={!decider} value={y.id} onChange={(e) => setAxis(1, e.target.value)}>{sprint.scales.map((s) => <option key={s.id} value={s.id} disabled={s.id === x.id}>{s.left} ↔ {s.right}</option>)}</select></label>
          <button onClick={swap} disabled={!decider}>⇄ Swap axes</button>
        </div>
        <h3>Facilitator check</h3>
        {flags.map((f, i) => <div key={i} className={`flag ${f.level}`}>{f.level === "ok" ? "✓" : "!"} {f.text}</div>)}
        <h3>Other pairs to try</h3>
        {rankAxisPairs(sprint, 4).filter((b) => !(b.x === x.id && b.y === y.id)).map((b) => (
          <button key={b.x + b.y} className="idea" disabled={!decider} onClick={() => update((d) => { d.axes = [b.x, b.y]; })}>
            <strong>{scaleById(sprint, b.x)!.right} × {scaleById(sprint, b.y)!.right}</strong><span>clearance {b.score}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function DiffQuad({ sprint, compact, size }: { sprint: Sprint; compact?: boolean; size?: number }) {
  const x = scaleById(sprint, sprint.axes[0]);
  const y = scaleById(sprint, sprint.axes[1]);
  if (!x || !y) return <div className="empty">No 2x2 yet</div>;
  return <Quad title={`${x.right} × ${y.right}`} xLow={x.left} xHigh={x.right} yLow={y.left} yHigh={y.right} points={diffPoints(sprint)} compact={compact} size={size} />;
}

function Manifesto({ sprint, go }: P) {
  const principles = pickedNotes(sprint, "principles");
  return (
    <div className="manifesto card">
      <h2>Mini Manifesto: {sprint.setup.project}</h2>
      <div className="manifesto-grid">
        <DiffQuad sprint={sprint} size={380} />
        <ol className="principles">
          {principles.length ? principles.map((p) => <li key={p.id}>{p.text}{p.tag === "safeguard" && <span className="tag">safeguard</span>}</li>) : <Missing what="Principles" step={11} go={go} />}
        </ol>
      </div>
      <Link className="btn" href={`/sprint/${sprint.id}/print`}>Print it</Link>
    </div>
  );
}

// ---------------- Approach ----------------

function Summaries({ sprint, update, go }: P) {
  const opts = approaches(sprint);
  if (!opts.length) return <Missing what="The list of approaches" step={13} go={go} />;
  const problem = firstPick(sprint, "problem");
  return (
    <div className="summaries">
      {opts.map((o, i) => {
        const s = sprint.summaries[o.id] ?? { why: "", how: "" };
        const set = (patch: Partial<typeof s>) => update((d) => { d.summaries[o.id] = { ...(d.summaries[o.id] ?? { why: "", how: "" }), ...patch }; });
        const check = s.why.trim() ? checkWhy(sprint, s.why) : null;
        const draft = builtInStory(sprint, o.id);
        const panels = storyFor(sprint, o.id);
        const setPanel = (k: number, v: string) => {
          const next = [...(s.story ?? ["", "", ""])] as [string, string, string];
          next[k] = v;
          set({ story: next });
        };
        const upload = (f: File | undefined) => {
          if (!f) return;
          const r = new FileReader();
          r.onload = () => set({ doodle: String(r.result) });
          r.readAsDataURL(f);
        };
        return (
          <div key={o.id} className="card summary" style={{ borderTopColor: approachColor(sprint, o.id) }}>
            <div className="opt-title"><span className="badge" style={{ background: approachColor(sprint, o.id) }}>{approachLetter(sprint, o.id)}</span>
              <input value={o.text} onChange={(e) => update((d) => { const n = d.boards.options.notes.find((x) => x.id === o.id); if (n) n.text = e.target.value; })} aria-label="Approach title" />
            </div>
            <label>Why it's a good idea (one sentence: the problem and one differentiator)
              <textarea rows={2} value={s.why} onChange={(e) => set({ why: e.target.value })} placeholder={problem ? `Solves "${problem}" because…` : "Solves the problem because…"} />
            </label>
            {check && !check.ok && <div className="flag warn">! {check.issues.join(" ")}</div>}
            <div className="story-edit">
              {STORY_PANELS.map((label, k) => (
                <label key={label}>{k + 1} · {label}
                  <textarea rows={2} value={s.story?.[k] ?? ""} placeholder={draft[k]} onChange={(e) => setPanel(k, e.target.value)} />
                </label>
              ))}
            </div>
            <Storyboard panels={panels} doodle={s.doodle} height={300} />
            <div className="row small">
              <label className="btn">Upload a doodle instead<input type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} /></label>
              {s.doodle && <button className="link" onClick={() => set({ doodle: undefined })}>Use the drawn storyboard</button>}
            </div>
            <details>
              <summary>More detail (optional): steps, screens, channels</summary>
              <textarea rows={3} value={s.how} onChange={(e) => set({ how: e.target.value })} placeholder={"1. Customer sees…\n2. They tap…\n3. They get…"} />
            </details>
          </div>
        );
      })}
    </div>
  );
}

// ---------------- Strengths ----------------

function Strengths({ sprint, update, go }: P) {
  const { me } = useMe();
  const decider = canDecide(sprint, me);
  const opts = approaches(sprint);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  // Part 1: letters and colours. Hand them out once; they stay with each approach from here on.
  const unlettered = opts.some((o) => !o.letter);
  useEffect(() => {
    if (unlettered && decider) update((d) => { assignLetters(d); });
  }, [unlettered, decider, update]);
  if (!opts.length) return <Missing what="The list of approaches" step={13} go={go} />;
  const add = (id: string, text: string) =>
    update((d) => {
      const list = (d.strengths ??= {})[id] ?? [];
      if (!text.trim() || list.some((x) => x.text.toLowerCase() === text.trim().toLowerCase())) return;
      d.strengths[id] = [...list, { id: uid("st"), text: text.trim(), votes: 0, source: "me" }];
    });
  const change = (id: string, sid: string, f: (x: NonNullable<Sprint["strengths"]>[string][number]) => void) =>
    update((d) => { const x = d.strengths?.[id]?.find((z) => z.id === sid); if (x) f(x); });
  return (
    <div className="summaries">
      <div className="letters">
        <span className="muted small">Letters and colours, fixed for every chart from here on:</span>
        {opts.map((o) => <span key={o.id} className="chip"><span className="badge" style={{ background: approachColor(sprint, o.id) }}>{approachLetter(sprint, o.id)}</span>{approachTitle(o.text)}</span>)}
      </div>
      <p className="muted small">Each approach gets 1 to {MAX_STRENGTHS} short positive labels. Vote on them; the Decider can keep the best ones. Kept labels (or the top-voted) show on every lens card.</p>
      {opts.map((o, i) => {
        const list = sprint.strengths?.[o.id] ?? [];
        const shown = strengthLabels(sprint, o.id);
        const kept = list.filter((x) => x.picked).length;
        return (
          <div key={o.id} className="card summary" style={{ borderTopColor: approachColor(sprint, o.id) }}>
            <div className="opt-title"><span className="badge" style={{ background: approachColor(sprint, o.id) }}>{approachLetter(sprint, o.id)}</span><strong>{approachTitle(o.text)}</strong></div>
            <div className="strengths">
              {list.map((x) => (
                <span key={x.id} className={`chip strength ${shown.includes(x.text) ? "on" : ""}`}>
                  {x.text}
                  <span className="dots">{"●".repeat(x.votes)}</span>
                  <button className="mini" onClick={() => change(o.id, x.id, (z) => { z.votes++; })} title="Add a vote">+●</button>
                  {x.votes > 0 && <button className="mini" onClick={() => change(o.id, x.id, (z) => { z.votes--; })} title="Remove a vote">−</button>}
                  {decider && <button className={`mini pick ${x.picked ? "on" : ""}`} disabled={!x.picked && kept >= MAX_STRENGTHS} onClick={() => change(o.id, x.id, (z) => { z.picked = !z.picked; })}>{x.picked ? "✓ Kept" : "Keep"}</button>}
                  <button className="mini" onClick={() => update((d) => { d.strengths![o.id] = d.strengths![o.id].filter((z) => z.id !== x.id); })} title="Delete">×</button>
                </span>
              ))}
            </div>
            <div className="composer">
              <input value={drafts[o.id] ?? ""} placeholder="e.g. Easy to try" onChange={(e) => setDrafts({ ...drafts, [o.id]: e.target.value })}
                onKeyDown={(e) => { if (e.key === "Enter") { add(o.id, drafts[o.id] ?? ""); setDrafts({ ...drafts, [o.id]: "" }); } }} aria-label={`Strength for ${o.text}`} />
              <button onClick={() => { add(o.id, drafts[o.id] ?? ""); setDrafts({ ...drafts, [o.id]: "" }); }}>Add</button>
              <button className="accent" onClick={() => { for (const s of suggestStrengths(o)) add(o.id, s.text); }}>Suggest</button>
            </div>
            {!shown.length && <div className="flag warn">! Give it at least one strength before the lenses.</div>}
          </div>
        );
      })}
    </div>
  );
}

function optionPoints(sprint: Sprint, positions: Record<string, { x: number; y: number }>): QuadPoint[] {
  const opts = approaches(sprint);
  return opts.map((o, i) => {
    const p = positions[o.id] ?? { x: 15 + (opts.length > 1 ? (i * 70) / (opts.length - 1) : 35), y: 50 };
    return { id: o.id, label: o.text, x: p.x, y: p.y, color: approachColor(sprint, o.id), mark: approachLetter(sprint, o.id) };
  });
}

function LensEditor({ sprint, update, lens, editable = true }: { sprint: Sprint; update: Update; lens: Lens; editable?: boolean }) {
  const move = (id: string, x: number, y: number) =>
    update((d) => { const l = d.lenses.find((z) => z.id === lens.id); if (l) l.positions[id] = { x, y }; });
  const setAxis = (axis: "x" | "y", end: "low" | "high", v: string) =>
    update((d) => { const l = d.lenses.find((z) => z.id === lens.id); if (l) l[axis][end] = v; });
  const pts = optionPoints(sprint, lens.positions);
  const uncited = uncitedPlacements(sprint, lens);
  const placeAll = () =>
    update((d) => {
      const l = d.lenses.find((z) => z.id === lens.id);
      if (!l) return;
      l.cites ??= {};
      for (const o of approaches(d)) {
        const p = suggestPlacement(d, l, o.id);
        l.positions[o.id] = { x: p.x, y: p.y };
        if (p.cite) l.cites[o.id] = p.cite;
        else delete l.cites[o.id];
      }
    });
  const setCite = (id: string, v: string) =>
    update((d) => { const l = d.lenses.find((z) => z.id === lens.id); if (l) (l.cites ??= {})[id] = v; });
  return (
    <div className="lens card">
      <div className="lens-head">
        {editable ? (
          <input className="lens-name" value={lens.name} onChange={(e) => update((d) => { const l = d.lenses.find((z) => z.id === lens.id); if (l) l.name = e.target.value; })} aria-label="Lens name" />
        ) : <strong>{lens.name}</strong>}
        {lens.rival && <span className="muted small">{lens.rival}</span>}
        {!lens.builtin && <button className="mini" onClick={() => update((d) => { d.lenses = d.lenses.filter((z) => z.id !== lens.id); })}>×</button>}
      </div>
      <Quad xLow={lens.x.low} xHigh={lens.x.high} yLow={lens.y.low} yHigh={lens.y.high} points={pts} onMove={move} size={340} />
      <label className="placed-by small">Placed by
        <input value={lens.placedBy ?? ""} placeholder={lens.rival ? `Whoever knows this best (the team's ${lens.rival.toLowerCase()}, or the Decider)` : "Whoever knows this best"}
          onChange={(e) => update((d) => { const l = d.lenses.find((z) => z.id === lens.id); if (l) l.placedBy = e.target.value; })} />
      </label>
      <CompareAxes sprint={sprint} lens={lens} onOrder={(positions) => update((d) => { const l = d.lenses.find((z) => z.id === lens.id); if (l) l.positions = positions; })} />
      <div className="row small">
        <button className="mini" onClick={placeAll} title="Move each dot by the strength labels and research behind it">Place from strengths</button>
        {uncited.length > 0 && <span className="flag warn">! {uncited.map((o) => approachLetter(sprint, o.id)).join(", ")}: say which strength or research backs the placement.</span>}
      </div>
      <details>
        <summary>Why each dot sits where it does</summary>
        {pts.map((p) => (
          <label key={p.id} className="fine cite">
            <span className="badge" style={{ background: p.color }}>{p.mark}</span>
            <input value={lens.cites?.[p.id] ?? ""} placeholder={strengthLabels(sprint, p.id).map((l) => `Strength: ${l}`).join(" · ") || "Strength or research"} onChange={(e) => setCite(p.id, e.target.value)} aria-label={`Why ${p.label} sits here`} />
          </label>
        ))}
      </details>
      <details>
        <summary>Edit labels / fine-tune with sliders</summary>
        <div className="axis-edit">
          <input value={lens.x.low} onChange={(e) => setAxis("x", "low", e.target.value)} aria-label="x low" />
          <input value={lens.x.high} onChange={(e) => setAxis("x", "high", e.target.value)} aria-label="x high" />
          <input value={lens.y.low} onChange={(e) => setAxis("y", "low", e.target.value)} aria-label="y low" />
          <input value={lens.y.high} onChange={(e) => setAxis("y", "high", e.target.value)} aria-label="y high" />
        </div>
        {pts.map((p) => (
          <div key={p.id} className="fine">
            <span className="badge" style={{ background: p.color }}>{p.mark}</span>
            <input type="range" min={0} max={100} value={p.x} onChange={(e) => move(p.id, Number(e.target.value), p.y)} aria-label={`${p.label} x`} />
            <input type="range" min={0} max={100} value={p.y} onChange={(e) => move(p.id, p.x, Number(e.target.value))} aria-label={`${p.label} y`} />
          </div>
        ))}
      </details>
    </div>
  );
}

/**
 * Place approaches one axis at a time by comparing them: "is B faster to build than A?". The
 * list shows the current order; moving a letter up or down swaps it with its neighbour and keeps
 * the spacing the team already chose.
 */
function CompareAxes({ sprint, lens, onOrder }: { sprint: Sprint; lens: Pick<Lens, "x" | "y" | "positions">; onOrder: (p: Lens["positions"]) => void }) {
  const [axis, setAxis] = useState<"x" | "y" | null>(null);
  const ids = approaches(sprint).map((o) => o.id);
  if (ids.length < 2) return null;
  if (!axis)
    return (
      <div className="row small compare-start">
        <span className="muted">Place by comparing:</span>
        <button className="mini" onClick={() => setAxis("x")}>{lens.x.high} ↔ {lens.x.low}</button>
        <button className="mini" onClick={() => setAxis("y")}>{lens.y.high} ↔ {lens.y.low}</button>
      </div>
    );
  const ax = lens[axis];
  const order = rankOnAxis(ids, lens.positions, axis);
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    onOrder(applyAxisOrder(next, lens.positions, axis));
  };
  const name = (id: string) => approachTitle(approaches(sprint).find((o) => o.id === id)?.text ?? "");
  return (
    <div className="compare card">
      <div className="small"><strong>One axis at a time: {ax.high}</strong> <span className="muted">Most at the top. Is each one more “{ax.high.toLowerCase()}” than the one below it? If not, swap them.</span></div>
      <ol className="compare-list">
        {order.map((id, i) => (
          <li key={id}>
            <span className="badge" style={{ background: approachColor(sprint, id) }}>{approachLetter(sprint, id)}</span>
            <span className="t">{name(id)}</span>
            <button className="mini" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${approachLetter(sprint, id)} up`}>▲</button>
            <button className="mini" disabled={i === order.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${approachLetter(sprint, id)} down`}>▼</button>
          </li>
        ))}
      </ol>
      <div className="row small">
        <span className="muted">{ax.low} at the bottom.</span>
        {axis === "x" ? <button className="mini" onClick={() => setAxis("y")}>Next axis: {lens.y.high} →</button> : <button className="mini" onClick={() => setAxis("x")}>← {lens.x.high}</button>}
        <button className="mini" onClick={() => setAxis(null)}>Done comparing</button>
      </div>
    </div>
  );
}

function OptionLegend({ sprint }: { sprint: Sprint }) {
  return (
    <div className="legend">
      {approaches(sprint).map((o, i) => (
        <span key={o.id} className="chip"><span className="badge" style={{ background: approachColor(sprint, o.id) }}>{approachLetter(sprint, o.id)}</span>{o.text}
          {strengthLabels(sprint, o.id).map((l) => <span key={l} className="tag strength">{l}</span>)}
        </span>
      ))}
    </div>
  );
}

function Lenses({ sprint, update, go }: P) {
  if (!approaches(sprint).length) return <Missing what="The list of approaches" step={13} go={go} />;
  return (
    <>
      <ApproachResearch sprint={sprint} update={update} />
      <OptionLegend sprint={sprint} />
      <p className="muted small">Drag each letter. Compare approaches to each other ("higher or lower than B?") rather than scoring them in isolation. Top-right is best on every lens.</p>
      <div className="lens-grid">
        {sprint.lenses.filter((l) => l.builtin).map((l) => <LensEditor key={l.id} sprint={sprint} update={update} lens={l} />)}
      </div>
    </>
  );
}

function CustomLenses({ sprint, update, go }: P) {
  const { me } = useMe();
  const decider = canDecide(sprint, me);
  const [c, setC] = useState("");
  if (!approaches(sprint).length) return <Missing what="The list of approaches" step={13} go={go} />;
  const picked = sprint.pickedCriteria;
  const criteriaLocked = isDecided(sprint, "criteria");
  const customCount = sprint.lenses.filter((l) => !l.builtin).length;
  const votes = sprint.criteriaVotes ?? {};
  // The strengths labels are the first candidates: the book's criteria are those same stickies.
  const fromStrengths = [...new Set(approaches(sprint).flatMap((o) => strengthLabels(sprint, o.id)))].filter((l) => !sprint.criteria.includes(l));
  const addCriterion = (text: string) => update((d) => { if (text.trim() && !d.criteria.includes(text.trim())) d.criteria.push(text.trim()); });
  const lensFrom = (a?: string, b?: string): Lens => ({
    id: uid("lens"),
    name: a && b ? `${a} × ${b}` : "Custom lens",
    builtin: false,
    x: { low: "Weak on this", high: a || "Strong" },
    y: { low: "Weak on this", high: b || "Strong" },
    positions: {},
  });
  const togglePick = (cr: string) => update((d) => {
    if (d.pickedCriteria.includes(cr)) d.pickedCriteria = d.pickedCriteria.filter((z) => z !== cr);
    else if (d.pickedCriteria.length < 2) d.pickedCriteria.push(cr);
    // The Decider's two criteria become the axes of the first custom chart.
    if (d.pickedCriteria.length === 2 && !d.lenses.some((l) => !l.builtin)) d.lenses.push(lensFrom(d.pickedCriteria[0], d.pickedCriteria[1]));
  });
  const ranked = [...sprint.criteria].sort((a, b) => (votes[b] ?? 0) - (votes[a] ?? 0));
  const x = scaleById(sprint, sprint.axes[0]);
  const y = scaleById(sprint, sprint.axes[1]);
  return (
    <>
      <h3>1 · Review the labels, vote, Decider picks two <span className="muted small">5 min</span></h3>
      <p className="muted small">What has to be true for this to click? Start from the strengths labels, add the scary risks, then give your dots quietly to the ones that matter most.</p>
      {fromStrengths.length > 0 && (
        <div className="scale-chips">
          <span className="muted small">From the strengths:</span>
          {fromStrengths.map((l) => <button key={l} className="chip-btn" onClick={() => addCriterion(l)}>+ {l}</button>)}
        </div>
      )}
      <div className="composer">
        <input value={c} onChange={(e) => setC(e.target.value)} placeholder="e.g. Works in a brand-new city on day one" onKeyDown={(e) => { if (e.key === "Enter") { addCriterion(c); setC(""); } }} aria-label="New criterion" />
        <button onClick={() => { addCriterion(c); setC(""); }}>Add criterion</button>
      </div>
      <div className="scale-chips">
        {ranked.map((cr) => (
          <span key={cr} className={`chip strength ${picked.includes(cr) ? "on" : ""}`}>
            {cr}
            <span className="dots">{"●".repeat(votes[cr] ?? 0)}</span>
            <button className="mini" onClick={() => update((d) => { d.criteriaVotes = { ...(d.criteriaVotes ?? {}), [cr]: (d.criteriaVotes?.[cr] ?? 0) + 1 }; })} title="Add a vote">+●</button>
            {(votes[cr] ?? 0) > 0 && <button className="mini" onClick={() => update((d) => { d.criteriaVotes = { ...(d.criteriaVotes ?? {}), [cr]: Math.max(0, (d.criteriaVotes?.[cr] ?? 0) - 1) }; })} title="Remove a vote">−</button>}
            {decider && !criteriaLocked && <button className={`mini pick ${picked.includes(cr) ? "on" : ""}`} disabled={!picked.includes(cr) && picked.length >= 2} onClick={() => togglePick(cr)}>{picked.includes(cr) ? "✓ Picked" : "Pick"}</button>}
          </span>
        ))}
      </div>
      <p className="muted small">{criteriaLocked ? `Picked by ${deciderName(sprint)} · locked.` : `Decider: pick the two that matter most (${picked.length}/2). Votes are advice; the Decider can pick any.`} The two picks become the axes of your first chart.</p>

      <h3>2 · Build your own charts <span className="muted small">30 min · {customCount} of 2 to {CUSTOM_LENS_MAX}</span></h3>
      <p className="muted small">Place the approaches, adjust the axes until the chart feels right, then name it. Repeat with another risk or criterion.</p>
      <button className="primary" onClick={() => update((d) => { d.lenses.push(customCount === 0 ? lensFrom(d.pickedCriteria[0], d.pickedCriteria[1]) : lensFrom()); })} disabled={customCount >= CUSTOM_LENS_MAX}>
        + Add a chart{customCount === 0 && picked.length === 2 ? " from the two picks" : ""}{customCount >= CUSTOM_LENS_MAX ? ` (${CUSTOM_LENS_MAX} is the most)` : ""}
      </button>
      <OptionLegend sprint={sprint} />
      <div className="lens-grid">
        {sprint.lenses.filter((l) => !l.builtin).map((l) => <LensEditor key={l.id} sprint={sprint} update={update} lens={l} />)}
      </div>

      <h3>3 · Try the Day 1 chart <span className="muted small">10 min</span></h3>
      {x && y ? (
        <div className="lens-grid">
          <div className="lens card">
            <div className="lens-head"><strong>Day 1 lens: {x.right} × {y.right}</strong><span className="muted small">Your differentiation 2x2</span></div>
            <Quad xLow={x.left} xHigh={x.right} yLow={y.left} yHigh={y.right} size={340}
              points={optionPoints(sprint, sprint.diffLensPositions)}
              onMove={(id, vx, vy) => update((d) => { d.diffLensPositions[id] = { x: vx, y: vy }; })} />
            <CompareAxes sprint={sprint} lens={{ x: { low: x.left, high: x.right }, y: { low: y.left, high: y.right }, positions: sprint.diffLensPositions }}
              onOrder={(positions) => update((d) => { d.diffLensPositions = positions; })} />
            <details>
              <summary>Fine-tune with sliders</summary>
              {optionPoints(sprint, sprint.diffLensPositions).map((p) => (
                <div key={p.id} className="fine">
                  <span className="badge" style={{ background: p.color }}>{p.mark}</span>
                  <input type="range" min={0} max={100} value={p.x} onChange={(e) => update((d) => { d.diffLensPositions[p.id] = { x: Number(e.target.value), y: p.y }; })} aria-label={`${p.label} x`} />
                  <input type="range" min={0} max={100} value={p.y} onChange={(e) => update((d) => { d.diffLensPositions[p.id] = { x: p.x, y: Number(e.target.value) }; })} aria-label={`${p.label} y`} />
                </div>
              ))}
            </details>
          </div>
        </div>
      ) : <Missing what="The Day 1 chart" step={10} go={go} />}
    </>
  );
}

function Decide({ sprint, update, go }: P) {
  const { me } = useMe();
  const betLocked = isDecided(sprint, "bet");
  const decider = canDecide(sprint, me) && !betLocked;
  const opts = approaches(sprint);
  if (!opts.length) return <Missing what="The list of approaches" step={13} go={go} />;
  const wins = lensWins(sprint);
  const total = sprint.lenses.length + 1;
  const ranked = [...opts].sort((a, b) => wins[b.id] - wins[a.id]);
  const x = scaleById(sprint, sprint.axes[0]);
  const y = scaleById(sprint, sprint.axes[1]);
  return (
    <>
      <div className="zoom-grid">
        {sprint.lenses.map((l) => (
          <Quad key={l.id} title={l.name} xLow={l.x.low} xHigh={l.x.high} yLow={l.y.low} yHigh={l.y.high} points={optionPoints(sprint, l.positions)} size={240} compact />
        ))}
        {x && y && <Quad title={`Day 1: ${x.right} × ${y.right}`} xLow={x.left} xHigh={x.right} yLow={y.left} yHigh={y.right} points={optionPoints(sprint, sprint.diffLensPositions)} size={240} compact />}
      </div>
      <h3>Pattern</h3>
      <table className="wins">
        <tbody>
          {ranked.map((o) => {
            return (
              <tr key={o.id}>
                <td><span className="badge" style={{ background: approachColor(sprint, o.id) }}>{approachLetter(sprint, o.id)}</span> {o.text}</td>
                <td><div className="bar"><span style={{ width: `${(wins[o.id] / total) * 100}%` }} /></div></td>
                <td>top-right on {wins[o.id]} of {total} lenses</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {betLocked ? <div className="card locked small">Set by {deciderName(sprint)} (Decider) · locked.</div> : !decider && <p className="muted small">The Decider picks the top bet and the backup.</p>}
      <div className="axis-pick">
        <label>Top bet
          <select disabled={!decider} value={sprint.topBet ?? ""} onChange={(e) => update((d) => { d.topBet = e.target.value || null; if (d.backup === d.topBet) d.backup = null; })}>
            <option value="">Choose…</option>
            {opts.map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}
          </select>
        </label>
        <label>Backup
          <select disabled={!decider} value={sprint.backup ?? ""} onChange={(e) => update((d) => { d.backup = e.target.value || null; })}>
            <option value="">Choose…</option>
            {opts.filter((o) => o.id !== sprint.topBet).map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}
          </select>
        </label>
      </div>
      <label className="form">Why (optional)
        <textarea rows={2} readOnly={!decider} value={sprint.decisionNote} onChange={(e) => update((d) => { d.decisionNote = e.target.value; })} />
      </label>
      {sprint.topBet && ranked[0] && sprint.topBet !== ranked[0].id && wins[ranked[0].id] > wins[sprint.topBet] && (
        <div className="flag warn">! {ranked[0].text} wins on more lenses. That's fine if one lens matters most, but say which one.</div>
      )}
    </>
  );
}

function Hypothesis({ sprint, update, go }: P) {
  const h = assembleHypothesis(sprint);
  const slots = Object.keys(SLOT_LABELS) as HypothesisSlot[];
  return (
    <div className="hypo">
      <blockquote className="hypothesis">{h.sentence}</blockquote>
      <div className="muted small">{h.words} words{h.words > SENTENCE_MAX_WORDS ? ` · over ${SENTENCE_MAX_WORDS}: shorten a slot below` : ""}</div>
      {h.warnings.map((w) => (
        <div key={w.slot} className="flag warn">! The {SLOT_LABELS[w.slot]} is {w.words} words. Aim for {SLOT_MAX_WORDS} or fewer{(w.slot === "customer" || w.slot === "problem") && isLocked(sprint, w.slot) ? `; it's ${deciderName(sprint)}'s wording, so ask them for a shorter one` : ": type a shorter version below"}.</div>
      ))}
      {h.long !== h.sentence && (
        <details>
          <summary>Long version (kept as detail)</summary>
          <p className="muted">{h.long}</p>
        </details>
      )}
      {h.missing.length > 0 && (
        <div className="missing">
          Still open: {h.missing.map((m) => (
            <button key={m} className="link" onClick={() => go(SLOT_SOURCE_STEP[m])}>{SLOT_LABELS[m]} (step {SLOT_SOURCE_STEP[m]})</button>
          ))}. Fill them there or type them below.
        </div>
      )}
      <div className="form slots">
        {slots.map((k) => (
          <label key={k}>
            <span>{SLOT_LABELS[k]} <button className="link small" onClick={() => go(SLOT_SOURCE_STEP[k])}>from step {SLOT_SOURCE_STEP[k]}</button></span>
            <input
              value={sprint.hypothesis.overrides[k] ?? ""}
              placeholder={h.derived[k] || `Type the ${SLOT_LABELS[k]}`}
              onChange={(e) => update((d) => { d.hypothesis.overrides[k] = e.target.value; })}
              aria-label={`Hypothesis ${SLOT_LABELS[k]}`}
            />
          </label>
        ))}
        <span className="muted small">Leave a field empty to use the decision from earlier steps (shown in grey).</span>
        {h.rejected.map((k) => (
          <div key={k} className="flag warn">! The {SLOT_LABELS[k]} was set by {deciderName(sprint)}. This edit changes its meaning, not just its grammar, so the sentence keeps the Decider's words.</div>
        ))}
      </div>
      <h3>Scorecard</h3>
      <p className="muted small">
        The real scorecard stays empty when the sprint ends: only customers can answer it, round by round, in the next step.
        For now, mark your <strong>guess</strong> so the first round aims at the part you're least sure of.
      </p>
      <div className="scorecard">
        <div className="sc-row sc-head"><span /><span className="muted small">Our guess before testing</span></div>
        {SCORECARD.map((q) => (
          <div key={q.id} className="sc-row">
            <span>{q.q}</span>
            {(["yes", "maybe", "not-yet"] as const).map((a) => (
              <button key={a} className={`chip-btn ${sprint.hypothesis.scorecard[q.id] === a ? "on" : ""}`} onClick={() => update((d) => { d.hypothesis.scorecard[q.id] = a; })}>
                {a === "not-yet" ? "Not yet" : a[0].toUpperCase() + a.slice(1)}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="row">
        <button onClick={() => navigator.clipboard?.writeText(h.sentence)}>Copy sentence</button>
        <Link className="btn" href={`/sprint/${sprint.id}/review`}>Decider review packet</Link>
        <Link className="btn primary" href={`/sprint/${sprint.id}/report`}>Sprint report (PDF)</Link>
        <Link className="btn" href={`/sprint/${sprint.id}/print`}>One-pager</Link>
      </div>
    </div>
  );
}

const ANSWER_LABEL = { yes: "yes", maybe: "maybe", "not-yet": "not yet", unset: "unanswered" } as const;

function FirstTest({ sprint, update }: P) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const h = assembleHypothesis(sprint);
  const plan = sprint.testPlan;
  const weakest = weakestParts(sprint).slice(0, 2);
  const card = sprint.hypothesis.scorecard;
  const gen = async () => {
    setBusy(true);
    setNote("");
    const fallback = builtInTestPlan(sprint);
    // Edited hypothesis slots and the scorecard come first; research adds facts if there is any.
    const digest = [
      `Founding hypothesis: ${h.sentence}`,
      `Customer: ${h.slots.customer}`,
      `Top bet: ${h.slots.approach}`,
      `Backup: ${noteText(sprint, "options", sprint.backup)}`,
      `Scorecard: ${SCORECARD.map((q) => `${q.q} ${card[q.id] ?? "unanswered"}`).join("; ")}`,
      `Least sure about (built-in guess): ${fallback.assumption}`,
      decisionsDigest(sprint),
      researchDigest(sprint.research),
    ].filter(Boolean).join("\n");
    const body = { task: "testplan", notes: [], digest };
    const r = await coach<CoachResponse>(body);
    const fromClaude = r?.source === "claude" && r.testPlan;
    if (!fromClaude) setNote(r?.error ?? "Drafted with built-in prompts. Add the API key for a plan written by Claude.");
    update((d) => { d.testPlan = fromClaude ? { ...r!.testPlan!, source: "claude" } : fallback; });
    setBusy(false);
  };
  const set = (k: keyof Omit<NonNullable<Sprint["testPlan"]>, "source">, v: string) =>
    update((d) => { d.testPlan = { ...(d.testPlan ?? builtInTestPlan(d)), [k]: v, source: "edited" }; });
  return (
    <div className="form">
      {plan && <VerdictEditor sprint={sprint} update={update} />}
      <blockquote className="hypothesis small">{h.sentence}</blockquote>
      <p className="muted small">
        Weakest on the scorecard: {weakest.map((id) => `${SCORECARD.find((q) => q.id === id)?.q} (${ANSWER_LABEL[card[id] ?? "unset"]})`).join(", ")}.
        {Object.keys(card).length === 0 && " Mark your guess on the Founding Hypothesis step to aim the first round better."}
      </p>
      <div className="row">
        <button className="accent" onClick={gen} disabled={busy}>{busy ? "Drafting…" : plan ? "Draft again" : "Draft round 1"}</button>
        {plan && <button onClick={() => navigator.clipboard?.writeText(testPlanText(plan))}>Copy plan</button>}
        {plan && <span className="muted small">{plan.source === "claude" ? "Drafted by Claude" : plan.source === "edited" ? "Edited" : "Built-in draft"}</span>}
      </div>
      {note && <div className="muted small">{note}</div>}
      {!plan && sprint.loops && <div className="card"><div className="muted small">Earlier notes</div><pre className="pre">{sprint.loops}</pre></div>}
      {plan && (
        <label className="small">Who runs the test sessions (shares prep and follow-up with {sprint.setup.decider || "the Decider"})
          <input value={sprint.setup.testLead ?? ""} placeholder={sprint.setup.decider || "Name"} onChange={(e) => update((d) => { d.setup.testLead = e.target.value; })} />
        </label>
      )}
      {plan && (
        <div className="testplan">
          {TEST_PLAN_FIELDS.map((f) => (
            <label key={f.key}>{f.label}
              <textarea rows={f.rows} value={plan[f.key]} onChange={(e) => set(f.key, e.target.value)} />
            </label>
          ))}
        </div>
      )}
      {plan && <PlainSummaryEditor sprint={sprint} update={update} />}
      <TestRounds sprint={sprint} update={update} />
    </div>
  );
}

/** The six-line verdict that opens the one-pager and this step: read this, skip the rest. */
function VerdictEditor({ sprint, update }: { sprint: Sprint; update: Update }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const lines = verdictLines(sprint);
  const words = verdictWordCount(sprint);
  const gen = async () => {
    setBusy(true);
    setNote("");
    const r = await coach<CoachResponse>({ task: "verdict", notes: [], digest: verdictDigest(sprint) });
    const ok = r?.source === "claude" && r.verdict;
    if (!ok) setNote(r?.error ?? "Built from your decisions. Add the API key for a version written by Claude.");
    update((d) => {
      const base = builtInVerdict(d);
      d.verdict = ok ? { ...base, ...r!.verdict!, source: "claude" } : { ...base, source: "built-in" };
    });
    setBusy(false);
  };
  const set = (k: VerdictKey, v: string) =>
    update((d) => { d.verdict = { ...(d.verdict ?? { ...builtInVerdict(d), source: "built-in" }), [k]: v, source: "edited" }; });
  return (
    <div className="card verdict-card">
      <h3>Verdict</h3>
      <p className="muted small">What gets read first, on screen and on page 1 of the PDF. One line each, {VERDICT_MAX_WORDS} words at most.</p>
      <div className="row">
        <button onClick={gen} disabled={busy}>{busy ? "Writing…" : sprint.verdict ? "Write again" : "Write the verdict"}</button>
        <span className={`small ${words > VERDICT_MAX_WORDS ? "warn" : "muted"}`}>{words} of {VERDICT_MAX_WORDS} words</span>
      </div>
      {note && <div className="muted small">{note}</div>}
      {lines.map((l) => (
        <label key={l.key} className="verdict-line">{l.label}
          <textarea rows={l.text.length > 80 ? 2 : 1} value={l.text} onChange={(e) => set(l.key, e.target.value)} />
        </label>
      ))}
      {lines.filter((l) => l.key !== "bet" && l.key !== "backup" && sprintTerms(l.text).length).map((l) => (
        <div key={l.key} className="flag warn">! {l.label} uses "{sprintTerms(l.text).join('", "')}". Say it the way you'd tell a friend.</div>
      ))}
    </div>
  );
}

/** The no-jargon summary that heads the print view, for people who weren't in the room. */
function PlainSummaryEditor({ sprint, update }: { sprint: Sprint; update: Update }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const lines = plainLines(sprint);
  const problems = plainProblems(sprint);
  const gen = async () => {
    setBusy(true);
    setNote("");
    const r = await coach<CoachResponse>({ task: "plain", notes: [], digest: summaryDigest(sprint) });
    const ok = r?.source === "claude" && r.plain;
    if (!ok) setNote(r?.error ?? "Built from your decisions. Add the API key for a version written by Claude.");
    update((d) => { d.plain = ok ? { ...r!.plain!, source: "claude" } : { ...builtInPlain(d), source: "built-in" }; });
    setBusy(false);
  };
  const set = (k: "build" | "why" | "test" | "pass", v: string) =>
    update((d) => { d.plain = { ...(d.plain ?? { ...builtInPlain(d), source: "built-in" }), [k]: v, source: "edited" }; });
  return (
    <div className="card">
      <h3>In plain English</h3>
      <p className="muted small">The first thing on the one-pager, for people who weren't in the room. Who it's for and the problem come straight from steps 2 and 3.</p>
      <div className="row">
        <button onClick={gen} disabled={busy}>{busy ? "Writing…" : sprint.plain ? "Write again" : "Write the plain-English summary"}</button>
      </div>
      {note && <div className="muted small">{note}</div>}
      {lines.map((l) =>
        l.key === "who" || l.key === "problem" ? (
          <p key={l.key} className="small"><b>{l.label}:</b> {l.text}</p>
        ) : (
          <label key={l.key}>{l.label}<input value={l.text} onChange={(e) => set(l.key as "build" | "why" | "test" | "pass", e.target.value)} /></label>
        ),
      )}
      {problems.map((p) => <div key={p.key} className="flag warn">! "{p.terms.join('", "')}" is a workshop word. Say it the way you'd tell a friend.</div>)}
    </div>
  );
}


export type { Scale };
