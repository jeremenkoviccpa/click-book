"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { loadSprint, saveSprint, STORAGE_KEY } from "@/lib/storage";
import { SOLO_ID } from "@/lib/team";
import type { Sprint } from "@/lib/types";

export type Update = (fn: (draft: Sprint) => void) => void;

/**
 * Loads a sprint and saves every change. Each update is applied to the latest saved copy, and
 * changes saved by other tabs show up live, so several people (one tab each) can work on the
 * same sprint. The shared backend will replace localStorage here without touching callers.
 */
export function useSprint(id: string) {
  const [sprint, setSprint] = useState<Sprint | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const s = loadSprint(id);
    if (s) setSprint(s);
    else setMissing(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      const fresh = loadSprint(id);
      if (fresh) setSprint(fresh);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [id]);

  const update: Update = useCallback(
    (fn) => {
      const base = loadSprint(id);
      if (!base) return;
      const draft = structuredClone(base);
      fn(draft);
      saveSprint(draft);
      setSprint(loadSprint(id));
    },
    [id],
  );

  return { sprint, update, missing };
}

/**
 * Who is using this tab. Stored per tab (sessionStorage), so two tabs on one computer can be two
 * different people. `?as=<participant id>` in the URL picks a person directly.
 */
export function useIdentity(sprintId: string) {
  const key = `click-me-${sprintId}`;
  const [me, setMe] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("as");
    if (fromUrl) window.sessionStorage.setItem(key, fromUrl);
    setMe(window.sessionStorage.getItem(key));
    setReady(true);
  }, [key]);
  const choose = useCallback(
    (id: string | null) => {
      if (id) window.sessionStorage.setItem(key, id);
      else window.sessionStorage.removeItem(key);
      setMe(id);
    },
    [key],
  );
  return { me, choose, ready };
}

export interface MeCtx {
  /** Participant id in team mode; SOLO_ID in solo mode. */
  me: string;
  choose: (id: string | null) => void;
}
export const MeContext = createContext<MeCtx>({ me: SOLO_ID, choose: () => {} });
export const useMe = () => useContext(MeContext);

export async function coach<T>(body: unknown): Promise<T | null> {
  try {
    const r = await fetch("/api/coach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}
