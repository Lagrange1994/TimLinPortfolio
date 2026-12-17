import React, {
  Children,
  cloneElement,
  forwardRef,
  isValidElement,
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import gsap from 'gsap';
import './CardSwap.css';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  customClass?: string;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(({ customClass, className, ...rest }, ref) => (
  <div ref={ref} {...rest} className={`cardswap-card ${customClass ?? ''} ${className ?? ''}`.trim()} />
));
Card.displayName = 'Card';

interface Slot {
  x: number;
  y: number;
  z: number;
  zIndex: number;
  opacity: number;
  rotation: number;
}

// fade: how much opacity each card further back loses (0 keeps them all opaque);
// tilts: each depth's own turn in degrees, e.g. a fan (none: level)
export const makeSlot = (i: number, distX: number, distY: number, total: number, fade = 0, tilts: readonly number[] = []): Slot => ({
  x: i * distX,
  y: -i * distY,
  z: -i * distX * 1.5,
  zIndex: total - i,
  opacity: Math.max(0, 1 - i * fade),
  rotation: tilts[i] ?? 0,
});

const placeNow = (el: HTMLElement, slot: Slot, skew: number, origin: string) =>
  gsap.set(el, {
    x: slot.x,
    y: slot.y,
    z: slot.z,
    xPercent: -50,
    yPercent: -50,
    skewY: skew,
    transformOrigin: origin,
    zIndex: slot.zIndex,
    opacity: slot.opacity,
    rotation: slot.rotation,
    force3D: true,
  });

type Easing = 'linear' | 'elastic';

interface CardSwapProps {
  width?: number | string;
  height?: number | string;
  cardDistance?: number;
  verticalDistance?: number;
  delay?: number;
  pauseOnHover?: boolean;
  onCardClick?: (idx: number) => void;
  // called with the new front card's index as each swap promotes it
  onSwap?: (front: number) => void;
  skewAmount?: number;
  // each card further back this much more transparent, fading into the ground
  fade?: number;
  // each depth's own turn in degrees (index 0 the front card)
  tilts?: readonly number[];
  // the point each card turns about (a fan pivots near its foot)
  pivot?: string;
  easing?: Easing;
  children: ReactNode;
}

export default function CardSwap({
  width = 500,
  height = 400,
  cardDistance = 60,
  verticalDistance = 70,
  delay = 5000,
  pauseOnHover = false,
  onCardClick,
  onSwap,
  skewAmount = 6,
  fade = 0,
  tilts,
  pivot = 'center center',
  easing = 'elastic',
  children,
}: CardSwapProps) {
  const config =
    easing === 'elastic'
      ? {
          ease: 'elastic.out(0.6,0.9)',
          durDrop: 2,
          durMove: 2,
          durReturn: 2,
          promoteOverlap: 0.9,
          returnDelay: 0.05,
        }
      : {
          ease: 'power1.inOut',
          durDrop: 0.8,
          durMove: 0.8,
          durReturn: 0.8,
          promoteOverlap: 0.45,
          returnDelay: 0.2,
        };

  const childArr = useMemo(
    () => Children.toArray(children) as ReactElement<CardProps, typeof Card>[],
    [children]
  );
  const refs = useMemo(
    () => childArr.map(() => React.createRef<HTMLDivElement>()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [childArr.length]
  );

  const order = useRef(Array.from({ length: childArr.length }, (_, i) => i));
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const intervalRef = useRef<number | undefined>(undefined);
  const container = useRef<HTMLDivElement>(null);
  const tiltKey = tilts?.join(',') ?? '';
  const onSwapRef = useRef(onSwap);
  useEffect(() => { onSwapRef.current = onSwap; });

  useEffect(() => {
    const total = refs.length;
    refs.forEach((r, i) => {
      if (r.current) placeNow(r.current, makeSlot(i, cardDistance, verticalDistance, total, fade, tilts), skewAmount, pivot);
    });

    // Site-wide convention (see useRiseReveal) — leave the front card resting
    // in place instead of looping an animation reduced-motion users asked to
    // avoid.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const swap = () => {
      if (order.current.length < 2) return;

      const [front, ...rest] = order.current;
      const elFront = refs[front]?.current;
      if (!elFront) return;
      // Kill any still-running timeline from a previous cycle first — GSAP's
      // default overwrite behavior only cancels conflicting property tweens,
      // not the whole timeline, so a lingering timeline's own trailing
      // `.call()` (the one that rotates `order`) could otherwise never fire,
      // silently freezing the rotation. This also protects against the
      // StrictMode dev double-effect-mount briefly running two swap cycles
      // back to back.
      tlRef.current?.kill();
      const tl = gsap.timeline();
      tlRef.current = tl;

      tl.to(elFront, {
        y: '+=500',
        duration: config.durDrop,
        ease: config.ease,
      });

      tl.addLabel('promote', `-=${config.durDrop * config.promoteOverlap}`);
      tl.call(() => { onSwapRef.current?.(rest[0]); }, undefined, 'promote');
      rest.forEach((idx, i) => {
        const el = refs[idx]?.current;
        if (!el) return;
        const slot = makeSlot(i, cardDistance, verticalDistance, refs.length, fade, tilts);
        tl.set(el, { zIndex: slot.zIndex }, 'promote');
        tl.to(
          el,
          { x: slot.x, y: slot.y, z: slot.z, opacity: slot.opacity, rotation: slot.rotation, duration: config.durMove, ease: config.ease },
          `promote+=${i * 0.15}`
        );
      });

      const backSlot = makeSlot(refs.length - 1, cardDistance, verticalDistance, refs.length, fade, tilts);
      tl.addLabel('return', `promote+=${config.durMove * config.returnDelay}`);
      tl.call(() => { gsap.set(elFront, { zIndex: backSlot.zIndex }); }, undefined, 'return');
      tl.to(
        elFront,
        { x: backSlot.x, y: backSlot.y, z: backSlot.z, opacity: backSlot.opacity, rotation: backSlot.rotation, duration: config.durReturn, ease: config.ease },
        'return'
      );

      tl.call(() => { order.current = [...rest, front]; });
    };

    swap();
    intervalRef.current = window.setInterval(swap, delay);

    // Touch devices have no real hover to send a leave event, so a tap on
    // the card would fire mouseenter, pause the swap, and leave it stuck —
    // skip the hover listeners there and let it keep auto-cycling. Gate on
    // any-hover (not hover) so touchscreen laptops with a mouse still pause.
    if (pauseOnHover && !window.matchMedia('(any-hover: none)').matches) {
      const node = container.current;
      const pause = () => {
        tlRef.current?.pause();
        window.clearInterval(intervalRef.current);
      };
      const resume = () => {
        tlRef.current?.play();
        window.clearInterval(intervalRef.current);
        intervalRef.current = window.setInterval(swap, delay);
      };
      node?.addEventListener('mouseenter', pause);
      node?.addEventListener('mouseleave', resume);
      return () => {
        node?.removeEventListener('mouseenter', pause);
        node?.removeEventListener('mouseleave', resume);
        window.clearInterval(intervalRef.current);
        tlRef.current?.kill();
      };
    }
    return () => {
      window.clearInterval(intervalRef.current);
      tlRef.current?.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardDistance, verticalDistance, delay, pauseOnHover, skewAmount, fade, tiltKey, pivot, easing]);

  const rendered = childArr.map((child, i) =>
    isValidElement(child)
      ? cloneElement(child, {
          key: i,
          ref: refs[i],
          style: { width, height, ...(child.props.style ?? {}) } as CSSProperties,
          onClick: (e: MouseEvent<HTMLDivElement>) => {
            child.props.onClick?.(e);
            onCardClick?.(i);
          },
        } as Partial<CardProps> & React.ClassAttributes<HTMLDivElement>)
      : child
  );

  return (
    <div ref={container} className="cardswap-container" style={{ width, height }}>
      {rendered}
    </div>
  );
}
