import { readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, it, expect } from 'vitest';

const read = (f: string) => readFileSync(resolve(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const css = read('src/styles/overview-wall.css');

describe('Overview wall grounds', () => {
  it('loads after glass-cards.css', () => {
    expect(read('src/App.tsx')).toMatch(/glass-cards\.css';\nimport '\.\/styles\/overview-wall\.css';/);
  });

  it('gives every card but the profile one a ground, in both themes', () => {
    expect(css).toContain('#overview :is(.overview-works-card, .overview-flow-card, .overview-design, .bento-stat-big, .about-cta-card) {');
    expect(css).toMatch(/var\(--noise-grain\)[^;]*var\(--wall-shape\)[^;]*linear-gradient\(160deg,\s*rgb\(from var\(--wall-0\)/);
    // the profile card stays as it is
    expect(css).not.toMatch(/\.pc-|overview-profile/);
  });

  it('lets the light behind the wall through, brand hues only', () => {
    // each stop carries its own alpha; deeper into the card, more light
    expect(css).toMatch(/rgb\(from var\(--wall-0\) r g b \/ var\(--wall-a0\)\)/);
    for (const [, a0, a1, a2] of css.matchAll(/--wall-a0: ([.\d]+); --wall-a1: ([.\d]+); --wall-a2: ([.\d]+);/g)) {
      expect(+a0).toBeLessThan(1);
      expect(+a1).toBeLessThan(+a0);
      expect(+a2).toBeLessThan(+a1);
    }
    // the pools sit under the cards, inside the grid's own stacking context
    expect(css).toContain('#overview .overview-grid { isolation: isolate; }');
    expect(css).toMatch(/\.overview-grid::before \{[^}]*z-index: -1;[^}]*pointer-events: none;/);
  });

  it("leaves the cards' borders to the site's own rules", () => {
    expect(css).not.toMatch(/(^|[\s;{])(border(-(color|width|style|image))?|box-shadow|outline|overflow(-clip-margin)?|--notch-stroke(-w)?):/);
    expect(read('src/components/OverviewSection.tsx')).not.toContain('glass-rim');
  });
});
