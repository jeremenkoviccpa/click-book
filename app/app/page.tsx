"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { newSprint } from "@/lib/sprint";
import { deleteSprint, importSprint, listSprints, saveSprint } from "@/lib/storage";
import { STEPS } from "@/lib/steps";
import type { Sprint } from "@/lib/types";

export default function Home() {
  const router = useRouter();
  const [list, setList] = useState<Sprint[]>([]);
  const [name, setName] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => setList(listSprints()), []);

  const create = () => {
    const s = newSprint(name.trim() || "Untitled sprint");
    saveSprint(s);
    router.push(`/sprint/${s.id}`);
  };

  const exportOne = (s: Sprint) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }));
    a.download = `${s.name.replace(/\W+/g, "-").toLowerCase()}-sprint.json`;
    a.click();
  };

  return (
    <main className="home">
      <h1>Foundation Sprint</h1>
      <p className="lead">
        A guided Foundation Sprint: Basics, Differentiation, Approach and the Founding Hypothesis. You are the Decider;
        the facilitator asks the questions, argues the other side, and assembles your picks into one sentence.
      </p>
      <div className="composer big">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Project name" onKeyDown={(e) => e.key === "Enter" && create()} aria-label="Project name" />
        <button className="primary" onClick={create}>Start a sprint</button>
        <button onClick={() => file.current?.click()}>Import JSON</button>
        <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try { importSprint(await f.text()); setList(listSprints()); } catch { /* ignore bad files */ }
        }} />
      </div>

      <h2>Saved in this browser</h2>
      {list.length === 0 && <p className="muted">No sprints yet.</p>}
      <div className="sprint-list">
        {list.map((s) => {
          const done = STEPS.filter((x) => s.status[x.n] === "done").length;
          return (
            <div key={s.id} className="card sprint-card">
              <Link href={`/sprint/${s.id}`}><strong>{s.name}</strong></Link>
              <div className="muted small">Step {s.current} · {done}/{STEPS.length} done · updated {new Date(s.updatedAt).toLocaleString()}</div>
              <div className="row">
                <Link className="btn" href={`/sprint/${s.id}`}>Open</Link>
                <Link className="btn" href={`/sprint/${s.id}/report`}>Report</Link>
                <Link className="btn" href={`/sprint/${s.id}/print`}>One-pager</Link>
                <button onClick={() => exportOne(s)}>Export</button>
                <button className="link" onClick={() => { deleteSprint(s.id); setList(listSprints()); }}>Delete</button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="muted small foot">Sprints are stored in this browser only (localStorage). Export a JSON copy to move one to another machine.</p>
    </main>
  );
}
