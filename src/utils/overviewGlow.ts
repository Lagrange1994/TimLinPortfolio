import { RISE_START_EVENT, type RiseStartDetail } from './useRiseReveal';

// The light behind the Overview wall: one glow per card (area = its class
// suffix, card = the .rise-card it belongs to). Each stays hidden (see
// overview-wall.css) until its card pops in, then plays the card's own
// fade and rise on the card's timeline, so no glow is ever seen alone.
export const OVERVIEW_GLOWS = [
  { area: 'works', card: '.overview-area-works' },
  { area: 'workflow', card: '.overview-flow-card' },
  { area: 'design', card: '.overview-design' },
  { area: 'years', card: '.bento-card.bento-area-years' },
  { area: 'projects', card: '.bento-card.bento-area-projects' },
  { area: 'domains', card: '.bento-card.bento-area-domains' },
  { area: 'cta', card: '.about-cta-card' },
] as const;

export function setupOverviewGlow(grid: HTMLElement): () => void {
  const onRise = (e: Event) => {
    const card = e.target as HTMLElement;
    const glow = OVERVIEW_GLOWS.find(g => card.matches(g.card));
    const el = glow && grid.querySelector<HTMLElement>(`.overview-glow--${glow.area}`);
    if (!el) return;
    const { tl, dir, riseY, tween } = (e as CustomEvent<RiseStartDetail>).detail;
    tl.fromTo(el, { opacity: 0, y: dir * riseY }, { opacity: 1, y: 0, ...tween }, 0);
  };
  grid.addEventListener(RISE_START_EVENT, onRise);
  return () => grid.removeEventListener(RISE_START_EVENT, onRise);
}
