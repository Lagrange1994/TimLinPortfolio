import { useId, type ReactNode } from 'react';

// How I Use AI's step icons, drawn like My Design Process's illustrations
// (public/img/process): thin pale lines round panes of frosted glass that
// glow along their inner edge, all in one hue (--step-*, portfolio.css).
// A 40x40 board; lines 1.4 wide.
const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const spark = (x: number, y: number, r: number) => {
  const k = r * 0.18;
  return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`;
};

// panes: the glass shapes, back to front; bright ones are the lit blocks;
// lines: what is drawn on them
type Art = { panes: { d: string; bright?: boolean }[]; lines?: string };

const ART = {
  // two messages
  sources: {
    panes: [
      { d: 'M18 5H32a4 4 0 0 1 4 4V18a4 4 0 0 1 -4 4H18a4 4 0 0 1 -4 -4V9a4 4 0 0 1 4 -4Z' },
      { d: 'M9 12H23a5 5 0 0 1 5 5V25a5 5 0 0 1 -5 5H15L8.5 35.5V30A5 5 0 0 1 4 25V17a5 5 0 0 1 5 -5Z', bright: true },
    ],
    lines: 'M10.5 21h.01M16 21h.01M21.5 21h.01',
  },
  // a sheet going into the tray
  intake: {
    panes: [{ d: box(10, 3, 20, 25, 3) }, { d: 'M4 21H12.5L15.5 26H24.5L27.5 21H36V32a4 4 0 0 1 -4 4H8a4 4 0 0 1 -4 -4Z', bright: true }],
    lines: 'M15 9H25M15 14H22',
  },
  // the AI spark
  ai: { panes: [{ d: spark(17, 22, 15), bright: true }, { d: spark(32, 8, 6) }] },
  // a table with one record lit
  tracking: {
    panes: [{ d: box(4, 5, 32, 30, 4) }, { d: box(8, 18, 24, 6, 1.5), bright: true }],
    lines: 'M4 12.5H36M9 29.5H22M27 29.5H31',
  },
  // Validate's shield
  human: {
    panes: [{ d: 'M20 3L34 8V19C34 28 28 34 20 37.5C12 34 6 28 6 19V8Z', bright: true }],
    lines: 'M13.5 20L18.5 25L27 14.5',
  },
  // Structure's flow chart
  workflow: {
    panes: [{ d: box(12, 4, 16, 10, 2.5), bright: true }, { d: box(3, 26, 14, 10, 2.5) }, { d: box(23, 26, 14, 10, 2.5) }],
    lines: 'M20 14V20M10 26V20H30V26',
  },
} satisfies Record<string, Art>;
export type StepIconId = keyof typeof ART;

export default function StepIcon({ id }: { id: StepIconId }) {
  const uid = useId().replace(/[^\w-]/g, '');
  const { panes, lines }: Art = ART[id];
  const clips: ReactNode[] = [];
  const glass = panes.map(({ d, bright }, i) => {
    clips.push(<clipPath key={i} id={`${uid}-c${i}`}><path d={d} /></clipPath>);
    return (
      <g key={i}>
        {/* opaque enough to hide the pane behind it */}
        <path d={d} fill="var(--step-back)" />
        <path d={d} fill={`url(#${uid}-g)`} opacity={bright ? 1 : 0.45} />
        <g clipPath={`url(#${uid}-c${i})`} fill="none" stroke="var(--step-glass)">
          <path d={d} strokeWidth="9" opacity=".16" />
          <path d={d} strokeWidth="5" opacity=".24" />
        </g>
        <path d={d} fill="none" stroke="var(--step-line)" strokeWidth="1.4" strokeLinejoin="round" />
      </g>
    );
  });
  return (
    <svg className="step-icon" data-step-icon={id} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--step-glass)" stopOpacity=".62" />
          <stop offset="1" stopColor="var(--step-glass)" stopOpacity=".16" />
        </linearGradient>
        {clips}
      </defs>
      {glass}
      {lines && <path d={lines} fill="none" stroke="var(--step-line)" strokeWidth={id === 'sources' || id === 'human' ? 2.4 : 1.4} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}
