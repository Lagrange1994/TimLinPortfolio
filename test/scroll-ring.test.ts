import { describe, expect, it } from 'vitest';
import { ringDashOffset, ringPercent } from '../src/utils/scrollRing';

describe('scroll ring maths', () => {
  it('maps progress to the unfilled share of a 100-long ring', () => {
    expect(ringDashOffset(0)).toBe(100);
    expect(ringDashOffset(0.25)).toBe(75);
    expect(ringDashOffset(1)).toBe(0);
  });

  it('clamps out-of-range and non-finite progress', () => {
    expect(ringDashOffset(-1)).toBe(100);
    expect(ringDashOffset(2)).toBe(0);
    expect(ringDashOffset(Number.NaN)).toBe(100);
  });

  it('rounds the percentage', () => {
    expect(ringPercent(0.426)).toBe(43);
    expect(ringPercent(0)).toBe(0);
    expect(ringPercent(1)).toBe(100);
  });
});
