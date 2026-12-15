// Label layout for the report charts: every dot gets its full name, wrapped onto a few short
// lines and placed where it covers no other dot, no other label and stays inside the chart.
// Text width is estimated from the character count, which is close enough for a sans font.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LabelItem {
  id: string;
  /** Dot centre, in chart units. */
  cx: number;
  cy: number;
  r: number;
  lines: string[];
  fontSize: number;
}

export interface PlacedLabel {
  id: string;
  /** Top-left of the label box. */
  box: Box;
  anchor: "start" | "middle" | "end";
  /** Where the text starts (x of the anchor) and the first baseline. */
  tx: number;
  ty: number;
  lineHeight: number;
  /** Set when the label sits away from its dot and needs a thin line back to it. */
  leader?: { x1: number; y1: number; x2: number; y2: number };
}

/** Average glyph width as a share of the font size; a little generous so text never overruns. */
export const CHAR_W = 0.56;

export const textWidth = (t: string, fontSize: number) => t.length * fontSize * CHAR_W;

/** Break text into lines of at most `max` characters, on spaces; a single longer word keeps its own line. */
export function wrapText(text: string, max: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= max) cur += ` ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

const outside = (b: Box, area: Box) =>
  Math.max(0, area.x - b.x) * b.h +
  Math.max(0, b.x + b.w - (area.x + area.w)) * b.h +
  Math.max(0, area.y - b.y) * b.w +
  Math.max(0, b.y + b.h - (area.y + area.h)) * b.w;

/**
 * Place every label. Tries spots right, left, above and below each dot, then further out with a
 * leader line, and keeps the spot with the least overlap (zero when there is room). Dots whose
 * neighbours are close are placed first, since they have the fewest free spots.
 */
export function layoutLabels(items: LabelItem[], area: Box, gap = 6): PlacedLabel[] {
  const dots: Box[] = items.map((p) => ({ x: p.cx - p.r, y: p.cy - p.r, w: p.r * 2, h: p.r * 2 }));
  const crowd = (p: LabelItem) => items.filter((q) => q !== p && Math.hypot(q.cx - p.cx, q.cy - p.cy) < 120).length;
  const order = [...items].sort((a, b) => crowd(b) - crowd(a));
  const placed: PlacedLabel[] = [];

  for (const p of order) {
    const lh = Math.round(p.fontSize * 1.2);
    const w = Math.max(...p.lines.map((l) => textWidth(l, p.fontSize)));
    const h = lh * p.lines.length;
    const candidates: Array<{ box: Box; anchor: PlacedLabel["anchor"]; far: boolean }> = [];
    for (const dist of [p.r + gap, p.r + gap + 26, p.r + gap + 56]) {
      const far = dist > p.r + gap;
      const d45 = dist * 0.75;
      candidates.push(
        { box: { x: p.cx + dist, y: p.cy - h / 2, w, h }, anchor: "start", far },
        { box: { x: p.cx - dist - w, y: p.cy - h / 2, w, h }, anchor: "end", far },
        { box: { x: p.cx - w / 2, y: p.cy - dist - h, w, h }, anchor: "middle", far },
        { box: { x: p.cx - w / 2, y: p.cy + dist, w, h }, anchor: "middle", far },
        { box: { x: p.cx + d45, y: p.cy - d45 - h, w, h }, anchor: "start", far },
        { box: { x: p.cx + d45, y: p.cy + d45, w, h }, anchor: "start", far },
        { box: { x: p.cx - d45 - w, y: p.cy - d45 - h, w, h }, anchor: "end", far },
        { box: { x: p.cx - d45 - w, y: p.cy + d45, w, h }, anchor: "end", far },
      );
    }
    let best = candidates[0];
    let bestCost = Infinity;
    for (const c of candidates) {
      let cost = outside(c.box, area) * 4;
      for (const d of dots) cost += overlap(c.box, d) * 3;
      for (const l of placed) cost += overlap(c.box, l.box) * 2;
      // Prefer close spots: a small penalty for moving away from the dot.
      cost += c.far ? 1 : 0;
      if (cost < bestCost) {
        bestCost = cost;
        best = c;
      }
      if (cost === 0) break;
    }
    const b = best.box;
    const tx = best.anchor === "start" ? b.x : best.anchor === "end" ? b.x + b.w : b.x + b.w / 2;
    const label: PlacedLabel = { id: p.id, box: b, anchor: best.anchor, tx, ty: b.y + p.fontSize, lineHeight: lh };
    if (best.far) {
      // Line from the dot's edge to the nearest point of the label box.
      const nx = Math.max(b.x, Math.min(p.cx, b.x + b.w));
      const ny = Math.max(b.y, Math.min(p.cy, b.y + b.h));
      const a = Math.atan2(ny - p.cy, nx - p.cx);
      label.leader = { x1: p.cx + Math.cos(a) * p.r, y1: p.cy + Math.sin(a) * p.r, x2: nx, y2: ny };
    }
    placed.push(label);
  }
  return items.map((p) => placed.find((l) => l.id === p.id)!);
}

/** Total overlap between labels, and between labels and dots. Zero means a clean chart. */
export function labelClashes(items: LabelItem[], placed: PlacedLabel[]): number {
  let n = 0;
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) if (overlap(placed[i].box, placed[j].box) > 0) n++;
    for (const p of items) {
      const d = { x: p.cx - p.r, y: p.cy - p.r, w: p.r * 2, h: p.r * 2 };
      if (overlap(placed[i].box, d) > 0) n++;
    }
  }
  return n;
}
