import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/sim/simulation';
import { driftPlatesMoving } from '../src/sim/tectonics';

describe('continents that drift', () => {
  it('keep their shape and their size: they are not cut into strips', () => {
    for (const seed of ['amber-reef-101', 'iron-coast-77', 'violet-dune-7']) {
      const s = new Simulation(seed, 64), g = s.grid, w = s.world;
      s.step(15000);
      // how ragged the land is: the share of its neighbours that are sea
      const measure = (): [number, number, number] => {
        let land = 0, shore = 0, strips = 0;
        // (a strip of sea one cell wide: land on both sides of it, straight across)
        for (let i = 0; i < g.count; i++) if (w.elevation[i]! <= w.seaLevel - 1 && g.ncount[i] === 6) { const nb = Array.from({ length: 6 }, (_, k) => w.elevation[g.neighbors[i * 6 + k]!]! > w.seaLevel), n = nb.filter(Boolean).length; if (n >= 4) strips++; }
        for (let i = 0; i < g.count; i++) if (w.elevation[i]! > w.seaLevel) { land++; for (let k = 0; k < g.ncount[i]!; k++) if (w.elevation[g.neighbors[i * 6 + k]!]! <= w.seaLevel) shore++; }
        return [land, shore / land, strips / land];
      };
      const [land0, ragged0, strips0] = measure();
      for (let my = 0; my < 80; my += 2) driftPlatesMoving(w, 1.2e6);
      const [land1, ragged1, strips1] = measure();
      expect(land1 / land0, seed).toBeGreaterThan(0.75);
      expect(land1 / land0, seed).toBeLessThan(1.35);
      expect(ragged1 / ragged0, seed).toBeLessThan(1.6);
      expect(strips1, seed).toBeLessThan(0.02);
    }
  });
});
