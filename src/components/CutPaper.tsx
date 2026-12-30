import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { drawing, type CutPaperId } from './cutPaperArt';
import '../styles/cut-paper.css';

// One cut-paper illustration. It waits on its first frame until scrolled
// to, plays once and stays on the finished picture; a mouse over its card
// winds it back and plays it again. The movement is CSS (cut-paper.css).

// How much of the drawing must be on screen before it plays.
export const PLAY_AT = 0.45;
// Winding back runs this many times faster than playing.
export const REWIND_RATE = 4;
// The card whose hover replays the drawing inside it.
const HOST = '.bento-card, .skill-card';

// Page-lifetime: LazyUnit unmounts sections while scrolling, and a drawing
// already seen must come back finished, not play again.
const played = new Set<CutPaperId>();
export const hasPlayed = (id: CutPaperId) => played.has(id);
export const __resetCutPaperForTest = () => played.clear();

// None where the platform has no Web Animations, or under reduced motion
// (the stylesheet removes the animations).
function parts(svg: Element): Animation[] {
  return svg.getAnimations?.({ subtree: true }) ?? [];
}

// Back to the first frame, quickly, then forward again. A drawing still
// moving is left alone.
export async function replay(svg: Element | null) {
  const all = svg ? parts(svg) : [];
  if (!all.length || all.some(a => a.playState !== 'finished')) return;
  for (const a of all) { a.playbackRate = -REWIND_RATE; a.play(); }
  try {
    await Promise.all(all.map(a => a.finished));
  } catch {
    return; // unmounted, or its styles changed, midway
  }
  for (const a of all) { a.playbackRate = 1; a.play(); }
}

type Props = {
  id: CutPaperId;
  /** false holds a waiting drawing (a closed tab's) */
  play?: boolean;
  /** replay when the mouse enters the card */
  hover?: boolean;
  /** cover the box (slice, cropped evenly or keeping the left edge) or fit
      inside it, its ground running on past the board to fill the box (bleed) */
  fit?: 'slice' | 'slice-left' | 'bleed';
  className?: string;
  /** the first play has started */
  onPlay?: () => void;
};

export default function CutPaper({ id, play = true, hover = true, fit = 'slice', className = '', onPlay }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/[^\w-]/g, '');
  const { w, h, ground, html } = drawing(id);
  const markup = useMemo(() => ({ __html: html.replaceAll('{u}', `${uid}-`) }), [html, uid]);
  const [armed, setArmed] = useState(() => !played.has(id) && typeof IntersectionObserver !== 'undefined');
  const onPlayRef = useRef(onPlay);
  useEffect(() => { onPlayRef.current = onPlay; });

  // already seen: straight to the finished picture, before paint
  useLayoutEffect(() => {
    if (played.has(id) && ref.current) for (const a of parts(ref.current)) a.finish();
  }, [id]);

  useEffect(() => {
    const svg = ref.current;
    if (!armed || !play || !svg) return;
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      played.add(id);
      setArmed(false);
      onPlayRef.current?.();
    }, { threshold: PLAY_AT });
    io.observe(svg);
    return () => io.disconnect();
  }, [armed, play, id]);

  useEffect(() => {
    const svg = ref.current;
    if (armed || !hover || !svg) return;
    const host = svg.closest(HOST) ?? svg;
    const enter = (e: Event) => { if ((e as PointerEvent).pointerType === 'mouse') void replay(svg); };
    host.addEventListener('pointerenter', enter);
    return () => host.removeEventListener('pointerenter', enter);
  }, [armed, hover]);

  const cls = ['pc', armed && 'is-armed', fit === 'bleed' && 'pc--bleed', className].filter(Boolean).join(' ');
  return (
    <svg
      ref={ref}
      className={cls}
      data-pc={id}
      data-ground={ground}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio={fit === 'slice-left' ? 'xMinYMid slice' : `xMidYMid ${fit === 'bleed' ? 'meet' : fit}`}
      aria-hidden="true"
      dangerouslySetInnerHTML={markup}
    />
  );
}
