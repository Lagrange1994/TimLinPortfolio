import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const tsx = readFileSync(resolve(__dirname, '../src/components/RoleFit.tsx'), 'utf8');
const css = readFileSync(resolve(__dirname, '../src/styles/portfolio.css'), 'utf8').replace(/\r/g, '');

describe('For You typewriter keeps the card height', () => {
  it('stacks the hidden full sentence under the typed part, so the bubble is sized by the full text', () => {
    expect(tsx).toMatch(/<span className="fit-type-bubble">\s*<span className="fit-type-full">\{text\}<i className="fit-caret" \/><\/span>\s*<span className="fit-type-live">\{tick === null \? text : typedFrame\(text, tick\)\}/);
    expect(css).toMatch(/\.fit-type-bubble \{ display: grid; \}/);
    expect(css).toMatch(/\.fit-type-full, \.fit-type-live \{ grid-area: 1 \/ 1; \}/);
    expect(css).toMatch(/\.fit-type-full \{ visibility: hidden; \}/);
  });
});
