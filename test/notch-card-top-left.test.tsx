import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import NotchCard from '../src/components/NotchCard';

// jsdom has no layout: every box reports the same size
const sized = () => [
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(300),
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200),
];

// the outline's first point: the top-left corner (jsdom gives the card no
// radius, so it is a plain vertex)
const start = (wrap: HTMLElement) => wrap.style.getPropertyValue('--notch-clip').match(/M (-?[\d.]+) (-?[\d.]+)/)!.slice(1).map(Number);

describe('NotchCard topLeft', () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('cuts a second notch out of the top-left and exposes its depth', () => {
    sized();
    const { container } = render(
      <NotchCard area="t-area" className="bento-card" side="right" notch={<button>go</button>} topLeft={{ w: 120, h: 40 }}>x</NotchCard>,
    );
    const wrap = container.querySelector<HTMLElement>('.t-area')!;
    expect(wrap.style.getPropertyValue('--tl-h')).toBe('40px');
    expect(start(wrap)).toEqual([0, 40]);
  });

  it('without it: the plain bottom notch, no depth', () => {
    sized();
    const { container } = render(
      <NotchCard area="t-area" className="bento-card" side="right" notch={<button>go</button>}>x</NotchCard>,
    );
    const wrap = container.querySelector<HTMLElement>('.t-area')!;
    expect(wrap.style.getPropertyValue('--tl-h')).toBe('0px');
    expect(start(wrap)).toEqual([0, 0]);
  });
});
