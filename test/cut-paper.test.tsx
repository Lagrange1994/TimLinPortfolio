import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEFS } from '../src/components/fitArt';
import CutPaper, { PLAY_AT, REWIND_RATE, __resetCutPaperForTest, hasPlayed, replay } from '../src/components/CutPaper';
import { CUT_PAPER, drawing, type CutPaperId } from '../src/components/cutPaperArt';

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

const lum = (h: string) => { const x = h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h; const [r, g, b] = [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// the two theme blocks of each palette
const themes = () => {
  const day = [...css.matchAll(/\n:root \{([^}]*)\}/g)].map(m => m[1]), night = [...css.matchAll(/:root:not\(\[data-theme="light"\]\) \{([^}]*)\}/g)].map(m => m[1]);
  const pick = (l: string[], p: string) => l.find(b => b.includes(p))!;
  return { light: pick(day, '--gp-s1'), dark: pick(night, '--gp-s1'), paperLight: pick(day, '--pc-g:'), paperDark: pick(night, '--pc-g:') };
};

describe('cut-paper drawings', () => {
  it('cover every place that shows one', () => {
    expect(ids).toHaveLength(39);
    const count = (p: string) => ids.filter(i => i.startsWith(p)).length;
    expect([count('principle-'), count('intro-'), count('skill-'), count('fit-'), count('domain-')]).toEqual([3, 6, 9, 15, 6]);
    // the drawings with people in them stay as they were
    for (const f of ['process/Align_l_w', 'process/Delivery_w', 'tech/html', 'tech/react_l']) expect(existsSync(resolve(__dirname, `../public/img/${f}.webp`))).toBe(true);
    for (const f of ['SkillsSection', 'OverviewSection', 'TechDemos']) expect(readFileSync(resolve(__dirname, `../src/components/${f}.tsx`), 'utf8')).not.toContain('CutPaper');
  });

  it('stand on flat grounds in the theme\'s colour roles', () => {
    for (const id of ids) {
      const { html, ground } = drawing(id);
      expect(html, id).not.toMatch(/<text|#[0-9a-f]{6}/i);
      // the buildings stand on For You's steps; everything else names its ground
      if (id.startsWith('domain-')) {
        expect(html, id).not.toMatch(/gradient|filter/i);
        for (const [, v] of html.matchAll(/(?:fill|stroke)="([^"]+)"/g)) expect(v, id).toMatch(/^(none|var\(--pc-[a-z]\))$/);
        expect(html, id).toContain('var(--pc-c)');
        continue;
      }
      expect(ground, id).toMatch(/^[ghmvsy]$/);
      // For You's cards carry the ground themselves (RoleFit); the others draw it, running on past the board
      const own = html.match(/<rect x="-300" y="-400" width="1300" height="1200" fill="var\(--pc-([a-z])\)"\/>/);
      expect(!!own, id).toBe(!id.startsWith('fit-'));
    }
    const roles = [...new Set(ids.flatMap(id => [...CUT_PAPER[id].html.matchAll(/--pc-[a-z]\b/g)].map(m => m[0])))];
    const light = css.match(/\n:root \{([^}]*)\}/)![1];
    const dark = css.match(/:root:not\(\[data-theme="light"\]\) \{([^}]*)\}/)![1];
    for (const r of roles) { expect(light).toContain(`${r}: #`); expect(dark).toContain(`${r}: #`); }
  });

  it('are raised pieces and one pane of glass, in colours that switch with the theme and the ground', () => {
    const raised = ids.filter(i => !i.startsWith('domain-'));
    for (const id of raised) {
      const { html } = CUT_PAPER[id];
      for (const [, v] of html.matchAll(/(?:fill|stroke|stop-color|flood-color)="([^"]+)"/g)) expect(v, id).toMatch(/^(none|var\(--(gp-[a-z]+\d?|pc-[a-z])\)|url\(#\{u\}[a-z]\))$/);
      // every id it points at is one it defines
      const defined = [...html.matchAll(/ id="(\{u\}[a-z]+)"/g)].map(m => m[1]);
      expect(new Set(defined).size, id).toBe(defined.length);
      for (const [, u] of html.matchAll(/url\(#([^)]+)\)/g)) expect(defined, id).toContain(u);
      // the numeral is one piece; every other picture has its pane and its coral
      const panes = html.match(/filter="url\(#\{u\}b\)"/g)?.length ?? 0;
      expect(panes, id).toBe(id === 'fit-six' ? 0 : 1);
      if (id !== 'fit-six') expect(html.replace(DEFS, ''), id).toMatch(/url\(#\{u\}c\)|--gp-c\d/);
      // the violet lead passes through a vivid middle stop, never a grey one
      expect(html, id).toContain('<stop offset="0.5" stop-color="var(--gp-v2)"/>');
    }
    const roles = [...new Set(raised.flatMap(id => [...CUT_PAPER[id].html.matchAll(/--gp-[a-z]+\d?/g)].map(m => m[0])))];
    const { light } = themes();
    for (const r of roles) expect(light, r).toContain(r + ':');
  });

  it('no ground swallows its pieces, by day or night', () => {
    const { light, dark, paperLight, paperDark } = themes();
    const block = (g: string) => [...css.matchAll(/((?:[^{}\n]*\[data-ground="\w"\],?\n?)+) \{([^}]*)\}/g)].filter(m => m[1].includes(`"${g}"`));
    const val = (r: string, g: string, night: boolean) => {
      const own = block(g).filter(m => m[1].split(',\n').some(sel => sel.includes(`"${g}"`) && (night ? !sel.startsWith(':root[data-theme="light"]') : !sel.includes(':not(')))).map(m => m[2]).reverse();
      for (const src of [...own, ...(night ? [dark] : []), light]) { const m = src.match(new RegExp(`--gp-${r}: (#[0-9a-f]{3,6})`)); if (m) return m[1]; }
      throw new Error(r);
    };
    for (const night of [false, true]) for (const g of ['g', 'h', 'm', 'v', 's']) {
      const bg = (night ? paperDark : paperLight).match(new RegExp(`--pc-${g}: (#[0-9a-f]{6})`))![1];
      // the violet lead stands off its ground, ink reads on the pale pieces
      expect(ratio(val('v2', g, night), bg), `v2 on ${g} ${night}`).toBeGreaterThanOrEqual(2);
      expect(ratio(val('k', g, night), val('s2', g, night)), `k on s2, ${g}`).toBeGreaterThanOrEqual(4.5);
    }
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

  it('names its ground, so its pieces take the shades that read on it', () => {
    const { container } = render(<><CutPaper id="skill-dora" /><CutPaper id="domain-gov" /></>);
    expect([...container.querySelectorAll('svg')].map(s => s.getAttribute('data-ground'))).toEqual(['s', null]);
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
