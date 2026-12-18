import { useEffect, useRef, useState, type UIEvent } from 'react';
import { activeSlide } from './swipeSlide';

// A horizontal swipe track (CSS scroll-snap) and the dots under it: the
// current dot follows the track as it is swiped, a tapped dot jumps it.
// Spread `trackProps` on the track; each card is a direct child.
export function useSwipeDots() {
  const ref = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  const frame = useRef(0);

  // each card's left edge within the scrolled track
  const offsets = (track: HTMLElement) => {
    const left = track.getBoundingClientRect().left - track.scrollLeft;
    return Array.from(track.children, (c) => c.getBoundingClientRect().left - left);
  };

  const onScroll = (_e?: UIEvent<HTMLDivElement>) => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const track = ref.current;
      if (!track) return;
      setSlide(activeSlide(track.scrollLeft, track.scrollWidth - track.clientWidth, offsets(track)));
    });
  };

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const goTo = (i: number) => {
    const track = ref.current;
    if (!track) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left: offsets(track)[i] ?? 0, behavior: reduce ? 'auto' : 'smooth' });
    setSlide(i);
  };

  return { slide, goTo, trackProps: { ref, onScroll } };
}
