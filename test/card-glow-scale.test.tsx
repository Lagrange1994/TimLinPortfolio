import { readFileSync } from 'fs';
import { resolve } from 'path';
import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useCardGlow } from '../src/utils/useCardGlow';

function Wall() {
  useCardGlow('wall');
  return <div id="wall"><div className="card-spotlight sc-card" data-testid="c" /></div>;
}

// a card 400px wide, drawn `shown` px wide, at (100, 50)
function hover(shown: number, layout: number) {
  const card = render(<Wall />).getByTestId('c');
  Object.defineProperty(card, 'offsetWidth', { value: layout });
  card.getBoundingClientRect = () => ({ left: 100, top: 50, width: shown }) as DOMRect;
  fireEvent.mouseMove(card, { clientX: 260, clientY: 130 });
  return card.style;
}

describe('useCardGlow', () => {
  afterEach(() => { cleanup(); document.documentElement.removeAttribute('data-theme'); });

  // regression: on the scaled Overview wall the light trailed the cursor
  it('puts the light under the cursor on a scaled card', () => {
    const s = hover(320, 400);
    expect([s.getPropertyValue('--mouse-x'), s.getPropertyValue('--mouse-y')]).toEqual(['200px', '100px']);
    expect(s.getPropertyValue('--sc-x')).toBe('200px');
  });

  it('leaves an unscaled or unmeasured card as it is', () => {
    expect(hover(400, 400).getPropertyValue('--mouse-x')).toBe('160px');
    cleanup();
    expect(hover(400, 0).getPropertyValue('--mouse-x')).toBe('160px');
  });

  it('Overview: a small violet pool instead of the card-wide fill', () => {
    const css = readFileSync(resolve(__dirname, '../src/styles/overview-wall.css'), 'utf8');
    expect(css).toMatch(/#overview \.card-spotlight::before \{\s*background: radial-gradient\(220px circle at var\(--mouse-x\) var\(--mouse-y\)/);
    expect(css).toContain('#overview .sc-card > .sc-overlay { display: none; }');
  });
});
