/**
 * Which card a horizontal swipe track is showing: the one whose left edge
 * is nearest the scroll position. At the end of the track the last card
 * wins, since a card narrower than the track never reaches the left edge.
 * `offsets` are each card's left edge within the track, in order.
 */
export function activeSlide(scrollLeft: number, maxScroll: number, offsets: number[]): number {
  if (offsets.length === 0) return 0;
  if (maxScroll > 0 && scrollLeft >= maxScroll - 1) return offsets.length - 1;
  let best = 0;
  for (let i = 1; i < offsets.length; i++) {
    if (Math.abs(offsets[i] - scrollLeft) < Math.abs(offsets[best] - scrollLeft)) best = i;
  }
  return best;
}
