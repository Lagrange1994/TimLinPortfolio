import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// My Skills and For You share .skills-panels. Below 1024px its implicit auto
// column grew to the widest content (a marquee track, a wide card's art) and
// pushed every card past the screen edge; on phones the one-column flex kept
// the grid's align-items: start, so cards came out at uneven widths and the
// marquee tile grew to its whole track.
const css = readFileSync(resolve(__dirname, '../src/styles/portfolio.css'), 'utf8');

describe('skills panels stay inside the screen', () => {
  it('locks the shared panel cell to the container width', () => {
    expect(css).toMatch(/\.skills-panels \{\s*display: grid;\s*grid-template-columns: minmax\(0, 1fr\);\s*\}/);
    expect(css).toMatch(/\.skills-panels > \.skills-panel \{\s*min-width: 0;/);
  });

  it('stretches every phone card to the column', () => {
    const phone = css.match(/@media \(max-width: 640px\) \{\s*\.skills-showcase \{ margin-top: 72px; \}[\s\S]*?\n {4}\}/)![0];
    expect(phone).toContain('.skills-cards { display: flex; flex-direction: column; align-items: stretch; }');
    expect(phone).toMatch(/\.skill-card,\s*\.skills-tag-tile \{ order: var\(--order, 0\); min-width: 0; \}/);
  });
});
