import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// Two-stop gradients between hues ~90° apart grey out in the middle when the
// browser blends them in sRGB (purple→pink lands on a dull #B664C2). Each of
// these carries an explicit middle stop (the oklch midpoint) to stay vivid.
const root = path.resolve(__dirname, '..');
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

describe('brand gradients keep their vivid middle stop', () => {
  it('--grad has an orchid middle stop in both themes', () => {
    const css = read('src/styles/portfolio.css');
    expect(css).toContain('--grad: linear-gradient(to right, #6C63FF, #C25BD6, #FF6584);');
    expect(css).toContain('--grad: linear-gradient(to right, #5B4FE0, #B542BA, #E8496B);');
    expect(css).not.toMatch(/--grad: linear-gradient\(to right, #(6C63FF|5B4FE0), #(FF6584|E8496B)\)/);
  });

  it('light theme ends --grad-logo on a cyan that reads on the light page', () => {
    const css = read('src/styles/portfolio.css');
    const light = css.match(/:root\[data-theme="light"\] \{[\s\S]*?--grad-logo: ([^;]+);/)?.[1];
    expect(light).toBe('linear-gradient(45deg, #8A2BE2, #4A00E0, #0284C7)');
  });

  it('chapter progress bar and ring take the logo gradient’s stops', () => {
    const css = read('src/styles/chapter-progress.css');
    const stops = (n: string) => [...css.matchAll(new RegExp(`--cp-${n}: (#[0-9A-F]{6});`, 'g'))].map(m => m[1]);
    // dark, then light: --grad-logo in portfolio.css
    expect(stops('a')).toEqual(['#8A2BE2', '#8A2BE2']);
    expect(stops('m')).toEqual(['#4A00E0', '#4A00E0']);
    expect(stops('b')).toEqual(['#00D4FF', '#0284C7']);
    expect(css.match(/var\(--cp-a\), var\(--cp-m\), var\(--cp-b\)/g)).toHaveLength(2);
    expect(read('src/components/ChapterProgress.tsx')).toContain('<stop offset="50%" className="cp-ring-m" />');
  });

  it('inline scene CTA bars use the three-stop brand gradient', () => {
    for (const f of ['src/components/principleScenes.ts', 'src/components/introScenes.ts']) {
      expect(read(f)).not.toContain('#6c63ff, #ff6584)');
    }
  });

  it('project 05 hero title passes through warm yellow, not mustard', () => {
    expect(read('src/projects/project_05.jsx')).toContain("'linear-gradient(to right, #86C232, #E3C24A, #FF9671)'");
  });
});

// Complementary (or near-complementary) pairs: without the extra stops the
// sRGB midpoint is a grey-brown/grey-mauve with ~20-40% of the ends' chroma.
describe('near-complementary illustration gradients route along the hue wheel', () => {
  it('Lightroom photo sky goes blue → violet → rose → orange', () => {
    const tsx = read('src/components/SkillShowcase.tsx').replace(/\r\n/g, '\n');
    const grad = tsx.match(/<linearGradient id="skills-lr-photo"[\s\S]*?<\/linearGradient>/)?.[0] ?? '';
    const stops = [...grad.matchAll(/stopColor="(#[0-9a-f]+)"/gi)].map(m => m[1]);
    expect(stops).toEqual(['#2a6f97', '#8a6fc0', '#e88a9a', '#f4a261']);
  });

  it('MCP avatar and trail B pass through lavender between pink and sky', () => {
    const tsx = read('src/components/FigmaMcpShowcase.tsx').replace(/\r\n/g, '\n');
    expect(tsx).toContain('linear-gradient(135deg, var(--secondary), #B58BFF 50%, #38bdf8)');
    expect(tsx).not.toContain('linear-gradient(135deg, var(--secondary), #38bdf8)');
    const trail = tsx.match(/<linearGradient id="mcp-trailB"[\s\S]*?<\/linearGradient>/)?.[0] ?? '';
    expect(trail).toMatch(/offset="0%" stopColor="#38bdf8"[\s\S]*offset="25%" stopColor="#B58BFF"[\s\S]*offset="50%" stopColor="var\(--secondary\)"/);
  });

  it('yellow glow on the violet wallpaper fades via peach and pink', () => {
    const css = read('src/components/TechDemos.css');
    expect(css).toContain('.tm-pn-d{background:radial-gradient(circle at 40% 30%,#fde68a,#fdba8c 15%,#f472b6 30%,transparent 50%),');
  });
});
