// Pure maths for the ChapterProgress scroll indicator. DOM-free so every
// branch can be unit tested without layout.

export interface ChapterSource {
  id: string;
  title: string;
  /** Absolute document offset of the chapter's top edge, in px */
  top: number;
}

export interface ChapterMarker extends ChapterSource {
  /** 0..1 along the rail */
  position: number;
}

export type Layout = 'vertical' | 'horizontal';

export const MOBILE_BREAKPOINT = 860;
/** Reading line: a chapter becomes current once its top passes this share of the viewport */
export const READING_LINE = 0.35;

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Page scroll progress 0..1. A page that cannot scroll reads 0. */
export function scrollProgress(scrollY: number, scrollHeight: number, viewportHeight: number): number {
  const max = scrollHeight - viewportHeight;
  if (max <= 0) return 0;
  return clamp01(scrollY / max);
}

/**
 * Vertical fill, 0..1 from the rail top: the reading line's share of the
 * document. Markers sit at top / scrollHeight, so the fill tip crosses a
 * chapter's notch exactly when that chapter becomes current, and each
 * chapter's stretch of colour matches its length on the page. At the page
 * end it is full, like activeIndex.
 */
export function readingFill(scrollY: number, scrollHeight: number, viewportHeight: number): number {
  if (scrollHeight <= 0) return 0;
  if (scrollY + viewportHeight >= scrollHeight - 2) return 1;
  return clamp01((scrollY + viewportHeight * READING_LINE) / scrollHeight);
}

/**
 * The coloured stretch of the vertical rail: only the current chapter's
 * segment, from its notch to the reading fill, so it grows through that
 * chapter and starts over at the next notch. Before the first chapter it
 * runs from the rail top.
 */
export function chapterSegment(
  fill: number,
  markers: ChapterMarker[],
  active: number,
): { start: number; length: number } {
  const start = active >= 0 && markers[active] ? markers[active].position : 0;
  return { start, length: Math.max(0, clamp01(fill) - start) };
}

/**
 * Where a chapter sits on the rail. Vertical: its share of the document, to
 * match the reading fill. Horizontal: the fill progress at which the
 * chapter reaches the viewport top, so the bar's fill meets the notch then.
 */
export function markerPosition(
  top: number,
  scrollHeight: number,
  viewportHeight: number,
  layout: Layout,
): number {
  if (layout === 'horizontal') return scrollProgress(top, scrollHeight, viewportHeight);
  if (scrollHeight <= 0) return 0;
  return clamp01(top / scrollHeight);
}

export function buildMarkers(
  sources: ChapterSource[],
  scrollHeight: number,
  viewportHeight: number,
  layout: Layout,
): ChapterMarker[] {
  return sources
    .map((s) => ({ ...s, position: markerPosition(s.top, scrollHeight, viewportHeight, layout) }))
    .sort((a, b) => a.top - b.top);
}

/**
 * Index of the chapter being read: the last one whose top has passed the
 * reading line, or -1 above the first. At the page end the last one wins,
 * since a short final chapter may never reach the line.
 */
export function activeIndex(
  scrollY: number,
  viewportHeight: number,
  scrollHeight: number,
  markers: ChapterMarker[],
): number {
  if (markers.length === 0) return -1;
  if (scrollY + viewportHeight >= scrollHeight - 2) return markers.length - 1;
  const line = scrollY + viewportHeight * READING_LINE;
  let active = -1;
  for (let i = 0; i < markers.length; i++) {
    if (markers[i].top <= line) active = i;
    else break;
  }
  return active;
}

/**
 * Hidden while the reading line is still above `hideUntil` (the absolute
 * bottom of a hero); `hideUntil` 0 means never hide.
 */
export function isHiddenAt(scrollY: number, viewportHeight: number, hideUntil: number): boolean {
  if (hideUntil <= 0) return false;
  return scrollY + viewportHeight * READING_LINE < hideUntil;
}

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Whether `box` (e.g. a full-bleed zooming panel) reaches into the rail's
 * column while on screen. `margin` widens the column to cover the ticks.
 */
export function coversRail(box: Box, rail: Box, viewportHeight: number, margin = 16): boolean {
  const onScreen = box.bottom > 0 && box.top < viewportHeight;
  return onScreen && box.left < rail.right + margin && box.right > rail.left - margin;
}

/**
 * Where, in px from the rail's top, the highest box covering the rail's
 * column begins (0 if one starts above the rail), or null if none covers
 * it. Only the rail below this line is hidden, so while a panel is still
 * rising into view the rail above it stays visible.
 */
export function coverStart(boxes: Box[], rail: Box, viewportHeight: number, margin = 16): number | null {
  let start: number | null = null;
  for (const box of boxes) {
    if (!coversRail(box, rail, viewportHeight, margin)) continue;
    const y = Math.max(0, box.top - rail.top);
    if (start === null || y < start) start = y;
  }
  return start;
}

export interface RulerTick {
  index: number;
  /** 0..1 along the rail */
  position: number;
  /** every 10th: long */
  major: boolean;
  /** ruler tier: major every 10th, mid every 5th, minor otherwise */
  level: 'major' | 'mid' | 'minor';
}

export const DEFAULT_TOTAL_TICKS = 100;

/**
 * `totalTicks` intervals give `totalTicks + 1` ticks so both rail ends carry
 * one. Three tiers like a real ruler: long every 10th, medium every 5th.
 */
export function generateTicks(totalTicks: number): RulerTick[] {
  const count = Number.isFinite(totalTicks) ? Math.max(1, Math.floor(totalTicks)) : DEFAULT_TOTAL_TICKS;
  return Array.from({ length: count + 1 }, (_, i) => {
    const level = i % 10 === 0 ? 'major' : i % 5 === 0 ? 'mid' : 'minor';
    return { index: i, position: i / count, major: level === 'major', level };
  });
}

export function layoutForWidth(width: number, breakpoint = MOBILE_BREAKPOINT): Layout {
  return width <= breakpoint ? 'horizontal' : 'vertical';
}
