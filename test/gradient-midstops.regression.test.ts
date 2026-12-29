import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// Two-stop gradients between hues ~90° apart grey out in the middle when the
// browser blends them in sRGB. Each of these carries an explicit middle stop
// to stay vivid.
const root = path.resolve(__dirname, '..');
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

describe('brand gradients keep their vivid middle stop', () => {
  it('--grad and --grad-fill are the logo colours with an indigo middle stop', () => {
    const css = read('src/styles/portfolio.css');
    expect([...css.matchAll(/--grad(-fill)?: ([^;]+);/g)].map(m => m[2])).toEqual([
      'linear-gradient(to right, #B066FF, #7C6CFF, #00D4FF)', // dark headline words
      'linear-gradient(to right, #8A2BE2, #4A00E0, #0284C7)', // fills, both themes
      'linear-gradient(to right, #8A2BE2, #4A00E0, #0284C7)', // light headline words
    ]);
  });

  it('no point along them turns grey', () => {
    // OKLab chroma of the sRGB blend at t between two colours
    const chroma = (a: string, b: string, t: number) => {
      const ch = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
      const [r, g, bl] = ch(a).map((v, i) => v + (ch(b)[i] - v) * t).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      const [l, m, s] = [0.4122 * r + 0.5363 * g + 0.0515 * bl, 0.2119 * r + 0.6807 * g + 0.1074 * bl, 0.0883 * r + 0.2817 * g + 0.6300 * bl].map(Math.cbrt);
      return Math.hypot(1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s);
    };
    for (const stops of [['#B066FF', '#7C6CFF', '#00D4FF'], ['#8A2BE2', '#4A00E0', '#0284C7']]) {
      for (let k = 0; k < 2; k++) {
        const ends = Math.min(chroma(stops[k], stops[k + 1], 0), chroma(stops[k], stops[k + 1], 1));
        for (let t = 0; t <= 1; t += 0.1) expect(chroma(stops[k], stops[k + 1], t)).toBeGreaterThan(ends * 0.95);
      }
    }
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

  it('the hero button keeps violet to coral, through its vivid middle, in both themes', () => {
    const css = read('src/styles/portfolio.css');
    expect(read('src/components/HeroSection.tsx')).toContain('btn-grad btn-grad--warm');
    expect(css).toContain('background: linear-gradient(to right, #6C63FF, #C25BD6, #FF6584);');
    expect(css).toContain('.btn-grad.btn-grad--warm { background: linear-gradient(to right, #5B4FE0, #B542BA, #E8496B); }');
  });

  it('project 05 hero title passes through warm yellow, not mustard', () => {
    expect(read('src/projects/project_05.jsx')).toContain("'linear-gradient(to right, #86C232, #E3C24A, #FF9671)'");
  });
});

// Complementary (or near-complementary) pairs: without the extra stops the
// sRGB midpoint is a grey-brown/grey-mauve with ~20-40% of the ends' chroma.
describe('near-complementary illustration gradients route along the hue wheel', () => {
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
