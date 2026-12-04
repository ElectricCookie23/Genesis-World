import { expect, it } from 'vitest';
import { lakeAt } from '../src/render/gfx/rivermap';

it('a lake lies only in a wet, unfrozen hollow on land', () => {
  // cell 0 runs out over the higher cell 1
  const c = { seaLevel: 0, elevation: new Float32Array([0.2, 0.5]), downhill: new Int32Array([1, -1]), flow: new Float32Array([1, 1]), temperature: new Float32Array([10, 10]) };
  expect(lakeAt(c, 0)).toBe(true);
  expect(lakeAt(c, 1)).toBe(false);
  expect(lakeAt({ ...c, temperature: new Float32Array([-10, 10]) }, 0)).toBe(false);
  expect(lakeAt({ ...c, flow: new Float32Array([0.1, 1]) }, 0)).toBe(false);
  expect(lakeAt({ ...c, seaLevel: 0.3 }, 0)).toBe(false);
});
