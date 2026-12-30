import { useId, useMemo } from 'react';
import { DEFS } from './fitArt';

// The site's raised icons (How I Use AI's steps, Overview's two
// number cards), drawn in the illustrations' materials (--gp-*, styles/cut-paper.css) on a 40x40 board
// round 0,0. Their shadows run past it, so the svg must not clip.
const fill = (d: string, material: string, more = '') => `<path d="${d}" fill="url(#{u}${material})"${more}/>`;
const SHADOW = ' filter="url(#{u}n)"';
const PALE = ` stroke="var(--gp-se)" stroke-width="1.5"${SHADOW}`;
const line = (d: string, colour: string, width: number) =>
  `<path d="${d}" fill="none" stroke="var(--gp-${colour})" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const rect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
const spark = (x: number, y: number, r: number) => {
  const k = r * 0.16;
  return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`;
};

const PIECES = {
  // a message
  sources: fill('M-10 -16H10A9 9 0 0 1 19 -7V3A9 9 0 0 1 10 12H-2L-12 20V12A9 9 0 0 1 -19 3V-7A9 9 0 0 1 -10 -16Z', 'v', SHADOW)
    + `<path d="${[-8, 0, 8].map(x => circle(x, -2, 2.6)).join('')}" fill="var(--gp-w)"/>`,
  // a sheet landing in the tray
  intake: fill(rect(-13, -19, 26, 26, 4), 's', `${PALE} transform="rotate(-6)"`)
    + fill('M-19 0H-8Q-7 7 0 7Q7 7 8 0H19V12A6 6 0 0 1 13 18H-13A6 6 0 0 1 -19 12Z', 'v', SHADOW),
  // the AI spark
  ai: fill(spark(-3, 2, 19), 'v', SHADOW) + fill(spark(14, -13, 7), 'c', SHADOW),
  // a table
  tracking: fill(rect(-18, -17, 36, 34, 6), 's', PALE)
    + fill('M-18 -7V-11A6 6 0 0 1 -12 -17H12A6 6 0 0 1 18 -11V-7Z', 'v')
    + line('M-18 5H18M-5 -7V17', 'r', 2.5),
  // a sheet, checked
  human: fill(rect(-15, -19, 26, 34, 5), 's', `${PALE} transform="rotate(-6)"`)
    + fill(circle(7, 6, 13), 'c', SHADOW) + line('M1 6l4 5l8 -10', 'w', 3.4),
  // a clock
  years: fill(circle(0, 0, 19), 'v', SHADOW) + fill(circle(0, 0, 13.5), 's') + line('M0 -8V0L6 4', 'k', 2.8) + fill(circle(0, 0, 2.6), 'c'),
  // four works
  projects: fill(rect(-18, -18, 16, 16, 4.5), 's', PALE) + fill(rect(2, -18, 16, 16, 4.5), 'v', SHADOW)
    + fill(rect(-18, 2, 16, 16, 4.5), 'l', SHADOW) + fill(rect(2, 2, 16, 16, 4.5), 'c', SHADOW),
  // rising steps
  workflow: fill(rect(-19, 6, 11, 13, 3), 's', PALE) + fill(rect(-6, -4, 11, 23, 3), 'l', SHADOW) + fill(rect(7, -17, 11, 36, 3), 'v', SHADOW),
};
export type RaisedPieceId = keyof typeof PIECES;

export default function RaisedPiece({ id }: { id: RaisedPieceId }) {
  const uid = useId().replace(/[^\w-]/g, '');
  const markup = useMemo(() => ({ __html: (DEFS + PIECES[id]).replaceAll('{u}', `${uid}-`) }), [id, uid]);
  return <svg className="raised-piece" data-piece={id} viewBox="-20 -20 40 40" aria-hidden="true" dangerouslySetInnerHTML={markup} />;
}
