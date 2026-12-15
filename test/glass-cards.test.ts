import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../src/styles/glass-cards.css'), 'utf8');
const app = readFileSync(resolve(__dirname, '../src/App.tsx'), 'utf8');

const FAMILIES = ['.bento-card', '.process-card', '.tech-item', '.mcp-card', '.contact-card', '.cta-strip', '.skill-card', '.project-card'];

describe('glass cards', () => {
  it('uses the glassmorphism recipe: white fill 10% or less, 20-30px blur, a 1.5px edge', () => {
    const fill = css.match(/--glass-card-fill:\s*rgba\(255, 255, 255, ([\d.]+)\)/);
    const blur = css.match(/--glass-card-blur:\s*blur\((\d+)px\)/);
    expect(fill && Number(fill[1])).toBeLessThanOrEqual(0.15);
    expect(blur && Number(blur[1])).toBeGreaterThanOrEqual(20);
    expect(blur && Number(blur[1])).toBeLessThanOrEqual(30);
    expect(css).toMatch(/--glass-card-edge-w:\s*1\.5px/);
  });

  it('every card keeps its own edge colour, at rest and on hover', () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
    // no shared edge colour over the cards' own
    expect(rules).not.toMatch(/border-color:/);
    expect(rules).not.toContain('--glass-card-edge:');
    expect(rules).not.toContain('--glass-card-edge-hov');
    // and no family turns purple (or brighter) on hover
    const base = readFileSync(resolve(__dirname, '../src/styles/portfolio.css'), 'utf8').replace(/\r/g, '');
    for (const sel of ['.process-card:hover', '.tech-item:hover', '.project-card:hover', '.contact-card:hover', '.cta-strip:hover', '.bento-card.about-cta-card:hover']) {
      const at = base.indexOf(`\n    ${sel} {`);
      if (at < 0) continue;
      expect(base.slice(at, base.indexOf('}', at)), sel).not.toMatch(/border-color/);
    }
    // the AI pills: their own --border, unchanged on hover
    expect(css).toMatch(/\.ai-pill-bg,\s*:root:not\(\[data-theme="light"\]\) \.ai-pill:not\(\.is-open\):hover \.ai-pill-bg \{\s*box-shadow: inset 0 0 0 var\(--glass-card-edge-w\) var\(--border\);/);
  });

  it('puts coloured blobs behind the glass', () => {
    expect(css).toMatch(/#bg-scene::before\s*\{[^}]*radial-gradient/);
  });

  it('keeps the footer a plain full-width band in the page colour', () => {
    expect(css).toMatch(/\)\) footer \{[^}]*background-color: var\(--bg\);[^}]*box-shadow: 0 0 0 100vmax var\(--bg\);[^}]*clip-path: inset\(0 -100vmax\);/);
  });

  it('every card family: the same edge width', () => {
    const rest = css.match(/:is\(([^)]*)\) \{\s*border-width: var\(--glass-card-edge-w\) !important;/);
    for (const f of FAMILIES.filter(f => f !== '.skill-card')) expect(rest?.[1], f).toContain(f);
    // the solid purple skill cards get no edge
    expect(rest?.[1]).not.toContain('.skill-card');
    // Design Process keeps its own gradient rim on hover (not flattened to one colour)
    expect(css).not.toMatch(/\.process-card:hover \{\s*background:/);
  });

  it('the cursor ring lies on the edge itself: border-box clip, pulled out by the edge width', () => {
    expect(css).toMatch(/\.sc-card \{\s*overflow: clip;\s*overflow-clip-margin: border-box;\s*\}/);
    expect(css).toMatch(/\.sc-card::after \{\s*inset: calc\(-1 \* var\(--glass-card-edge-w\)\);\s*border-radius: var\(--card-r\);\s*\}/);
    expect(css).toMatch(/\.sc-card::after \{\s*border-radius: 20px;\s*corner-shape: round;/);
  });

  it('the hover ring: as wide as the edge, its corner the edge’s inner radius', () => {
    expect(css).toMatch(/\.sc-ring \{\s*padding: var\(--glass-card-edge-w\);/);
    expect(css).toContain('border-radius: max(0px, calc(var(--card-r) - var(--glass-card-edge-w)));');
    expect(css).toContain('border-radius: calc(20px - var(--glass-card-edge-w));');
    // where the ring lies on the rim itself (Design Process), the outer radius
    expect(css).toMatch(/\.process-card > \.sc-ring \{\s*border-radius: var\(--card-r\);/);
  });

  it('one corner for every card from tablet up, counter-scaled in the Overview wall', () => {
    const corner = css.match(/@media \(min-width: 768px\) \{\s*:is\(([^)]*)\) \{\s*border-radius: var\(--card-r\) !important;\s*corner-shape: squircle;/);
    for (const f of FAMILIES) expect(corner?.[1], f).toContain(f);
    expect(css).toContain('--card-r: calc(48px / var(--wall-scale, 1));');
    expect(css).toContain('--glass-card-edge-w: calc(1.5px / var(--wall-scale, 1));');
  });

  it('outside the shared corner/scale rules, only applies in the dark theme', () => {
    const top = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    const rules = top.match(/[^{}]+\{/g) ?? [];
    expect(rules.length).toBeGreaterThan(0);
    for (const sel of rules) {
      // split on top-level commas only, not those inside :is() / :where()
      let depth = 0;
      let part = '';
      const parts: string[] = [];
      for (const ch of sel.replace('{', '')) {
        if (ch === '(') depth++;
        if (ch === ')') depth--;
        if (ch === ',' && depth === 0) { parts.push(part); part = ''; } else part += ch;
      }
      parts.push(part);
      for (const p of parts) expect(p.trim(), p).toMatch(/^(:where\()?:root:not\(\[data-theme="light"\]\)/);
    }
    expect(css).toMatch(/\)\) \.bento-card,/);
  });

  it('loads after portfolio.css so it overrides the base card fill', () => {
    const base = app.indexOf("import './styles/portfolio.css'");
    const glass = app.indexOf("import './styles/glass-cards.css'");
    expect(base).toBeGreaterThan(-1);
    expect(glass).toBeGreaterThan(base);
  });
});
