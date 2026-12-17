import fs from 'node:fs';
import path from 'node:path';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ChapterProgress from '../src/components/ChapterProgress';
import { HOME_CHAPTERS } from '../src/data/homeChapters';
import {
  activeIndex,
  buildMarkers,
  chapterSegment,
  clamp01,
  coverStart,
  coversRail,
  generateTicks,
  isHiddenAt,
  layoutForWidth,
  markerPosition,
  readingFill,
  scrollProgress,
} from '../src/utils/chapterProgress';

describe('chapterProgress maths', () => {
  it('clamps to 0..1', () => {
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(2)).toBe(1);
    expect(clamp01(0.4)).toBe(0.4);
    expect(clamp01(Number.NaN)).toBe(0);
  });

  it('computes scroll progress, 0 when the page cannot scroll', () => {
    expect(scrollProgress(500, 2000, 1000)).toBe(0.5);
    expect(scrollProgress(5000, 2000, 1000)).toBe(1);
    expect(scrollProgress(100, 800, 1000)).toBe(0);
  });

  it('grows the vertical fill to the reading line, full at the page end', () => {
    expect(readingFill(0, 4000, 1000)).toBe(0.0875); // line at 350
    expect(readingFill(1650, 4000, 1000)).toBe(0.5);
    expect(readingFill(2999, 4000, 1000)).toBe(1); // within 2px of the end
    expect(readingFill(0, 0, 1000)).toBe(0);
  });

  it('colours only the current chapter segment, from its notch to the fill', () => {
    const markers = buildMarkers(
      [{ id: 'a', title: 'A', top: 1000 }, { id: 'b', title: 'B', top: 2000 }],
      4000, 1000, 'vertical',
    );
    expect(chapterSegment(0.4, markers, 0)).toEqual({ start: 0.25, length: 0.15000000000000002 });
    expect(chapterSegment(0.5, markers, 1)).toEqual({ start: 0.5, length: 0 }); // starts over
    expect(chapterSegment(0.1, markers, -1)).toEqual({ start: 0, length: 0.1 }); // before chapter one
    expect(chapterSegment(0.2, markers, 0)).toEqual({ start: 0.25, length: 0 }); // never negative
    expect(chapterSegment(0.3, [], 3)).toEqual({ start: 0, length: 0.3 }); // stale index
  });

  it('meets a chapter notch exactly when that chapter becomes current', () => {
    const h = 4000;
    const vh = 1000;
    const markers = buildMarkers([{ id: 'a', title: 'A', top: 0 }, { id: 'b', title: 'B', top: 2000 }], h, vh, 'vertical');
    // reading line just short of B: fill below B's notch, A current
    expect(readingFill(1649, h, vh)).toBeLessThan(markers[1].position);
    expect(activeIndex(1649, vh, h, markers)).toBe(0);
    // reading line on B: fill reaches B's notch, B current
    expect(readingFill(1650, h, vh)).toBe(markers[1].position);
    expect(activeIndex(1650, vh, h, markers)).toBe(1);
  });

  it('places vertical markers by document share and horizontal ones by scroll progress', () => {
    expect(markerPosition(1000, 4000, 1000, 'vertical')).toBe(0.25);
    expect(markerPosition(1500, 4000, 1000, 'horizontal')).toBe(0.5);
    expect(markerPosition(100, 0, 1000, 'vertical')).toBe(0);
  });

  it('builds markers sorted by page position', () => {
    const markers = buildMarkers(
      [{ id: 'b', title: 'B', top: 2000 }, { id: 'a', title: 'A', top: 500 }],
      4000,
      1000,
      'vertical',
    );
    expect(markers.map((m) => [m.id, m.position])).toEqual([['a', 0.125], ['b', 0.5]]);
  });

  it('picks the chapter past the reading line, the last one at the page end', () => {
    const markers = buildMarkers(
      [{ id: 'a', title: 'A', top: 600 }, { id: 'b', title: 'B', top: 2000 }, { id: 'c', title: 'C', top: 3800 }],
      4000,
      1000,
      'vertical',
    );
    expect(activeIndex(0, 1000, 4000, [])).toBe(-1);
    expect(activeIndex(0, 1000, 4000, markers)).toBe(-1); // line at 350
    expect(activeIndex(300, 1000, 4000, markers)).toBe(0); // line at 650
    expect(activeIndex(1700, 1000, 4000, markers)).toBe(1);
    expect(activeIndex(3000, 1000, 4000, markers)).toBe(2);
  });

  it('generates a three-tier ruler: long every 10th, medium every 5th', () => {
    const ticks = generateTicks(100);
    expect(ticks).toHaveLength(101);
    expect(ticks.filter((t) => t.level === 'major')).toHaveLength(11);
    expect(ticks.filter((t) => t.level === 'mid')).toHaveLength(10);
    expect(ticks[10]).toMatchObject({ level: 'major', major: true });
    expect(ticks[5]).toMatchObject({ level: 'mid', major: false });
    expect(ticks[3]).toMatchObject({ level: 'minor', major: false });
    expect(ticks[50].position).toBe(0.5);
    expect(generateTicks(Number.NaN)).toHaveLength(101);
    expect(generateTicks(0)).toHaveLength(2);
  });

  it('hides until the reading line passes the hideWithin bottom', () => {
    expect(isHiddenAt(0, 1000, 0)).toBe(false);
    expect(isHiddenAt(0, 1000, 900)).toBe(true); // line at 350
    expect(isHiddenAt(600, 1000, 900)).toBe(false); // line at 950
  });

  it('detects a box reaching into the rail column while on screen', () => {
    const rail = { left: 28, right: 30, top: 0, bottom: 900 };
    expect(coversRail({ left: -290, right: 1726, top: 80, bottom: 1028 }, rail, 900)).toBe(true);
    expect(coversRail({ left: 46, right: 1390, top: 171, bottom: 803 }, rail, 900)).toBe(false);
    expect(coversRail({ left: -290, right: 1726, top: 950, bottom: 1900 }, rail, 900)).toBe(false);
    expect(coversRail({ left: -290, right: 1726, top: -900, bottom: -10 }, rail, 900)).toBe(false);
    expect(coversRail({ left: 0, right: 10, top: 0, bottom: 100 }, rail, 900, 0)).toBe(false);
  });

  it('finds where the highest covering box starts down the rail', () => {
    const rail = { left: 28, right: 30, top: 0, bottom: 1251 };
    const wide = (top: number) => ({ left: -238, right: 1778, top, bottom: top + 1300 });
    expect(coverStart([], rail, 1315)).toBeNull();
    // panel rising in: only the rail below its top edge is covered
    expect(coverStart([wide(628)], rail, 1315)).toBe(628);
    expect(coverStart([wide(900), wide(300)], rail, 1315)).toBe(300);
    // starting above the rail covers all of it
    expect(coverStart([wide(-50)], rail, 1315)).toBe(0);
    // narrowed past the rail column, or off screen: no cover
    expect(coverStart([{ left: 46, right: 1500, top: 100, bottom: 1200 }, wide(1400)], rail, 1315)).toBeNull();
  });

  it('switches layout at the breakpoint', () => {
    expect(layoutForWidth(860)).toBe('horizontal');
    expect(layoutForWidth(861)).toBe('vertical');
    expect(layoutForWidth(500, 400)).toBe('vertical');
  });
});

function mockMatchMedia(horizontal: boolean, reduce = false) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('max-width') ? horizontal : query.includes('reduce') ? reduce : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

function mountContent() {
  const main = document.createElement('main');
  main.id = 'content';
  main.innerHTML = '<h2 id="one">Chapter One</h2><h2>No id</h2><h2 id="two">Chapter Two</h2>';
  document.body.appendChild(main);
  const tops: Record<string, number> = { one: 0, two: 1500 };
  for (const h of Array.from(main.querySelectorAll('h2'))) {
    h.getBoundingClientRect = () => ({ top: (tops[h.id] ?? 0) - window.scrollY } as DOMRect);
  }
  return main;
}

const rootOf = (c: HTMLElement) => c.querySelector('.cp') as HTMLElement;

describe('ChapterProgress component', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 4000 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 });
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    window.matchMedia = originalMatchMedia;
    vi.useRealTimers();
  });

  it('renders the vertical rail with every tick, labels and no numbers on desktop', () => {
    mockMatchMedia(false);
    mountContent();
    const { container } = render(<ChapterProgress targetSelector="#content" />);
    expect(rootOf(container)).toHaveAttribute('data-layout', 'vertical');
    expect(container.querySelectorAll('.cp-tick')).toHaveLength(101);
    expect(container.querySelectorAll('.cp-tick--major')).toHaveLength(11);
    expect(container.querySelectorAll('.cp-tick--mid')).toHaveLength(10);
    expect(container.querySelectorAll('.cp-label')).toHaveLength(2);
    // every chapter gets its own long tick at its notch; the current one is marked
    const chapterTicks = container.querySelectorAll<HTMLElement>('.cp-chapter-tick');
    expect(Array.from(chapterTicks, (t) => t.style.getPropertyValue('--pos'))).toEqual(['0', '0.375']);
    expect(chapterTicks[0]).toHaveClass('is-active');
    expect(chapterTicks[1]).not.toHaveClass('is-active');
    // The rail itself carries no numbers; only the ring shows a percentage.
    expect(container.querySelector('.cp-rail')!.textContent).not.toMatch(/\d/);
  });

  it('renders the horizontal bar with long ticks only and no labels on mobile', () => {
    mockMatchMedia(true);
    mountContent();
    const { container } = render(<ChapterProgress targetSelector="#content" totalTicks={20} />);
    expect(rootOf(container)).toHaveAttribute('data-layout', 'horizontal');
    expect(container.querySelectorAll('.cp-tick')).toHaveLength(3);
    expect(container.querySelectorAll('.cp-tick:not(.cp-tick--major)')).toHaveLength(0);
    expect(container.querySelectorAll('.cp-chapter-tick')).toHaveLength(0);
    expect(container.querySelectorAll('.cp-label')).toHaveLength(0);
    expect(container.querySelectorAll('.cp-marker')).toHaveLength(2);
  });

  it('falls back to innerWidth when matchMedia is missing', () => {
    // @ts-expect-error removing for the fallback path
    delete window.matchMedia;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 600 });
    const { container } = render(<ChapterProgress />);
    expect(rootOf(container)).toHaveAttribute('data-layout', 'horizontal');
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1400 });
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(rootOf(container)).toHaveAttribute('data-layout', 'vertical');
  });

  it('places markers per layout and writes fill variables', () => {
    mockMatchMedia(false);
    mountContent();
    window.scrollY = 1500;
    const { container } = render(<ChapterProgress targetSelector="#content" />);
    const markers = container.querySelectorAll<HTMLElement>('.cp-marker');
    expect(markers[0].style.getPropertyValue('--pos')).toBe('0');
    expect(markers[1].style.getPropertyValue('--pos')).toBe('0.375');
    expect(markers[1]).toHaveClass('is-active');
    expect(markers[0]).toHaveClass('is-passed');
    const root = rootOf(container);
    // current chapter starts at 0.375; reading line at (1500 + 350) / 4000
    expect(root.style.getPropertyValue('--cp-start')).toBe('0.375');
    expect(parseFloat(root.style.getPropertyValue('--cp-len'))).toBeCloseTo(0.0875, 6);
    expect(root.style.getPropertyValue('--cp-p')).toBe('0.5');
  });

  it('uses horizontal marker maths on mobile', () => {
    mockMatchMedia(true);
    mountContent();
    const { container } = render(<ChapterProgress targetSelector="#content" />);
    const markers = container.querySelectorAll<HTMLElement>('.cp-marker');
    expect(markers[1].style.getPropertyValue('--pos')).toBe('0.5');
  });

  it('returns no markers when the target is missing', () => {
    mockMatchMedia(false);
    const { container } = render(<ChapterProgress targetSelector="#nope" />);
    expect(container.querySelectorAll('.cp-marker')).toHaveLength(0);
  });

  it('uses explicit chapters by id, skipping missing ones', () => {
    mockMatchMedia(false);
    mountContent();
    const { container } = render(
      <ChapterProgress chapters={[{ id: 'two', title: 'Second' }, { id: 'gone', title: 'Gone' }, { id: 'one', title: 'First' }]} />,
    );
    const labels = Array.from(container.querySelectorAll('.cp-label')).map((l) => l.textContent);
    expect(labels).toEqual(['First', 'Second']);
  });

  it('smooth-scrolls to a chapter on click, honouring the offset', () => {
    mockMatchMedia(false);
    mountContent();
    render(<ChapterProgress targetSelector="#content" scrollOffset={80} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chapter Two' }));
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 1420, behavior: 'smooth' });
  });

  it('jumps instantly under reduced motion', () => {
    mockMatchMedia(false, true);
    mountContent();
    render(<ChapterProgress targetSelector="#content" />);
    fireEvent.click(screen.getByRole('button', { name: 'Chapter One' }));
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
  });

  it('ignores a click whose chapter has since been removed', () => {
    mockMatchMedia(false);
    const main = mountContent();
    render(<ChapterProgress targetSelector="#content" />);
    const btn = screen.getByRole('button', { name: 'Chapter Two' });
    main.querySelector('#two')!.remove();
    fireEvent.click(btn);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('repaints on scroll via requestAnimationFrame', () => {
    mockMatchMedia(true);
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    const { container } = render(<ChapterProgress />);
    window.scrollY = 3000;
    act(() => { window.dispatchEvent(new Event('scroll')); });
    expect(rootOf(container).style.getPropertyValue('--cp-p')).toBe('1');
    raf.mockRestore();
  });

  it('renders the rail as a div so global nav styles cannot move it', () => {
    mockMatchMedia(false);
    const { container } = render(<ChapterProgress />);
    const rail = container.querySelector('.cp-rail')!;
    expect(rail.tagName).toBe('DIV');
    expect(rail.getAttribute('role')).toBe('navigation');
  });

  it('tucks the mobile bar under the stickBelow header', () => {
    mockMatchMedia(true);
    const header = document.createElement('header');
    header.id = 'hdr';
    header.getBoundingClientRect = () => ({ bottom: 56 } as DOMRect);
    document.body.appendChild(header);
    const { container } = render(<ChapterProgress stickBelow="#hdr" />);
    expect(rootOf(container).style.getPropertyValue('--cp-top')).toBe('56px');
  });

  it('ignores stickBelow on desktop and when the header is missing', () => {
    mockMatchMedia(false);
    const header = document.createElement('header');
    header.id = 'hdr';
    document.body.appendChild(header);
    const desk = render(<ChapterProgress stickBelow="#hdr" />);
    expect(rootOf(desk.container).style.getPropertyValue('--cp-top')).toBe('');
    desk.unmount();
    mockMatchMedia(true);
    const { container } = render(<ChapterProgress stickBelow="#missing" />);
    expect(rootOf(container).style.getPropertyValue('--cp-top')).toBe('');
  });

  it('stays hidden over the hideWithin hero and shows once past it', () => {
    mockMatchMedia(false);
    const hero = document.createElement('section');
    hero.id = 'hero';
    hero.getBoundingClientRect = () => ({ bottom: 900 - window.scrollY } as DOMRect);
    document.body.appendChild(hero);
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    const { container } = render(<ChapterProgress hideWithin="#hero" />);
    expect(rootOf(container)).toHaveClass('is-hidden');
    window.scrollY = 600;
    act(() => { window.dispatchEvent(new Event('scroll')); });
    expect(rootOf(container)).not.toHaveClass('is-hidden');
    raf.mockRestore();
  });

  it('never hides without hideWithin, or when its element is missing', () => {
    mockMatchMedia(false);
    const { container } = render(<ChapterProgress hideWithin="#missing" />);
    expect(rootOf(container)).not.toHaveClass('is-hidden');
  });

  it('clips the rail below a `behind` element that reaches its column, on desktop only', () => {
    const panel = document.createElement('div');
    panel.className = 'panel';
    let left = -200;
    let top = 0;
    panel.getBoundingClientRect = () => ({ left, right: 1600, top, bottom: top + 800 } as DOMRect);
    document.body.appendChild(panel);
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });

    mockMatchMedia(false);
    const desk = render(<ChapterProgress behind=".panel" />);
    const root = rootOf(desk.container);
    root.getBoundingClientRect = () => ({ left: 28, right: 30, top: 0, bottom: 900 } as DOMRect);
    act(() => { window.dispatchEvent(new Event('scroll')); });
    expect(root).toHaveClass('is-behind');
    expect(root.style.getPropertyValue('--cp-cover')).toBe('0px');
    // still rising into view: only the part below its top is clipped
    top = 600;
    act(() => { window.dispatchEvent(new Event('scroll')); });
    expect(root.style.getPropertyValue('--cp-cover')).toBe('600px');
    left = 120;
    act(() => { window.dispatchEvent(new Event('scroll')); });
    expect(root).not.toHaveClass('is-behind');
    expect(root.style.getPropertyValue('--cp-cover')).toBe('');
    desk.unmount();

    left = -200;
    mockMatchMedia(true);
    const { container } = render(<ChapterProgress behind=".panel" />);
    expect(rootOf(container)).not.toHaveClass('is-behind');
    raf.mockRestore();
  });

  it('measures a chapter by its `measure` element and keeps the reading once it unmounts', () => {
    mockMatchMedia(false);
    const track = document.createElement('div');
    track.className = 'track';
    track.getBoundingClientRect = () => ({ top: 2000 } as DOMRect);
    const section = document.createElement('section');
    section.id = 'pf';
    section.getBoundingClientRect = () => ({ top: 2600 } as DOMRect);
    track.appendChild(section);
    document.body.appendChild(track);
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    const { container } = render(<ChapterProgress chapters={[{ id: 'pf', title: 'Portfolio', measure: '.track' }]} />);
    const pos = () => container.querySelector<HTMLElement>('.cp-marker')!.style.getPropertyValue('--pos');
    expect(pos()).toBe('0.5');

    // Unmounted: only a drifting id anchor is left; the cached 2000 wins.
    track.remove();
    const anchor = document.createElement('div');
    anchor.id = 'pf';
    anchor.getBoundingClientRect = () => ({ top: 3000 } as DOMRect);
    document.body.appendChild(anchor);
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(pos()).toBe('0.5');
    raf.mockRestore();
  });

  it('picks up a chapter that mounts after the first measure (lazy section)', async () => {
    mockMatchMedia(false);
    mountContent();
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    const { container } = render(
      <ChapterProgress chapters={[{ id: 'one', title: 'One' }, { id: 'late', title: 'Late' }]} />,
    );
    expect(container.querySelectorAll('.cp-marker')).toHaveLength(1);
    const late = document.createElement('div');
    late.id = 'late';
    late.getBoundingClientRect = () => ({ top: 2000 - window.scrollY } as DOMRect);
    await act(async () => {
      document.body.appendChild(late);
      await Promise.resolve();
    });
    expect(Array.from(container.querySelectorAll('.cp-label')).map((l) => l.textContent)).toEqual(['One', 'Late']);
    raf.mockRestore();
  });

  it('keeps a chapter at its last place once its section unmounts', () => {
    mockMatchMedia(false);
    mountContent();
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    const { container } = render(
      <ChapterProgress chapters={[{ id: 'one', title: 'One' }, { id: 'two', title: 'Two' }]} />,
    );
    const positions = () => Array.from(container.querySelectorAll<HTMLElement>('.cp-marker'), (m) => m.style.getPropertyValue('--pos'));
    expect(positions()).toEqual(['0', '0.375']);
    document.getElementById('two')!.remove();
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(positions()).toEqual(['0', '0.375']);
    raf.mockRestore();
  });

  it('falls back to the id element when a `measure` element was never seen', () => {
    mockMatchMedia(false);
    mountContent();
    const { container } = render(<ChapterProgress chapters={[{ id: 'two', title: 'Two', measure: '.nope' }]} />);
    expect(container.querySelector<HTMLElement>('.cp-marker')!.style.getPropertyValue('--pos')).toBe('0.375');
  });

  it('renders the percentage ring by default and fills it with scroll', () => {
    mockMatchMedia(false);
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    const { container, getByRole } = render(<ChapterProgress />);
    expect(rootOf(container)).toHaveClass('has-ring');
    const bar = getByRole('progressbar', { name: 'Reading progress' });
    expect(bar).toHaveAttribute('aria-valuenow', '0');
    expect(container.querySelector('.cp-ring-pct')!.textContent).toBe('0%');
    window.scrollY = 1500;
    act(() => { window.dispatchEvent(new Event('scroll')); });
    expect(container.querySelector('.cp-ring-arc')!.getAttribute('stroke-dashoffset')).toBe('50');
    expect(container.querySelector('.cp-ring-pct')!.textContent).toBe('50%');
    expect(bar).toHaveAttribute('aria-valuenow', '50');
    raf.mockRestore();
  });

  it('keeps the ring on the mobile bar too', () => {
    mockMatchMedia(true);
    const { container } = render(<ChapterProgress />);
    expect(container.querySelector('.cp--h .cp-ring')).not.toBeNull();
  });

  it('drops the ring when ring is false', () => {
    mockMatchMedia(false);
    const { container } = render(<ChapterProgress ring={false} />);
    expect(container.querySelector('.cp-ring')).toBeNull();
    expect(rootOf(container)).not.toHaveClass('has-ring');
  });

  it('goes idle after scrolling stops and wakes on scroll', () => {
    vi.useFakeTimers();
    mockMatchMedia(false);
    const { container } = render(<ChapterProgress idleFadeMs={1000} />);
    const root = rootOf(container);
    expect(root).not.toHaveClass('is-idle');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(root).toHaveClass('is-idle');
    act(() => { window.dispatchEvent(new Event('scroll')); });
    expect(root).not.toHaveClass('is-idle');
  });

  it('never idles when idleFadeMs is 0', () => {
    vi.useFakeTimers();
    mockMatchMedia(false);
    const { container } = render(<ChapterProgress idleFadeMs={0} />);
    act(() => { vi.advanceTimersByTime(10000); });
    expect(rootOf(container)).not.toHaveClass('is-idle');
  });

  it('cleans up listeners on unmount', () => {
    mockMatchMedia(false);
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(<ChapterProgress />);
    unmount();
    expect(remove.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining(['scroll', 'resize', 'load']));
    remove.mockRestore();
  });
});

describe('homepage wiring', () => {
  const root = path.resolve(__dirname, '..');

  it('mounts the progress rail in App with the home chapters, the mobile bar at the very top', () => {
    const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
    expect(app).toContain('<ChapterProgress chapters={HOME_CHAPTERS} hideWithin="#home" behind="#portfolio .portfolio-wall-frame, .mcp-scroll .mcp-grid" />');
  });

  it('passes under both full-bleed zooms: the portfolio wall and the Figma MCP mockup', () => {
    const mcp = fs.readFileSync(path.join(root, 'src/components/FigmaMcpShowcase.tsx'), 'utf8');
    expect(mcp).toMatch(/<div className="mcp-scroll">[\s\S]*<div className="mcp-grid" ref=\{gridRef\}>/);
    const portfolio = fs.readFileSync(path.join(root, 'src/components/PortfolioSection.tsx'), 'utf8');
    expect(portfolio).toContain('portfolio-wall-frame');
  });

  it('every home chapter id exists in the homepage components', () => {
    const dir = path.join(root, 'src/components');
    const src = fs.readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isFile())
      .map((d) => fs.readFileSync(path.join(dir, d.name), 'utf8'))
      .join('\n');
    for (const c of HOME_CHAPTERS) expect(src).toMatch(new RegExp(`\\sid="${c.id}"`));
  });

  it('lists My Skills right after How I Use AI', () => {
    const ids = HOME_CHAPTERS.map((c) => c.id);
    expect(ids.indexOf('skills-showcase')).toBe(ids.indexOf('my-skills') + 1);
  });
});

describe('ChapterProgress depth gauge foot', () => {
  it('gives the vertical segment a round foot that follows its end', () => {
    const css = fs.readFileSync(path.join(__dirname, '..', 'src/styles/chapter-progress.css'), 'utf8');
    const rule = css.match(/\.cp--v \.cp-thumb-layer::after \{[^}]*\}/)![0];
    expect(rule).toContain('radial-gradient(circle at 50% 0, var(--cp-b) 1.5px');
    expect(rule).toContain('translateY(calc((var(--cp-start, 0) + var(--cp-len, 0)) * 100%))');
    const head = css.match(/\.cp--v \.cp-thumb-layer::before \{[^}]*\}/)![0];
    expect(head).toContain('radial-gradient(circle at 50% 1.5px, var(--cp-a) 1.5px');
    expect(head).toContain('translateY(calc(var(--cp-start, 0) * 100%))');
    expect(head).toContain('opacity: clamp(0, calc(var(--cp-len, 0) * 1000), 1)');
    // hidden while there is no segment
    expect(rule).toContain('opacity: clamp(0, calc(var(--cp-len, 0) * 1000), 1)');
  });
});
