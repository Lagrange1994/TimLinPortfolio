import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { render } from '@testing-library/react';
import PrincipleArt from '../src/components/PrincipleArt';

const css = readFileSync(resolve(__dirname, '../src/styles/principle-art.css'), 'utf8').replace(/\r\n/g, '\n');

describe('design-principle pictures', () => {
  it('one drawing per principle, hidden from AT', () => {
    const seen = ([1, 2, 3] as const).map(n => {
      const { container } = render(createElement(PrincipleArt, { n, active: true }));
      const stage = container.querySelector('.principle-stage.pa-stage')!;
      expect(stage.getAttribute('aria-hidden')).toBe('true');
      return stage.querySelector('svg')!.getAttribute('data-pc');
    });
    expect(seen).toEqual(['principle-context', 'principle-subtract', 'principle-rules']);
  });

  it("fill a stage of the drawing's own proportions, on the card's bottom", () => {
    expect(css).toMatch(/\.principle-stage\.pa-stage \{[^}]*margin-top: auto;[^}]*aspect-ratio: 582 \/ 296;[^}]*padding: 0;/);
    // phones stretch the stage: the drawing stays whole, its ground runs on
    const { container } = render(createElement(PrincipleArt, { n: 3, active: true }));
    const svg = container.querySelector('svg')!;
    expect(svg.classList.contains('pc--bleed')).toBe(true);
    expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    expect(svg.querySelector('rect')!.getAttribute('height')).toBe('1000');
    expect(css).toMatch(/\.pa-stage > \.pc \{\s*position: absolute;\s*inset: 0;/);
  });
});
