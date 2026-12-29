import CutPaper from './CutPaper';
import type { CutPaperId } from './cutPaperArt';
import '../styles/principle-art.css';

// The picture under each of About's design-principle cards: the day / night
// line crossing a phone, a page losing what it doesn't need, a rule shown
// as steps. `active`: whether the card's tab is open.
const ART: Record<1 | 2 | 3, CutPaperId> = { 1: 'principle-context', 2: 'principle-subtract', 3: 'principle-rules' };

export default function PrincipleArt({ n, active }: { n: 1 | 2 | 3; active: boolean }) {
  return (
    <div className="principle-stage pa-stage" aria-hidden="true">
      <CutPaper id={ART[n]} play={active} fit="bleed" />
    </div>
  );
}
