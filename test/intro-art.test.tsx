import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import IntroArt, { INTRO_ART, INTRO_STEP_MS } from '../src/components/IntroArt';
import { __resetCutPaperForTest } from '../src/components/CutPaper';
import { translations } from '../src/i18n/translations';

const css = readFileSync(resolve(__dirname, '../src/styles/intro-art.css'), 'utf8').replace(/\r\n/g, '\n');
const about = readFileSync(resolve(__dirname, '../src/components/AboutSection.tsx'), 'utf8');

let live: Array<{ fire: () => void }> = [];
class FakeIO {
  me: { fire: () => void };
  constructor(cb: (e: Array<{ isIntersecting: boolean }>) => void) { this.me = { fire: () => cb([{ isIntersecting: true }]) }; }
  observe() { live.push(this.me); }
  disconnect() { live = live.filter(x => x !== this.me); }
}
const RealIO = globalThis.IntersectionObserver;
const realMM = window.matchMedia;

beforeEach(() => {
  vi.useFakeTimers();
  __resetCutPaperForTest();
  live = [];
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = FakeIO;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.matchMedia = realMM;
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = RealIO;
});

const mount = (active = true) => render(
  <div className="about-intro-row">
    <IntroArt card="systems" active={active} />
    <div className="about-intro-copy" dangerouslySetInnerHTML={{ __html: translations.zh.about_intro1_short }} />
  </div>,
);
const stepOf = (c: HTMLElement) => c.querySelector('.pa-stage--intro')!.getAttribute('data-step');
const seen = () => act(() => { live[0].fire(); });
const wait = () => act(() => { vi.advanceTimersByTime(INTRO_STEP_MS); });

describe('What I Do pictures', () => {
  it('one per line of each card', () => {
    for (const [card, key] of [['systems', 'about_intro1_short'], ['visuals', 'about_intro2_short']] as const) {
      for (const lang of ['zh', 'en'] as const) {
        expect(translations[lang][key].match(/class="bento-point"/g)).toHaveLength(INTRO_ART[card].length);
      }
    }
    expect(about).toMatch(/<IntroArt card="systems" active=\{tab === 'intro'\} \/>\s*<div className="about-intro-copy">/);
    expect(about).toMatch(/<IntroArt card="visuals" active=\{tab === 'intro'\} \/>\s*<div className="about-intro-copy">/);
  });

  it('scrolled to, run through the three once and settle on the first', () => {
    const { container } = mount();
    expect(stepOf(container)).toBe('1');
    // only the shown one is watched
    expect(live).toHaveLength(1);
    seen(); wait();
    expect(stepOf(container)).toBe('2');
    seen(); wait();
    expect(stepOf(container)).toBe('3');
    seen(); wait();
    expect(stepOf(container)).toBe('1');
    wait(); wait();
    expect(stepOf(container)).toBe('1');
    expect(container.querySelector('.is-shown')!.getAttribute('data-pc')).toBe('intro-research');
  });

  it('wait while their tab is closed', () => {
    mount(false);
    expect(live).toHaveLength(0);
  });

  it('pointing at a line shows its picture and ends the run-through', () => {
    const { container } = mount();
    seen();
    const lines = container.querySelectorAll('.bento-point');
    fireEvent.pointerOver(lines[2].querySelector('span')!);
    expect(stepOf(container)).toBe('3');
    seen(); wait(); wait();
    expect(stepOf(container)).toBe('3');
    // the row's other parts change nothing; leaving and coming back works
    fireEvent.pointerOver(container.querySelector('.about-intro-copy')!);
    expect(stepOf(container)).toBe('3');
    fireEvent.pointerLeave(container.querySelector('.about-intro-row')!);
    fireEvent.pointerOver(lines[0]);
    fireEvent.pointerOver(lines[0].firstElementChild!);
    expect(stepOf(container)).toBe('1');
  });

  it('do not change by themselves under reduced motion', () => {
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce') })) as unknown as typeof window.matchMedia;
    const { container } = mount();
    seen(); wait();
    expect(stepOf(container)).toBe('1');
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.pa-stage--intro > \.pc,/);
  });

  it("light the shown line's capsule", () => {
    for (const n of [1, 2, 3]) {
      expect(css).toContain(`.pa-stage--intro[data-step="${n}"] ~ .about-intro-copy .bento-point:nth-child(${n}) > .bento-point-label::before`);
    }
  });

  it("run the card's full height, and stack over the copy in a narrow card", () => {
    const stage = css.match(/\.principle-stage\.pa-stage\.pa-stage--intro \{([^}]*)\}/)![1];
    expect(stage).toContain('align-self: stretch;');
    expect(stage).toContain('min-height: calc(var(--iw) * 232 / 320);');
    expect(css).toMatch(/\.about-intro-body \{[^}]*margin-bottom: calc\(-1 \* var\(--th, 0px\)\);/);
    expect(css).toMatch(/\.about-intro-copy \{[^}]*align-self: center;[^}]*padding-bottom: var\(--th, 0px\);/);
    expect(css).toMatch(/@container \(max-width: 560px\) \{\n {2}\.about-intro-body > \.about-intro-row \{\n {4}flex-direction: column;/);
  });
});
