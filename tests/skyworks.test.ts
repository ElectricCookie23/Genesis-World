// The other worlds of the star system in the sky (E91, E92, E98): where each stands, seen from here.
import { describe, expect, it } from 'vitest';
import { elongation } from '../src/render/gfx/skyworks';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

describe('the sky of the star system', () => {
  it('puts a world inside our path never far from the star, and lets one outside it stand opposite', () => {
    const inner = { au: 0.6, period: Math.pow(0.6, 1.5), phase: 1.3 }, outer = { au: 5, period: Math.pow(5, 1.5), phase: 0.4 };
    let widest = 0, opposite = 0, near = 0;
    for (let year = 0; year < 40; year += 0.01) {
      widest = Math.max(widest, Math.abs(wrap(elongation(1, inner, year))));
      const e = Math.abs(wrap(elongation(1, outer, year)));
      if (e > 3.0) opposite++;
      if (e < 0.15) near++;
    }
    // an inner world's greatest angle from the star is the angle whose sine is its distance over ours
    expect(widest).toBeLessThan(Math.asin(0.6) + 0.02);
    expect(widest).toBeGreaterThan(Math.asin(0.6) - 0.05);
    // the giant is at some time opposite the star (up all night) and at another behind it
    expect(opposite).toBeGreaterThan(0);
    expect(near).toBeGreaterThan(0);
  });

  it('is the same sky for the same year', () => {
    const b = { au: 1.6, period: 2.02, phase: 2.2 };
    expect(elongation(1, b, 1234.5)).toBe(elongation(1, b, 1234.5));
    expect(wrap(elongation(1, b, 0.3))).not.toBeCloseTo(wrap(elongation(1, b, 0.9)), 2);
  });
});
