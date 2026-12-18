import { render, fireEvent, cleanup, act } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// About Me on phones: both tabs' cards (Design Principles, What I Do) are a
// swipe track, one card at a time, with a dot per card under it that
// follows the track and jumps it. The What I Do scenes sit in the same
// frame as the principle scenes.
vi.hoisted(() => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce') ? (globalThis as { __reduce?: boolean }).__reduce === true : false,
    media: q, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

import AboutSection from '../src/components/AboutSection';
import { LangProvider } from '../src/context/LangContext';
import { translations } from '../src/i18n/translations';
import { activeSlide } from '../src/utils/swipeSlide';

const root = resolve(__dirname, '..');
const css = readFileSync(resolve(root, 'src/styles/portfolio.css'), 'utf8').replace(/\r\n/g, '\n');
const introCss = readFileSync(resolve(root, 'src/styles/intro-art.css'), 'utf8').replace(/\r\n/g, '\n');
const t = translations.zh;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  (globalThis as { __reduce?: boolean }).__reduce = false;
  localStorage.removeItem('lang');
});

describe('activeSlide', () => {
  const offsets = [0, 432, 864];
  it('picks the card whose left edge is nearest the scroll position', () => {
    expect(activeSlide(0, 795, offsets)).toBe(0);
    expect(activeSlide(200, 795, offsets)).toBe(0);
    expect(activeSlide(230, 795, offsets)).toBe(1);
    expect(activeSlide(432, 795, offsets)).toBe(1);
  });
  it('gives the last card the end of the track, even short of its edge', () => {
    expect(activeSlide(795, 795, offsets)).toBe(2);
    expect(activeSlide(794.4, 795, offsets)).toBe(2);
  });
  it('handles an empty or unscrollable track', () => {
    expect(activeSlide(0, 0, [])).toBe(0);
    expect(activeSlide(0, 0, [0, 100])).toBe(0);
  });
});

// lays the track's cards out 432px apart and stubs its scroll box
function mount(panel: 'principles' | 'intro') {
  const view = render(<LangProvider><AboutSection /></LangProvider>);
  const track = view.container.querySelector<HTMLDivElement>(`#about-panel-${panel} .about-swipe`)!;
  const n = track.children.length;
  track.getBoundingClientRect = () => ({ left: 0 } as DOMRect);
  Array.from(track.children).forEach((c, i) => {
    (c as HTMLElement).getBoundingClientRect = () => ({ left: i * 432 - track.scrollLeft } as DOMRect);
  });
  Object.defineProperty(track, 'scrollWidth', { configurable: true, value: n * 432 + 27 });
  Object.defineProperty(track, 'clientWidth', { configurable: true, value: 528 });
  track.scrollTo = vi.fn() as unknown as typeof track.scrollTo;
  const dots = () => Array.from(view.container.querySelectorAll<HTMLButtonElement>(`#about-panel-${panel} .about-swipe-dot`));
  return { ...view, track, dots };
}

describe('About swipe tracks', () => {
  it('renders one dot per card under each track, the first current', () => {
    const p = mount('principles');
    expect(p.dots().map(d => d.getAttribute('aria-label'))).toEqual(['Design principle 1', 'Design principle 2', 'Design principle 3']);
    expect(p.dots()[0]).toHaveClass('active');
    expect(p.dots()[0].getAttribute('aria-current')).toBe('true');
    expect(p.dots()[1].getAttribute('aria-current')).toBeNull();
    expect(p.container.querySelector('#about-panel-principles .about-col--principles.about-swipe + .about-swipe-dots')).not.toBeNull();
    // What I Do: one dot per intro card, named after it (fresh mount: the
    // panel ids must stay unique in the document)
    cleanup();
    const i = mount('intro');
    expect(i.dots().map(d => d.getAttribute('aria-label'))).toEqual([t.about_intro1_label, t.about_intro2_label]);
    expect(i.container.querySelector('#about-panel-intro .about-col--intro.about-swipe + .about-swipe-dots')).not.toBeNull();
  });

  it('moves the current dot as the track is swiped, once per frame', () => {
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 7);
    const { track, dots } = mount('principles');
    track.scrollLeft = 432;
    fireEvent.scroll(track);
    fireEvent.scroll(track); // a frame is already pending: no second one
    expect(raf).toHaveBeenCalledTimes(1);
    act(() => { (raf.mock.calls[0][0] as FrameRequestCallback)(0); });
    expect(dots()[1]).toHaveClass('active');
    track.scrollLeft = 795;
    fireEvent.scroll(track);
    act(() => { (raf.mock.calls[1][0] as FrameRequestCallback)(0); });
    expect(dots()[2]).toHaveClass('active');
  });

  it('keeps each track on its own dots', () => {
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 7);
    const { track, dots, container } = mount('intro');
    track.scrollLeft = 5000;
    fireEvent.scroll(track);
    act(() => { (raf.mock.calls[0][0] as FrameRequestCallback)(0); });
    expect(dots()[1]).toHaveClass('active');
    expect(container.querySelector('#about-panel-principles .about-swipe-dot.active')!.getAttribute('aria-label')).toBe('Design principle 1');
  });

  it('jumps the track to a card when its dot is tapped', () => {
    const { track, dots } = mount('intro');
    fireEvent.click(dots()[1]);
    expect(track.scrollTo).toHaveBeenCalledWith({ left: 432, behavior: 'smooth' });
    expect(dots()[1]).toHaveClass('active');
  });

  it('jumps without the smooth scroll under reduced motion', () => {
    (globalThis as { __reduce?: boolean }).__reduce = true;
    const { track, dots } = mount('principles');
    fireEvent.click(dots()[2]);
    expect(track.scrollTo).toHaveBeenCalledWith({ left: 864, behavior: 'auto' });
  });

  it('cancels a pending frame on unmount', () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 9);
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    const { track, unmount } = mount('principles');
    fireEvent.scroll(track);
    unmount();
    expect(cancel).toHaveBeenCalledWith(9);
  });

  it('CSS: snap tracks with peeking cards and dots on phones only', () => {
    // doubled class: the shared .process-swipe-dots rule (later in the file) shows them otherwise
    expect(css).toMatch(/\/\*[^*]*phones only[^*]*\*\/\s*\.about-swipe-dots\.process-swipe-dots \{ display: none; \}/);
    const phone = css.match(/@media \(max-width: 767px\) \{\s*\/\* phones: the pill takes the row[\s\S]*?\n {4}\}/)![0];
    expect(phone).toMatch(/\.about-col\.about-swipe \{[^}]*display: flex;[^}]*overflow-x: auto;[^}]*scroll-snap-type: x mandatory;/);
    expect(phone).toMatch(/\.about-col\.about-swipe > \* \{\s*flex: 0 0 86%;\s*min-width: 0;\s*scroll-snap-align: start;/);
    expect(phone).toMatch(/\.about-swipe-dots\.process-swipe-dots \{\s*display: flex;/);
    expect(phone).toContain('.about-swipe-dots .about-swipe-dot.active { background: var(--primary); }');
    // the panels share a cell; each track fills it, so both tabs' cards match in height
    expect(phone).toMatch(/\.about-panels > \.about-panel \{\s*display: flex;\s*flex-direction: column;/);
    expect(phone).toContain('.about-panels > .about-panel > .about-col.about-swipe { flex: 1 0 auto; }');
    expect(phone).toMatch(/\.about-col\.about-swipe > \* \{[^}]*align-self: stretch;/);
    // the principle scene grows into the room under the copy, the board centred in it
    expect(phone).toContain('.about-col--principles.about-swipe .principle-stage.pa-stage { flex: 1 0 auto; }');
    expect(phone).toMatch(/\.about-col--principles\.about-swipe \.pa-scene \{\s*--pa-z: calc\(var\(--pa-s, 1\) \* 1\.25\);\s*left: calc\(\(100% - 582px \* var\(--pa-z\)\) \/ 2\);\s*top: calc\(\(100% - 296px \* var\(--pa-z\)\) \/ 2\);\s*transform: scale\(var\(--pa-z\)\);/);
    // desktop keeps the strips: three principles across, the intro pair side by side
    expect(css).toMatch(/\.about-col--principles \{\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
    expect(css).toMatch(/\.about-col--intro \{\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  });

  it('CSS: a stacked What I Do scene shrinks into the principle frame', () => {
    const stacked = introCss.match(/@container \(max-width: 560px\) \{[\s\S]*?\n\}/)![0];
    expect(stacked).toMatch(/\.about-intro-row > \.principle-stage\.pa-stage\.pa-stage--intro \{\s*--iw: 100cqw;\s*min-height: 0;\s*aspect-ratio: 582 \/ 296;/);
  });
});
