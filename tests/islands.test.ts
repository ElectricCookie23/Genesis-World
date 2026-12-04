import { describe, expect, it } from 'vitest';
import { drawnHeight } from '../src/render/gfx/planetdata';
import { buildGrid } from '../src/sim/world';

describe('the height land is drawn at', () => {
  it('gives an island room to be seen, and never turns land to sea or sea to land', () => {
    const g = buildGrid(13), isle = Array.from({ length: g.count }, (_, i) => i).find((i) => g.pos[i * 3 + 1]! < -0.6)!;
    const e = Float32Array.from({ length: g.count }, (_, i) => (i === isle ? 0.1 : g.pos[i * 3 + 1]! > 0.4 ? 1.2 : -3));
    expect(drawnHeight(g, e, 0, isle)).toBeGreaterThan(0.3);
    expect(drawnHeight(g, e, 0, g.neighbors[isle * 6]!)).toBeGreaterThanOrEqual(-0.71);
    for (let i = 0; i < g.count; i++) expect(drawnHeight(g, e, 0, i) > 0).toBe(e[i]! > 0);
    // a notch with land most of the way round it is drawn shallower than open water off a point of land
    const notch = g.neighbors[isle * 6]!, round = new Float32Array(g.count).fill(-4);
    for (let k = 1; k < g.ncount[notch]!; k++) round[g.neighbors[notch * 6 + k]!] = 1;
    expect(drawnHeight(g, round, 0, notch)).toBeGreaterThan(drawnHeight(g, e, 0, notch) + 0.4);
  });
});
