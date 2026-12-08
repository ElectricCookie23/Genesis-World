// The weather's extremes and the climate experiments (src/sim/climatewoes.ts).
import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/sim/simulation';
import { buildGrid } from '../src/sim/world';
import { ClimateWoes } from '../src/sim/climatewoes';
import { updateTemperature } from '../src/sim/climate';
import type { Settlement } from '../src/sim/civilization';

const N = 15, SEED = 'amber-reef-101';
const grid = buildGrid(N);
const land = (sim: Simulation, skip = 0) => { let k = 0; for (let i = 0; i < sim.grid.count; i++) if (sim.world.elevation[i]! > sim.world.seaLevel + 0.1 && k++ === skip) return i; return 0; };
const town = (sim: Simulation, cell: number, name: string): Settlement => {
  const ev = sim.emit({ type: 'settlement', cellId: cell, title: `${name} is founded`, description: '', importance: 0, speciesIds: [1] });
  const st = { id: sim.civ.settlements.length, name, cell, region: sim.regions.regionOf[cell]!, species: 1, pop: 800, tech: 0.5, founded: sim.simYear, lore: -1, eventId: ev.id, ruined: -1, painted: false, farms: true, stars: true, nation: -1, head: '', modifier: '', relic: -1 } as Settlement;
  sim.civ.settlements.push(st);
  return st;
};
// (a hand-made people on a young world: an experiment is made before they are set down, as their species is not on record)
const peopled = (...tools: string[]) => { const sim = new Simulation(SEED, N, grid); sim.step(1000); for (const t of tools) sim.intervene(t, land(sim, 20), 1); for (let k = 0; k < 8; k++) town(sim, land(sim, 15 + k * 9), `Town${k}`); return sim; };
const run = (sim: Simulation, years: number) => { for (let y = 0; y < years; y++) sim.step(1); };
const extremes = (sim: Simulation) => sim.events.events.filter((e) => e.type.startsWith('climate-'));

describe('extremes of weather', () => {
  it('grow likelier with warming, as the IPCC finds for heat extremes', () => {
    const w = new ClimateWoes();
    const at = (x: number) => { w.warming = x; return w.odds(); };
    expect(at(0)).toBe(1);
    expect(at(1)).toBeGreaterThan(4); expect(at(1)).toBeLessThan(6);
    expect(at(2)).toBeGreaterThan(12); expect(at(2)).toBeLessThan(16);
    expect(at(4)).toBeGreaterThan(30);
  });

  it('come far more often after carbon is poured into the air, and hit the towns and the land', () => {
    const calm = peopled(), warm = peopled('carbon');
    run(calm, 800); run(warm, 800);
    expect(warm.woes.warming).toBeGreaterThan(calm.woes.warming + 1);
    expect(extremes(warm).length).toBeGreaterThan(extremes(calm).length * 2 + 3);
    // each is placed, has its severity on record, and the first of each kind is a great event
    for (const e of extremes(warm)) { expect(e.cellId).toBeGreaterThanOrEqual(0); expect(e.data!.severity).toBeGreaterThan(0); }
    const kinds = new Set(extremes(warm).map((e) => e.type));
    for (const k of kinds) expect(extremes(warm).find((e) => e.type === k)!.importance).toBe(3);
    const info = warm.woes.info(warm);
    expect(info.total).toBe(extremes(warm).length);
    expect(info.worst).not.toBeNull();
  }, 120000);

  it('are told without people where there are none: no sleep, crops, streets, stores or writing in a world of animals', () => {
    // (a card in a world 44 million years old, with no towns: "Fields and low streets are under brown water")
    const PEOPLE = /sleep|crop|harvest|well|field|street|wall|stored|written|record|country|driven|done about/i;
    const wild = new Simulation(SEED, N, grid); wild.step(1000);
    const rng = (wild as unknown as { rng: unknown }).rng;
    const extreme = (wild.woes as unknown as { extreme: (sim: Simulation, r: unknown, year: number) => void }).extreme.bind(wild.woes);
    for (const warming of [0, 0, 1.2, 2.5, 4]) { wild.woes.warming = warming; for (let k = 0; k < 60; k++) extreme(wild, rng, wild.simYear + k); }
    const told = extremes(wild);
    expect(told.length).toBeGreaterThan(100);
    expect(new Set(told.map((e) => e.type)).size).toBeGreaterThanOrEqual(3);
    for (const e of told) { expect(e.description, e.description).not.toMatch(PEOPLE); expect(e.title, e.title).toMatch(/in the interior$/); expect(e.importance).toBeLessThan(3); }
    // and with towns the same years are told as before, people and all
    const towns = peopled();
    const ext2 = (towns.woes as unknown as { extreme: (sim: Simulation, r: unknown, year: number) => void }).extreme.bind(towns.woes);
    const rng2 = (towns as unknown as { rng: unknown }).rng;
    for (let k = 0; k < 120; k++) ext2(towns, rng2, towns.simYear + k);
    expect(extremes(towns).some((e) => PEOPLE.test(e.description))).toBe(true);
  });

  it('a veil over the sky cools the world while it lasts; stalled currents flow again when their time is up', () => {
    const a = peopled(), b = peopled('veil');
    run(a, 20); run(b, 20);
    expect(b.climate.meanTemp).toBeLessThan(a.climate.meanTemp - 0.5);
    b.woes.stall(b, 3000);
    run(b, 5);
    expect(b.climate.stall).toBeGreaterThan(0.9);
    // the land feels it: cold countries grow colder, and the tropics keep the warmth
    const felt = (lo: number, hi: number, stall: number): number => {
      b.climate.stall = stall; updateTemperature(b.world, b.climate, b.simYear, -1);
      let t = 0, n = 0;
      for (let i = 0; i < b.grid.count; i++) { const l = Math.abs(b.grid.lat[i]!); if (b.world.elevation[i]! > b.world.seaLevel && l >= lo && l < hi) { t += b.world.temperature[i]!; n++; } }
      return t / n;
    };
    expect(felt(0.9, 1.6, 1)).toBeLessThan(felt(0.9, 1.6, 0) - 1);
    expect(felt(0, 0.3, 1)).toBeGreaterThan(felt(0, 0.3, 0) + 1);
    b.climate.stall = 1;
    b.woes.stallUntil = b.simYear - 1;
    run(b, 2);
    expect(b.climate.stall).toBe(0);
  }, 120000);
});
