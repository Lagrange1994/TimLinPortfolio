import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, cleanup, fireEvent } from '@testing-library/react';
import RoleFit, { DOMAIN_ART, FIT_ROLES, LOOP_STACK, cardGround, findRole, nextRoleIndex } from '../src/components/RoleFit';
import { CUT_PAPER } from '../src/components/cutPaperArt';
import { LangProvider } from '../src/context/LangContext';
import { translations } from '../src/i18n/translations';

const root = resolve(__dirname, '..');
const cjk = /[一-鿿]/;
const css = readFileSync(resolve(root, 'src/styles/portfolio.css'), 'utf8').replace(/\r\n/g, '\n');
const icons = readFileSync(resolve(root, 'src/styles/icon-faces.css'), 'utf8');
const mount = () => render(<LangProvider><RoleFit /></LangProvider>);
// every role's cards are mounted (stacked in one cell); the shown one is is-active
const shown = (el: Element) => el.querySelector('.fit-cards.is-active')!;
const descs = (el: Element) => [...shown(el).querySelectorAll('.fit-card .skill-card-desc')].map(n => n.textContent);

describe('For You: proof by role, a mosaic of four points', () => {
  afterEach(cleanup);

  it('has the heading and tabs on top, then one mosaic that ends in the hand-over tile', () => {
    const { container } = mount();
    const show = container.querySelector('.skills-showcase.fit-showcase')!;
    expect(show.querySelector('.skills-intro .skills-chooser [role=tablist]')).not.toBeNull();
    expect([...shown(show).children].map(c => c.className)).toEqual(['fit-mosaic']);
    expect(shown(show).querySelector('.fit-mosaic')!.lastElementChild!.className).toBe('about-notch notch-right fit-next');
    const cards = [...shown(show).querySelectorAll<HTMLElement>('.fit-mosaic > .fit-card')];
    expect(cards.map(c => c.querySelector('.skill-card-name')!.textContent)).toEqual(FIT_ROLES[0].cards.map(c => c.name));
    expect(cards.map(c => c.style.getPropertyValue('--i'))).toEqual(['0', '1', '2', '3']);
    // two over a wide one; the fourth at the right with the tile under it
    expect(css).toMatch(/\.fit-mosaic > \.fit-card \{ grid-column: span 4;/);
    expect(css).toContain('.fit-mosaic > .fit-card:nth-child(3) { grid-column: 1 / 9; grid-row: 2 / 5; }');
    expect(css).toContain('.fit-mosaic > .fit-card:nth-child(4) { grid-column: 9 / -1; grid-row: 1 / 3; }');
    expect(css).toContain('.fit-mosaic > .fit-next { grid-column: 9 / -1; grid-row: 3; }');
    // low at the left, high at the right: tops step up, and so does the right column's foot
    expect(css).toContain('.fit-mosaic > .fit-card:nth-child(1) { margin-top: calc(var(--step) * 2); }');
    expect(css).toContain('.fit-mosaic > .fit-card:nth-child(2) { margin-top: var(--step); }');
    expect(css).toContain('grid-template-rows: 306px 82px 142px 46px;');
    // phones and tablets have their own rows
    expect(css).toContain('.fit-mosaic { grid-template-rows: 260px 260px 340px; }');
  });

  it('four roles of four cards, each a name, a line and a scene; no icon beside the name', () => {
    expect(FIT_ROLES.map(r => r.id)).toEqual(['recruiter', 'pm', 'engineer', 'client']);
    for (const r of FIT_ROLES) expect(r.cards).toHaveLength(4);
    const { container } = mount();
    const caps = [...container.querySelectorAll('.fit-card > .fit-cap')];
    expect(caps).toHaveLength(16);
    for (const c of caps) expect([...c.children].map(n => n.tagName)).toEqual(['H3', 'P']);
    for (const i of ['ph-arrow-right']) expect(icons).toContain(`.ph-bold.${i}:before`);
  });

  it('shows cut-paper drawings, and the real thing where there is one', () => {
    const { container, getByRole } = mount();
    const papers = () => [...shown(container).querySelectorAll('.fit-card--paper .fit-art > svg.pc')].map(x => x.getAttribute('data-pc'));
    const scenes = () => [...shown(container).querySelectorAll('.fit-card')].map(c => [...c.classList].find(x => x.startsWith('fit-card--'))!.slice(10));
    expect(scenes()).toEqual(['paper', 'paper', 'domains', 'paper']);
    expect(papers()).toEqual(['fit-years', 'fit-shipped', 'fit-english']);
    // Experience: a calendar, one sheet a year; the front one is the glass pane
    expect(CUT_PAPER['fit-years'].html.match(/<g class="pc-/g)!.length).toBeGreaterThanOrEqual(5);
    expect(shown(container).querySelector('.fit-card--domains .fit-art > svg.pc')!.getAttribute('data-pc')).toBe('fit-six');
    for (const lang of ['zh', 'en'] as const) expect(FIT_ROLES[0].cards[0].text[lang]).not.toMatch(/^(年|Years)/);
    // Domains: a street of six buildings, each with its industry, in the page's language
    const domains = [...shown(container).querySelectorAll('.fit-domains > .fit-domain')];
    expect(domains.map(d => d.querySelector('i')!.textContent)).toEqual(translations.zh.about_domain_labels.split('|'));
    expect(domains.map(d => d.querySelector('svg.pc')!.getAttribute('data-pc'))).toEqual([...DOMAIN_ART]);
    expect([...DOMAIN_ART].sort()).toEqual(Object.keys(CUT_PAPER).filter(id => id.startsWith('domain-')).sort());
    fireEvent.click(getByRole('tab', { name: 'PM' }));
    expect(scenes()).toEqual(['paper', 'paper', 'paper', 'paper']);
    expect(papers()).toEqual(['fit-onsite', 'fit-process', 'fit-focus', 'fit-team']);
    fireEvent.click(getByRole('tab', { name: 'Engineer' }));
    expect(scenes()).toEqual(['paper', 'paper', 'loop', 'paper']);
    expect(papers()).toEqual(['fit-handoff', 'fit-frontend', 'fit-3d']);
    // LogoLoop: two rows, each half of a row (two sets) is wider than the card, so no gap shows
    expect([...shown(container).querySelectorAll('.fit-loop-track')].map(t => t.children.length)).toEqual([24, 24]);
    // every item carries its logo, beside the name
    const pills = [...shown(container).querySelectorAll('.fit-loop-track b')];
    expect(pills.every(b => b.firstElementChild?.tagName === 'IMG' && b.querySelector('img')!.getAttribute('alt') === '')).toBe(true);
    expect(pills.slice(0, 6).map(b => b.textContent)).toEqual(LOOP_STACK.map(x => x.name));
    for (const x of LOOP_STACK) expect(x.src.startsWith('https://cdn.simpleicons.org/') || existsSync(resolve(root, 'public', x.src.slice(2))), x.name).toBe(true);
    fireEvent.click(getByRole('tab', { name: 'Client' }));
    expect(scenes()).toEqual(['paper', 'paper', 'paper', 'paper']);
    expect(papers()).toEqual(['fit-quote', 'fit-stages', 'fit-review', 'fit-updates']);
    // every For You drawing is used, once
    const used = FIT_ROLES.flatMap(r => r.cards.flatMap(c => (c.scene.kind === 'paper' ? [c.scene.id] : c.scene.kind === 'domains' ? ['fit-six'] : [])));
    expect([...used].sort()).toEqual(Object.keys(CUT_PAPER).filter(id => id.startsWith('fit-')).sort());
  });

  it('a card is flat paper in its drawing\'s ground colour, words at the top left', () => {
    expect(css).toContain('.fit-art > .pc { position: absolute; inset: auto 0 0 auto; width: var(--art); height: auto; overflow: visible; }');
    expect(css).toContain('.fit-cap { position: absolute; top: 20px; left: 26px;');
    // more specific than .skill-card, whose violet panel comes later in the file
    const day = css.match(/\n {4}\.fit-mosaic > \.fit-card \{([^}]*)\}/g)!.join('');
    const night = css.match(/:root:not\(\[data-theme="light"\]\) \.fit-mosaic > \.fit-card \{([^}]*)\}/)![1];
    expect(day).toContain('background: var(--fit-ground);');
    // words are solid colours in both themes, never see-through; no fake bold on the one-weight display face
    for (const b of [day, night]) for (const v of ['--fit-ink', '--fit-copy']) expect(b).toMatch(new RegExp(`${v}: #[0-9a-f]{6};`));
    expect(css).toContain('.fit-cap .skill-card-desc { color: var(--fit-copy); font-size: 14px; font-weight: 500;');
    expect(css).toMatch(/\.fit-next-text \{ font-synthesis: none;/);
    // every ground but the default has its colour
    for (const g of ['h', 'm', 'v']) expect(css).toMatch(new RegExp(`\\.fit-card\\[data-ground="${g}"\\] \\{ --fit-ground: var\\(--pc-${g}\\);`));
    // flat paper, no border, in either theme
    expect(day).toContain('border: 0;');
    expect(css).not.toContain('--fit-rim');
  });

  it('each card carries its ground, and the second colour cut across it', () => {
    expect(cardGround({ kind: 'loop', items: [] })).toEqual({ ground: 's' });
    expect(cardGround({ kind: 'domains' })).toEqual({ ground: 'g', cut: undefined });
    const { container } = mount();
    const cards = [...container.querySelectorAll<HTMLElement>('.fit-card')];
    expect(cards.map(c => c.dataset.ground).join('')).toBe('vsgg' + 'mgsg' + 'hmsg' + 'gghm');
    const english = cards[3];
    expect(english.style.getPropertyValue('--cut')).toBe('var(--pc-h)');
    expect(english.style.getPropertyValue('--cut-at')).toMatch(/^polygon\(/);
    expect(cards[0].style.getPropertyValue('--cut')).toBe('');
  });

  it('coming back to a tab does not replay its drawings', () => {
    expect(css).toContain('.fit-cards:not(.is-active) :not(.pc *),');
  });

  it('a tab swaps the cards and the line under the tabs; the panel follows it', () => {
    const { container, getByRole } = mount();
    expect(descs(container)).toEqual(FIT_ROLES[0].cards.map(c => c.text.zh));
    fireEvent.click(getByRole('tab', { name: 'Engineer' }));
    expect(descs(container)).toEqual(findRole('engineer').cards.map(c => c.text.zh));
    expect(container.querySelector('.skills-sub-line.is-active')!.textContent).toBe(findRole('engineer').line.zh);
    expect(container.querySelectorAll('.skills-sub-line.is-active')).toHaveLength(1);
    expect(getByRole('tabpanel').getAttribute('aria-labelledby')).toBe('fit-tab-engineer');
    expect(container.querySelectorAll('.faq-tab-indicator')).toHaveLength(1);
    // all four roles stay mounted in one cell, so the area keeps the tallest
    // role's height and the tabs centred on it never move
    const panels = [...container.querySelectorAll<HTMLElement>('.skills-panels.fit-panels > .skills-panel')];
    expect(panels.map(p => p.id)).toEqual(FIT_ROLES.map(r => `fit-panel-${r.id}`));
    expect(panels.filter(p => p.classList.contains('is-active')).map(p => p.id)).toEqual(['fit-panel-engineer']);
    for (const p of panels.filter(p => !p.classList.contains('is-active'))) {
      expect(p.getAttribute('aria-hidden')).toBe('true');
      expect(p.hasAttribute('inert')).toBe(true);
    }
    expect(getByRole('tab', { name: 'Engineer' }).getAttribute('aria-controls')).toBe('fit-panel-engineer');
  });

  it('arrow keys move between tabs and wrap; other keys do nothing', () => {
    expect(nextRoleIndex(0, 'ArrowLeft')).toBe(3);
    expect(nextRoleIndex(3, 'ArrowRight')).toBe(0);
    expect(nextRoleIndex(2, 'Home')).toBe(0);
    expect(nextRoleIndex(0, 'End')).toBe(3);
    expect(nextRoleIndex(1, 'a')).toBe(-1);
    const { getByRole } = mount();
    fireEvent.keyDown(getByRole('tablist'), { key: 'ArrowLeft' });
    expect(getByRole('tab', { name: 'Client' }).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(getByRole('tab', { name: 'Client' }));
    fireEvent.keyDown(getByRole('tablist'), { key: 'x' });
    expect(getByRole('tab', { name: 'Client' }).getAttribute('aria-selected')).toBe('true');
  });

  it('an unknown role falls back to the first', () => {
    expect(findRole('nobody')).toBe(FIT_ROLES[0]);
    expect(findRole('client').label).toBe('Client');
  });

  it('the last tile hands over to Contact', () => {
    const { container } = mount();
    const next = shown(container).querySelector<HTMLElement>('.fit-next')!;
    // its button sits in the bottom-right notch, in the look of Overview's
    const btn = next.querySelector<HTMLAnchorElement>('.about-notch-tags > a.btn-grad.about-cta-btn')!;
    expect(btn.getAttribute('href')).toBe('#contact');
    expect(css).toContain('.fit-next-btn::after { content: ""; position: absolute; inset: 0; }');
    // it comes in with the mosaic, so nothing in it rises by itself
    expect(next.querySelector('.rise-soft, .rise-card')).toBeNull();
    expect(next.querySelector('.skills-tag-tile-label')!.textContent).toBe('Next step');
    expect(next.textContent).toContain(translations.zh.fit_next_cta);
    // the logo's gradient, with its vivid middle stop (no grey in between)
    expect(css).toContain('linear-gradient(160deg, var(--ai-spectrum-bright), var(--ai-spectrum) 55%, #0284C7)');
  });

  it('a card lights up under the mouse, not a finger', () => {
    const { container } = mount();
    const card = shown(container).querySelector<HTMLElement>('.fit-card')!;
    card.getBoundingClientRect = () => ({ left: 10, top: 20 }) as DOMRect;
    fireEvent.pointerMove(card, { clientX: 40, clientY: 70, pointerType: 'mouse' });
    expect(card.style.getPropertyValue('--mouse-x')).toBe('30px');
    fireEvent.pointerMove(card, { clientX: 90, clientY: 90, pointerType: 'touch' });
    expect(card.style.getPropertyValue('--mouse-x')).toBe('30px');
    expect(css).toContain('.fit-card:hover .fit-spot { opacity: 1; }');
    // the hover wash takes the card's whole corner: radius and squircle shape
    expect(css).toMatch(/\.fit-spot \{[^}]*border-radius: inherit;[^}]*corner-shape: inherit;/);
  });

  it('language rule: label, h2, tabs and card names English; lines and copy Chinese', () => {
    const { container } = mount();
    expect(container.querySelector('.section-label')!.textContent).toBe('For You');
    expect(cjk.test(container.querySelector('h2')!.textContent!)).toBe(false);
    for (const r of FIT_ROLES) {
      expect(cjk.test(r.label)).toBe(false);
      expect(cjk.test(r.line.zh)).toBe(true);
      expect(cjk.test(r.line.en)).toBe(false);
      for (const c of r.cards) {
        expect(cjk.test(c.name)).toBe(false);
        expect(cjk.test(c.text.zh), c.text.zh).toBe(true);
        expect(cjk.test(c.text.en), c.text.en).toBe(false);
      }
    }
    for (const k of ['fit_sub', 'fit_next', 'fit_next_cta'] as const) {
      expect(cjk.test(translations.zh[k])).toBe(true);
      expect(cjk.test(translations.en[k])).toBe(false);
    }
  });

  it('its Chinese copy is all in the homepage font subset', () => {
    const chars: Record<string, string> = JSON.parse(readFileSync(resolve(root, 'scripts/gensen-homepage-chars.json'), 'utf8'));
    const have = new Set([...Object.values(chars).join('')]);
    const copy = [
      translations.zh.fit_sub, translations.zh.fit_next, translations.zh.fit_next_cta,
      ...FIT_ROLES.flatMap(r => [r.line.zh, ...r.cards.map(c => c.text.zh)]),
    ].join('');
    expect([...copy].filter(c => cjk.test(c) && !have.has(c))).toEqual([]);
  });

  it('sits right before Contact; scenes fit their cards and rest under reduced motion', () => {
    const src = readFileSync(resolve(root, 'src/components/ContactSection.tsx'), 'utf8');
    expect(src).toMatch(/<RoleFit \/>\s*<\/div>\s*<div className="section-wrapper">\s*<section id="contact"/);
    expect(css).toContain('.fit-showcase { margin-top: 0; gap: 24px; }');
    expect(css).toMatch(/\.fit-showcase \.faq-tab\.skills-tab \{ flex: 1 1 0; min-width: 0;/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.fit-card \*,\s*\.fit-card \*::after \{ animation: none !important; \}/);
    // the roles not shown hold still in their shared cell
    expect(css).toMatch(/\.fit-cards:not\(\.is-active\) :not\(\.pc \*\),[^{]*\{ animation: none !important; \}/);
    // a scene is cut at its panel, not over the caption (phones)
    expect(css).toMatch(/\n {4}\.skill-card-art \{[^}]*overflow: hidden;/);
    // the old hand-drawn scenes are gone
    for (const old of ['.fit-fan', '.fit-chain', '.fit-bubbles', '.fit-pulse', '.fit-avatars', '.fit-specs', '.fit-quote ', '.fit-type', '.fit-radar', '.fit-stepper', '.fit-truefocus', '.fit-list', '.fit-decrypt', '.fit-cubes', '.fit-shiny', '.fit-orbit', '.fit-swap', 'fit-domain 9s', '.fit-counter', '.fit-roll']) expect(css).not.toContain(old);
  });
});
