"use client";

import { useEffect, useState } from "react";
import { OPTION_COLORS, optionLetter } from "@/lib/method";
import { competitorNote, domainOf, keywordLine, statsLine, type ResearchRequest } from "@/lib/research";
import { approaches, decisionsDigest, uid } from "@/lib/sprint";
import { canDrive, isTeam } from "@/lib/team";
import type { ResearchResult, Source, Sprint } from "@/lib/types";
import { useMe, type Update } from "./useSprint";

interface Status {
  web: boolean;
  ahrefs: boolean;
  model: string;
}

function useResearchStatus() {
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    fetch("/api/research").then((r) => r.json()).then(setStatus).catch(() => setStatus({ web: false, ahrefs: false, model: "" }));
  }, []);
  return status;
}

async function runResearch(body: ResearchRequest): Promise<ResearchResult> {
  const r = await fetch("/api/research", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({ error: `Research failed (HTTP ${r.status})` }))) as ResearchResult & { error?: string };
  if (!r.ok || j.error) throw new Error(j.error || `Research failed (HTTP ${r.status})`);
  return j;
}

/** Small numbered links to the pages a finding came from. */
function Cites({ idx, sources }: { idx: number[]; sources: Source[] }) {
  if (!idx.length) return null;
  return (
    <span className="cites">
      {idx.map((i) => sources[i] && (
        <a key={i} href={sources[i].url} target="_blank" rel="noreferrer" title={sources[i].title}>[{i + 1}]</a>
      ))}
    </span>
  );
}

function SourceList({ sources }: { sources: Source[] }) {
  return (
    <details className="sources">
      <summary>{sources.length} sources</summary>
      <ol>
        {sources.map((s) => (
          <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a> <span className="muted small">{domainOf(s.url)}</span></li>
        ))}
      </ol>
    </details>
  );
}

/** The run button, status line and errors shared by both research panels. */
function useRunner(sprint: Sprint, update: Update, kind: ResearchResult["kind"], body: () => ResearchRequest) {
  const { me } = useMe();
  const status = useResearchStatus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const allowed = !isTeam(sprint) || canDrive(sprint, me);
  const run = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await runResearch(body());
      update((d) => {
        d.research = { ...(d.research ?? {}), [kind]: res };
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Research failed");
    }
    setBusy(false);
  };
  return { status, busy, error, allowed, run };
}

function Header({ title, hint, result, runner, label }: {
  title: string; hint: string; result?: ResearchResult; label: string; runner: ReturnType<typeof useRunner>;
}) {
  const { status, busy, error, allowed, run } = runner;
  const off = status && !status.web;
  return (
    <>
      <div className="research-head">
        <div>
          <h3>{title}</h3>
          <p className="muted small">{hint}</p>
        </div>
        {allowed && (
          <button className="accent" onClick={run} disabled={busy || !!off}>
            {busy ? "Searching the web…" : result ? "Run again" : label}
          </button>
        )}
      </div>
      {off && <div className="flag warn">! Web research is off: the server has no ANTHROPIC_API_KEY. Add it in Vercel (or app/.env.local) to turn it on.</div>}
      {busy && <div className="muted small">Claude is searching and reading sources. This usually takes one to two minutes.</div>}
      {error && <div className="flag warn">! {error}</div>}
      {result && (
        <div className="muted small">
          {new Date(result.at).toLocaleString()} · {result.model} · {result.sources.length} sources{result.ahrefs ? " · Ahrefs data" : ""}
        </div>
      )}
      {result?.notes.map((n) => <div key={n} className="muted small">{n}</div>)}
    </>
  );
}

/** Competition step: what the customer uses today, found on the web, with Ahrefs traffic. */
export function CompetitionResearch({ sprint, update }: { sprint: Sprint; update: Update }) {
  const board = sprint.boards.competition;
  const runner = useRunner(sprint, update, "competition", () => ({
    kind: "competition",
    digest: decisionsDigest(sprint),
    known: board.notes.filter((n) => n.source === "me").map((n) => n.text),
  }));
  const result = sprint.research?.competition;
  const added = new Set(board.notes.map((n) => n.text));
  const add = (i: number) =>
    update((d) => {
      const c = result?.competitors?.[i];
      if (!c) return;
      const text = competitorNote(c);
      if (d.boards.competition.notes.some((n) => n.text === text)) return;
      d.boards.competition.notes.push({
        id: uid("w"),
        text,
        source: "research",
        rival: "Web research",
        why: [c.angle, statsLine(c.stats)].filter(Boolean).join(" · "),
        tag: c.kind,
        votes: 0,
        links: c.sources.map((s) => result.sources[s]).filter(Boolean),
      });
    });
  return (
    <section className="research card">
      <Header
        title="Check your list against the web"
        hint="Write your own list first, then let Claude search for what this customer really uses today, including newer products and workarounds you missed."
        label="Research competitors"
        result={result}
        runner={runner}
      />
      {result?.competitors && (
        <>
          <p>{result.summary}</p>
          <div className="findings">
            {result.competitors.map((c, i) => (
              <div key={c.name + i} className="finding">
                <div className="finding-head">
                  <strong>{c.name}</strong>
                  <span className="chip">{c.kind === "nothing" ? "do nothing" : c.kind}</span>
                  <span className="spacer" />
                  {runner.allowed && (
                    <button className="mini" disabled={added.has(competitorNote(c))} onClick={() => add(i)}>
                      {added.has(competitorNote(c)) ? "✓ On the board" : "+ Add as note"}
                    </button>
                  )}
                </div>
                <div>{c.what}</div>
                <div className="muted small">{c.angle} <Cites idx={c.sources} sources={result.sources} /></div>
                {c.stats && <div className="stats small">{statsLine(c.stats)}</div>}
              </div>
            ))}
          </div>
          <SourceList sources={result.sources} />
        </>
      )}
    </section>
  );
}

const LENS_ROWS = [
  ["customer", "Customer"],
  ["pragmatic", "Pragmatic"],
  ["growth", "Growth"],
  ["money", "Money"],
] as const;

/** Magic Lenses: evidence for each approach, so placements rest on more than gut feel. */
export function ApproachResearch({ sprint, update }: { sprint: Sprint; update: Update }) {
  const opts = approaches(sprint);
  const runner = useRunner(sprint, update, "approaches", () => ({
    kind: "approaches",
    digest: decisionsDigest(sprint),
    approaches: opts.map((o) => {
      const s = sprint.summaries[o.id];
      return { id: o.id, text: o.text, summary: s ? [s.why, s.how].filter(Boolean).join(" ") : undefined };
    }),
  }));
  const result = sprint.research?.approaches;
  return (
    <section className="research card">
      <Header
        title="Evidence for each approach"
        hint="Claude looks for lookalikes, demand and pricing for every approach, sorted by lens. Use it to argue about placements; it doesn't move the dots for you."
        label="Research the approaches"
        result={result}
        runner={runner}
      />
      {result?.approaches && (
        <>
          <p>{result.summary}</p>
          <div className="evidence-grid">
            {opts.map((o, i) => {
              const e = result.approaches!.find((a) => a.optionId === o.id);
              if (!e) return null;
              return (
                <div key={o.id} className="evidence">
                  <div className="finding-head">
                    <span className="badge" style={{ background: OPTION_COLORS[i % OPTION_COLORS.length] }}>{optionLetter(i)}</span>
                    <strong>{o.text}</strong>
                  </div>
                  <dl>
                    {LENS_ROWS.map(([k, label]) => (
                      <div key={k}><dt>{label}</dt><dd>{e[k]}</dd></div>
                    ))}
                    {e.lookalikes.length > 0 && <div><dt>Lookalikes</dt><dd>{e.lookalikes.join(" · ")}</dd></div>}
                    {e.keywords.length > 0 && <div><dt>Searches</dt><dd>{e.keywords.map(keywordLine).join(" · ")}</dd></div>}
                  </dl>
                  <Cites idx={e.sources} sources={result.sources} />
                </div>
              );
            })}
          </div>
          <SourceList sources={result.sources} />
        </>
      )}
    </section>
  );
}
