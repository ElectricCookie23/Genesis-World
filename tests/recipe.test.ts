import { colourKey } from '../src/render/gfx/look';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { worldRecipe, STAR_CLASSES, STAR_ODDS, type StarType } from '../src/shared/recipe';
import { Simulation } from '../src/sim/simulation';
import { updateTemperature } from '../src/sim/climate';

const seeds = Array.from({ length: 4000 }, (_, i) => `recipe-${i}`);
const findSeed = (t: StarType) => seeds.find((s) => worldRecipe(s).star === t)!;

describe('the world recipe', () => {
  it('is the same for the same seed', () => {
    expect(worldRecipe('basalt-vale-202')).toEqual(worldRecipe('basalt-vale-202'));
  });

  it('draws stars in the stated proportions, red dwarfs the most common', () => {
    const n: Record<string, number> = {};
    for (const s of seeds) n[worldRecipe(s).star] = (n[worldRecipe(s).star] ?? 0) + 1;
    for (const [t, p] of STAR_ODDS) expect(Math.abs(n[t]! / seeds.length - p)).toBeLessThan(0.03);
    expect(STAR_ODDS.reduce((a, [, p]) => a + p, 0)).toBeCloseTo(1, 6);
  });

  it('follows the physics: heavier stars are brighter and shorter-lived', () => {
    const order: StarType[] = ['red', 'orange', 'yellow', 'white', 'blue-white'];
    for (let i = 1; i < order.length; i++) {
      const a = STAR_CLASSES[order[i - 1]!], b = STAR_CLASSES[order[i]!];
      expect(b.mass).toBeGreaterThan(a.mass);
      expect(b.luminosity).toBeGreaterThan(a.luminosity);
      expect(b.lifeGyr).toBeLessThan(a.lifeGyr);
      // t ≈ 10 Gyr · M / L, within a factor of two
      const t = (10 * b.mass) / b.luminosity;
      expect(b.lifeGyr / t).toBeGreaterThan(0.5);
      expect(b.lifeGyr / t).toBeLessThan(2);
    }
  });

  it('cites only works that are in the science library', () => {
    const src = readFileSync('src/shared/recipe.ts', 'utf8');
    const lib = JSON.parse(readFileSync('docs/science/library.json', 'utf8'));
    const works: { doi: string }[] = Array.isArray(lib) ? lib : lib.works;
    const have = new Set(works.map((w) => w.doi.toLowerCase()));
    const cited = [...src.matchAll(/10\.\d{4,}\/[^\s,;)]+/g)].map((m) => m[0].replace(/[.]$/, '').toLowerCase());
    expect(cited.length).toBeGreaterThan(10);
    for (const d of cited) expect(have.has(d), d).toBe(true);
  });

  it('a red dwarf world lives longer, flares while young, and its axis is held upright', () => {
    const red = new Simulation(findSeed('red'), 6);
    const sun = new Simulation(findSeed('yellow'), 6);
    expect(red.cosmos.giantAt).toBeGreaterThan(sun.cosmos.giantAt * 1.5);
    expect(red.recipe.flareRate).toBeGreaterThan(0);
    expect(sun.recipe.flareRate).toBe(0);
    expect((red.climate.tilt * 180) / Math.PI).toBeLessThanOrEqual(8.01);
  });

  it('the same ice cools a world less under a red star than under a white one', () => {
    const cooled = (star: StarType): number => {
      const { world, climate, recipe } = new Simulation(findSeed(star), 6);
      const at = (ice: number): number => { climate.iceFraction = ice; updateTemperature(world, climate, 0, -1, recipe.starClass.iceCools); return climate.globalOffset; };
      return at(0) - at(0.5);
    };
    expect(cooled('red')).toBeGreaterThan(0);
    expect(cooled('yellow')).toBeGreaterThan(cooled('red') * 2);
    expect(cooled('white')).toBeGreaterThan(cooled('yellow'));
  });

  it('a blue-white star burns out sooner', () => {
    const hot = new Simulation(findSeed('blue-white'), 6);
    expect(hot.cosmos.giantAt).toBeLessThan(500e6);
    expect(hot.cosmos.brightAt).toBeLessThan(380e6);
  });
});

describe('the colours told to the player', () => {
  it('name the water, the sky and the leaves of every world, with a reason for each', () => {
    for (let i = 0; i < 60; i++) for (const k of colourKey(`world-${i}`)) { expect(k.why).toMatch(/\.$/); expect(k.css).toMatch(/^rgb\(\d+ \d+ \d+\)$/); expect(k.name).toBeTruthy(); }
    expect(new Set(Array.from({ length: 60 }, (_, i) => colourKey(`world-${i}`)[0]!.name)).size).toBeGreaterThan(6);
  });
});
