import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

vi.hoisted(() => {
  window.matchMedia ??= ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

import { rimPx } from '../src/components/SkillsSection';

const read = (p: string) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');

// Desktop: Design Process and How I Use AI have no outer container (fill, dot
// grid, outline, notch); the cards sit straight on the section.
describe('desktop — no outer container', () => {
  const css = read('src/styles/portfolio.css');
  const tsx = read('src/components/SkillsSection.tsx');

  it('draws neither container', () => {
    expect(css).not.toMatch(/\[data-notch\]|\[data-av-notch\]|--pn-clip|--av-clip|\.stage-outline|\.stage-inset|--stage-dot/);
    expect(tsx).not.toMatch(/pn-outline|av-outline|StageInset|leftBayPath/);
    expect(css).not.toContain('.section-band:has(');
  });

  it('lines the cards up with the section, the ‹ › row in the free corner', () => {
    const block = css.slice(css.indexOf('/* ── Design Process, desktop: no container'));
    expect(block).toMatch(/@media \(min-width: 1025px\) \{[\s\S]*?\.process-column-grid--inhouse \{ padding: 16px 0 0; \}/);
    expect(block).toContain('.process-scroll-wrap--process .process-swipe-nav { right: 0; bottom: 0; }');
  });

  it('hides the cards out of view, except while dragging', () => {
    expect(css).toMatch(/\.process-scroll-wrap--process \{\s*overflow: visible;\s*clip-path: inset\(-48px -24px\);/);
    expect(css).toMatch(/\.process-column-grid--inhouse:not\(\.is-dragging\) \.process-swipe-slot\.is-out \{\s*opacity: 0;/);
    expect(tsx).toContain("className={`process-swipe-slot${slot < 0 || slot >= visible ? ' is-out' : ''}`}");
  });
});

describe('notched cards', () => {
  it('notched cards keep their glass fill and tone outline (opaque fill + no stroke tried, reverted)', () => {
    const css = read('src/styles/portfolio.css');
    expect(css).not.toMatch(/\.about-notch > \.has-notch \{\s*--notch-stroke: transparent;/);
    // NotchCard strokes the outline with --notch-stroke when it's set
    expect(read('src/components/NotchCard.tsx')).toContain("cs.getPropertyValue('--notch-stroke').trim() || cs.borderTopColor");
  });

  it('notch actions keep their own soft buttons in both themes (solid ones tried, reverted)', () => {
    const css = read('src/styles/portfolio.css');
    expect(css).not.toContain('background: #EEF0F7;');
    expect(css).not.toContain('background: #15131F;');
  });
});

describe('How I Use AI — phones keep the solid stage', () => {
  it('fills and borders the compact frame', () => {
    const css = read('src/styles/portfolio.css');
    expect(css).toContain('.ai-viewer.is-bare.is-stage { padding: 16px; background: #1A1825; border: 1px solid rgba(255, 255, 255, 0.4); }');
  });
});

describe('Design Process — the cards’ rim', () => {
  it('dark theme: a 1.5px .4 white border on the cards and badges', () => {
    const css = read('src/styles/portfolio.css');
    expect(css).toMatch(/\.process-scroll-wrap--process :is\(\.process-card, \.process-step-badge\) \{\s*border-width: var\(--rim, 1\.5px\) !important;\s*border-color: rgba\(255, 255, 255, 0\.4\) !important;/);
    // the hover cursor ring lies exactly on that rim
    expect(css).toMatch(/\.process-card > \.sc-ring \{\s*inset: calc\(-1 \* var\(--rim, 1\.5px\)\);\s*padding: var\(--rim, 1\.5px\);/);
    expect(read('src/components/SkillsSection.tsx')).toContain("w.style.setProperty('--rim', `${rimPx()}px`);");
  });

  it('rimPx snaps down to whole device pixels', () => {
    expect(rimPx(1)).toBe(1);              // 1.5 → 1 device px
    expect(rimPx(1.5)).toBeCloseTo(4 / 3); // 2.25 → 2 device px
    expect(rimPx(2)).toBe(1.5);            // 3 device px
  });
});

describe('notched cards — the hover radar ring', () => {
  it('is drawn outside the clip, along the outline', () => {
    const tsx = read('src/components/NotchCard.tsx');
    expect(tsx).toContain('className="notch-radar"');
    expect(tsx).toContain("rd.querySelectorAll('path').forEach(p => p.setAttribute('d', d));");
    const css = read('src/styles/portfolio.css');
    // the same 0 → 12px spread as card-radar: a 1px line, 2×(offset+1) less 2×offset
    expect(css).toMatch(/@keyframes notch-radar-ring \{\s*from \{ stroke-width: 2px; stroke-opacity: var\(--radar-alpha\); \}\s*to\s+\{ stroke-width: 26px; stroke-opacity: 0; \}/);
    expect(css).toMatch(/@keyframes notch-radar-inner \{\s*from \{ stroke-width: 0px; \}\s*to\s+\{ stroke-width: 24px; \}/);
    expect(css).toContain('.about-notch:hover > .notch-radar .notch-radar-ring { animation: notch-radar-ring 3s ease-out infinite; }');
  });
});

describe('Design Process — glass rim at the snapped width', () => {
  it('paints a top-lit gradient into the transparent border box, the fill kept to the padding box', () => {
    const css = read('src/styles/portfolio.css');
    expect(css).toMatch(/\.process-scroll-wrap--process \.process-card \{\s*border-color: transparent !important;\s*background:\s*linear-gradient\(#0d0a1c, #0d0a1c\) padding-box,\s*linear-gradient\(165deg,\s*rgba\(255, 255, 255, 0\.55\) 0%,[\s\S]*?\) border-box !important;/);
  });
});

describe('Design Process — everything on the top edge lies on the thicker rim', () => {
  it('moves the glass highlight onto the rim and re-centres the STEP badge on it', () => {
    const css = read('src/styles/portfolio.css');
    expect(css).toMatch(/\.process-card > \.card-glass-highlight \{\s*top: calc\(-1 \* var\(--rim, 1\.5px\)\);\s*height: var\(--rim, 1\.5px\);/);
    expect(css).toContain('.process-scroll-wrap--process .process-step-badge { top: -14px; }');
  });
});

describe('notched cards — the radar svg takes no room', () => {
  it('stays 0×0 (overflow visible), so it can never hold the card at a stale height', () => {
    const tsx = read('src/components/NotchCard.tsx');
    expect(tsx).toContain('className="notch-radar" width="0" height="0"');
    expect(tsx).not.toMatch(/rd\.setAttribute\('(width|height)'/);
  });
});

describe('About — the availability card spaces its rows like the intro cards', () => {
  it('has no row-gap / top-margin of its own', () => {
    expect(read('src/styles/portfolio.css')).not.toContain('.about-cta-card .about-cta-points { row-gap: 12px; margin-top: 16px; }');
  });
});

describe('tablet / phone fixes', () => {
  it('lets the two intro cards size to their own content', () => {
    expect(read('src/styles/portfolio.css')).toMatch(/@media \(max-width: 1024px\) \{\s*\.bento-area-intro1,\s*\.bento-area-intro2 \{ align-self: start; \}/);
  });
  it('keeps the How I Use AI front panel inside the solid stage', () => {
    const css = read('src/styles/portfolio.css');
    expect(css).toContain('.ai-viewer.is-bare.is-stage .ai-swipe { margin-inline: -16px; padding-inline: 16px; }');
    expect(css).toContain('.ai-viewer.is-bare.is-stage .aas-front { left: -8px; bottom: -8px; }');
  });
});

describe('tablet (768–1024px)', () => {
  it('Design Process keeps the carousel, its controls on a row under the cards', () => {
    const css = read('src/styles/portfolio.css');
    expect(css).not.toContain('grid-template-columns: repeat(3, 1fr) !important;');
    expect(css).toContain('.process-scroll-wrap--process { padding-bottom: 64px; }');
    expect(css).toContain('.process-scroll-wrap--process .process-swipe-nav { right: 12px; bottom: 12px; }');
  });
  it('Tech Stack pages one card at a time under its tabs, as on phones', () => {
    const tsx = read('src/components/SkillsSection.tsx');
    expect(tsx).toContain('const visible = single ? 1 : processVisibleCount(isMobile);');
    expect(read('src/styles/portfolio.css')).toMatch(/\.process-scroll-wrap--tech \.process-column-grid--inhouse \.process-swipe-slot \{\s*flex: 0 0 100%;/);
  });
  it('Figma MCP shows the desktop mockup scaled down, panels included', () => {
    const tsx = read('src/components/FigmaMcpShowcase.tsx');
    expect(tsx).toContain('const MCP_TABLET_DESIGN_WIDTH = 1344;');
    expect(tsx).toContain("window.matchMedia?.(MCP_TABLET_MQ).matches ? MCP_TABLET_DESIGN_WIDTH : MCP_DESIGN_WIDTH");
    const css = read('src/styles/portfolio.css');
    expect(css).toMatch(/@media \(max-width: 767px\) \{\s*\.mcp-card \.mcp-pages-sidebar,/);
  });
});

describe('tablet — Figma MCP heading pins lower', () => {
  it('centres the pinned heading + mockup group below the navbar', () => {
    expect(read('src/styles/portfolio.css')).toMatch(/@media \(max-width: 1024px\) \{\s*\.mcp-scroll \.mcp-bleed \{\s*height: 100svh;\s*overflow: clip;\s*justify-content: safe center;\s*padding-bottom: max\(96px, 12svh\);/);
  });
});

describe('tablet — Figma MCP stays centred through the opening zoom', () => {
  it('lifts the heading and the grid by half the extra height, in lockstep with the scale', () => {
    const css = read('src/styles/portfolio.css');
    expect(css).toContain('.mcp-scroll .mcp-zoom { animation-name: mcp-zoom-out-centred; }');
    expect(css).toContain('@keyframes mcp-zoom-out-centred { from { translate: 25.6% calc(-0.5 * var(--mcp-zh, 0px)); scale: 2; } }');
    expect(css).toContain('@keyframes mcp-head-centred { from { translate: 0 calc(-0.5 * var(--mcp-zh, 0px)); } }');
    // the mockup's layout height: getBoundingClientRect caught its rise squash
    expect(read('src/components/FigmaMcpShowcase.tsx')).toContain("bleedRef.current?.style.setProperty('--mcp-zh', `${wrap.offsetHeight}px`);");
  });
});

describe('principle stages — neumorphic inset (light theme)', () => {
  it('press in with the same inset pair as the notched containers', () => {
    expect(read('src/styles/portfolio.css')).toMatch(/:root\[data-theme="light"\] \.principle-stage \{[\s\S]*?box-shadow:\s*inset 6px 6px 12px var\(--neu-shadow-dark\),\s*inset -6px -6px 12px var\(--neu-shadow-light\);/);
  });
});
