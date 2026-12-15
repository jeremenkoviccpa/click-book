// Three-panel storyboard in SVG: where the customer is, what they see, what they do.
// Simple pictograms so it reads at a glance; the captions carry the meaning.

import { wrapText } from "@/lib/labels";
import { STORY_PANELS } from "@/lib/story";

const W = 1000;
const PANEL_W = 310;
const GAP = (W - PANEL_W * 3) / 2;

function Person({ x, y }: { x: number; y: number }) {
  return (
    <g className="sb-ink">
      <circle cx={x} cy={y} r={16} />
      <path d={`M ${x - 26} ${y + 58} Q ${x} ${y + 14} ${x + 26} ${y + 58}`} />
    </g>
  );
}

function Phone({ x, y, lines = 3 }: { x: number; y: number; lines?: number }) {
  return (
    <g className="sb-ink">
      <rect x={x - 30} y={y - 50} width={60} height={104} rx={9} />
      {Array.from({ length: lines }, (_, i) => <line key={i} x1={x - 18} y1={y - 30 + i * 18} x2={x + (i % 2 ? 6 : 18)} y2={y - 30 + i * 18} />)}
    </g>
  );
}

function Pin({ x, y }: { x: number; y: number }) {
  return (
    <g className="sb-accent">
      <path d={`M ${x} ${y + 26} C ${x - 22} ${y} ${x - 18} ${y - 22} ${x} ${y - 22} C ${x + 18} ${y - 22} ${x + 22} ${y} ${x} ${y + 26} Z`} />
      <circle cx={x} cy={y - 4} r={6} className="sb-hole" />
    </g>
  );
}

function Check({ x, y }: { x: number; y: number }) {
  return <path className="sb-accent-line" d={`M ${x - 20} ${y} L ${x - 4} ${y + 16} L ${x + 24} ${y - 18}`} />;
}

/** The captions are the content; the drawings only hint at each moment. */
export function Storyboard({ panels, doodle, height = 330 }: { panels: [string, string, string]; doodle?: string; height?: number }) {
  if (doodle) return <img className="sb-doodle" src={doodle} alt="Sketch of how the approach works" />;
  const art = [
    (cx: number) => (<><Person x={cx - 40} y={60} /><Pin x={cx + 44} y={78} /></>),
    (cx: number) => <Phone x={cx} y={86} />,
    (cx: number) => (<><Phone x={cx - 34} y={86} lines={2} /><Check x={cx + 50} y={84} /></>),
  ];
  return (
    <svg className="rc sb" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={`Storyboard: ${panels.join(" / ")}`}>
      {panels.map((p, i) => {
        const x = i * (PANEL_W + GAP);
        const cx = x + PANEL_W / 2;
        const lines = wrapText(p, 34).slice(0, 5);
        return (
          <g key={i}>
            <rect x={x} y={0} width={PANEL_W} height={height - 2} rx={12} className="sb-frame" />
            <text x={x + 14} y={24} fontSize={13} className="sb-step">{i + 1} · {STORY_PANELS[i]}</text>
            <g transform="translate(0, 16)">{art[i](cx)}</g>
            {lines.map((l, j) => (
              <text key={j} x={cx} y={190 + j * 22} fontSize={17} textAnchor="middle" className="rc-name">{l}</text>
            ))}
            {i < 2 && <path d={`M ${x + PANEL_W + 6} ${height / 2} l ${GAP - 12} 0 m -8 -6 l 8 6 l -8 6`} className="sb-arrow" />}
          </g>
        );
      })}
    </svg>
  );
}
