"use client";

import { useRef, useState } from "react";

export interface QuadPoint {
  id: string;
  label: string;
  x: number;
  y: number;
  color?: string;
  us?: boolean;
  gorilla?: boolean;
  /** Short marker drawn inside the dot (option letter). */
  mark?: string;
}

interface Props {
  title?: string;
  xLow: string;
  xHigh: string;
  yLow: string;
  yHigh: string;
  points: QuadPoint[];
  onMove?: (id: string, x: number, y: number) => void;
  size?: number;
  compact?: boolean;
}

const PAD = 34;

/** 2x2 chart in SVG. Top-right is best. Points can be dragged when onMove is given. */
export function Quad({ title, xLow, xHigh, yLow, yHigh, points, onMove, size = 420, compact }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const inner = size - PAD * 2;
  const px = (v: number) => PAD + (v / 100) * inner;
  const py = (v: number) => PAD + (1 - v / 100) * inner;
  const fs = compact || size < 300 ? 9 : size < 400 ? 10 : 11;
  // Each axis end gets half the side; clip labels so the two ends never collide.
  const total = Math.floor((inner - 12) / (fs * 0.64)) - 4; // chars on one axis, minus arrows
  const clip = (t: string, n: number) => (t.length > n ? t.slice(0, Math.max(3, n - 1)) + "…" : t);
  /** Share the axis between its two ends: a short end leaves room for a long one. */
  const fitPair = (lo: string, hi: string): [string, string] => {
    if (lo.length + hi.length <= total) return [lo, hi];
    // The "good" end is what people read; clip the weak end first.
    const hiMax = Math.min(hi.length, total - Math.min(lo.length, 8));
    return [clip(lo, total - hiMax), clip(hi, hiMax)];
  };
  const [xl, xh] = fitPair(xLow, xHigh);
  const [yl, yh] = fitPair(yLow, yHigh);

  const toVal = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * size;
    const sy = ((e.clientY - r.top) / r.height) * size;
    const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
    return { x: clamp(((sx - PAD) / inner) * 100), y: clamp((1 - (sy - PAD) / inner) * 100) };
  };

  return (
    <figure className={`quad ${compact ? "compact" : ""}`}>
      {title && <figcaption>{title}</figcaption>}
      <svg
        ref={ref}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={title ?? `${yHigh} vs ${xHigh}`}
        onPointerMove={(e) => {
          if (drag && onMove) {
            const v = toVal(e);
            onMove(drag, v.x, v.y);
          }
        }}
        onPointerUp={() => setDrag(null)}
        onPointerLeave={() => setDrag(null)}
      >
        <rect x={px(50)} y={py(100)} width={inner / 2} height={inner / 2} className="q-win" />
        <rect x={PAD} y={PAD} width={inner} height={inner} className="q-frame" />
        <line x1={px(50)} y1={PAD} x2={px(50)} y2={PAD + inner} className="q-axis" />
        <line x1={PAD} y1={py(50)} x2={PAD + inner} y2={py(50)} className="q-axis" />
        {/* axis labels */}
        <text x={PAD} y={size - 10} fontSize={fs} className="q-lab">← {xl}</text>
        <text x={PAD + inner} y={size - 10} fontSize={fs} textAnchor="end" className="q-lab strong">{xh} →</text>
        <text x={14} y={PAD + inner} fontSize={fs} transform={`rotate(-90 14 ${PAD + inner})`} className="q-lab">← {yl}</text>
        <text x={14} y={PAD} fontSize={fs} textAnchor="end" transform={`rotate(-90 14 ${PAD})`} className="q-lab strong">{yh} →</text>
        {points.map((p) => {
          const r = p.us ? 11 : p.mark ? 10 : 7;
          const lx = px(p.x) + r + 4;
          const anchor = p.x > 72 ? "end" : "start";
          return (
            <g
              key={p.id}
              className={`q-pt ${onMove ? "draggable" : ""} ${p.us ? "us" : ""}`}
              onPointerDown={(e) => {
                if (!onMove) return;
                (e.target as Element).setPointerCapture?.(e.pointerId);
                setDrag(p.id);
              }}
            >
              <circle cx={px(p.x)} cy={py(p.y)} r={r} fill={p.color ?? (p.us ? "#e4572e" : "#5b6770")} />
              {p.mark && (
                <text x={px(p.x)} y={py(p.y) + 4} textAnchor="middle" fontSize={11} fill="#fff" fontWeight={700}>{p.mark}</text>
              )}
              {!p.mark && <text
                x={anchor === "end" ? px(p.x) - r - 4 : lx}
                y={py(p.y) + 4}
                fontSize={p.us ? fs + 2 : fs}
                textAnchor={anchor}
                className={`q-name ${p.us ? "strong" : ""}`}
              >
                {p.gorilla ? "🦍 " : ""}{p.label.length > 28 ? p.label.slice(0, 27) + "…" : p.label}
              </text>}
              {p.mark && <title>{p.label}</title>}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
