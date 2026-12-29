import { useCallback, useEffect, useRef, useState } from 'react';
import CutPaper, { hasPlayed, replay } from './CutPaper';
import type { CutPaperId } from './cutPaperArt';
import '../styles/principle-art.css';
import '../styles/intro-art.css';

// The pictures beside About's two "What I Do" cards, one per line of the
// card. Scrolled to, the three play through once and it settles on the
// first; pointing at (or tapping) a line shows that line's picture. The
// line shown has its capsule lit (intro-art.css, off data-step).
export const INTRO_ART = {
  systems: ['intro-research', 'intro-delivery', 'intro-tools'],
  visuals: ['intro-colour', 'intro-3d', 'intro-print'],
} as const satisfies Record<string, readonly CutPaperId[]>;

// (the stage is a little narrower than the drawings; the print one keeps
// its ink swatches on the left)

// How long each picture stays up in the first run-through.
export const INTRO_STEP_MS = 5200;

export default function IntroArt({ card, active }: { card: keyof typeof INTRO_ART; active: boolean }) {
  const ids = INTRO_ART[card];
  const stage = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [step, setStep] = useState(() => Math.max(0, ids.findIndex(id => !hasPlayed(id))));
  // the run-through goes on until a line is picked
  const auto = useRef(true);

  const onPlay = useCallback(() => {
    if (!auto.current || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStep(s => (s + 1) % ids.length), INTRO_STEP_MS);
  }, [ids]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // the lines are translated markup beside the stage, so listen on the row
  useEffect(() => {
    const row = stage.current?.parentElement;
    if (!row) return;
    let last: Element | null = null;
    const over = (e: Event) => {
      const line = (e.target as Element).closest('.bento-point');
      if (line === last) return;
      last = line;
      const i = line ? [...row.querySelectorAll('.bento-point')].indexOf(line) : -1;
      if (i < 0 || i >= ids.length) return;
      auto.current = false;
      clearTimeout(timer.current);
      setStep(i);
      void replay(row.querySelector(`[data-pc="${ids[i]}"]`));
    };
    const leave = () => { last = null; };
    row.addEventListener('pointerover', over);
    row.addEventListener('pointerleave', leave);
    return () => {
      row.removeEventListener('pointerover', over);
      row.removeEventListener('pointerleave', leave);
    };
  }, [ids]);

  return (
    <div ref={stage} className="principle-stage pa-stage pa-stage--intro" data-step={step + 1} aria-hidden="true">
      {ids.map((id, i) => (
        <CutPaper key={id} id={id} play={active && i === step} hover={false} fit={id === 'intro-print' ? 'slice-left' : 'slice'} onPlay={onPlay} className={i === step ? 'is-shown' : ''} />
      ))}
    </div>
  );
}
