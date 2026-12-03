// Cities (expansion section 2): the plan of a town, and what is built on it.
import { describe, expect, it } from 'vitest';
import { MAX_PLOTS, planCity, planShape, type CitySite } from '../src/render/gfx/cityplan';
import { BROAD_STREET, buildingFor, feastLit, streetBroad, townPlots } from '../src/render/gfx/buildings';
import { feastOf } from '../src/sim/history/festival';

const crossroads: CitySite = { seed: 11, roads: [0.3, 2.2, 3.9, 5.2], coast: 0, shore: Infinity, uphill: 1.2, slope: 0.05, school: false, port: false, capital: true, walls: [] };
const harbour: CitySite = { seed: 23, roads: [2.6, 4.4], coast: 0.4, shore: 5, uphill: 3.3, slope: 0.5, school: true, port: true, capital: false, walls: [30, 140] };
const valley: CitySite = { seed: 37, roads: [1.0, 4.1], coast: 0, shore: Infinity, uphill: 2.6, slope: 0.9, school: true, port: false, capital: false, walls: [60] };

describe('a town planted as a colony (E36)', () => {
  const landing: CitySite = { ...harbour, seed: 91, planted: true };
  const grown: CitySite = { ...harbour, seed: 91 };
  /** How far each step of each street is from square to the shore, at worst (radians). */
  const skew = (plan: ReturnType<typeof planCity>, base: number): number => {
    let worst = 0;
    for (const st of plan.streets) for (let i = 1; i < st.points.length; i++) {
      const [x0, y0] = st.points[i - 1]!, [x1, y1] = st.points[i]!;
      let d = (Math.atan2(y1 - y0, x1 - x0) - base) % (Math.PI / 2);
      if (d < 0) d += Math.PI / 2;
      worst = Math.max(worst, Math.min(d, Math.PI / 2 - d));
    }
    return worst;
  };
  it('is laid out by rule: every street straight and square to the shore, where a town that grew wanders', () => {
    const P = planCity(landing), G = planCity(grown);
    expect(skew(P, landing.coast)).toBeLessThan(1e-6);
    expect(skew(G, grown.coast)).toBeGreaterThan(0.2);
    // it is still a town: plenty of plots, a harbour at the end of the road to the water, docks by it, the same every time
    expect(P.plots.length).toBeGreaterThan(80);
    expect(P.harbour).not.toBeNull();
    expect(planShape(P).share.docks).toBeGreaterThan(0.01);
    expect(JSON.stringify(planCity(landing).plots)).toBe(JSON.stringify(P.plots));
    // nothing in the water, nothing on the square, no two buildings on one spot
    const seaward = (p: { x: number; y: number }) => p.x * Math.cos(landing.coast) + p.y * Math.sin(landing.coast);
    for (let i = 0; i < P.plots.length; i++) {
      const p = P.plots[i]!;
      expect(seaward(p)).toBeLessThan(landing.shore + 1.5);
      expect(Math.hypot(p.x, p.y)).toBeGreaterThanOrEqual(1.25);
      for (let j = 0; j < i; j++) { const q = P.plots[j]!; expect((p.x - q.x) ** 2 + (p.y - q.y) ** 2).toBeGreaterThan(0.9); }
    }
    // its walls and their gates come as any town's do
    expect(planShape(P).walls).toBe(2);
    // an inland site can be planted too (a colony's later towns): squared to its first road
    const inland = planCity({ ...crossroads, planted: true });
    expect(skew(inland, crossroads.roads[0]!)).toBeLessThan(1e-6);
    // and a town that was not planted is laid out exactly as before
    expect(JSON.stringify(planCity({ ...harbour, planted: false }).plots)).toBe(JSON.stringify(planCity(harbour).plots));
  });
});

describe('festival lights in a town seen from close by (E30)', () => {
  it('a festival of lights burns brighter than an ordinary night, never more than fully lit, and the night of no lamps is nearly dark', () => {
    for (const usual of [0.15, 0.37, 0.55]) {
      expect(feastLit(usual)).toBe(usual);
      for (const kind of ['lanterns', 'bonfires', 'floating'] as const) {
        const lit = feastLit(usual, feastOf(kind, 0.3));
        expect(lit).toBeGreaterThan(usual * 1.3);
        expect(lit).toBeLessThanOrEqual(1);
      }
      expect(feastLit(usual, feastOf('lights-out', 0.3))).toBeLessThan(usual * 0.1);
    }
    // each kind of festival has a light of its own colour, and the dark one has none
    expect(feastOf('bonfires', 0.3).colour).not.toEqual(feastOf('floating', 0.3).colour);
    expect(feastOf('lights-out', 0.3).colour).toBeNull();
  });
});

describe('broad streets after a fire law (E20)', () => {
  it('a street laid out after the law is broad; older streets, roads out of town and towns with no law are as they were', () => {
    const founded = 1000, now = 2000, plots = 200;
    // (the town's later streets: those its last plots stand on)
    expect(streetBroad(1, 190, plots, founded, now, 1500)).toBe(true);
    // a street of the old centre was there long before the law
    expect(streetBroad(1, 5, plots, founded, now, 1500)).toBe(false);
    // no law, no broad streets; and a law made this year changes nothing that stands
    expect(streetBroad(1, 190, plots, founded, now, -1)).toBe(false);
    expect(streetBroad(1, 100, plots, founded, now, now)).toBe(false);
    // the roads out of town and the lanes are not streets
    expect(streetBroad(0, 190, plots, founded, now, 1500)).toBe(false);
    expect(streetBroad(2, 190, plots, founded, now, 1500)).toBe(false);
    // the older the law, the more of the town is broad
    const broadWith = (law: number): number => { let n = 0; for (let order = 0; order < plots; order += 5) if (streetBroad(1, order, plots, founded, now, law)) n++; return n; };
    expect(broadWith(1200)).toBeGreaterThan(broadWith(1800));
    expect(BROAD_STREET).toBeGreaterThan(0.1);
    expect(BROAD_STREET).toBeLessThan(0.3);
  });
});

describe('living city growth (E11)', () => {
  it('a town is laid out the same way every time, and grows by adding to what is there', () => {
    const a = planCity(harbour), b = planCity(harbour);
    expect(JSON.stringify(a.plots)).toBe(JSON.stringify(b.plots));
    expect(a.streets.length).toBe(b.streets.length);
    expect(a.plots.length).toBeGreaterThan(80);
    expect(a.plots.length).toBeLessThanOrEqual(MAX_PLOTS);
    // growth is the same plan cut at more plots: nothing that stands is ever moved
    const small = planShape(a, 20), large = planShape(a, 120);
    expect(large.plots).toBeGreaterThan(small.plots);
    // it begins at the middle and along its roads
    const first = a.plots.slice(0, 15), last = a.plots.slice(-15);
    const mean = (list: typeof first) => list.reduce((s, p) => s + Math.hypot(p.x, p.y), 0) / list.length;
    expect(mean(first)).toBeLessThan(mean(last) * 0.6);
    expect(first.filter((p) => a.streets[p.street]!.rank === 0).length).toBeGreaterThan(8);
    // a street exists by the time its first building does, and the roads out of town from the start
    a.plots.forEach((p, i) => expect(a.streets[p.street]!.order).toBeLessThanOrEqual(i));
    for (const s of a.streets) if (s.rank === 0) expect(s.order).toBe(0);
    // no two buildings on one spot, none on the market square, none on a roadway
    for (let i = 0; i < a.plots.length; i++) {
      const p = a.plots[i]!;
      expect(Math.hypot(p.x, p.y)).toBeGreaterThanOrEqual(1.25);
      for (let j = 0; j < i; j++) { const q = a.plots[j]!; expect((p.x - q.x) ** 2 + (p.y - q.y) ** 2).toBeGreaterThan(0.9); }
    }
  });

  it('two towns of one world look clearly different because of their land and their history', () => {
    const A = planCity(crossroads), B = planCity(harbour), C = planCity(valley);
    const a = planShape(A), b = planShape(B), c = planShape(C);
    // the harbour town has docks and stands back from the water; the others have neither
    expect(b.share.docks).toBeGreaterThan(0.01);
    expect(a.share.docks).toBe(0);
    expect(c.share.docks).toBe(0);
    const seaward = (p: { x: number; y: number }) => p.x * Math.cos(harbour.coast) + p.y * Math.sin(harbour.coast);
    for (const p of B.plots) expect(seaward(p)).toBeLessThan(harbour.shore + 1.5);
    expect(b.lean[0] * Math.cos(harbour.coast) + b.lean[1] * Math.sin(harbour.coast)).toBeLessThan(-3);
    expect(Math.hypot(a.lean[0], a.lean[1])).toBeLessThan(3);
    // the town that was never attacked has no wall; the one attacked twice has two, the second well outside the first
    expect(a.walls).toBe(0);
    expect(b.walls).toBe(2);
    expect(c.walls).toBe(1);
    const size = (w: { points: [number, number][] }) => Math.max(...w.points.filter((p) => !Number.isNaN(p[0])).map((p) => Math.hypot(p[0], p[1])));
    expect(size(B.walls[1]!)).toBeGreaterThan(size(B.walls[0]!) + 2);
    // a wall stops at the water, and has a gate on each road that reaches it
    expect(B.walls[0]!.points.some((p) => Number.isNaN(p[0]))).toBe(true);
    expect(A.walls.length).toBe(0);
    expect(B.walls[0]!.gates.length).toBeGreaterThan(0);
    // a wall goes up when the town reaches the size it had when it was built, and the town then sprawls past it
    expect(planShape(B, 20).walls).toBe(0);
    expect(planShape(B, 60).walls).toBe(1);
    const outside = B.plots.slice(140).filter((p) => Math.hypot(p.x, p.y) > size(B.walls[0]!)).length;
    expect(outside).toBeGreaterThan(5);
    // schools: where the site has one there is a place for it and a quarter round it
    expect(A.school).toBeNull();
    expect(B.school).not.toBeNull();
    expect(b.share.school + c.share.school).toBeGreaterThan(0);
    // the capital at a crossroads has more roads out than the valley town with one road through
    expect(a.roads).toBeGreaterThanOrEqual(4);
    expect(c.roads).toBeLessThan(a.roads);
    // the steep valley strings its town out; the plain lets it spread round
    expect(c.stretch).toBeGreaterThan(a.stretch + 0.15);
    // every town has its market at the middle, homes as its bulk and a quarter for its workshops
    for (const s of [a, b, c]) { expect(s.share.market).toBeGreaterThan(0.01); expect(s.share.homes).toBeGreaterThan(0.4); expect(s.share.workshops).toBeGreaterThan(0.05); }
  });

  it('what stands on a plot follows its quarter, its place in the town and the age', () => {
    // a young town is huts whatever the quarter
    for (const d of ['market', 'school', 'homes', 'workshops', 'docks'] as const) for (const r of [0.1, 0.5, 0.9]) expect(['hut', 'house']).toContain(buildingFor(d, 0.5, 0.2, r));
    // halls gather at the market and the docks; homes are houses
    expect(buildingFor('market', 0.9, 0.5, 0.2)).toBe('hall');
    expect(buildingFor('docks', 0.3, 0.5, 0.2)).toBe('hall');
    expect(buildingFor('homes', 0.5, 0.5, 0.5)).toBe('house');
    // towers and spires belong to a late age and the middle of town
    expect(buildingFor('market', 0.9, 0.95, 0.1)).toBe('spire');
    expect(buildingFor('homes', 0.1, 0.95, 0.1)).toBe('house');
    expect(buildingFor('homes', 0.8, 0.95, 0.1)).toBe('tower');
    // from the Age of Engines on, each age builds what the one before could not, so a town can be told by its skyline
    const kinds = (era: number) => { const out = new Set<string>(); for (const d of ['market', 'school', 'homes', 'workshops', 'docks'] as const) for (let c = 0.05; c < 1; c += 0.1) for (let r = 0.025; r < 1; r += 0.05) out.add(buildingFor(d, c, era, r)); return out; };
    const engines = kinds(0.9), signals = kinds(1.05), orbit = kinds(1.14), beyond = kinds(1.25);
    expect(engines.has('factory') && engines.has('rowhouse')).toBe(true);
    expect(kinds(0.8).has('factory')).toBe(false);
    expect(signals.has('highrise') && signals.has('slab') && signals.has('mast')).toBe(true);
    expect(engines.has('highrise')).toBe(false);
    expect(orbit.has('skytower') && orbit.has('hangar')).toBe(true);
    expect(signals.has('skytower')).toBe(false);
    expect(beyond.has('arcology') && beyond.has('needle') && beyond.has('pod') && beyond.has('disc')).toBe(true);
    expect(orbit.has('arcology') || orbit.has('needle')).toBe(false);
    // and the last age keeps almost nothing of the plain house and hall
    expect(beyond.has('house') || beyond.has('hall') || beyond.has('hut')).toBe(false);
    // a town grows with its people and its knowledge, up to the size of the plan
    expect(townPlots(1, 0.25)).toBeLessThan(townPlots(40, 0.5));
    expect(townPlots(40, 0.5)).toBeLessThan(townPlots(4000, 1.1));
    expect(townPlots(1e7, 1.2)).toBeLessThanOrEqual(MAX_PLOTS);
  });
});

import { CREW_YEARS, STAGES, buildingSites, stageOf, watchable } from '../src/render/gfx/cityplan';
import { BUILDINGS, HEIGHT, buildBuilding } from '../src/render/gfx/buildings';

describe('watch it being built (E12)', () => {
  it('a building goes up from foundation to details, and the same date always shows the same work', () => {
    const central = (i: number) => 1 - i / 200;
    // one job of the house-building crew, watched a few days at a time (at 1x a day is a second)
    const seed = 4242, plots = 60;
    let year = 1000;
    const start = buildingSites(seed, plots, year, central)[0]!;
    // go to the beginning of its next job
    while (buildingSites(seed, plots, year, central)[0]!.plot === start.plot) year += 0.001;
    const job = buildingSites(seed, plots, year, central)[0]!;
    expect(job.progress).toBeLessThan(0.02);
    const seen: string[] = [];
    let last = -1, steps = 0;
    const step = CREW_YEARS[0]! / 40;
    for (;; year += step, steps++) {
      const now = buildingSites(seed, plots, year, central)[0]!;
      if (now.plot !== job.plot) break;
      expect(now.progress).toBeGreaterThan(last);
      last = now.progress;
      const stage = stageOf(now.progress);
      if (seen[seen.length - 1] !== stage) seen.push(stage);
      expect(steps).toBeLessThan(200);
    }
    // every stage in order, over the crew's span of years, and then the crew moves on
    expect(seen).toEqual([...STAGES]);
    expect(last).toBeGreaterThan(0.95);
    expect(steps * step).toBeGreaterThan(CREW_YEARS[0]! * 0.9);
    expect(steps * step).toBeLessThan(CREW_YEARS[0]! * 1.1);
    expect(JSON.stringify(buildingSites(seed, plots, 1234.5, central))).toBe(JSON.stringify(buildingSites(seed, plots, 1234.5, central)));
    // at a day a second every job can be watched; at a year a second only the long ones
    const all = buildingSites(99, 300, 50, central);
    expect(all.filter((j) => watchable(j, 1 / 365)).length).toBe(3);
    expect(all.filter((j) => watchable(j, 1)).map((j) => j.crew)).toEqual([2]);
    expect(all.filter((j) => watchable(j, 25)).length).toBe(0);
    expect(JSON.stringify(buildingSites(seed + 1, plots, 1234.5, central))).not.toBe(JSON.stringify(buildingSites(seed, plots, 1234.5, central)));
  });

  it('a larger town has more crews, on different plots, and great works go up near the middle', () => {
    const central = (i: number) => 1 - i / 300;
    expect(buildingSites(7, 1, 500).length).toBe(0);
    expect(buildingSites(7, 10, 500).length).toBe(1);
    expect(buildingSites(7, 40, 500).length).toBe(2);
    const plotsSeen = new Set<number>();
    let middle = 0, jobs = 0;
    for (let y = 0; y < 120; y += 0.37) {
      const sites = buildingSites(99, 300, y, central);
      expect(sites.length).toBe(3);
      expect(new Set(sites.map((s) => s.plot)).size).toBe(3);
      for (const s of sites) { expect(s.plot).toBeGreaterThanOrEqual(0); expect(s.plot).toBeLessThan(300); expect(s.progress).toBeGreaterThanOrEqual(0); expect(s.progress).toBeLessThan(1); expect(s.years).toBe(CREW_YEARS[s.crew]); plotsSeen.add(s.plot); }
      const great = sites.find((s) => s.crew === 2)!;
      jobs++; if (central(great.plot) >= 0.5) middle++;
    }
    // the work moves about the town, and much of it is at the growing edge
    expect(plotsSeen.size).toBeGreaterThan(60);
    expect([...plotsSeen].filter((p) => p >= 270).length).toBeGreaterThanOrEqual(25);
    expect(middle / jobs).toBeGreaterThan(0.9);
  });

  it('there is scaffolding, a crane for each age and builders to draw, and a height for everything that rises', () => {
    for (const kind of ['scaffold', 'hoist', 'crane', 'cart'] as const) {
      expect(BUILDINGS).toContain(kind);
      const g = buildBuilding(kind);
      expect(g.getAttribute('position').count).toBeGreaterThan(20);
    }
    // the tower crane stands taller than the timber one, and both taller than a house
    const top = (kind: (typeof BUILDINGS)[number]) => { const g = buildBuilding(kind); g.computeBoundingBox(); return g.boundingBox!.max.y; };
    expect(top('crane')).toBeGreaterThan(top('hoist'));
    expect(top('hoist')).toBeGreaterThan(top('house'));
    // the heights the scaffolding reaches are the heights of the models
    for (const kind of ['hut', 'house', 'hall', 'tower', 'dome', 'spire'] as const) expect(Math.abs(top(kind) - HEIGHT[kind]!)).toBeLessThan(0.12);
  });
});

import { architectureDistance, architectureOf, describeArchitecture, materialOf } from '../src/render/gfx/architecture';
import { G, GENE_COUNT } from '../src/sim/genetics';

/** A genome with every gene at the middle, then some set by name. */
function genome(set: Partial<Record<keyof typeof GENES, number>>): Float32Array {
  const g = new Float32Array(GENE_COUNT).fill(0.5);
  for (const [k, v] of Object.entries(set)) g[GENES[k as keyof typeof GENES]] = v as number;
  return g;
}
const GENES = { Neck: G.Neck, LimbType: G.LimbType, LimbPairs: G.LimbPairs, LimbLength: G.LimbLength, BodyRatio: G.BodyRatio, Burrow: G.Burrow, Water: G.Water, Ornament: G.Ornament, Horn: G.Horn, EyeCount: G.EyeCount, Sociality: G.Sociality, Size: G.Size, Insulation: G.Insulation } as const;

describe('architecture from biology (E13)', () => {
  const walker = architectureOf(genome({ Neck: 0.9, LimbType: 0.6, LimbLength: 0.9, BodyRatio: 0.1, Burrow: 0.05, Water: 0.05 }));
  const digger = architectureOf(genome({ Neck: 0.1, LimbType: 0.6, LimbLength: 0.2, BodyRatio: 0.8, Burrow: 0.95, Water: 0.1 }));
  const flier = architectureOf(genome({ Neck: 0.4, LimbType: 0.95, LimbLength: 0.7, BodyRatio: 0.3, Burrow: 0.05, Water: 0.05 }));
  const swimmer = architectureOf(genome({ Neck: 0.2, LimbType: 0.35, LimbLength: 0.4, BodyRatio: 0.7, Burrow: 0.1, Water: 0.95 }));

  it('a people builds like the body that builds', () => {
    // tall builders build tall and narrow
    expect(walker.rise).toBeGreaterThan(1.4);
    expect(walker.girth).toBeLessThan(0.95);
    expect(walker.lift).toBe(0);
    // burrowers dig down: low, broad, round, the floor under the ground
    expect(digger.rise).toBeLessThan(0.8);
    expect(digger.girth).toBeGreaterThan(walker.girth + 0.25);
    expect(digger.lift).toBeLessThan(-0.3);
    expect(digger.round).toBeGreaterThan(0.6);
    // fliers build high perches on posts
    expect(flier.lift).toBeGreaterThan(0.9);
    expect(flier.rise).toBeGreaterThan(1);
    // a people of the water builds out into the shallows; nobody else does
    expect(swimmer.wade).toBeGreaterThan(0.6);
    expect(walker.wade + digger.wade + flier.wade).toBe(0);
    // each is unlike every other, and each is described differently
    const all = [walker, digger, flier, swimmer];
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(architectureDistance(all[i]!, all[j]!)).toBeGreaterThan(0.45);
    expect(new Set(all.map((a) => describeArchitecture(a, 'timber'))).size).toBe(4);
    expect(describeArchitecture(flier, 'timber')).toMatch(/on high posts, with no stairs/);
    expect(describeArchitecture(digger, 'stone')).toMatch(/sunk into the ground/);
    expect(describeArchitecture(swimmer, 'coral and shell')).toMatch(/out into the shallows/);
    expect(describeArchitecture(walker, 'mud brick')).toMatch(/tall and narrow, in mud brick\. Their doorways are tall/);
    // the same body always builds the same way, and every number stays in its range
    expect(JSON.stringify(architectureOf(genome({ Neck: 0.9 })))).toBe(JSON.stringify(architectureOf(genome({ Neck: 0.9 }))));
    const rng = new Float32Array(GENE_COUNT);
    for (let k = 0; k < 200; k++) {
      for (let i = 0; i < GENE_COUNT; i++) rng[i] = ((k * 7919 + i * 104729) % 1000) / 1000;
      const a = architectureOf(rng);
      expect(a.rise).toBeGreaterThanOrEqual(0.55); expect(a.rise).toBeLessThanOrEqual(1.9);
      expect(a.girth).toBeGreaterThanOrEqual(0.7); expect(a.girth).toBeLessThanOrEqual(1.5);
      expect(a.pitch).toBeGreaterThanOrEqual(0.6); expect(a.pitch).toBeLessThanOrEqual(2.2);
      expect(a.lift).toBeGreaterThanOrEqual(-0.5); expect(a.lift).toBeLessThanOrEqual(1.4);
      for (const v of [a.wade, a.round, a.ornament]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    }
  });

  it('what they build with comes from the land', () => {
    const place = { temperature: 15, moisture: 0.5, canopy: 0.1, height: 0.4, coast: false, river: 0 };
    expect(materialOf({ ...place, canopy: 0.7 }).name).toBe('timber');
    expect(materialOf({ ...place, moisture: 0.1 }).name).toBe('mud brick');
    expect(materialOf({ ...place, height: 2.2, moisture: 0.4 }).name).toBe('stone');
    expect(materialOf({ ...place, moisture: 0.9, canopy: 0.2 }).name).toBe('reed');
    expect(materialOf({ ...place, temperature: -9 }).name).toBe('packed snow');
    expect(materialOf({ ...place, coast: true, temperature: 24 }, 0.9).name).toBe('coral and shell');
    expect(materialOf({ ...place, coast: true, temperature: 24 }, 0).name).not.toBe('coral and shell');
    // different materials are different colours
    const colours = [materialOf({ ...place, canopy: 0.7 }), materialOf({ ...place, moisture: 0.1 }), materialOf({ ...place, temperature: -9 })].map((m) => m.wall.join(','));
    expect(new Set(colours).size).toBe(3);
  });

  it('builders who dig build domes where others raise towers, and fliers build towers to live in', () => {
    let towers = 0, domes = 0, perches = 0, plainTowers = 0;
    for (let k = 0; k < 400; k++) {
      const r = (k * 37 % 400) / 400, central = (k * 91 % 400) / 400;
      const d = (['market', 'school', 'homes', 'workshops', 'docks'] as const)[k % 5]!;
      const mine = buildingFor(d, central, 0.7, r, digger), plain = buildingFor(d, central, 0.7, r), theirs = buildingFor(d, central, 0.7, r, flier);
      if (mine === 'tower' || mine === 'spire') towers++;
      if (mine === 'dome') domes++;
      if (plain === 'tower') plainTowers++;
      if (theirs === 'tower') perches++;
    }
    expect(towers).toBe(0);
    expect(domes).toBeGreaterThan(20);
    expect(perches).toBeGreaterThan(plainTowers + 20);
  });
});

import { FASHION_YEARS, OLDEST_STANDING, ROOF_SHAPES, borrowFashion, builtTech, builtYear, fashionDistance, fashionOf, roofCode, roofHip, roofPitch } from '../src/render/gfx/architecture';
import { turnHue } from '../src/render/gfx/buildings';

describe('architectural styles over time (E14)', () => {
  it('roofs have shapes as well as pitches: gabled, half-hipped or hipped, by the fashion of the people and the age', () => {
    // every fashion has one of the three shapes; across many peoples all three are in use; one people changes its roofs over the millennia, slowly
    const seen = new Set<number>();
    for (let c = 1; c <= 60; c++) { const f = fashionOf(7919 * c + 17, 3000); expect(ROOF_SHAPES).toContain(f.roof); seen.add(f.roof); }
    expect(seen.size).toBe(3);
    const a = 7919 * 3 + 17;
    let changes = 0, last = fashionOf(a, 0).roof;
    for (let y = 25; y <= 20000; y += 25) { const r = fashionOf(a, y).roof; if (r !== last) { changes++; last = r; } }
    expect(changes).toBeGreaterThan(3);
    // (far fewer changes than there are generations: a roof's shape outlasts the people who chose it)
    expect(changes).toBeLessThan(80);
    // the shape travels to the renderer in one number with the pitch, and comes apart again exactly
    for (const pitch of [0.5, 1, 1.73, 2.4]) for (const roof of ROOF_SHAPES) {
      const code = roofCode(pitch, roof);
      expect(roofPitch(code)).toBeCloseTo(pitch, 6);
      expect(roofHip(code)).toBe(roof);
    }
    // a pitch with no shape given is a gable, as every building was before
    expect(roofHip(1.3)).toBe(0);
    expect(roofPitch(1.3)).toBeCloseTo(1.3, 9);
    // a people that borrows most of its neighbour's fashions takes the roof with them
    const own = { ...fashionOf(a, 900), roof: 0 }, other = { ...fashionOf(a + 7919, 900), roof: 1 };
    expect(borrowFashion(own, other, 0.3).roof).toBe(0);
    expect(borrowFashion(own, other, 0.7).roof).toBe(1);
  });

  it('a culture\'s fashion drifts with the centuries, and no two cultures keep step', () => {
    const a = 7919 * 3 + 17, b = 7919 * 4 + 17;
    // the same culture in the same year is always the same; a generation changes little, a few centuries a lot
    expect(JSON.stringify(fashionOf(a, 2500))).toBe(JSON.stringify(fashionOf(a, 2500)));
    let near = 0, far = 0, apart = 0;
    for (let y = 0; y < 20000; y += 173) {
      near += fashionDistance(fashionOf(a, y), fashionOf(a, y + 25));
      far += fashionDistance(fashionOf(a, y), fashionOf(a, y + FASHION_YEARS * 2));
      apart += fashionDistance(fashionOf(a, y), fashionOf(b, y));
      const f = fashionOf(a, y);
      expect(f.pitch).toBeGreaterThanOrEqual(0.65); expect(f.pitch).toBeLessThanOrEqual(1.55);
      expect(f.windows).toBeGreaterThanOrEqual(0.7); expect(f.windows).toBeLessThanOrEqual(1.5);
      expect(Math.abs(f.ornament)).toBeLessThanOrEqual(0.35);
      expect(Math.abs(f.hue)).toBeLessThanOrEqual(0.12);
    }
    const n = Math.ceil(20000 / 173);
    expect(near / n).toBeLessThan(0.08);
    expect(far / n).toBeGreaterThan(0.3);
    expect(far / n).toBeGreaterThan((near / n) * 5);
    expect(apart / n).toBeGreaterThan(0.3);
    // borrowing brings a culture's fashion toward that of the one it trades with
    const own = fashionOf(a, 900), other = fashionOf(b, 900);
    const mixed = borrowFashion(own, other, 0.5);
    expect(fashionDistance(mixed, other)).toBeLessThan(fashionDistance(own, other) * 0.6);
    expect(fashionDistance(borrowFashion(own, other, 0), own)).toBe(0);
  });

  it('a city\'s centre and edge are of different periods', () => {
    const founded = 1000, now = 4000, plots = 240, culture = 7919 * 2 + 17;
    // the first plots are old, the last are new, in order
    expect(builtYear(0, plots, founded, now)).toBe(now - OLDEST_STANDING);
    expect(builtYear(plots - 1, plots, founded, now)).toBe(now);
    for (let k = 1; k < plots; k++) expect(builtYear(k, plots, founded, now)).toBeGreaterThan(builtYear(k - 1, plots, founded, now));
    // a young town has no buildings older than itself
    expect(builtYear(0, plots, 3900, now)).toBe(3900);
    // and what a plot is made of follows what was known when it was built
    expect(builtTech(0, plots, 1.0)).toBeCloseTo(0.22);
    expect(builtTech(plots - 1, plots, 1.0)).toBeCloseTo(1.0);
    expect(builtTech(plots / 2, plots, 1.0)).toBeGreaterThan(0.5);
    // the look of the middle and of the edge differ as two periods do, in most towns
    let different = 0;
    for (let town = 0; town < 40; town++) {
      const c = culture + town * 7919, t0 = 500 + town * 613;
      const centre = fashionOf(c, builtYear(4, plots, t0, t0 + 2400)), edge = fashionOf(c, builtYear(plots - 4, plots, t0, t0 + 2400));
      if (fashionDistance(centre, edge) > 0.25) different++;
      // neighbours on one street were built in the same years and look alike
      expect(fashionDistance(fashionOf(c, builtYear(100, plots, t0, t0 + 2400)), fashionOf(c, builtYear(102, plots, t0, t0 + 2400)))).toBeLessThan(0.08);
    }
    expect(different).toBeGreaterThanOrEqual(28);
  });

  it('roof colours turn with the fashion without leaving the range of colour', () => {
    const base = [0.2, 0.7, 0.9];
    const same = turnHue(base, 0, 1);
    for (let k = 0; k < 3; k++) expect(same[k]).toBeCloseTo(base[k]!, 5);
    const turned = turnHue(base, 0.12, 1);
    expect(Math.abs(turned[0]! - base[0]!) + Math.abs(turned[1]! - base[1]!) + Math.abs(turned[2]! - base[2]!)).toBeGreaterThan(0.15);
    // a turn keeps the brightness, a tone changes it
    expect(turned[0]! + turned[1]! + turned[2]!).toBeCloseTo(base[0]! + base[1]! + base[2]!, 1);
    expect(turnHue(base, 0, 0.75)[2]).toBeCloseTo(0.675, 5);
    for (const v of turnHue([1, 1, 0.9], -0.12, 1.2)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
  });
});

describe('walls that can curve', () => {
  it('cutting a building by height leaves no edge climbing further than asked, and the same surface', async () => {
    const { buildBuilding, cutByHeight } = await import('../src/render/gfx/buildings');
    const area = (g: ReturnType<typeof buildBuilding>): [number, number] => {
      const q = g.index ? g.toNonIndexed() : g, p = q.getAttribute('position');
      let sum = 0, climb = 0;
      for (let i = 0; i < p.count; i += 3) {
        const v = [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]) as [number[], number[], number[]];
        const a = v[1].map((x, k) => x - v[0][k]!), b = v[2].map((x, k) => x - v[0][k]!);
        sum += Math.hypot(a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!) / 2;
        // (above the ground: nothing bends below it)
        const up = v.map((x) => Math.max(0, x[1]!));
        climb = Math.max(climb, Math.max(...up) - Math.min(...up));
      }
      return [sum, climb];
    };
    const whole = buildBuilding('highrise'), [before] = area(whole), [after, climb] = area(cutByHeight(whole, 0.6));
    expect(climb).toBeLessThanOrEqual(0.6);
    expect(after).toBeCloseTo(before, 3);
  });
});

describe('quarters of a late city', () => {
  it('a city has several kinds of quarter, neighbours share one, and it is the same each time', async () => {
    const { inQuarter, quarterOf } = await import('../src/render/gfx/buildings');
    const seen = new Set<string>();
    for (let x = -14; x <= 14; x++) for (let y = -14; y <= 14; y++) { seen.add(quarterOf(x, y, 42)); expect(quarterOf(x, y, 42)).toBe(quarterOf(x, y, 42)); }
    expect(seen.size).toBeGreaterThanOrEqual(4);
    expect(inQuarter('plain', 'slab', 1.1, 0.1)).toBe('slab');
    expect(inQuarter('gardens', 'slab', 1.1, 0.1)).toBe('garden');
  });
});
