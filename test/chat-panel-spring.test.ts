import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const css = readFileSync(resolve(__dirname, '../src/styles/portfolio.css'), 'utf8').replace(/\r\n/g, '\n');
const closed = css.match(/\n {4}#chat-panel \{([\s\S]*?)\n {4}\}/)![1];
const open = css.match(/\n {4}#chat-panel\.open \{([\s\S]*?)\n {4}\}/)![1];

describe('chat panel spring', () => {
  it('stays rendered but hidden when closed, so closing can animate too', () => {
    expect(closed).not.toMatch(/display: none/);
    expect(closed).toMatch(/visibility: hidden/);
    expect(closed).toMatch(/visibility 0s linear 0\.32s/);
    expect(closed).toMatch(/pointer-events: none/);
  });

  it('is focusable from the first frame of opening', () => {
    expect(open).toMatch(/visibility: visible/);
    expect(open).toMatch(/visibility 0s;/);
  });

  it('opens on a spring that overshoots and settles at rest', () => {
    const stops = closed.match(/--chat-spring: linear\(([^)]*)\)/)![1].split(',').map(Number);
    expect(stops[0]).toBe(0);
    expect(stops.at(-1)).toBe(1);
    expect(Math.max(...stops)).toBeGreaterThan(1.05);
    expect(open).toContain('scale 0.65s var(--chat-spring)');
  });

  it('only fades for reduced motion', () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*#chat-panel, #chat-panel\.open \{\s*scale: 1;/);
  });
});
