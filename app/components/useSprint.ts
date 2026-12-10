"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadSprint, saveSprint } from "@/lib/storage";
import type { Sprint } from "@/lib/types";

export type Update = (fn: (draft: Sprint) => void) => void;

/** Loads a sprint from localStorage and autosaves every change. */
export function useSprint(id: string) {
  const [sprint, setSprint] = useState<Sprint | null>(null);
  const [missing, setMissing] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    const s = loadSprint(id);
    if (s) setSprint(s);
    else setMissing(true);
  }, [id]);

  useEffect(() => {
    if (!sprint) return;
    if (first.current) {
      first.current = false;
      return;
    }
    saveSprint(sprint);
  }, [sprint]);

  const update: Update = useCallback((fn) => {
    setSprint((prev) => {
      if (!prev) return prev;
      const draft = structuredClone(prev);
      fn(draft);
      draft.updatedAt = new Date().toISOString();
      return draft;
    });
  }, []);

  return { sprint, update, missing };
}

export async function coach<T>(body: unknown): Promise<T | null> {
  try {
    const r = await fetch("/api/coach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}
