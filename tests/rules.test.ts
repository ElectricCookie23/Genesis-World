// Small rules of the first build that were looked at again after the review of November 2026.
import { describe, expect, it } from 'vitest';
import { PG, PLANT_GENES } from '../src/sim/genetics';
import { POOR_SOIL, eatsMeat } from '../src/sim/plants';
import { Simulation } from '../src/sim/simulation';
import { rewindPoints } from '../src/game/limits';
import { narrationClear, narrationWidth } from '../src/ui/layout';

describe('meat-eating plants (feature 129)', () => {
  const genes = (over: Partial<Record<number, number>>): Float32Array => { const g = new Float32Array(PLANT_GENES).fill(0.3); for (const [k, v] of Object.entries(over)) g[Number(k)] = v!; return g; };
  it('a plant takes to eating animals only on poor soil, only if it grows slowly, and only if it has something to catch with', () => {
    const armed = genes({ [PG.Thorns]: 0.6, [PG.Toxicity]: 0.3, [PG.Growth]: 0.3 });
    expect(eatsMeat(armed, POOR_SOIL - 0.1)).toBe(true);
    // the same plant on good ground has no need to
    expect(eatsMeat(armed, POOR_SOIL + 0.1)).toBe(false);
    expect(eatsMeat(armed, 1)).toBe(false);
    // a plant that grows nowhere has no soil under it
    expect(eatsMeat(armed, -1)).toBe(false);
    // a fast grower on poor soil outgrows the problem; a plant with neither spines nor poison has nothing to turn into a trap
    expect(eatsMeat(genes({ [PG.Thorns]: 0.6, [PG.Toxicity]: 0.3, [PG.Growth]: 0.8 }), 0.3)).toBe(false);
    expect(eatsMeat(genes({ [PG.Thorns]: 0.1, [PG.Toxicity]: 0.1, [PG.Growth]: 0.3 }), 0.3)).toBe(false);
    // poison alone will do, if there is enough of it
    expect(eatsMeat(genes({ [PG.Thorns]: 0.05, [PG.Toxicity]: 0.8, [PG.Growth]: 0.3 }), 0.3)).toBe(true);
  });

  it('the soil under a plant is the ground it actually stands in, weighted by how much of it stands where', () => {
    const sim = new Simulation('amber-reef-101', 9);
    const pl = sim.plants, regions = sim.regions.count, slots = pl.slotSp.length / regions;
    pl.slotSp.fill(-1); pl.slotCover.fill(0);
    const fertility = new Float32Array(regions).fill(0.9);
    fertility[2] = 0.2; fertility[5] = 0.6;
    // three quarters of it on the poor ground of region 2, a quarter on the middling ground of region 5
    pl.slotSp[2 * slots] = 7; pl.slotCover[2 * slots] = 0.3;
    pl.slotSp[5 * slots + 1] = 7; pl.slotCover[5 * slots + 1] = 0.1;
    pl.slotSp[8 * slots] = 3; pl.slotCover[8 * slots] = 0.5;
    expect(pl.soilUnder(7, fertility)).toBeCloseTo((0.3 * 0.2 + 0.1 * 0.6) / 0.4, 5);
    expect(pl.soilUnder(3, fertility)).toBeCloseTo(0.9, 5);
    expect(pl.soilUnder(99, fertility)).toBe(-1);
  });
});

describe('eclipses (feature 96)', () => {
  it('a world with no moon records no eclipse, and a world with one does', () => {
    const run = (moons: number): number => {
      const sim = new Simulation('amber-reef-101', 9);
      sim.moons = moons; sim.bornMoons = moons;
      for (let t = 0; t < 40e6; t += 15000) { sim.step(15000); if (moons === 0) sim.moons = 0; }
      return sim.events.events.filter((e) => e.type === 'eclipse').length;
    };
    expect(run(0)).toBe(0);
    expect(run(1)).toBeGreaterThan(0);
  }, 300000);
});

describe('points to go back to (feature 86)', () => {
  it('a phone keeps five, a computer twelve, and one with memory to spare twenty', () => {
    expect(rewindPoints(true)).toBe(5);
    expect(rewindPoints(true, 16)).toBe(5);
    expect(rewindPoints(false)).toBe(12);
    expect(rewindPoints(false, 4)).toBe(12);
    expect(rewindPoints(false, 8)).toBe(20);
    expect(rewindPoints(false, 32)).toBe(20);
  });
});

describe('the narration and an open panel', () => {
  it('the narration is shown beside a panel only where the two do not touch', () => {
    // with nothing open it is always shown
    for (const w of [390, 1280, 1920, 2560]) expect(narrationClear('none', w)).toBe(true);
    // on a small laptop any panel reaches the middle of the screen
    expect(narrationClear('peoples', 1280)).toBe(false);
    expect(narrationClear('nation', 1280)).toBe(false);
    // on a full-width screen an ordinary panel leaves room, a country's wider one does not, and the widest need a very wide screen
    expect(narrationClear('peoples', 1920)).toBe(true);
    expect(narrationClear('nation', 1920)).toBe(false);
    expect(narrationClear('diplomacy', 1920)).toBe(false);
    expect(narrationClear('diplomacy', 2560)).toBe(true);
    // where it is shown, the narration's right edge is left of the panel's left edge
    for (const w of [1440, 1920, 2560, 3440]) for (const p of ['peoples', 'nation', 'market', 'map']) {
      if (narrationClear(p, w)) expect(w / 2 + narrationWidth(w) / 2).toBeLessThan(w - 16 - ({ peoples: 380, nation: 560, market: 700, map: 720 } as Record<string, number>)[p]!);
    }
  });
});
