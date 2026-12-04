import { expect, it } from 'vitest';
import { cellsWithin } from '../src/sim/geology';
import { Simulation } from '../src/sim/simulation';

it('what falls on the world spreads in a circle, not along the grid', () => {
  const { grid } = new Simulation('amber-reef-101', 24);
  for (const start of [0, 777, 3001]) {
    const { cells, dist } = cellsWithin(grid, start, 6);
    expect(cells[0]).toBe(start);
    const far = (i: number): number => Math.hypot(grid.pos[i * 3]! - grid.pos[start * 3]!, grid.pos[i * 3 + 1]! - grid.pos[start * 3 + 1]!, grid.pos[i * 3 + 2]! - grid.pos[start * 3 + 2]!);
    const edge = Math.max(...cells.map(far)), inside = new Set(cells);
    // nothing nearer than its edge is left out
    for (let i = 0; i < grid.count; i++) if (!inside.has(i)) expect(far(i)).toBeGreaterThan(edge * 0.999);
    expect(Math.max(...dist)).toBeLessThanOrEqual(6.25);
    expect(cellsWithin(grid, start, 1).cells.length).toBeGreaterThanOrEqual(6);
  }
});
