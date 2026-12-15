// Static SVG charts for the sprint report. Sized in chart units and scaled to the page width,
// so they print sharp. No label is ever cut: long names wrap and move out of each other's way.

import { layoutLabels, textWidth, wrapText, type LabelItem } from "@/lib/labels";

export interface ChartPoint {
  id: string;
  label: string;
  x: number;
  y: number;
  color: string;
  /** Drawn bigger, with a bold name. */
  strong?: boolean;
  /** Small text after the name, e.g. "one to beat". */
  note?: string;
}

interface QuadProps {
  xLow: string;
  xHigh: string;
  yLow: string;
  yHigh: string;
  points: ChartPoint[];
  width?: number;
  height?: number;
  label?: string;
}

const AXIS_FS = 16;
const NAME_FS = 16;

/** Rotated axis label: one <text> per line, stacked left to right. */
function YLabel({ lines, x, y, anchor, strong }: { lines: string[]; x: number; y: number; anchor: "start" | "end"; strong?: boolean }) {
  return (
    <>
      {lines.map((l, i) => {
        const lx = x + i * (AXIS_FS + 3);
        return (
          <text key={i} x={lx} y={y} fontSize={AXIS_FS} textAnchor={anchor} transform={`rotate(-90 ${lx} ${y})`} className={`rc-axis ${strong ? "strong" : ""}`}>
            {i === 0 && anchor === "start" ? "← " : ""}{l}{i === lines.length - 1 && anchor === "end" ? " →" : ""}
          </text>
        );
      })}
    </>
  );
}

/** A 2x2 with every dot named in full. Top right is the good corner. */
export function ReportQuad({ xLow, xHigh, yLow, yHigh, points, width = 1000, height = 600, label }: QuadProps) {
  const top = 14;
  // Each axis end gets half its side, so the two labels on one axis never meet.
  const xChars = Math.floor((width - 120) / 2 / (AXIS_FS * 0.6)) - 2;
  const xl = wrapText(xLow, xChars);
  const xh = wrapText(xHigh, xChars);
  const xLines = Math.max(xl.length, xh.length);
  const bottom = 18 + xLines * (AXIS_FS + 4);
  const yChars = Math.floor((height - top - bottom) / 2 / (AXIS_FS * 0.6)) - 2;
  const yl = wrapText(yLow, yChars);
  const yh = wrapText(yHigh, yChars);
  const yLines = Math.max(yl.length, yh.length);
  const left = 14 + yLines * (AXIS_FS + 3) + 14;
  const right = 16;
  const pw = width - left - right;
  const ph = height - top - bottom;
  const px = (v: number) => left + (v / 100) * pw;
  const py = (v: number) => top + (1 - v / 100) * ph;

  // Nudge dots that sit on the exact same spot so both stay visible.
  const seen = new Map<string, number>();
  const dots = points.map((p) => {
    const k = `${p.x},${p.y}`;
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    return { ...p, cx: px(p.x) + n * 14, cy: py(p.y) - n * 4, r: p.strong ? 13 : 10 };
  });
  const items: LabelItem[] = dots.map((d) => ({
    id: d.id,
    cx: d.cx,
    cy: d.cy,
    r: d.r,
    fontSize: d.strong ? NAME_FS + 2 : NAME_FS,
    lines: wrapText(d.note ? `${d.label} (${d.note})` : d.label, 28),
  }));
  const placed = layoutLabels(items, { x: left + 2, y: top + 2, w: pw - 4, h: ph - 4 });

  return (
    <svg className="rc rc-quad" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label ?? `${yHigh} versus ${xHigh}`} preserveAspectRatio="xMidYMid meet">
      <rect x={px(50)} y={py(100)} width={pw / 2} height={ph / 2} className="rc-win" />
      <rect x={left} y={top} width={pw} height={ph} className="rc-frame" />
      <line x1={px(50)} y1={top} x2={px(50)} y2={top + ph} className="rc-mid" />
      <line x1={left} y1={py(50)} x2={left + pw} y2={py(50)} className="rc-mid" />
      {xl.map((l, i) => (
        <text key={`xl${i}`} x={left} y={top + ph + 22 + i * (AXIS_FS + 4)} fontSize={AXIS_FS} className="rc-axis">{i === 0 ? "← " : ""}{l}</text>
      ))}
      {xh.map((l, i) => (
        <text key={`xh${i}`} x={left + pw} y={top + ph + 22 + i * (AXIS_FS + 4)} fontSize={AXIS_FS} textAnchor="end" className="rc-axis strong">{l}{i === xh.length - 1 ? " →" : ""}</text>
      ))}
      <YLabel lines={yl} x={16} y={top + ph} anchor="start" />
      <YLabel lines={yh} x={16} y={top} anchor="end" strong />
      {dots.map((d, i) => {
        const pl = placed[i];
        const it = items[i];
        return (
          <g key={d.id}>
            {pl.leader && <line {...pl.leader} className="rc-leader" />}
            <circle cx={d.cx} cy={d.cy} r={d.r} fill={d.color} className={d.strong ? "rc-dot strong" : "rc-dot"} />
            <text x={pl.tx} y={pl.ty} fontSize={it.fontSize} textAnchor={pl.anchor} className={`rc-name ${d.strong ? "strong" : ""}`}>
              {it.lines.map((l, j) => <tspan key={j} x={pl.tx} dy={j ? pl.lineHeight : 0}>{l}</tspan>)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export interface StripEntity {
  id: string;
  color: string;
  us?: boolean;
}

export interface StripRow {
  id: string;
  left: string;
  right: string;
  scores: Record<string, number>;
  /** "chosen" = one of the two chart axes; "shortlist" = voted into the top six. */
  pick?: "chosen" | "shortlist";
  lead: number;
}

/** Each scale as a line from its weak end to its strong end, with a dot per company. */
export function ScaleStrips({ rows, entities, width = 1000 }: { rows: StripRow[]; entities: StripEntity[]; width?: number }) {
  const rowH = rows.length > 6 ? 58 : 76;
  const labelW = 330;
  const leadW = 92;
  const x0 = labelW + 24;
  const x1 = width - leadW - 20;
  const height = rows.length * rowH + 30;
  const sx = (v: number) => x0 + (v / 100) * (x1 - x0);
  return (
    <svg className="rc rc-strips" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Scores on each scale" preserveAspectRatio="xMidYMin meet">
      <text x={width - 10} y={18} fontSize={13} textAnchor="end" className="rc-axis">Us vs best rival</text>
      {rows.map((r, i) => {
        const y = 30 + i * rowH;
        const cy = y + rowH / 2;
        const lines = wrapText(r.right, 30);
        // Stack dots with the same score so none hides another.
        const byScore = new Map<number, number>();
        return (
          <g key={r.id}>
            {r.pick && <rect x={0} y={y + 3} width={width} height={rowH - 6} rx={8} className={r.pick === "chosen" ? "rc-row-chosen" : "rc-row-short"} />}
            {lines.map((l, j) => (
              <text key={j} x={14} y={cy - (lines.length - 1) * 9 + j * 18 - (r.pick ? 6 : 0)} fontSize={16} className="rc-name strong">{l}</text>
            ))}
            <text x={14} y={cy + (lines.length - 1) * 9 + (r.pick ? 18 : 14)} fontSize={12.5} className="rc-axis">
              {r.pick === "chosen" ? "Picked for the chart · " : r.pick === "shortlist" ? "Shortlisted · " : ""}from “{r.left}”
            </text>
            <line x1={x0} y1={cy} x2={x1} y2={cy} className="rc-track" />
            <line x1={sx(50)} y1={cy - 10} x2={sx(50)} y2={cy + 10} className="rc-mid" />
            {/* A competitor that was never scored on this scale is left off it, not guessed at 50. */}
            {[...entities].filter((e) => r.scores[e.id] !== undefined).sort((a, b) => Number(!!a.us) - Number(!!b.us)).map((e) => {
              const v = r.scores[e.id];
              const n = byScore.get(v) ?? 0;
              byScore.set(v, n + 1);
              const off = n === 0 ? 0 : (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 11;
              return <circle key={e.id} cx={sx(v)} cy={cy + off} r={e.us ? 11 : 7.5} fill={e.color} className={e.us ? "rc-dot strong" : "rc-dot"} />;
            })}
            <text x={width - 10} y={cy + 6} fontSize={18} textAnchor="end" className={`rc-lead ${r.lead > 0 ? "up" : r.lead < 0 ? "down" : ""}`}>
              {r.lead > 0 ? `+${r.lead}` : r.lead}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export interface Bar {
  id: string;
  name: string;
  value: number;
  of: number;
  color: string;
  tag?: string;
}

/** Horizontal bars, one per approach, with the count written at the end. */
export function WinBarsChart({ bars, width = 1000 }: { bars: Bar[]; width?: number }) {
  const rowH = 60;
  const labelW = Math.min(320, Math.max(...bars.map((b) => textWidth(b.name, 18))) + 24);
  const max = Math.max(1, ...bars.map((b) => b.of));
  const x0 = labelW;
  const x1 = width - 190;
  const height = bars.length * rowH + 34;
  const sx = (v: number) => x0 + (v / max) * (x1 - x0);
  return (
    <svg className="rc rc-bars" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Wins per approach" preserveAspectRatio="xMidYMin meet">
      {Array.from({ length: max + 1 }, (_, i) => (
        <g key={i}>
          <line x1={sx(i)} y1={6} x2={sx(i)} y2={height - 28} className="rc-grid" />
          <text x={sx(i)} y={height - 8} fontSize={13} textAnchor="middle" className="rc-axis">{i}</text>
        </g>
      ))}
      {bars.map((b, i) => {
        const y = 10 + i * rowH;
        return (
          <g key={b.id}>
            <text x={labelW - 14} y={y + rowH / 2 + 2} fontSize={18} textAnchor="end" className={`rc-name ${b.tag ? "strong" : ""}`}>{b.name}</text>
            <rect x={x0} y={y + 10} width={Math.max(2, sx(b.value) - x0)} height={rowH - 24} rx={4} fill={b.color} />
            <text x={sx(b.value) + 10} y={y + rowH / 2 + 2} fontSize={17} className="rc-name strong">
              {b.value} of {b.of}
              {b.tag && <tspan className="rc-axis" fontWeight={400}>{`  ${b.tag}`}</tspan>}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
