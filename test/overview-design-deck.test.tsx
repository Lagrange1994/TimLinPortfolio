import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, act, cleanup } from '@testing-library/react';

// gsap stand-in: every tween is a no-op and a timeline's call() runs at
// once, so a CardSwap swap lands synchronously
vi.mock('gsap', () => {
  const tl: Record<string, unknown> = {};
  const chain = new Proxy(tl, {
    get: (_, k) => (k === 'call' ? (fn: () => void) => { fn(); return chain; } : () => chain),
  });
  const gsap = new Proxy({}, { get: (_, k) => (k === 'timeline' ? () => chain : () => chain) });
  return { default: gsap, gsap };
});

import CardSwap, { Card, makeSlot } from '../src/components/CardSwap';
import OverviewSection, { DESIGN_STEPS, STEP_MS, DECK_TILTS, FAN_STEP } from '../src/components/OverviewSection';
import { LangProvider } from '../src/context/LangContext';
import { translations } from '../src/i18n/translations';

const root = resolve(__dirname, '..');

beforeEach(() => {
  vi.useFakeTimers();
  window.matchMedia = ((q: string) => ({
    matches: q.includes('min-width: 1025px'),
    media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('CardSwap onSwap', () => {
  it('reports each new front card, in turn, every delay', () => {
    const onSwap = vi.fn();
    render(
      <CardSwap delay={1000} onSwap={onSwap}>
        <Card>a</Card><Card>b</Card><Card>c</Card>
      </CardSwap>,
    );
    // the first swap runs on mount
    expect(onSwap).toHaveBeenLastCalledWith(1);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(onSwap).toHaveBeenLastCalledWith(2);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(onSwap).toHaveBeenLastCalledWith(0);
  });

  it('works without one', () => {
    expect(() => render(<CardSwap delay={1000}><Card>a</Card><Card>b</Card></CardSwap>)).not.toThrow();
  });
});

describe('CardSwap fade', () => {
  it('each card further back more transparent; none below 0, none without fade', () => {
    expect([0, 1, 2, 5].map(i => makeSlot(i, 16, 14, 6, 0.17).opacity.toFixed(2))).toEqual(['1.00', '0.83', '0.66', '0.15']);
    expect(makeSlot(9, 16, 14, 10, 0.2).opacity).toBe(0);
    expect(makeSlot(3, 16, 14, 6).opacity).toBe(1);
  });

  it('tilts: each depth its own angle, level past the list or without one', () => {
    expect([0, 1, 2].map(i => makeSlot(i, 16, 14, 6, 0, [0, 7, -6]).rotation)).toEqual([0, 7, -6]);
    expect(makeSlot(4, 16, 14, 6, 0, [0, 7]).rotation).toBe(0);
    expect(makeSlot(2, 16, 14, 6).rotation).toBe(0);
  });

  it('How I Design spreads its deck as a fan: each card FAN_STEP further round, about its foot', () => {
    expect(DECK_TILTS).toEqual(DESIGN_STEPS.map((_, i) => i * FAN_STEP));
    expect(DECK_TILTS[0]).toBe(0);
    expect(FAN_STEP).toBe(3);
    const src = readFileSync(resolve(root, 'src/components/OverviewSection.tsx'), 'utf8');
    expect(src).toContain('tilts={DECK_TILTS} pivot="20% 100%"');
  });

  it('How I Design fades its deck into the ground; Service Domains keeps its cards opaque', () => {
    const src = readFileSync(resolve(root, 'src/components/OverviewSection.tsx'), 'utf8');
    expect(src).toMatch(/<CardSwap width=\{160\}[^>]*fade=\{0\.17\}/);
    expect(src).toMatch(/<CardSwap width=\{216\}(?![^>]*fade=)[^>]*>/);
  });
});

describe('How I Design deck', () => {
  const mount = () => render(<LangProvider><OverviewSection /></LangProvider>);

  it('the six step illustrations as square cards in the tilted stage', () => {
    const { container } = mount();
    const cards = [...container.querySelectorAll<HTMLElement>('.overview-design-stage .cardswap-card.overview-design-card')];
    expect(cards).toHaveLength(DESIGN_STEPS.length);
    // white cards in both themes: the light (uncoloured) images
    expect(cards.map(c => c.querySelector('img')!.getAttribute('src'))).toEqual(DESIGN_STEPS.map(s => `./img/process/${s}_l_w.webp`));
    expect(cards.every(c => c.style.width === '160px' && c.style.height === '160px')).toBe(true);
    expect(container.querySelector('.overview-design-stage')!.getAttribute('aria-hidden')).toBe('true');
    // the whole card is the way in to the process, named for AT
    expect(container.querySelector('.overview-design > .overview-card-link')!.textContent).toBe(translations.zh.overview_process_more);
  });

  it("the step's name and dot follow the front card", () => {
    const { container } = mount();
    const name = () => container.querySelector('.overview-design-step-name')!.textContent;
    const current = () => [...container.querySelectorAll('.overview-design-chip')].findIndex(c => c.classList.contains('is-current'));
    // the first swap on mount brings step 1 to the front
    expect(name()).toBe(DESIGN_STEPS[1]);
    expect(current()).toBe(1);
    act(() => { vi.advanceTimersByTime(STEP_MS); });
    expect(name()).toBe(DESIGN_STEPS[2]);
    expect(current()).toBe(2);
    expect(container.querySelectorAll('.overview-design-chip')).toHaveLength(DESIGN_STEPS.length);
    expect(container.querySelectorAll('.overview-design-step-name')).toHaveLength(1);
  });

  it('CSS: the stage tilted like the AI picker, the cards unskewed and square', () => {
    const css = readFileSync(resolve(root, 'src/styles/portfolio.css'), 'utf8').replace(/\r\n/g, '\n');
    const src = readFileSync(resolve(root, 'src/components/OverviewSection.tsx'), 'utf8');
    expect(css).toMatch(/\.overview-design-stage \{[^}]*width: 160px;\s*height: 160px;\s*rotate: -8deg;/);
    expect(css).toMatch(/\.overview-flow-panel \{[^}]*rotate: -8deg;/);
    expect(src).toContain('skewAmount={0}');
    expect(css).toMatch(/\.overview-design-stage \.cardswap-container \{\s*inset: 0;\s*transform: none;/);
    // the dot: a pill for the current step, eased between
    expect(css).toMatch(/\.overview-design-chip\.is-current \{\s*width: 28px;\s*background: #6C63FF;/);
    // no CSS loop left over from the cube
    expect(css).not.toContain('overview-step-show');
    expect(css).not.toContain('overview-step-chip');
  });
});
