import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/sim/simulation';
import { buildGrid } from '../src/sim/world';

const N = 15;
const grid = buildGrid(N);
const fresh = () => { const sim = new Simulation('amber-reef-101', N, grid); sim.step(1000); return sim; };
const land = (sim: Simulation) => { for (let i = 0; i < sim.grid.count; i++) if (sim.world.elevation[i]! > sim.world.seaLevel + 0.3) return i; return 0; };

describe('the six newer experiments', () => {
  it('each is recorded as a change made by hand, with an event in the chronicle', () => {
    for (const tool of ['volcano', 'quake', 'sink', 'drain', 'bloom', 'drought']) {
      const sim = fresh();
      const before = sim.interventions.length;
      sim.intervene(tool, land(sim));
      expect(sim.interventions.length, tool).toBe(before + 1);
      expect(sim.events.events[sim.interventions[before]!], tool).toBeTruthy();
    }
  });
  it('sinking lowers the ground and blooming greens it, drought browns it', () => {
    const sim = fresh(); const c = land(sim);
    const h = sim.world.elevation[c]!;
    sim.intervene('sink', c);
    expect(sim.world.elevation[c]!).toBeLessThan(h - 1);
    const b = fresh(); const cb = land(b);
    b.intervene('bloom', cb);
    expect(b.world.vegetation[cb]!).toBeGreaterThanOrEqual(0.85);
    b.intervene('drought', cb);
    expect(b.world.vegetation[cb]!).toBeLessThan(0.25);
  });
});
