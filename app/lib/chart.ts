import { competitors, scaleById } from "./sprint";
import { scaleVoteCounts } from "./team";
import type { Sprint } from "./types";

export interface Point {
  id: string;
  label: string;
  x: number;
  y: number;
  us?: boolean;
  gorilla?: boolean;
}

export interface ChartFlag {
  level: "warn" | "ok";
  text: string;
}

/** Points for the differentiation 2x2 from the scale scores. */
export function diffPoints(s: Sprint): Point[] {
  const x = scaleById(s, s.axes[0]);
  const y = scaleById(s, s.axes[1]);
  if (!x || !y) return [];
  const g = s.boards.competition.gorillaId;
  const pts: Point[] = [{ id: "us", label: s.setup.project || "Us", x: x.scores.us ?? 50, y: y.scores.us ?? 50, us: true }];
  for (const c of competitors(s)) {
    pts.push({ id: c.id, label: c.text, x: x.scores[c.id] ?? 50, y: y.scores[c.id] ?? 50, gorilla: c.id === g });
  }
  return pts;
}

/** Honesty and strength checks on a 2x2. */
export function chartFlags(points: Point[]): ChartFlag[] {
  const us = points.find((p) => p.us);
  const others = points.filter((p) => !p.us);
  if (!us) return [];
  const flags: ChartFlag[] = [];
  if (us.x <= 50 || us.y <= 50) flags.push({ level: "warn", text: "You're not in the top-right on this pair. Try another pair of scales." });
  const crowd = others.filter((p) => p.x > 50 && p.y > 50);
  if (crowd.length)
    flags.push({ level: "warn", text: `Top-right is shared with ${crowd.map((c) => c.label).join(", ")}. A customer won't see a difference.` });
  const close = others.filter((p) => Math.hypot(p.x - us.x, p.y - us.y) < 20);
  if (close.length && !crowd.length)
    flags.push({ level: "warn", text: `${close.map((c) => c.label).join(", ")} sits close to you. A small edge is easy to copy.` });
  if (us.x >= 95 && us.y >= 95 && others.length && others.every((p) => p.x <= 10 && p.y <= 10))
    flags.push({ level: "warn", text: "Everything sits at the extremes. Is this what a fair customer would say, or wishful thinking?" });
  const g = others.find((p) => p.gorilla);
  if (g && g.x <= 10 && g.y <= 10)
    flags.push({ level: "warn", text: `The gorilla (${g.label}) is at rock bottom on both axes. It got big for a reason, so check that placement.` });
  if (!flags.length) flags.push({ level: "ok", text: "Alone in the top-right with clear space. This pair works." });
  return flags;
}

/** Try every pair of scales and rank them by how clearly we're alone in the top-right. */
export function rankAxisPairs(s: Sprint, limit = 3): Array<{ x: string; y: string; score: number }> {
  const out: Array<{ x: string; y: string; score: number }> = [];
  const comps = competitors(s);
  const votes = scaleVoteCounts(s);
  const voted = s.scales.filter((sc) => votes[sc.id]);
  const pool = voted.length >= 2 ? voted : s.scales;
  for (let i = 0; i < pool.length; i++)
    for (let j = i + 1; j < pool.length; j++) {
      const a = pool[i], b = pool[j];
      const ux = a.scores.us ?? 50, uy = b.scores.us ?? 50;
      if (ux <= 50 || uy <= 50) continue;
      // distance from us to the nearest competitor, with crowding penalties
      let nearest = 100;
      for (const c of comps) {
        const d = Math.hypot((a.scores[c.id] ?? 50) - ux, (b.scores[c.id] ?? 50) - uy);
        nearest = Math.min(nearest, d);
      }
      out.push({ x: a.id, y: b.id, score: Math.round(nearest) });
    }
  return out.sort((p, q) => q.score - p.score).slice(0, limit);
}

// ---------- Placing approaches by comparison, one axis at a time ----------

type Pos = Record<string, { x: number; y: number }>;

/** Approach ids from most to least on one axis (unplaced ones count as the middle). */
export function rankOnAxis(ids: string[], positions: Pos, axis: "x" | "y"): string[] {
  const v = (id: string) => positions[id]?.[axis] ?? 50;
  return [...ids].sort((a, b) => v(b) - v(a) || ids.indexOf(a) - ids.indexOf(b));
}

/**
 * New positions after the team reorders approaches on one axis. The spacing they already chose is
 * kept and only the order changes, so a swap never invents a bigger gap. When nothing is spread
 * out yet, the approaches are spaced evenly from high to low. The other axis is left alone.
 */
export function applyAxisOrder(order: string[], positions: Pos, axis: "x" | "y"): Pos {
  const vals = order.map((id) => positions[id]?.[axis] ?? 50).sort((a, b) => b - a);
  const flat = vals.every((x) => x === vals[0]);
  const n = order.length;
  const out: Pos = { ...positions };
  order.forEach((id, i) => {
    const value = flat ? Math.round(n > 1 ? 85 - (70 * i) / (n - 1) : 50) : vals[i];
    const cur = positions[id] ?? { x: 50, y: 50 };
    out[id] = axis === "x" ? { x: value, y: cur.y } : { x: cur.x, y: value };
  });
  return out;
}
