import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { navShouldCompact, NAV_COMPACT_AT, flushSectionTops, flushAtTop } from '../src/utils/navCompact';
import { PROJECTS } from '../src/data/projects';

const scrollTo = vi.hoisted(() => vi.fn());
vi.mock('../src/utils/navHeader', () => ({ scrollToSectionAligned: scrollTo }));

import OverviewSection, {
  wallScale, flowRows, WALL_MIN_W, WALL_H, DESIGN_STEPS, TOOLS, WORK_COLUMNS, FLOW_STEPS, MOSAIC_COPIES, TOOL_COPIES,
} from '../src/components/OverviewSection';
import { LangProvider } from '../src/context/LangContext';
import { translations } from '../src/i18n/translations';

// ScrollTrigger registers on import and needs matchMedia, which jsdom lacks
vi.hoisted(() => {
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} })) as never;
});

const root = resolve(__dirname, '..');

function stubMatchMedia(desktop: boolean) {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('min-width: 1025px') ? desktop : false,
    media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

describe('navbar compact state', () => {
  it('stays full at the top of the page', () => {
    expect(navShouldCompact(0, [])).toBe(false);
    expect(navShouldCompact(NAV_COMPACT_AT, [])).toBe(false);
  });

  it('compacts once scrolled, unless a framed section sits flush at the top', () => {
    expect(navShouldCompact(500, [])).toBe(true);
    expect(navShouldCompact(1080, [0])).toBe(false);
    expect(navShouldCompact(1080, [-30])).toBe(false);
    expect(navShouldCompact(1080, [-300])).toBe(true);
    expect(navShouldCompact(1080, [600, 2])).toBe(false);
  });

  it('flushAtTop: a framed section within the compact threshold of the top', () => {
    expect(flushAtTop([])).toBe(false);
    expect(flushAtTop([NAV_COMPACT_AT])).toBe(true);
    expect(flushAtTop([NAV_COMPACT_AT + 1])).toBe(false);
    // BackToTop hides then, since the wall's notch buttons sit where it floats
    expect(readFileSync(resolve(root, 'src/components/BackToTop.tsx'), 'utf8')).toContain("window.scrollY > 400 && !flushAtTop(flushSectionTops())");
  });

  it('reads flush sections only where the frame exists (desktop)', () => {
    document.body.innerHTML = '<section data-nav-flush=""></section>';
    stubMatchMedia(false);
    expect(flushSectionTops()).toEqual([]);
    stubMatchMedia(true);
    expect(flushSectionTops()).toEqual([0]);
    document.body.innerHTML = '';
  });
});

describe('OverviewSection', () => {
  beforeAll(() => stubMatchMedia(true));
  afterEach(() => { cleanup(); scrollTo.mockClear(); });

  const mount = () => render(<LangProvider><OverviewSection /></LangProvider>);

  it('renders the wall as its own section, with no frame or ask strip', () => {
    const { container } = mount();
    const section = container.querySelector('section#overview')!;
    expect(section.hasAttribute('data-nav-flush')).toBe(false);
    expect(section.querySelector('.hero-ask, .overview-frame, svg.overview-frame-glow')).toBeNull();
    expect(section.querySelector(':scope > .overview-fit > #overview-grid')).not.toBeNull();
    // the moved About cards
    for (const sel of ['#profile-card-wrap', '.bento-area-years', '.bento-area-projects', '.bento-area-domains', '.bento-area-workflow', '.bento-area-cta'])
      expect(section.querySelector(sel), sel).not.toBeNull();
  });

  it('the works are one card: every cover in three rolling columns, the "all work" button on it', () => {
    const { container } = mount();
    const works = container.querySelector('.overview-area-works')!;
    const cols = [...works.querySelectorAll('.overview-mosaic-col')];
    expect(cols).toHaveLength(3);
    // up, down, up
    expect(cols.map(c => c.className.match(/--(up|down)/)![1])).toEqual(['up', 'down', 'up']);
    // every work once per copy, each column's list repeated (the loop's seam)
    expect(WORK_COLUMNS.flat().map(p => p.id).sort()).toEqual(PROJECTS.map(p => p.id).sort());
    cols.forEach((c, i) => {
      const srcs = [...c.querySelectorAll('img')].map(img => img.getAttribute('src'));
      const one = WORK_COLUMNS[i].map(p => p.img);
      expect(srcs).toEqual(Array.from({ length: MOSAIC_COPIES }, () => one).flat());
    });
    // the moving covers are decoration; the card's button is the way in
    expect(works.querySelector('.overview-mosaic')!.getAttribute('aria-hidden')).toBe('true');
    expect(works.querySelector('.overview-works-title')!.textContent).toBe('Works');
    expect(works.querySelector('.overview-works-card .overview-card-btn')!.textContent).toContain(translations.zh.overview_more);
  });

  it('each card button scrolls to its section', () => {
    const { container, getByText } = mount();
    const zh = translations.zh;
    for (const [card, id, name] of [['.overview-works-card', 'portfolio', 'Works'], ['.overview-design', 'process', 'How I Design'], ['.overview-flow-card', 'my-skills', 'AI-Powered Workflow']] as const) {
      const btn = container.querySelector(`${card} > .overview-card-btn`)!;
      // one title for all three; the card's name tells them apart for AT
      expect(btn.textContent).toBe(`${zh.overview_more} →`);
      expect(btn.getAttribute('aria-label')).toBe(`${zh.overview_more}: ${name}`);
      fireEvent.click(btn);
      expect(scrollTo).toHaveBeenLastCalledWith(id);
    }
    fireEvent.click(getByText(zh.about_cta_button, { exact: false }).closest('button')!);
    expect(scrollTo).toHaveBeenLastCalledWith('contact');
  });

  it('How I Design: the Freelance steps, by the names My Design Process gives them', () => {
    expect(DESIGN_STEPS).toEqual(['Intake', 'AI Brief', 'Triage', 'Discovery', 'Proposal', 'Delivery']);
    const zh = translations.zh as Record<string, string>;
    expect(DESIGN_STEPS.map((_, i) => zh[`fl_name_0${i + 1}`])).toEqual([...DESIGN_STEPS]);
  });

  it('every image the wall uses is a real file', () => {
    for (const s of DESIGN_STEPS) expect(existsSync(resolve(root, `public/img/process/${s}_l_w.webp`))).toBe(true);
    for (const t of TOOLS.filter(t => t.img.startsWith('./'))) expect(existsSync(resolve(root, 'public', t.img.slice(2))), t.img).toBe(true);
    for (const p of PROJECTS) expect(existsSync(resolve(root, 'public', p.img.slice(2))), p.img).toBe(true);
  });

  it('Tools is one marquee over the works: each tool with its name, the copies hidden', () => {
    const { container } = mount();
    const bar = container.querySelector('.overview-area-works > .overview-toolbar')!;
    expect(bar.getAttribute('role')).toBe('group');
    expect(bar.getAttribute('aria-label')).toBe('Tools');
    const tools = [...bar.querySelectorAll('ul.overview-tool-track > li.overview-tool')];
    const n = TOOLS.length;
    expect(tools).toHaveLength(n * TOOL_COPIES);
    const all = Array.from({ length: TOOL_COPIES }, () => TOOLS).flat();
    expect(tools.map(t => t.textContent)).toEqual(all.map(t => t.name));
    expect(tools.map(t => t.querySelector('img')!.getAttribute('src'))).toEqual(all.map(t => t.img));
    expect(tools.slice(0, n).every(t => !t.hasAttribute('aria-hidden'))).toBe(true);
    expect(tools.slice(n).every(t => t.getAttribute('aria-hidden') === 'true')).toBe(true);
    // the name is the label: the icon stays silent
    expect(tools.every(t => t.querySelector('img')!.getAttribute('alt') === '')).toBe(true);
    // CSS: slid by one copy, each tool its own trailing margin (no gap), so the loop has no seam
    const css = readFileSync(resolve(root, 'src/styles/portfolio.css'), 'utf8').replace(/\r\n/g, '\n');
    expect(css).toMatch(/\.overview-tool-track \{[^}]*width: max-content;[^}]*animation: overview-tools-marquee 24s linear infinite;/);
    expect(css).toContain(`to { translate: -${100 / TOOL_COPIES}% 0; }`);
    expect(css).toMatch(/\.overview-tool \{[^}]*margin-right: 28px;/);
    expect(css).toMatch(/\.overview-toolbar \{[^}]*overflow: hidden;/);
    // no taller than the card's button
    expect(css).toMatch(/\.overview-toolbar \{[^}]*height: 44px;/);
    expect(css).toMatch(/\.overview-card-btn \{[^}]*height: 44px;/);
  });

  it('AI workflow: a picker rolling through the steps, the list for AT', () => {
    const { container } = mount();
    const card = container.querySelector('.bento-area-workflow')!;
    expect([...card.querySelectorAll('ol.overview-sr li')].map(l => l.textContent)).toEqual([...FLOW_STEPS]);
    const panel = card.querySelector('.overview-flow-panel')!;
    expect(panel.getAttribute('aria-hidden')).toBe('true');
    expect([...panel.querySelectorAll('.overview-flow-row')].map(r => r.textContent)).toEqual(
      ['LINE / Email04', 'Make01', 'Claude02', 'Sheets03', 'LINE / Email04', 'Make01', 'Claude02']);
    // each dot lights for its step's quarter of the 8s loop
    expect([...panel.querySelectorAll<HTMLElement>('.overview-flow-dot')].map(d => d.style.animationDelay)).toEqual(['0s', '-6s', '-4s', '-2s']);
  });
});

describe('flowRows', () => {
  it('the last step above the first, the first two again at the foot', () => {
    expect(flowRows(['a', 'b', 'c', 'd'])).toEqual(['d', 'a', 'b', 'c', 'd', 'a', 'b']);
  });

  it('CSS: the roll ends one full list down, where it started', () => {
    const css = readFileSync(resolve(root, 'src/styles/portfolio.css'), 'utf8').replace(/\r\n/g, '\n');
    const kf = css.match(/@keyframes overview-flow-roll \{[\s\S]*?\n {4}\}/)![0];
    expect(kf).toContain(`100% { translate: 0 -${FLOW_STEPS.length * 38}px; }`);
    expect(css).toMatch(/\.overview-flow-row \{\s*height: 38px;/);
    // everything on the wall that leans left leans alike
    expect(css).toMatch(/#overview \{[^}]*--wall-tilt: -8deg;/);
    for (const sel of ['overview-mosaic', 'overview-flow-panel', 'overview-design-stage', 'domain-swap-stage']) {
      expect(css, sel).toMatch(new RegExp(`\\.${sel} \\{[^}]*rotate: var\\(--wall-tilt\\);`));
    }
    expect(css).toMatch(/\.stat-piece \{[^}]*transform: rotate\(var\(--wall-tilt\)\);/);
    expect(css).toContain('0%, 100% { transform: rotate(var(--wall-tilt)) translateY(0); }');
    // the picker grows from its bottom-right corner; the button may overlap it
    expect(css).toMatch(/\.overview-flow-panel \{[^}]*scale: 1\.12;\s*transform-origin: 100% 100%;/);
    // the covers' columns: each slides by one copy
    const one = `translate: 0 calc(-100% / ${MOSAIC_COPIES});`;
    expect(css).toMatch(/@keyframes overview-mosaic-up \{\s*from \{ translate: 0 0; \}/);
    expect(css.split(one)).toHaveLength(3); // up's end and down's start
    // regression: columns of 4 and 5 covers must not stretch to one height
    // (blank tail, wrong slide), and the copies left after a slide must
    // cover the card: 4 covers of 132px each, 728px down the tilted card
    expect(css).toMatch(/\.overview-mosaic \{[^}]*align-items: flex-start;/);
    expect((MOSAIC_COPIES - 1) * Math.min(...WORK_COLUMNS.map(c => c.length)) * 132).toBeGreaterThan(728);
    expect(css).toMatch(/\.overview-mosaic-col img \{[^}]*margin-bottom: 18px;/);
    // phones: the columns start above the card (no gap at the loop's start)
    expect(css).toContain('.overview-mosaic { right: -90px; top: -40px; width: 440px; transform-origin: 50% 665px; }');
    // light theme: the works card is white like its neighbours, and its
    // corner fade follows the same ground
    expect(css).toMatch(/:root\[data-theme="light"\] \.overview-works-card \{\s*--works-ground: var\(--neu-bg\);/);
    expect(css).toMatch(/\.overview-works-card::after \{[^}]*var\(--works-ground\) 45%, rgb\(from var\(--works-ground\) r g b \/ 0\)/);
  });
});

describe('wall scale (desktop)', () => {
  it('1 once the section is at least WALL_MIN_W wide', () => {
    expect(wallScale(WALL_MIN_W)).toBe(1);
    expect(wallScale(1856)).toBe(1);
  });

  it('a narrower section shrinks the whole wall', () => {
    expect(wallScale(1216)).toBeCloseTo(1216 / WALL_MIN_W);
  });

  it('a sane value before layout', () => {
    expect(wallScale(0)).toBe(1);
  });

  it("CSS: the grid keeps the canvas's size and scales with the section width", () => {
    const css = readFileSync(resolve(root, 'src/styles/portfolio.css'), 'utf8').replace(/\r\n/g, '\n');
    expect(css).toMatch(new RegExp(`\\.overview-fit \\{\\s*position: relative;\\s*height: calc\\(${WALL_H}px \\* var\\(--wall-scale, 1\\)\\);`));
    expect(css).toMatch(new RegExp(`left: 0;\\s*top: 0;\\s*width: calc\\(100% \\/ var\\(--wall-scale, 1\\)\\);\\s*height: ${WALL_H}px;\\s*transform: scale\\(var\\(--wall-scale, 1\\)\\);\\s*transform-origin: 0 0;`));
    // the rows add up to the wall's height
    expect(300 + 200 + 224 + 2 * 16).toBe(WALL_H);
    // no hero stage or headline notch left behind
    for (const gone of ['hero-stage', 'hero-clip', 'overview-window', '--panel-clip', '--notch-d', '--title-d', '--lead-max']) expect(css).not.toContain(gone);
    // the toolbar runs past the works card's left side on desktop only
    expect(css).toContain('.overview-toolbar { left: -22px; right: 24px; font-size: calc(11px / var(--wall-scale, 1)); }');
  });
});

describe('wall scale wiring', () => {
  afterEach(cleanup);

  it('sets the scale on the fit box, and no headline measures', () => {
    const { container } = render(<LangProvider><OverviewSection /></LangProvider>);
    const fit = container.querySelector<HTMLElement>('.overview-fit')!;
    expect(fit.style.getPropertyValue('--wall-scale')).toBe('1');
    expect(container.querySelector<HTMLElement>('.overview-headline')!.getAttribute('style')).toBeNull();
  });
});

describe('Overview wiring', () => {
  it('mounts right after the hero, lazily, with Overview in the menu after Home', () => {
    const app = readFileSync(resolve(root, 'src/App.tsx'), 'utf8');
    expect(app.indexOf('<HeroSection />')).toBeLessThan(app.indexOf('<OverviewSection />'));
    expect(app.indexOf('<OverviewSection />')).toBeLessThan(app.indexOf('<AboutSection />'));
    expect(app).toContain('<LazyUnit name="overview">');
    const nav = readFileSync(resolve(root, 'src/components/Navbar.tsx'), 'utf8');
    expect(nav).toMatch(/\{ key: 'home'[^\n]*\n\s*\{ key: 'overview', label: 'Overview', scrollTo: 'overview' \}/);
    expect(readFileSync(resolve(root, 'src/components/SkillsSection.tsx'), 'utf8')).toContain('<section id="process"');
  });
});
