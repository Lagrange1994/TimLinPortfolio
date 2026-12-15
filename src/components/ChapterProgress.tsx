import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import '../styles/chapter-progress.css';
import {
  DEFAULT_TOTAL_TICKS,
  MOBILE_BREAKPOINT,
  activeIndex,
  buildMarkers,
  coverStart,
  generateTicks,
  isHiddenAt,
  layoutForWidth,
  scrollProgress,
  chapterSegment,
  readingFill,
} from '../utils/chapterProgress';
import type { ChapterMarker, ChapterSource, Layout } from '../utils/chapterProgress';
import { ringDashOffset, ringPercent } from '../utils/scrollRing';

export interface ChapterSpec {
  id: string;
  title: string;
  /**
   * Selector of the element whose top marks this chapter, for sections that
   * are sticky or transformed (their own box moves with the scroll).
   */
  measure?: string;
}

export interface ChapterProgressProps {
  /** Container scanned for `h2[id]` headings. Defaults to the whole document. */
  targetSelector?: string;
  /**
   * Explicit chapters, looked up by element id. Use when headings carry no
   * ids or sections can be swapped for placeholders; overrides the h2 scan.
   */
  chapters?: ChapterSpec[];
  /** Ruler intervals; every 10th tick is long, every 5th medium. Only long ticks show on mobile. */
  totalTicks?: number;
  /** Pixels kept above a chapter when jumping to it (e.g. a fixed header). */
  scrollOffset?: number;
  /** Fixed header the horizontal (mobile) bar tucks under. */
  stickBelow?: string;
  /** Element (e.g. a hero) the rail stays hidden over, until its bottom passes the reading line. */
  hideWithin?: string;
  /**
   * Elements (e.g. a full-bleed zoom panel) the vertical rail drops behind
   * whenever they reach into its column.
   */
  behind?: string;
  /** The current chapter's label fades after this many ms without scrolling; 0 keeps it on. */
  idleFadeMs?: number;
  /** Percentage ring at the rail's foot (desktop) or the bar's right end (mobile). */
  ring?: boolean;
  className?: string;
}

const MEDIA_QUERY = `(max-width: ${MOBILE_BREAKPOINT}px)`;

function readLayout(): Layout {
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia(MEDIA_QUERY).matches ? 'horizontal' : 'vertical';
  }
  return layoutForWidth(window.innerWidth);
}

function useLayout(): Layout {
  const [layout, setLayout] = useState<Layout>(readLayout);
  useEffect(() => {
    const sync = () => setLayout(readLayout());
    sync();
    if (typeof window.matchMedia === 'function') {
      const mql = window.matchMedia(MEDIA_QUERY);
      mql.addEventListener('change', sync);
      return () => mql.removeEventListener('change', sync);
    }
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);
  return layout;
}

function collectSources(
  targetSelector: string | undefined,
  chapterKey: string,
  cache: Map<string, number>,
): ChapterSource[] {
  const absTop = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
  const toSource = (el: HTMLElement, title: string): ChapterSource => ({ id: el.id, title, top: absTop(el) });
  if (chapterKey) {
    const specs = JSON.parse(chapterKey) as ChapterSpec[];
    return specs.flatMap((c) => {
      // A `measure` element is the stable box for a sticky/transformed
      // chapter. While it is unmounted, reuse its last reading rather than
      // the id element, whose position then drifts with the scroll.
      if (c.measure) {
        const m = document.querySelector(c.measure);
        if (m) cache.set(c.id, absTop(m));
        const cached = cache.get(c.id);
        if (cached !== undefined) return [{ id: c.id, title: c.title, top: cached }];
      }
      // A chapter inside a section that unmounts (lazy, far from view)
      // keeps the last place it was seen instead of dropping off the rail.
      const el = document.getElementById(c.id);
      if (el) {
        const source = toSource(el, c.title);
        cache.set(c.id, source.top);
        return [source];
      }
      const seen = cache.get(c.id);
      return seen !== undefined ? [{ id: c.id, title: c.title, top: seen }] : [];
    });
  }
  const root: ParentNode | null = targetSelector ? document.querySelector(targetSelector) : document;
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>('h2[id]'))
    .map((el) => toSource(el, (el.textContent ?? '').trim()));
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function ChapterProgress({
  targetSelector,
  chapters,
  totalTicks = DEFAULT_TOTAL_TICKS,
  scrollOffset = 0,
  stickBelow,
  hideWithin,
  behind,
  idleFadeMs = 1500,
  ring = true,
  className,
}: ChapterProgressProps) {
  // Stable dependency for an inline `chapters` array literal.
  const chapterKey = chapters ? JSON.stringify(chapters) : '';
  const layout = useLayout();
  const ticks = useMemo(() => generateTicks(totalTicks), [totalTicks]);
  const visibleTicks = layout === 'horizontal' ? ticks.filter((t) => t.major) : ticks;

  const [markers, setMarkers] = useState<ChapterMarker[]>([]);
  const [active, setActive] = useState(-1);

  const rootRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<ChapterMarker[]>([]);
  const activeRef = useRef(-1);
  const frameRef = useRef(0);
  // Absolute bottom of the `hideWithin` element; 0 = never hide.
  const hideUntilRef = useRef(0);
  const layoutRef = useRef(layout);
  const measureCacheRef = useRef(new Map<string, number>());
  const ringArcRef = useRef<SVGCircleElement>(null);
  const ringPctRef = useRef<HTMLSpanElement>(null);
  const ringGradId = `cp-ring-${useId().replace(/:/g, '')}`;

  // Per-frame work only writes CSS variables; React re-renders when the
  // current chapter changes.
  const paint = useCallback(() => {
    frameRef.current = 0;
    const root = rootRef.current;
    const h = document.documentElement.scrollHeight;
    const vh = window.innerHeight;
    const y = window.scrollY;
    if (root) {
      const p = scrollProgress(y, h, vh);
      root.style.setProperty('--cp-p', String(p));
      const seg = chapterSegment(
        readingFill(y, h, vh),
        markersRef.current,
        activeIndex(y, vh, h, markersRef.current),
      );
      root.style.setProperty('--cp-start', String(seg.start));
      root.style.setProperty('--cp-len', String(seg.length));
      if (ringArcRef.current) {
        ringArcRef.current.setAttribute('stroke-dashoffset', String(ringDashOffset(p)));
        const pct = ringPercent(p);
        if (ringPctRef.current) ringPctRef.current.textContent = `${pct}%`;
        ringArcRef.current.closest('[role="progressbar"]')?.setAttribute('aria-valuenow', String(pct));
      }
      root.classList.toggle('is-hidden', isHiddenAt(y, vh, hideUntilRef.current));
      // Queried live: the target may mount and unmount (lazy sections).
      let cover: number | null = null;
      if (behind && layoutRef.current === 'vertical') {
        cover = coverStart(
          Array.from(document.querySelectorAll(behind), (el) => el.getBoundingClientRect()),
          root.getBoundingClientRect(),
          vh,
        );
      }
      root.classList.toggle('is-behind', cover !== null);
      if (cover !== null) root.style.setProperty('--cp-cover', `${cover}px`);
      else root.style.removeProperty('--cp-cover');
    }
    const next = activeIndex(y, vh, h, markersRef.current);
    if (next !== activeRef.current) {
      activeRef.current = next;
      setActive(next);
    }
  }, [behind]);

  const schedulePaint = useCallback(() => {
    if (!frameRef.current) frameRef.current = requestAnimationFrame(paint);
  }, [paint]);

  useEffect(() => {
    paint();
    window.addEventListener('scroll', schedulePaint, { passive: true });
    window.addEventListener('resize', schedulePaint);
    return () => {
      window.removeEventListener('scroll', schedulePaint);
      window.removeEventListener('resize', schedulePaint);
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    };
  }, [paint, schedulePaint]);

  // Scrollspy: re-measure chapters on resize and whenever content changes height.
  useEffect(() => {
    let measureFrame = 0;
    layoutRef.current = layout;
    const measure = () => {
      measureFrame = 0;
      const hideEl = hideWithin ? document.querySelector(hideWithin) : null;
      hideUntilRef.current = hideEl ? hideEl.getBoundingClientRect().bottom + window.scrollY : 0;
      const next = buildMarkers(
        collectSources(targetSelector, chapterKey, measureCacheRef.current),
        document.documentElement.scrollHeight,
        window.innerHeight,
        layout,
      );
      markersRef.current = next;
      setMarkers(next);
      activeRef.current = -2; // force paint to re-sync the current chapter
      paint();
    };
    const scheduleMeasure = () => {
      if (!measureFrame) measureFrame = requestAnimationFrame(measure);
    };
    measure();

    const target = targetSelector ? document.querySelector(targetSelector) : null;
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(scheduleMeasure) : null;
    ro?.observe(document.body);
    if (target) ro?.observe(target);
    // The h2 scan re-measures on any DOM change. Explicit chapters move only
    // when the page changes height (the ResizeObserver covers that), but a
    // chapter inside a lazy section can mount after the first measure into a
    // fallback of nearly the same height: on added nodes, re-measure only if
    // a chapter that was missing now exists, so DOM churn stays cheap.
    let mo: MutationObserver | null = null;
    if (typeof MutationObserver === 'function') {
      if (!chapterKey) {
        mo = new MutationObserver(scheduleMeasure);
        mo.observe(target ?? document.body, { childList: true, subtree: true, characterData: true });
      } else {
        const specIds = (JSON.parse(chapterKey) as ChapterSpec[]).map((c) => c.id);
        mo = new MutationObserver(() => {
          const have = new Set(markersRef.current.map((m) => m.id));
          if (specIds.some((id) => !have.has(id) && document.getElementById(id))) scheduleMeasure();
        });
        mo.observe(document.body, { childList: true, subtree: true });
      }
    }
    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('load', scheduleMeasure);

    return () => {
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('load', scheduleMeasure);
      if (measureFrame) cancelAnimationFrame(measureFrame);
    };
  }, [targetSelector, chapterKey, layout, hideWithin, paint]);

  // Mobile bar tucks under a fixed header, following it as it resizes.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const header = layout === 'horizontal' && stickBelow ? document.querySelector<HTMLElement>(stickBelow) : null;
    if (!header) {
      root.style.removeProperty('--cp-top');
      return;
    }
    const sync = () => {
      root.style.setProperty('--cp-top', `${Math.max(0, header.getBoundingClientRect().bottom)}px`);
    };
    sync();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(sync) : null;
    ro?.observe(header);
    Array.from(header.children).forEach((c) => ro?.observe(c));
    header.addEventListener('transitionend', sync);
    window.addEventListener('resize', sync);
    return () => {
      ro?.disconnect();
      header.removeEventListener('transitionend', sync);
      window.removeEventListener('resize', sync);
    };
  }, [layout, stickBelow]);

  // Idle fade: the current chapter's label steps back once scrolling stops,
  // so it stays out of the way of content it overlaps.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || idleFadeMs <= 0) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const wake = () => {
      root.classList.remove('is-idle');
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => root.classList.add('is-idle'), idleFadeMs);
    };
    wake();
    window.addEventListener('scroll', wake, { passive: true });
    return () => {
      window.removeEventListener('scroll', wake);
      if (timer) clearTimeout(timer);
      root.classList.remove('is-idle');
    };
  }, [idleFadeMs]);

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - scrollOffset;
    window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <div
      ref={rootRef}
      className={`cp cp--${layout === 'horizontal' ? 'h' : 'v'}${ring ? ' has-ring' : ''}${className ? ` ${className}` : ''}`}
      data-layout={layout}
    >
      {/* div, not <nav>: the homepage styles bare nav elements globally */}
      <div className="cp-rail" role="navigation" aria-label="Page progress">
        <span className="cp-track" aria-hidden="true" />
        <span className="cp-ticks" aria-hidden="true">
          {visibleTicks.map((t) => (
            <span
              key={t.index}
              className={`cp-tick${t.level === 'minor' ? '' : ` cp-tick--${t.level}`}`}
              style={{ '--pos': t.position } as CSSProperties}
            />
          ))}
          {/* Each chapter also gets the longest tick, right at its notch. */}
          {layout === 'vertical' && markers.map((m, i) => (
            <span
              key={m.id}
              className={`cp-chapter-tick${i === active ? ' is-active' : ''}`}
              style={{ '--pos': m.position } as CSSProperties}
            />
          ))}
        </span>
        <span className="cp-thumb-layer" aria-hidden="true">
          <span className="cp-thumb" />
        </span>
        <ol className="cp-markers">
          {markers.map((m, i) => (
            <li
              key={m.id}
              className={`cp-marker${i === active ? ' is-active' : ''}${i < active ? ' is-passed' : ''}`}
              style={{ '--pos': m.position } as CSSProperties}
            >
              <button
                type="button"
                className="cp-marker-btn"
                onClick={() => jumpTo(m.id)}
                aria-current={i === active ? 'location' : undefined}
                aria-label={m.title}
              >
                <span className="cp-notch" aria-hidden="true" />
                {layout === 'vertical' && (
                  <span className="cp-label" aria-hidden="true">
                    <span className="cp-dash" />
                    {m.title}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ol>
      </div>
      {ring && (
        <div
          className="cp-ring"
          role="progressbar"
          aria-label="Reading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
        >
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <defs>
              <linearGradient id={ringGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" className="cp-ring-a" />
                <stop offset="50%" className="cp-ring-m" />
                <stop offset="100%" className="cp-ring-b" />
              </linearGradient>
            </defs>
            <circle className="cp-ring-face" cx="20" cy="20" r="18" />
            <circle className="cp-ring-track" cx="20" cy="20" r="18" />
            <circle
              ref={ringArcRef}
              className="cp-ring-arc"
              cx="20"
              cy="20"
              r="18"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset="100"
              stroke={`url(#${ringGradId})`}
            />
          </svg>
          <span ref={ringPctRef} className="cp-ring-pct" aria-hidden="true">0%</span>
        </div>
      )}
    </div>
  );
}
