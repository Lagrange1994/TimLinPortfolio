import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CARD_RADIUS } from '../src/utils/notchTokens';

const css = readFileSync(resolve(__dirname, '../src/styles/portfolio.css'), 'utf8').replace(/\r\n/g, '\n');

// The shadow wrappers were 20px / 22px round around 48px squircle photos, so
// the light theme's shadow showed as a second edge outside every corner.
describe('portfolio cards: the shadow wrapper cuts the same corner as its card', () => {
  const block = css.match(/@supports \(corner-shape: squircle\) \{\s*@media \(min-width: 768px\) \{\s*\.project-card-shadow,[\s\S]*?\n {4}\}\n/)?.[0] ?? '';

  it.each([
    ['project-card-shadow', 'squircle'],
    ['grid-card-shadow', 'superellipse(2.32)'],
  ])('.%s: the card radius with %s, its hover shadow too', (cls, shape) => {
    expect(block).toContain(`.${cls},\n        .${cls}::after {\n          border-radius: ${CARD_RADIUS}px;\n          corner-shape: ${shape};`);
  });

  it('phones keep the plain radii', () => {
    expect(css).toMatch(/\n {4}\.project-card-shadow \{[^}]*border-radius: 20px;/);
    expect(css).toMatch(/\n {4}\.grid-card-shadow \{[^}]*border-radius: 22px;/);
  });
});
