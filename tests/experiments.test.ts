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

describe('the cosmos, made alien', () => {
  it('a flaring star keeps flaring for a while, then quiets', () => {
    const sim = fresh();
    sim.intervene('flare', land(sim));
    expect(sim.flareUntil).toBeGreaterThan(sim.simYear);
    const n = sim.events.events.filter((e) => e.type === 'flare').length;
    sim.step(300_000);
    expect(sim.events.events.filter((e) => e.type === 'flare').length).toBeGreaterThan(n);
  });
  it('a stretched orbit swings the light the world gets', () => {
    const sim = fresh();
    sim.intervene('orbit', land(sim));
    const seen: number[] = [];
    for (let k = 0; k < 8; k++) { sim.step(50_000); seen.push(sim.climate.solar); }
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(0.03);
  });
  it('a moonless axis wanders; a caught moon holds it', () => {
    const sim = fresh();
    sim.sky.list = []; sim.moons = 0;
    const t0 = sim.climate.tilt;
    sim.step(2_000_000);
    expect(Math.abs(sim.climate.tilt - t0)).toBeGreaterThan(0.001);
    sim.intervene('moon', land(sim));
    expect(sim.moons).toBe(1);
    const t1 = sim.climate.tilt;
    sim.step(500_000);
    expect(sim.climate.tilt).toBe(t1);
  });
  it('a stilled core thins the air; a second sun warms', () => {
    const sim = fresh();
    sim.intervene('core', land(sim));
    expect(sim.coreDead).toBe(true);
    const g = sim.climate.greenhouse;
    sim.step(3_000_000);
    expect(sim.climate.greenhouse).toBeLessThan(g);
    const b = fresh(); b.binary = false;
    const before = b.climate.solar;
    b.intervene('companion', land(b));
    b.step(10);
    expect(b.binary).toBe(true);
    expect(b.climate.solar).toBeGreaterThan(before * 1.05);
  });
});
