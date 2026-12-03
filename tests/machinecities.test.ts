import { describe, expect, it } from 'vitest';
import { machineSites } from '../src/render/gfx/machinecities';
import { buildGrid } from '../src/sim/world';

describe('where the machines build', () => {
  it('on bare land, away from towns and each other, and the old ones keep their places', () => {
    const grid = buildGrid(13), vegetation = Float32Array.from({ length: grid.count }, (_, i) => (i % 3 ? 0.5 : 0)), elevation = Float32Array.from({ length: grid.count }, (_, i) => (grid.pos[i * 3 + 1]! > -0.5 ? 1 : -1));
    const cells = { vegetation, elevation, seaLevel: 0 }, towns = [3, 9, 45];
    const angle = (a: number, b: number): number => Math.acos(Math.min(1, [0, 1, 2].reduce((s, k) => s + grid.pos[a * 3 + k]! * grid.pos[b * 3 + k]!, 0)));
    const four = machineSites(grid, cells, towns, 4), ten = machineSites(grid, cells, towns, 10, four);
    expect(four.length).toBe(4);
    expect(ten.length).toBe(10);
    expect(ten.slice(0, 4)).toEqual(four);
    for (const s of ten) {
      expect(vegetation[s]).toBe(0);
      expect(elevation[s]).toBeGreaterThan(0);
      for (const t of towns) expect(angle(s, t)).toBeGreaterThan(0.06);
      for (const o of ten) if (o !== s) expect(angle(s, o)).toBeGreaterThan(0.15);
    }
    expect(machineSites(grid, cells, towns, 0, ten)).toEqual([]);
  });
});
