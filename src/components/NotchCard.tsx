import { useEffect, useId, useRef, type ReactNode } from 'react';
import { notchPath } from '../utils/notchPath';
// Gap between the notch's edge and what sits in it, and the radius of the
// notch's two outer ends: the site-wide notch sizes.
import { NOTCH_GAP, NOTCH_TURN as NOTCH_END_RADIUS } from '../utils/notchTokens';

// A card with a notch cut out of a bottom corner (left by default, or
// right), where its tags or action button sit. Built like My Portfolio's
// wall: one outline path (utils/notchPath.ts) clips the card
// (clip-path: path(), via --notch-clip on the wrapper so the card's own
// entrance animation can't wipe it) and is stroked as the card's border,
// so the border runs unbroken round the notch. What sits in the notch lives
// outside the card (the clip would hide it); its measured size sizes the
// notch, and its round end sets the notch's inner corner so the two share
// a centre. Used by About's bento cards and Contact's LINE banner /
// open-for-work strip.
export default function NotchCard({ area, className, notch, children, side = 'left', shadow = true, badge, topLeft, rise = true }: {
  area: string;
  className: string;
  // what sits in the notch; without it the card is a plain card (no notch
  // cut, its own CSS border), still with the badge
  notch?: ReactNode;
  children: ReactNode;
  side?: 'left' | 'right';
  // About's sibling hover-shadow span (.bento-shadow)
  shadow?: boolean;
  // a capsule sitting on the card's top border (outside the card, which the
  // notch clip would cut it with)
  badge?: ReactNode;
  // a second notch cut out of the top-left corner (w × h, in the card's own
  // px) for heading text running into the card; sized by the caller
  topLeft?: { w: number; h: number };
  // false where the card comes in with its group instead of rising by
  // itself: what sits in the notch then stays put with it
  rise?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const outline = useRef<SVGPathElement>(null);
  const ring = useRef<SVGPathElement>(null);
  const glow = useRef<SVGRadialGradientElement>(null);
  const tlW = topLeft?.w ?? 0, tlH = topLeft?.h ?? 0;
  const glowId = `notch-ring-${useId().replace(/:/g, '')}`;
  const radar = useRef<SVGSVGElement>(null);
  const radarMaskId = `${glowId}-radar`;
  useEffect(() => {
    const w = wrap.current, c = card.current, el = tags.current, s = svg.current, p = outline.current;
    const rg = ring.current, g = glow.current;
    if (!w || !c || !el || !s || !p || !rg || !g) return;
    const sync = () => {
      // A tag tray too long for its card scrolls sideways: cap it at two
      // tags and half the third, so the cut-off tag shows there's more.
      const tags = [...el.children].filter(c => c.classList.contains('about-proof-tag')) as HTMLElement[];
      el.style.removeProperty('--tray-cap');
      if (tags.length > 2 && el.scrollWidth > el.clientWidth + 1) {
        const ts = getComputedStyle(el);
        const gap = parseFloat(ts.columnGap) || 0;
        const pad = (parseFloat(ts.paddingLeft) || 0) + (parseFloat(ts.borderLeftWidth) || 0);
        el.style.setProperty('--tray-cap', `${pad + tags[0].offsetWidth + gap + tags[1].offsetWidth + gap + tags[2].offsetWidth / 2}px`);
      }
      const tw = el.offsetWidth, th = el.offsetHeight;
      w.style.setProperty('--tw', tw + 'px');
      w.style.setProperty('--th', th + 'px');
      // the round end facing the notch's inner corner: the tags' tray, or
      // the lone action button
      const first = el.firstElementChild as HTMLElement | null;
      const pill = first?.classList.contains('about-proof-tag') ? el : first;
      const pr = pill ? Math.min(parseFloat(getComputedStyle(pill).borderTopRightRadius) || 0, pill.offsetHeight / 2) : 14;
      w.style.setProperty('--pr', pr + 'px');

      const cs = getComputedStyle(c);
      // the exact (fractional) border box: offsetWidth/Height round, which
      // left the path up to half a pixel short of the bottom/right edge
      const cw = parseFloat(cs.width) || c.offsetWidth, ch = parseFloat(cs.height) || c.offsetHeight;
      if (!cw || !ch || !tw) return;
      // the card's own corner shape (squircle on desktop, round on phones;
      // round wherever corner-shape isn't supported, like the CSS itself)
      const cornerShape = cs.getPropertyValue('corner-top-left-shape') || cs.getPropertyValue('corner-shape');
      const d = notchPath(cw, ch, {
        nw: tw + NOTCH_GAP,
        nh: th + NOTCH_GAP,
        r: parseFloat(cs.borderTopLeftRadius) || 0,
        nr: NOTCH_END_RADIUS,
        nf: pr + NOTCH_GAP,
        side,
        tl: tlW > 0 && tlH > 0 ? { w: tlW, h: tlH } : undefined,
        shape: /squircle|superellipse\(2\)/.test(cornerShape) ? 'squircle' : 'round',
      });
      w.style.setProperty('--notch-clip', `path('${d}')`);
      // what sits in the card's top-left moves under that notch
      w.style.setProperty('--tl-h', `${tlH}px`);
      // the outline: the card's own border colour/width (its CSS border is
      // hidden, see .has-notch), or --notch-stroke / --notch-stroke-w for
      // cards whose rim isn't a plain border (the LINE banner)
      const bw = parseFloat(cs.getPropertyValue('--notch-stroke-w')) || parseFloat(cs.borderTopWidth) || 0;
      const color = cs.getPropertyValue('--notch-stroke').trim() || cs.borderTopColor;
      const inset = parseFloat(cs.borderTopWidth) || 0;
      s.style.left = s.style.top = -inset + 'px';
      s.setAttribute('width', String(cw));
      s.setAttribute('height', String(ch));
      p.setAttribute('d', d);
      p.setAttribute('stroke', color);
      // twice the width: the clip keeps only the inner half
      p.setAttribute('stroke-width', String(bw * 2));
      // the cursor ring (what .sc-card::after draws on other cards, with a
      // two-layer mask that can't follow the notch): the same path, stroked
      // with a radial glow that tracks the pointer, as wide as the edge
      // (at least the 1px the other cards' ring had)
      rg.setAttribute('d', d);
      rg.setAttribute('stroke-width', String(Math.max(bw, 1) * 2));
      // the hover radar ring (outline + card-radar on other cards, which
      // the clip cuts off here): the same path, outside the clip
      const rd = radar.current;
      // (the svg itself stays 0×0, overflow visible: sized to the card it
      // held the grid cell at the card's old height, so the card could
      // never shrink back, e.g. desktop → tablet)
      if (rd) {
        rd.querySelectorAll('path').forEach(p => p.setAttribute('d', d));
        // the mask (and its white base) reach 40px past the card
        for (const m of rd.querySelectorAll('mask, rect')) {
          m.setAttribute('width', String(cw + 80));
          m.setAttribute('height', String(ch + 80));
        }
      }
    };
    const onMove = (e: MouseEvent) => {
      const r = c.getBoundingClientRect();
      g.setAttribute('cx', String(e.clientX - r.left));
      g.setAttribute('cy', String(e.clientY - r.top));
    };
    sync();
    c.addEventListener('mousemove', onMove);
    // border colours change with the theme and on hover
    c.addEventListener('transitionend', sync);
    const mo = typeof MutationObserver === 'undefined' ? null : new MutationObserver(sync);
    mo?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sync);
    ro?.observe(el);
    ro?.observe(c);
    return () => {
      ro?.disconnect();
      mo?.disconnect();
      c.removeEventListener('transitionend', sync);
      c.removeEventListener('mousemove', onMove);
    };
  }, [side, tlW, tlH]);
  const sideClass = side === 'right' ? ' notch-right' : '';
  const hasNotch = notch != null && notch !== false;
  return (
    <div ref={wrap} className={`about-notch${sideClass} ${area}`}>
      <div ref={card} className={`${className} about-notch-card${hasNotch ? ' has-notch' : ''}`}>
        {hasNotch && <svg ref={svg} className="notch-outline" aria-hidden="true">
          <defs>
            <radialGradient ref={glow} id={glowId} gradientUnits="userSpaceOnUse" cx="-500" cy="-500" r="280">
              <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
              <stop offset="0.7" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path ref={outline} fill="none" />
          <path ref={ring} className="notch-ring" fill="none" stroke={`url(#${glowId})`} />
        </svg>}
        {children}
      </div>
      {shadow && <span className="bento-shadow" aria-hidden="true" />}
      {/* the hover radar ring along the notched outline: a 1px line at the
          ring's offset (the wide stroke, less the narrower one and the
          card itself, masked out) — see .notch-radar */}
      {hasNotch && <svg ref={radar} className="notch-radar" width="0" height="0" aria-hidden="true">
        <defs>
          <mask id={radarMaskId} maskUnits="userSpaceOnUse" x="-40" y="-40">
            <rect x="-40" y="-40" fill="#fff" />
            <path className="notch-radar-inner" fill="#000" stroke="#000" />
          </mask>
        </defs>
        <path className="notch-radar-ring" fill="none" stroke="#fff" mask={`url(#${radarMaskId})`} />
      </svg>}
      {badge && (
        <div className="about-notch-badge rise-soft" data-rise-with={`.${area} > .about-notch-card`} data-rise-lock="">{badge}</div>
      )}
      {/* rises with its card (same trigger, same squash), as one piece */}
      {hasNotch && <div ref={tags} className={`about-proof about-notch-tags${rise ? ' rise-soft' : ''}`} data-rise-with={`.${area} > .has-notch`} data-rise-lock="">{notch}</div>}
    </div>
  );
}
