// A world emptied of life begins again (Simulation.emptied, src/sim/simulation.ts). Before, a world that had
// reached its animals stayed "a world of animals" with nothing alive in it to the end of time.
import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/sim/simulation';
import { loadSimulation, saveSimulation } from '../src/sim/snapshot';

const N = 24, SEED = 'amber-reef-101';
const grown = (): Simulation => { const sim = new Simulation(SEED, N); while (sim.simYear < 400e6 && sim.creatures.livingSpecies < 20) sim.step(15000); return sim; };
const meteors = (sim: Simulation, n: number): void => { for (let k = 0; k < n; k++) sim.intervene('meteor', (k * 97) % sim.grid.count, 1); };
/** Steps until the test holds; the number of steps taken, or -1. */
const until = (sim: Simulation, steps: number, test: () => boolean): number => { for (let k = 0; k < steps; k++) { if (test()) return k; sim.step(15000); } return test() ? steps : -1; };

describe('a world emptied of life', () => {
  it('is bare rock again, says so once, and comes back to its animals by itself', () => {
    const sim = grown();
    expect(sim.stage).toBe('animals');
    const from = sim.events.events.length;
    meteors(sim, 20);
    expect(until(sim, 40, () => sim.stage === 'barren')).toBeGreaterThanOrEqual(0);
    expect(sim.creatures.livingSpecies).toBe(0);
    expect(sim.plants.living).toBe(0);
    const told = sim.events.events.slice(from).filter((e) => e.type === 'mass-extinction' && e.data?.all === 1);
    expect(told.length).toBe(1);
    // (it names blows that fell, and it does not stop the world with the alert for a dying: nothing was left to lose)
    expect(told[0]!.causes.length).toBeGreaterThan(0);
    expect(told[0]!.data?.before).toBe(0);
    const gone = sim.simYear;
    // life begins again within a million years, green films follow, and animals after them
    expect(until(sim, 70, () => sim.stage === 'microbes')).toBeGreaterThan(0);
    expect(sim.simYear - gone).toBeGreaterThan(0.3e6);
    expect(until(sim, 1200, () => sim.stage === 'animals')).toBeGreaterThan(0);
    expect(sim.plants.living).toBeGreaterThan(0);
    expect(sim.creatures.livingSpecies).toBeGreaterThan(0);
    const again = sim.events.events.slice(from).filter((e) => e.type === 'milestone').map((e) => e.data?.key);
    expect(again).toContain('first-life');
    expect(again).toContain('first-algae');
    expect(again).toContain('first-animal');
    expect(sim.events.events.slice(from).filter((e) => e.data?.all === 1).length).toBe(1);
  });

  it('takes "Seed life" at once, at each step of the way back', () => {
    const sim = grown();
    meteors(sim, 20);
    expect(until(sim, 40, () => sim.stage === 'barren')).toBeGreaterThanOrEqual(0);
    sim.intervene('life', 0, 1); sim.step(15000);
    expect(sim.stage).toBe('microbes');
    sim.intervene('life', 0, 1); sim.step(15000);
    expect(sim.stage).toBe('algae');
    expect(sim.plants.living).toBeGreaterThan(0);
  });

  it('with animals left and no plant, grows green films again, at once when life is seeded', () => {
    const wait = grown();
    meteors(wait, 10);
    expect(until(wait, 40, () => wait.plants.living === 0)).toBeGreaterThanOrEqual(0);
    expect(wait.creatures.livingSpecies).toBeGreaterThan(0);
    expect(wait.stage).toBe('animals');
    expect(until(wait, 260, () => wait.plants.living > 0)).toBeGreaterThan(20);
    expect(wait.stage).toBe('animals');

    const sown = grown();
    meteors(sown, 10);
    expect(until(sown, 40, () => sown.plants.living === 0)).toBeGreaterThanOrEqual(0);
    sown.intervene('life', 0, 1); sown.step(15000); sown.step(15000);
    expect(sown.plants.living).toBeGreaterThan(0);
  });

  it('stays dead under a red giant, whatever is seeded, and begins again when the world can bear life', () => {
    const sim = grown();
    meteors(sim, 20);
    expect(until(sim, 40, () => sim.stage === 'barren')).toBeGreaterThanOrEqual(0);
    const from = sim.events.events.length;
    sim.cosmos.starPhase = 2;
    sim.intervene('life', 0, 1);
    for (let k = 0; k < 140; k++) sim.step(15000);
    expect(sim.stage).toBe('barren');
    expect(sim.events.events.slice(from).some((e) => e.type === 'milestone')).toBe(false);
    sim.cosmos.starPhase = 0;
    sim.step(15000); sim.step(15000);
    expect(sim.stage).toBe('microbes');
  });

  it('takes twice as long to begin a second time as a first', () => {
    const sim = grown();
    meteors(sim, 20);
    expect(until(sim, 40, () => sim.stage === 'barren')).toBeGreaterThanOrEqual(0);
    const first = until(sim, 70, () => sim.stage === 'microbes');
    expect(first).toBeGreaterThan(20); expect(first).toBeLessThanOrEqual(62);
    sim.intervene('life', 0, 1); sim.step(15000);
    expect(sim.stage).toBe('algae');
    // (green films only: a few meteors end them, and with no animal the world is bare again)
    for (let round = 0; round < 6 && sim.stage !== 'barren'; round++) { meteors(sim, 20); until(sim, 6, () => sim.stage === 'barren'); }
    expect(sim.stage).toBe('barren');
    const second = until(sim, 130, () => sim.stage === 'microbes');
    expect(second).toBeGreaterThan(45); expect(second).toBeLessThanOrEqual(122);
  });

  it('is not told a dead sea where there is no sea, nor a great cold under a red giant', () => {
    const titles = (set: (sim: Simulation) => void): string[] => {
      const sim = new Simulation(SEED, 15);
      set(sim);
      const out: string[] = [];
      for (let k = 0; k < 40; k++) { sim.step(1); out.push(sim.greatDying(true).title); }
      return out;
    };
    const kinds = (t: string[]) => ({ sea: t.filter((x) => x.endsWith('dead sea')).length, cold: t.filter((x) => x.endsWith('great cold')).length, lava: t.filter((x) => x.endsWith('lava floods')).length });
    const usual = kinds(titles(() => {}));
    expect(usual.sea).toBeGreaterThan(3); expect(usual.cold).toBeGreaterThan(3); expect(usual.lava).toBeGreaterThan(3);
    const dry = kinds(titles((sim) => { sim.cosmos.seaLoss = 6; }));
    expect(dry.sea).toBe(0); expect(dry.cold).toBe(usual.cold); expect(dry.lava).toBe(usual.lava + usual.sea);
    const old = kinds(titles((sim) => { sim.cosmos.starPhase = 2; }));
    expect(old.cold).toBe(0); expect(old.sea).toBe(usual.sea);
  });

  it('comes to every world in the end: under a red giant nothing is left alive, and nothing begins again', () => {
    const sim = grown();
    // (the star's old age is brought forward, as in the test of the red giant, rather than run for 700 million years)
    sim.cosmos.giantAt = sim.simYear;
    const from = sim.events.events.length;
    for (let k = 0; k < 1500 && sim.stage !== 'barren'; k++) sim.step(100000);
    expect(sim.stage).toBe('barren');
    expect(sim.cosmos.starPhase).toBe(2);
    expect(sim.creatures.livingSpecies).toBe(0);
    expect(sim.plants.living).toBe(0);
    expect(sim.civ.settlements.some((st) => st.ruined < 0)).toBe(false);
    const told = sim.events.events.slice(from).filter((e) => e.data?.all === 1);
    expect(told.length).toBe(1);
    // (it is the star's doing, and says so)
    expect(told[0]!.causes.map((c) => sim.events.events[c]!.type).some((t) => t === 'seas-boil' || t === 'red-giant')).toBe(true);
    // and that is the end: no second beginning, whatever is seeded
    const end = sim.events.events.length;
    sim.intervene('life', 0, 1);
    for (let k = 0; k < 60; k++) sim.step(100000);
    expect(sim.stage).toBe('barren');
    expect(sim.events.events.slice(end).some((e) => e.type === 'milestone')).toBe(false);
  });

  it('after the last sea, what still lives dies back to nothing', () => {
    const sim = grown();
    const last = sim.emit({ type: 'seas-boil', title: 'The last sea', description: '', importance: 3 });
    sim.wither(0.5, last.id); sim.step(15000);
    expect(sim.creatures.livingSpecies).toBeGreaterThan(0);
    sim.wither(1, last.id);
    expect(until(sim, 6, () => sim.creatures.livingSpecies === 0 && sim.plants.living === 0)).toBeGreaterThanOrEqual(0);
  });

  it('with microbes only, is bare rock too once its last sea is long gone', () => {
    const sim = grown();
    meteors(sim, 20);
    expect(until(sim, 40, () => sim.stage === 'barren')).toBeGreaterThanOrEqual(0);
    sim.intervene('life', 0, 1); sim.step(15000);
    expect(sim.stage).toBe('microbes');
    const from = sim.events.events.length;
    const last = sim.emit({ type: 'seas-boil', title: 'The last sea', description: '', importance: 3 });
    sim.wither(0.5, last.id);
    expect(sim.stage).toBe('microbes');
    sim.wither(1, last.id);
    expect(sim.stage).toBe('barren');
    expect(sim.events.events.slice(from).filter((e) => e.data?.all === 1).length).toBe(1);
    sim.wither(1, last.id);
    expect(sim.events.events.slice(from).filter((e) => e.data?.all === 1).length).toBe(1);
  });

  it('with a people on it, ends too: towns do not outlive everything else, and the record closes once', () => {
    const sim = new Simulation(SEED, 17);
    for (let t = 0; t < 400e6 && !sim.civ.historyActive; t += 15000) sim.step(15000);
    for (let y = 0; y < 3000; y += 25) sim.step(25);
    const towns = (): number => sim.civ.settlements.filter((st) => st.ruined < 0).length;
    expect(towns()).toBeGreaterThan(3);
    const last = sim.emit({ type: 'seas-boil', title: 'The last sea', description: '', importance: 3 });
    sim.cosmos.starPhase = 2; sim.cosmos.seaLoss = 6;
    for (let k = 0; k < 400 && sim.stage !== 'barren'; k++) { sim.wither(1, last.id); sim.step(k < 100 ? 100 : 5000); }
    expect(sim.stage).toBe('barren');
    expect(towns()).toBe(0);
    expect(sim.civ.historyActive).toBe(false);
    expect(sim.events.events.filter((e) => e.data?.all === 1).length).toBe(1);
  }, 240000);

  it('is kept as it is: a bare world saved and loaded begins again in the same year, and remembers that it was emptied', () => {
    const a = grown();
    meteors(a, 20);
    expect(until(a, 40, () => a.stage === 'barren')).toBeGreaterThanOrEqual(0);
    for (let k = 0; k < 5; k++) a.step(15000);
    const b = new Simulation(SEED, N);
    loadSimulation(b, saveSimulation(a, 'bare'));
    expect(b.stage).toBe('barren');
    expect(b.digest()).toBe(a.digest());
    const first = until(a, 70, () => a.stage === 'microbes');
    expect(first).toBeGreaterThan(0);
    expect(until(b, 70, () => b.stage === 'microbes')).toBe(first);
    expect(b.simYear).toBe(a.simYear);
    // (the loaded world emptied a second time waits twice as long, as the world it was saved from would)
    for (const sim of [a, b]) {
      sim.intervene('life', 0, 1); sim.step(15000);
      for (let round = 0; round < 6 && sim.stage !== 'barren'; round++) { meteors(sim, 20); until(sim, 6, () => sim.stage === 'barren'); }
      expect(sim.stage).toBe('barren');
    }
    const second = until(a, 130, () => a.stage === 'microbes');
    expect(second).toBeGreaterThan(45);
    expect(until(b, 130, () => b.stage === 'microbes')).toBe(second);
    expect(b.digest()).toBe(a.digest());
  });

  it('is the same world when made twice', () => {
    const tell = (): string => { const sim = grown(); meteors(sim, 20); for (let k = 0; k < 700; k++) sim.step(15000); return `${sim.stage} ${sim.creatures.livingSpecies} ${sim.plants.living} ${sim.events.events.length} ${sim.simYear}`; };
    expect(tell()).toBe(tell());
  });
});
