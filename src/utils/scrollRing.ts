// Scroll progress ring around the back-to-top button. The ring's circle uses
// pathLength=100, so the dash offset is simply the unfilled share.

export const RING_LENGTH = 100;

/** stroke-dashoffset for progress 0..1 (100 = empty, 0 = full). */
export function ringDashOffset(progress: number): number {
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  return RING_LENGTH * (1 - p);
}

/** Whole-number percentage for the hover readout. */
export function ringPercent(progress: number): number {
  return Math.round(RING_LENGTH - ringDashOffset(progress));
}
