// localStorage persistence. Swap this module for Supabase later; the rest of the app
// only calls these five functions.

import { migrateSteps, newSprint } from "./sprint";
import type { Sprint } from "./types";

export const STORAGE_KEY = "click-sprints-v1";
const KEY = STORAGE_KEY;

function readAll(): Record<string, Sprint> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, Sprint>) {
  window.localStorage.setItem(KEY, JSON.stringify(all));
}

export function listSprints(): Sprint[] {
  return Object.values(readAll()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function loadSprint(id: string): Sprint | null {
  const s = readAll()[id];
  if (!s) return null;
  // Fill fields added in later versions so old saves keep working.
  return migrateSteps({ ...newSprint(s.name), stepsVersion: 1, ...s, id: s.id });
}

export function saveSprint(s: Sprint) {
  const all = readAll();
  all[s.id] = { ...s, updatedAt: new Date().toISOString() };
  writeAll(all);
}

export function deleteSprint(id: string) {
  const all = readAll();
  delete all[id];
  writeAll(all);
}

export function importSprint(json: string): Sprint {
  const raw = JSON.parse(json) as Sprint;
  if (!raw.id || !raw.boards) throw new Error("Not a sprint file");
  const s = migrateSteps({ stepsVersion: 1, ...raw });
  saveSprint(s);
  return s;
}
