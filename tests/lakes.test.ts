import { expect, it } from 'vitest';
import { lakeAt } from '../src/render/gfx/rivermap';
import { LineField } from '../src/render/gfx/linefield';

it('a lake lies only in a wet, unfrozen hollow on land', () => {
  // cell 0 runs out over the higher cell 1
  const c = { seaLevel: 0, elevation: new Float32Array([0.2, 0.5]), downhill: new Int32Array([1, -1]), flow: new Float32Array([1, 1]), temperature: new Float32Array([10, 10]) };
  expect(lakeAt(c, 0)).toBe(true);
  expect(lakeAt(c, 1)).toBe(false);
  expect(lakeAt({ ...c, temperature: new Float32Array([-10, 10]) }, 0)).toBe(false);
  expect(lakeAt({ ...c, flow: new Float32Array([0.1, 1]) }, 0)).toBe(false);
  expect(lakeAt({ ...c, seaLevel: 0.3 }, 0)).toBe(false);
});

it('a line can be found again from any side of the globe', () => {
  const f = new LineField(128);
  f.clear();
  const unit = (p: number[]): number[] => { const l = Math.hypot(...p); return p.map((x) => x / l); };
  const ends = [[1, 0.2, 0.1], [-1, 0.2, 0.1], [0.2, 1, 0.1], [0.2, -1, 0.1], [0.2, 0.1, 1], [0.2, 0.1, -1]].map(unit);
  for (const a of ends) f.piece(a, unit(a.map((x, k) => x + [0.03, -0.05, 0.04][k]!)), 200);
  expect(f.at(...(ends[0] as [number, number, number])).code).toBe(0); // (not shown until it is finished)
  f.commit();
  for (const a of ends) {
    const on = unit(a.map((x, k) => x + [0.015, -0.025, 0.02][k]!)) as [number, number, number];
    expect(f.at(...on).distance).toBeLessThan(0.003);
    expect(f.at(...on).code).toBeCloseTo(200);
  }
  expect(f.at(0.577, 0.577, 0.577).code).toBe(0);
});
