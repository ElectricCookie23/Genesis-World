import { describe, expect, it } from 'vitest';
import { moonSystem, tideOf, worldRecipe, type StarType } from '../src/shared/recipe';
import { Simulation } from '../src/sim/simulation';

const seeds = Array.from({ length: 3000 }, (_, i) => `moons-${i}`);

describe('the moons a world is born with', () => {
  it('are the same for the same seed', () => {
    const r = worldRecipe('basalt-vale-202');
    expect(moonSystem('basalt-vale-202', r.star, 0.5)).toEqual(moonSystem('basalt-vale-202', r.star, 0.5));
  });

  it('number from none to four, one the most common round a sun-like star, none most common round a red dwarf', () => {
    const count = (star: StarType) => {
      const n = [0, 0, 0, 0, 0];
      seeds.forEach((s, i) => n[moonSystem(s, star, (i + 0.5) / seeds.length).length]!++);
      return n;
    };
    const yellow = count('yellow'), red = count('red');
    for (const k of [0, 1, 2, 3, 4]) expect(yellow[k]!).toBeGreaterThan(0);
    expect(yellow.indexOf(Math.max(...yellow))).toBe(1);
    expect(red.indexOf(Math.max(...red))).toBe(0);
  });

  it('raise tides by size over distance cubed: one moon like ours and the sun make about 1.46', () => {
    expect(tideOf([{ size: 1, dist: 60 }])).toBeCloseTo(1.46, 2);
    expect(tideOf([])).toBeCloseTo(0.46, 2);
    expect(tideOf([{ size: 1, dist: 30 }])).toBeGreaterThan(tideOf([{ size: 1, dist: 60 }]) * 4);
  });
});

describe('breaking a moon', () => {
  const broken = (seed: string) => {
    const sim = new Simulation(seed, 5);
    for (let i = 0; i < 20; i++) sim.step(2500);
    if (!sim.sky.list.length) return null;
    const before = { moons: sim.moons, tide: sim.sky.tide, events: sim.events.events.length };
    sim.intervene('shatter', 0, 1);
    return { sim, before };
  };

  it('does not always end in a ring: what follows depends on how close the pieces pass', () => {
    const seen = new Set<string>();
    for (let k = 0; k < 24 && seen.size < 3; k++) { const b = broken(`breakup-${k}`); if (b) seen.add(b.sim.sky.breakup!.outcome); }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });

  it('takes a moon away, lowers the tides at once, and unfolds over the ages that follow', () => {
    let b = null as ReturnType<typeof broken>;
    for (let k = 0; !b; k++) b = broken(`breakup-${k}`);
    const { sim, before } = b;
    expect(sim.moons).toBe(before.moons - 1);
    expect(sim.sky.tide).toBeLessThan(before.tide);
    const start = sim.simYear;
    for (let i = 0; i < 260; i++) sim.step(10000);
    const after = sim.events.events.slice(before.events).filter((e) => e.simYear >= start);
    const types = after.map((e) => e.type);
    expect(types[0]).toBe('moon-broken');
    expect(types).toContain('moon-pieces');
    // (each later stage is traced back to the break)
    const id = after[0]!.id;
    for (const e of after.filter((x) => /^moon-pieces|^moon-gathers|^ring-formed/.test(x.type))) expect(e.causes).toContain(id);
    const o = sim.sky.breakup!.outcome;
    if (o === 'ring' || o === 'ringmoon') { expect(types).toContain('ring-formed'); expect(sim.climate.ringShadow).toBeGreaterThan(1); }
    if (o === 'rubble' || o === 'ringmoon') expect(types).toContain('moon-gathers');
  }, 120000);

  it('can catch moons up to four', () => {
    const sim = new Simulation('catch-moons', 5);
    for (let k = 0; k < 6; k++) sim.intervene('moon', 0, 1);
    expect(sim.moons).toBe(4);
    expect(sim.sky.list.length).toBe(4);
  });
});
