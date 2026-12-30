import { readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import gsap from 'gsap';
import { OVERVIEW_GLOWS, setupOverviewGlow } from '../src/utils/overviewGlow';
import { RISE_START_EVENT } from '../src/utils/useRiseReveal';

// ScrollTrigger registers on import and needs matchMedia, which jsdom lacks
vi.hoisted(() => {
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} })) as never;
});

const read = (f: string) => readFileSync(resolve(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

describe('Overview glows', () => {
  let grid: HTMLElement;
  let stop: () => void;
  const rise = (card: Element) => {
    const tl = gsap.timeline({ paused: true });
    card.dispatchEvent(new CustomEvent(RISE_START_EVENT, {
      bubbles: true, detail: { tl, dir: 1, riseY: 28, tween: { duration: 1, ease: 'none' } },
    }));
    return tl;
  };

  beforeEach(() => {
    grid = document.createElement('div');
    grid.innerHTML = OVERVIEW_GLOWS.map(g => `<span class="overview-glow--${g.area}" style="opacity:0"></span>`).join('')
      + '<div class="overview-area-works"></div><div class="about-notch-tags"></div>';
    document.body.append(grid);
    stop = setupOverviewGlow(grid);
  });
  afterEach(() => { stop(); grid.remove(); });

  it("fades a card's glow in on the card's own timeline, and no other glow", () => {
    const tl = rise(grid.querySelector('.overview-area-works')!);
    const glow = grid.querySelector<HTMLElement>('.overview-glow--works')!;
    tl.time(0.5);
    expect(Number(glow.style.opacity)).toBeCloseTo(0.5);
    expect(gsap.getProperty(glow, 'y')).toBeCloseTo(14);
    tl.time(1);
    expect(Number(glow.style.opacity)).toBe(1);
    expect(grid.querySelector<HTMLElement>('.overview-glow--cta')!.style.opacity).toBe('0');
  });

  it('ignores risers without a glow, and stops after cleanup', () => {
    expect(rise(grid.querySelector('.about-notch-tags')!).getChildren()).toHaveLength(0);
    stop();
    expect(rise(grid.querySelector('.overview-area-works')!).getChildren()).toHaveLength(0);
  });

  it('starts hidden only where the cards animate in', () => {
    const css = read('src/styles/overview-wall.css');
    expect(css).toMatch(/@media not \(prefers-reduced-motion: reduce\) \{\s*#overview \.overview-glow \{ opacity: 0; \}/);
    for (const g of OVERVIEW_GLOWS) expect(css).toContain(`.overview-glow--${g.area} {`);
    // outside the reveal's row count, which would shift the cards' stagger
    expect(read('src/components/OverviewSection.tsx')).toContain('className={`overview-glow overview-glow--${g.area}`}');
  });
});
