import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import RaisedPiece, { type RaisedPieceId } from '../src/components/RaisedPiece';

// The homepage's icon rule: tags and list rows carry one family (Phosphor,
// filled) in one violet; the AI steps are drawn like the Design Process illustrations (StepIcon);
// only the number cards take raised pieces; Font
// Awesome is left to the brand logos.
const src = (f: string) => readFileSync(resolve(__dirname, '../src', f), 'utf8').replace(/\r\n/g, '\n');
const css = src('styles/portfolio.css');

describe('icon style', () => {
  it('the hero tags are filled Phosphor icons with no colour of their own', () => {
    const tags = src('components/HeroSection.tsx').match(/<span className="tag-capsule".*/g)!;
    expect(tags).toHaveLength(16);
    for (const t of tags) expect(t).toMatch(/<i className="ph-fill ph-[a-z-]+"><\/i>/);
  });

  it('the sorted words use Phosphor, except the brands', () => {
    const icons = [...src('components/SkillsSection.tsx').matchAll(/text: '[^']+', icon: '([^']+)'/g)].map(m => m[1]);
    expect(icons).toHaveLength(12);
    expect(icons.filter(i => !i.startsWith('ph-fill '))).toEqual(['fa-brands fa-figma', 'fa-brands fa-slack', 'fa-brands fa-github']);
  });

  it.each(['.tag-capsule i', '.bento-point-label i', '.policy-pill i', '.skills-tag-list .skill-pill i', '.slink :is(svg, i)', '.crow > i'])('%s takes the shared violet', sel => {
    const at = css.indexOf(`\n    ${sel} {`);
    expect(at).toBeGreaterThan(0);
    expect(css.slice(at, css.indexOf('}', at))).toContain('color: var(--tag-icon);');
  });

  it('the AI step icons keep to one hue, no violet-to-blue gradient or coral', () => {
    const icon = src('components/StepIcon.tsx');
    expect(icon).not.toMatch(/--gp-|--pc-|#[0-9a-f]{6}\b/);
    for (const sel of ['.step-icon', ':root[data-theme="light"] .step-icon']) {
      const at = css.indexOf(`\n    ${sel} {`);
      expect(at).toBeGreaterThan(0);
      for (const v of ['--step-line', '--step-glass', '--step-back']) expect(css.slice(at, css.indexOf('}', at))).toContain(`${v}: #`);
    }
  });

  it('Contact Info uses the flat icons of Follow Me beside it, no circle behind', () => {
    const contact = src('components/ContactSection.tsx');
    for (const icon of ['map-pin', 'envelope-simple', 'device-mobile']) expect(contact).toMatch(new RegExp(`className="crow">\\s*<i className="ph-fill ph-${icon}" aria-hidden="true" />`));
    expect(contact).not.toMatch(/RaisedPiece|icon-circle/);
  });

  it.each<RaisedPieceId>(['years', 'projects'])('draws %s with resolved ids', id => {
    const { container } = render(<RaisedPiece id={id} />);
    const html = container.querySelector(`.raised-piece[data-piece="${id}"]`)!.innerHTML;
    expect(html).not.toMatch(/undefined|NaN|\{u\}/);
    for (const [, ref] of html.matchAll(/url\(#([^)]+)\)/g)) expect(html).toContain(`id="${ref}"`);
  });
});
