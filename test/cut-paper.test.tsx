import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import CutPaper, { PLAY_AT, REWIND_RATE, __resetCutPaperForTest, hasPlayed, replay } from '../src/components/CutPaper';
import { CUT_PAPER, type CutPaperId } from '../src/components/cutPaperArt';

const css = readFileSync(resolve(__dirname, '../src/styles/cut-paper.css'), 'utf8').replace(/\r\n/g, '\n');
const ids = Object.keys(CUT_PAPER) as CutPaperId[];

type Cb = (entries: Array<{ isIntersecting: boolean }>) => void;
const observers: Array<{ cb: Cb; opts?: IntersectionObserverInit; el?: Element; off: boolean }> = [];
class FakeIO {
  rec: (typeof observers)[number];
  constructor(cb: Cb, opts?: IntersectionObserverInit) { this.rec = { cb, opts, off: false }; observers.push(this.rec); }
  observe(el: Element) { this.rec.el = el; }
  disconnect() { this.rec.off = true; }
}
const see = (o = observers.at(-1)!, isIntersecting = true) => act(() => { o.cb([{ isIntersecting }]); });

// A stand-in for a Web Animation, whose `finished` the test settles.
function fakeAnim(playState = 'finished') {
  let done!: () => void, fail!: () => void;
  const a = {
    playState, playbackRate: 1, calls: [] as string[],
    finished: null as unknown as Promise<void>,
    play() { a.calls.push(`play@${a.playbackRate}`); },
    finish() { a.calls.push('finish'); },
  };
  a.finished = new Promise<void>((r, j) => { done = r; fail = () => j(new Error('cancelled')); });
  return Object.assign(a, { done: () => done(), fail: () => fail() });
}
const withAnims = (list: unknown[]) => { (Element.prototype as unknown as { getAnimations: () => unknown[] }).getAnimations = () => list; };

const RealIO = globalThis.IntersectionObserver;
beforeEach(() => {
  __resetCutPaperForTest();
  observers.length = 0;
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = FakeIO;
});
afterEach(() => {
  cleanup();
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = RealIO;
  delete (Element.prototype as unknown as { getAnimations?: unknown }).getAnimations;
});

describe('cut-paper drawings', () => {
  it('cover every place that shows one', () => {
    expect(ids).toHaveLength(39);
    const count = (p: string) => ids.filter(i => i.startsWith(p)).length;
    expect([count('principle-'), count('intro-'), count('skill-'), count('fit-'), count('domain-')]).toEqual([3, 6, 9, 15, 6]);
    // the drawings with people in them stay as they were
    for (const f of ['process/Align_l_w', 'process/Delivery_w', 'tech/html', 'tech/react_l']) expect(existsSync(resolve(__dirname, `../public/img/${f}.webp`))).toBe(true);
    for (const f of ['SkillsSection', 'OverviewSection', 'TechDemos']) expect(readFileSync(resolve(__dirname, `../src/components/${f}.tsx`), 'utf8')).not.toContain('CutPaper');
  });

  it('are flat: theme colour roles only, no gradients, filters or text', () => {
    for (const id of ids) {
      const { html } = CUT_PAPER[id];
      expect(html, id).not.toMatch(/gradient|filter|<text|#[0-9a-f]{6}/i);
      for (const [, v] of html.matchAll(/(?:fill|stroke)="([^"]+)"/g)) expect(v, id).toMatch(/^(none|var\(--pc-[a-z]\))$/);
      // one coral accent somewhere in every picture
      expect(html, id).toContain('var(--pc-c)');
    }
    const roles = [...new Set(ids.flatMap(id => [...CUT_PAPER[id].html.matchAll(/--pc-[a-z]\b/g)].map(m => m[0])))];
    const light = css.match(/\n:root \{([^}]*)\}/)![1];
    const dark = css.match(/:root:not\(\[data-theme="light"\]\) \{([^}]*)\}/)![1];
    for (const r of roles) { expect(light).toContain(`${r}: #`); expect(dark).toContain(`${r}: #`); }
  });

  it('each moving part has its own keyframes, ending on the finished picture', () => {
    const used = ids.flatMap(id => [...CUT_PAPER[id].html.matchAll(/class="(pc-\d+)"/g)].map(m => m[1]));
    expect(new Set(used).size).toBe(used.length);
    for (const c of used) {
      const kf = css.match(new RegExp(`@keyframes ${c}\\{(.*)\\}\\n`))![1];
      expect(kf, c).toMatch(/100%\{(transform:(none|translateX\(0px\)|scale\(1\))|opacity:1|stroke-dashoffset:0(;opacity:1)?)\}$/);
      expect(css).toMatch(new RegExp(`\\.${c}\\{animation:${c} [^}]* both[;}]`));
    }
    expect(css).not.toContain('infinite');
  });

  it('stand still for reduced motion', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce) { .pc * { animation: none; } }');
  });
});

describe('CutPaper', () => {
  it('waits on its first frame, plays once on screen, and stays played', () => {
    const onPlay = vi.fn();
    const { container, unmount } = render(<CutPaper id="intro-research" onPlay={onPlay} />);
    const svg = container.querySelector('svg')!;
    expect(svg.classList.contains('is-armed')).toBe(true);
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(observers[0].opts?.threshold).toBe(PLAY_AT);
    see(observers[0], false);
    expect(svg.classList.contains('is-armed')).toBe(true);
    see(observers[0]);
    expect(svg.classList.contains('is-armed')).toBe(false);
    expect(observers[0].off).toBe(true);
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(hasPlayed('intro-research')).toBe(true);
    unmount();
    // back from a lazy unmount: finished at once, nothing observed
    const a = fakeAnim('running');
    withAnims([a]);
    const again = render(<CutPaper id="intro-research" />);
    expect(again.container.querySelector('.is-armed')).toBeNull();
    expect(a.calls).toEqual(['finish']);
    expect(observers).toHaveLength(1);
  });

  it('a closed tab\'s drawing is not watched until its tab opens', () => {
    const { container, rerender } = render(<CutPaper id="skill-blender" play={false} />);
    expect(observers).toHaveLength(0);
    expect(container.querySelector('.is-armed')).not.toBeNull();
    rerender(<CutPaper id="skill-blender" play />);
    expect(observers).toHaveLength(1);
  });

  it('shows the finished picture where IntersectionObserver is unavailable', () => {
    (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = undefined;
    const { container } = render(<CutPaper id="skill-dora" />);
    expect(container.querySelector('.is-armed')).toBeNull();
  });

  it('two copies on one page never share a clip id', () => {
    const { container } = render(<><CutPaper id="skill-lightroom" /><CutPaper id="skill-lightroom" /></>);
    const clips = [...container.querySelectorAll('clipPath')].map(c => c.id);
    expect(new Set(clips).size).toBe(clips.length);
    expect(container.innerHTML).not.toContain('{u}');
    for (const g of container.querySelectorAll('[clip-path]')) expect(clips).toContain(g.getAttribute('clip-path')!.slice(5, -1));
  });

  it('fits its box as asked', () => {
    const par = (fit?: 'slice' | 'slice-left' | 'bleed') => render(<CutPaper id="principle-rules" fit={fit} />).container.querySelector('svg')!.getAttribute('preserveAspectRatio');
    expect([par(), par('bleed'), par('slice-left')]).toEqual(['xMidYMid slice', 'xMidYMid meet', 'xMinYMid slice']);
  });

  it('the mouse entering the card winds it back, then plays; a finger does not', async () => {
    const a = fakeAnim();
    const { container } = render(<div className="skill-card"><CutPaper id="skill-figma" /></div>);
    see();
    withAnims([a]);
    const enter = (pointerType: string) => fireEvent(container.querySelector('.skill-card')!, Object.assign(new Event('pointerenter'), { pointerType }));
    enter('touch');
    expect(a.calls).toEqual([]);
    enter('mouse');
    expect(a.calls).toEqual([`play@${-REWIND_RATE}`]);
    a.done();
    await act(async () => { await a.finished; });
    expect(a.calls).toEqual([`play@${-REWIND_RATE}`, 'play@1']);
  });
});

describe('replay', () => {
  it('leaves a moving drawing alone, and does nothing without animations', async () => {
    const svg = document.createElement('div');
    await replay(null);
    await replay(svg);
    const a = fakeAnim(), b = fakeAnim('running');
    withAnims([a, b]);
    await replay(svg);
    expect([a.calls, b.calls]).toEqual([[], []]);
  });

  it('stops quietly when the drawing goes away midway', async () => {
    const a = fakeAnim();
    withAnims([a]);
    const p = replay(document.createElement('div'));
    a.fail();
    await expect(p).resolves.toBeUndefined();
    expect(a.calls).toEqual([`play@${-REWIND_RATE}`]);
  });
});
