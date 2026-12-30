import { useId, useMemo } from 'react';
import { DEFS } from './fitArt';

// Overview's two number cards' raised pieces, drawn in the illustrations'
// materials (--gp-*, styles/cut-paper.css) on a 40x40 board round 0,0. Their
// shadows run past it, so the svg must not clip.
const fill = (d: string, material: string, more = '') => `<path d="${d}" fill="url(#{u}${material})"${more}/>`;
const SHADOW = ' filter="url(#{u}n)"';
const PALE = ` stroke="var(--gp-se)" stroke-width="1.5"${SHADOW}`;
const line = (d: string, colour: string, width: number) =>
  `<path d="${d}" fill="none" stroke="var(--gp-${colour})" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const rect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
const PIECES = {
  // a clock
  years: fill(circle(0, 0, 19), 'v', SHADOW) + fill(circle(0, 0, 13.5), 's') + line('M0 -8V0L6 4', 'k', 2.8) + fill(circle(0, 0, 2.6), 'c'),
  // four works
  projects: fill(rect(-18, -18, 16, 16, 4.5), 's', PALE) + fill(rect(2, -18, 16, 16, 4.5), 'v', SHADOW)
    + fill(rect(-18, 2, 16, 16, 4.5), 'l', SHADOW) + fill(rect(2, 2, 16, 16, 4.5), 'c', SHADOW),
};
export type RaisedPieceId = keyof typeof PIECES;

export default function RaisedPiece({ id }: { id: RaisedPieceId }) {
  const uid = useId().replace(/[^\w-]/g, '');
  const markup = useMemo(() => ({ __html: (DEFS + PIECES[id]).replaceAll('{u}', `${uid}-`) }), [id, uid]);
  return <svg className="raised-piece" data-piece={id} viewBox="-20 -20 40 40" aria-hidden="true" dangerouslySetInnerHTML={markup} />;
}
