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
import OverviewSection, { DESIGN_STEPS } from '../src/components/OverviewSection';
import { STEP_MS, DECK_TILTS, DECK_FAN, FAN_STEP } from '../src/utils/deckFan';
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

describe('CardSwap fan', () => {
  it('tilts: each depth its own angle, level past the list or without one', () => {
    expect([0, 1, 2].map(i => makeSlot(i, 16, 14, 6, [0, 7, -6]).rotation)).toEqual([0, 7, -6]);
    expect(makeSlot(4, 16, 14, 6, [0, 7]).rotation).toBe(0);
    expect(makeSlot(2, 16, 14, 6).rotation).toBe(0);
  });

  it('How I Design spreads its deck as a fan: each card FAN_STEP further round, about its foot', () => {
    expect(DECK_TILTS).toEqual(DESIGN_STEPS.map((_, i) => i * FAN_STEP));
    expect(DECK_TILTS[0]).toBe(0);
    expect(FAN_STEP).toBe(2);
    expect(DECK_FAN).toMatchObject({ tilts: DECK_TILTS, pivot: '20% 100%', skewAmount: 0, delay: STEP_MS });
  });

  it('How I Design and Service Domains share one fan of opaque cards', () => {
    const src = readFileSync(resolve(root, 'src/components/OverviewSection.tsx'), 'utf8');
    expect(makeSlot(5, 4, 8, 6, DECK_TILTS)).not.toHaveProperty('opacity');
    expect(src).toContain('<CardSwap width={160} height={160} {...DECK_FAN} onSwap={setStep}>');
    expect(src).toContain('<CardSwap width={234} height={156} {...DECK_FAN} verticalDistance={13} pauseOnHover>');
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
    // each numbered by its place in the process
    expect(cards.map(c => c.querySelector('.overview-design-num')!.textContent)).toEqual(['01', '02', '03', '04', '05', '06']);
    expect(cards.every(c => c.style.width === '160px' && c.style.height === '160px')).toBe(true);
    expect(container.querySelector('.overview-design-stage')!.getAttribute('aria-hidden')).toBe('true');
    // the button is the way in to the process
    expect(container.querySelector('.overview-design > .overview-card-btn')!.textContent).toContain(translations.zh.overview_more);
  });

  it("the step's name follows the front card, with no progress dots", () => {
    const { container } = mount();
    const name = () => container.querySelector('.overview-design-step-name')!.textContent;
    // the first swap on mount brings step 1 to the front
    expect(name()).toBe(DESIGN_STEPS[1]);
    act(() => { vi.advanceTimersByTime(STEP_MS); });
    expect(name()).toBe(DESIGN_STEPS[2]);
    // and so does the number: the front card's only
    expect([...container.querySelectorAll('.overview-design-num.is-front')].map(n => n.textContent)).toEqual(['03']);
    expect(container.querySelector('.overview-design-steps, .overview-design-chip')).toBeNull();
    expect(container.querySelectorAll('.overview-design-step-name')).toHaveLength(1);
  });

  it('CSS: the stage tilted like the AI picker, the cards unskewed and square', () => {
    const css = readFileSync(resolve(root, 'src/styles/portfolio.css'), 'utf8').replace(/\r\n/g, '\n');
    expect(css).toMatch(/\.overview-design-stage \{[^}]*width: 160px;\s*height: 160px;\s*rotate: var\(--wall-tilt\);/);
    expect(css).toMatch(/\.overview-design-stage \.cardswap-container,\s*\.domain-swap-stage \.cardswap-container \{\s*inset: 0;\s*transform: none;/);
    // the picker and both decks take the outer cards' shadow, per theme
    expect(css).toMatch(/#overview \{[^}]*--deck-shadow: [^;]*var\(--card-shadow-md\);/);
    expect(css).toMatch(/:root\[data-theme="light"\] #overview \{\s*--deck-shadow: [^;]*8px 8px 18px var\(--neu-shadow-dark\);/);
    expect(css.match(/box-shadow: var\(--deck-shadow\);/g)).toHaveLength(3);
    // dark theme: a coloured tile, not the near-black ground
    expect(css).toMatch(/:root:not\(\[data-theme="light"\]\) \.bento-card\.overview-design \{\s*--tone: 59, 110, 246;\s*background:/);
    // dark theme: the button lifted off the cards' dark ground
    expect(css).toContain(':root:not([data-theme="light"]) .overview-card-btn { background: #332b5e; }');
    // phones: each deck sized to its card's height there
    expect(css).toContain('.overview-design-stage { scale: 1.2; transform-origin: 100% 100%; }');
    expect(css).toContain('.domain-swap-stage { scale: .84; transform-origin: 100% 100%; }');
    // no CSS loop left over from the cube
    expect(css).not.toContain('overview-step-show');
    expect(css).not.toContain('overview-step-chip');
  });
});
