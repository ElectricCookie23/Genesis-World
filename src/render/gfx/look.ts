// The look of a world, derived from its seed: what kind of star it circles, what its air is made of,
// what minerals colour its seas and rocks, and what pigments its plants use. Nothing here is Earth's.
import { Vector3 } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { RNG, hashSeed } from '../../sim/rng';
import { REAL_PLANETS, type RealPlanet } from './exoplanets';

import { worldRecipe, type StarType } from '../../shared/recipe';
export type { StarType };

export interface WorldLook {
  /** The real planet this world's star is taken from (none is known yet that circles a white or blue-white star and could be like this). */
  twin?: RealPlanet;
  star: StarType;
  starName: string;
  /** Colour of direct starlight (linear RGB, about unit brightness). */
  starColor: [number, number, number];
  /** Angular size of the star's disc relative to the default. */
  starSize: number;
  /** The companion sun, where the world has one: its colour, its size beside the main star, how far behind it trails
   *  (radians: small is a close pair that sets together) and how far above or below its path it rides. */
  star2Color: [number, number, number];
  star2Size: number;
  star2Angle: number;
  star2Lift: number;
  /** The moon: its size, the lean of its path, where on it the moon starts and how fast it goes round; and the same for a second moon. */
  moonSize: number;
  moonTilt: number;
  moonStart: number;
  moonPace: number;
  moon2Size: number;
  moon2Tilt: number;
  moon2Pace: number;
  skyName: string;
  skyWhy: string;
  /** Rayleigh scattering colour: which wavelengths the air scatters most. This is the colour of the day sky. */
  skyColor: [number, number, number];
  /** Colour of sunsets and haze (what is left after the scattering). */
  duskColor: [number, number, number];
  airDensity: number;
  oceanName: string;
  oceanWhy: string;
  oceanShallow: [number, number, number];
  oceanDeep: [number, number, number];
  rockA: [number, number, number];
  rockB: [number, number, number];
  rockC: [number, number, number];
  sand: [number, number, number];
  soil: [number, number, number];
  /** Plant pigments: the leaf-hue gene runs from pigmentA to pigmentB. */
  pigmentName: string;
  pigmentWhy: string;
  pigmentA: [number, number, number];
  pigmentB: [number, number, number];
  moonName: string;
  moonTint: [number, number, number];
  auroraLow: [number, number, number];
  auroraHigh: [number, number, number];
}

type RGB = [number, number, number];
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const jitter = (c: RGB, r: RNG, amount: number): RGB => [Math.max(0, c[0] * (1 + (r.next() - 0.5) * amount)), Math.max(0, c[1] * (1 + (r.next() - 0.5) * amount)), Math.max(0, c[2] * (1 + (r.next() - 0.5) * amount))];

/** The colour of something this hot (linear RGB, the brightest part 1), as an eye that has grown used to it would see it. */
export function starLight(kelvin: number): RGB {
  const t = kelvin / 100;
  const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755), b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04, red = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  const c = [red, g, b].map((v) => Math.pow(Math.max(0, Math.min(255, v)) / 255, 2.2)) as RGB;
  return mixRGB(c, [1, 1, 1], 0.22);
}

/** Why leaves have the colour they have, by the light they live on (Kiang et al. 2007, 10.1089/ast.2006.0108). */
const LEAF_WHY = {
  orange: 'This star gives little light, so leaves take in nearly all of it and look dark.',
  yellow: 'Leaves take the light this star gives most of, and throw back the rest.',
  'blue-white': 'This star\'s light is fierce, so leaves throw much of it back and look pale.',
};

/** A world's colours and what makes them, for telling the player. The colours are given as CSS. */
export function colourKey(seed: string): { what: string; name: string; why: string; css: string }[] {
  const l = worldLook(seed), css = (c: RGB) => `rgb(${c.map((x) => Math.round(255 * Math.pow(Math.min(1, x), 1 / 2.2))).join(' ')})`;
  return [
    { what: 'Water', name: l.oceanName, why: l.oceanWhy, css: css(mixRGB(l.oceanShallow, l.oceanDeep, 0.4)) },
    { what: 'Sky', name: l.skyName, why: l.skyWhy, css: css(l.skyColor) },
    { what: 'Leaves', name: l.pigmentName, why: l.pigmentWhy, css: css(l.pigmentA) },
  ];
}

/** Everything about a world's look follows from its seed, so a seed code reproduces it exactly. */
export function worldLook(seed: string): WorldLook {
  const r = new RNG(hashSeed(`look:${seed}`));
  // the star comes from the world's recipe (src/shared/recipe.ts), which the simulation reads too, so the sun in the sky
  // and the sun in the rules are the same star; the draw is still taken so every colour after it stays where it was
  r.next();
  const star: StarType = worldRecipe(seed).star;
  // colour, size of the disc, and strength of the light: a red dwarf is a huge dim ember, a blue-white star a small fierce point
  const STARS: Record<StarType, { name: string; color: RGB; size: number; power: number }> = {
    red: { name: 'a red dwarf', color: [1.0, 0.4, 0.22], size: 2.2, power: 0.78 },
    orange: { name: 'an orange dwarf', color: [1.0, 0.62, 0.36], size: 1.5, power: 0.9 },
    yellow: { name: 'a yellow star', color: [1.0, 0.93, 0.78], size: 1, power: 1 },
    white: { name: 'a white star', color: [1.0, 0.98, 0.96], size: 0.85, power: 1.12 },
    'blue-white': { name: 'a blue-white star', color: [0.78, 0.88, 1.0], size: 0.65, power: 1.22 },
  };
  // a star of this kind that is known to have a planet like this one, where there is one
  const known = REAL_PLANETS.filter((p) => (star === 'red' ? p.star < 3300 : star === 'orange' ? p.star >= 3300 && p.star < 4500 : star === 'yellow' && p.star >= 4500));
  const twin = known.length ? new RNG(hashSeed(`twin:${seed}`)).pick(known) : undefined;
  const starColor = twin ? starLight(twin.star) : STARS[star].color;
  // the sky's bodies are rolled on their own stream, so the colours of a world do not depend on them
  const sk = new RNG(hashSeed(`sky:${seed}`));
  const rolled = STARS[star].size * sk.range(0.85, 1.2), size = twin ? Math.max(0.7, Math.min(4.2, twin.sun)) : rolled, power = STARS[star].power * sk.range(0.9, 1.1);
  const kinds = Object.keys(STARS) as StarType[];
  const mate = STARS[kinds[sk.int(kinds.length)]!];
  // half of all pairs are close, and rise and set together
  const star2Angle = sk.chance(0.5) ? sk.range(0.1, 0.3) : sk.range(0.5, 1.4);
  // air: the gas mix decides which colours scatter
  // (`why` is told to the player, so it has to be true on a young world too: minerals and gases, not living things)
  const skies: { name: string; why: string; sky: RGB; dusk: RGB; density: [number, number]; oxygen?: true }[] = [
    { name: 'teal', why: 'Methane in the air swallows red light, as on Uranus and Neptune.', sky: [0.18, 0.72, 0.78], dusk: [1.0, 0.45, 0.6], density: [0.8, 1.3], oxygen: true },
    { name: 'amber', why: 'Dust and droplets of sulphur swallow blue light, as on Venus.', sky: [0.95, 0.62, 0.28], dusk: [0.45, 0.6, 1.0], density: [1.0, 1.6] },
    { name: 'lavender', why: 'The air is thin and clean, and scatters the violet end of the light most.', sky: [0.55, 0.45, 0.95], dusk: [1.0, 0.5, 0.3], density: [0.6, 1.0] },
    { name: 'pale green', why: 'There are traces of chlorine in the air, a yellow-green gas.', sky: [0.5, 0.85, 0.5], dusk: [1.0, 0.6, 0.75], density: [0.8, 1.2], oxygen: true },
    { name: 'deep blue', why: 'Clear, dense air scatters blue light more than red, as on Earth.', sky: [0.2, 0.42, 1.0], dusk: [1.0, 0.42, 0.18], density: [1.0, 1.5], oxygen: true },
    { name: 'rose', why: 'Fine rust hangs in the air, as on Mars. There too, sunsets are blue.', sky: [0.95, 0.5, 0.55], dusk: [0.5, 0.7, 1.0], density: [0.7, 1.2] },
    { name: 'copper brown', why: 'Lightning has made nitrogen dioxide, the brown gas in city smog.', sky: [0.85, 0.42, 0.2], dusk: [1.0, 0.75, 0.45], density: [0.9, 1.3] },
    { name: 'violet', why: 'Iodine rises from the sea as a violet vapour.', sky: [0.66, 0.3, 0.85], dusk: [1.0, 0.7, 0.3], density: [0.8, 1.2] },
    { name: 'pearl white', why: 'A fine mist of water scatters every colour alike.', sky: [0.8, 0.86, 0.92], dusk: [1.0, 0.6, 0.4], density: [1.1, 1.5], oxygen: true },
  ];
  // warm stars favour warm skies only weakly: any air can go with any star
  const sky = skies[r.int(skies.length)]!;
  const seas: { name: string; why: string; shallow: RGB; deep: RGB }[] = [
    { name: 'jade green', why: 'Fine grains of iron swallow blue and red light. Earth\'s seas may have looked like this before there was oxygen.', shallow: [0.1, 0.62, 0.4], deep: [0.0, 0.085, 0.045] },
    { name: 'violet', why: 'Chromium, washed out of the rock, turns water violet.', shallow: [0.42, 0.3, 0.72], deep: [0.05, 0.008, 0.13] },
    { name: 'deep blue', why: 'It is nearly pure water, which swallows red light and gives back blue, as on Earth.', shallow: [0.1, 0.45, 0.85], deep: [0.0, 0.02, 0.12] },
    { name: 'copper green', why: 'Copper from the rock is dissolved in it.', shallow: [0.25, 0.7, 0.55], deep: [0.0, 0.075, 0.07] },
    { name: 'wine red', why: 'Cobalt from the rock is dissolved in it.', shallow: [0.62, 0.2, 0.32], deep: [0.11, 0.004, 0.028] },
    { name: 'milky turquoise', why: 'Fine silica from hot springs hangs in it, as in Iceland\'s Blue Lagoon.', shallow: [0.45, 0.8, 0.78], deep: [0.015, 0.14, 0.17] },
    { name: 'rust orange', why: 'It is acid and full of dissolved iron, like the Rio Tinto in Spain.', shallow: [0.8, 0.4, 0.12], deep: [0.16, 0.035, 0.0] },
    { name: 'cloudy gold', why: 'Vents on the sea bed fill it with fine grains of sulphur.', shallow: [0.8, 0.72, 0.3], deep: [0.16, 0.105, 0.003] },
    { name: 'black', why: 'Grains of iron sulphide darken it, the mineral that makes mud black where there is no oxygen.', shallow: [0.2, 0.22, 0.25], deep: [0.015, 0.017, 0.022] },
  ];
  const sea = seas[r.int(seas.length)]!;
  const rocks: RGB[] = [[0.42, 0.2, 0.14], [0.2, 0.22, 0.27], [0.55, 0.42, 0.22], [0.12, 0.11, 0.12], [0.6, 0.56, 0.5], [0.3, 0.16, 0.3], [0.2, 0.3, 0.26], [0.62, 0.3, 0.12]];
  const pick = () => rocks[r.int(rocks.length)]!;
  const rockA = jitter(pick(), r, 0.25), rockB = jitter(pick(), r, 0.25), rockC = jitter(pick(), r, 0.25);
  const sand = jitter(mixRGB(rockA, [0.8, 0.7, 0.5], 0.55), r, 0.2);
  const soil = jitter(mixRGB(rockB, [0.22, 0.14, 0.1], 0.5), r, 0.2);
  // pigments follow the star: plants evolve to use the light there is
  const pigments: Record<'orange' | 'yellow' | 'blue-white', { name: string; a: RGB; b: RGB }[]> = {
    orange: [
      { name: 'deep crimson to near-black', a: [0.32, 0.03, 0.05], b: [0.06, 0.02, 0.05] },
      { name: 'purple to wine red', a: [0.22, 0.04, 0.26], b: [0.36, 0.05, 0.1] },
      { name: 'rust to violet-black', a: [0.4, 0.14, 0.04], b: [0.08, 0.03, 0.1] },
    ],
    yellow: [
      { name: 'indigo to magenta', a: [0.1, 0.08, 0.38], b: [0.42, 0.06, 0.3] },
      { name: 'blue-teal to ochre', a: [0.03, 0.26, 0.3], b: [0.45, 0.32, 0.06] },
      { name: 'copper to plum', a: [0.4, 0.22, 0.08], b: [0.24, 0.07, 0.2] },
    ],
    'blue-white': [
      { name: 'teal to silver', a: [0.03, 0.34, 0.32], b: [0.5, 0.56, 0.56] },
      { name: 'gold to pale teal', a: [0.5, 0.38, 0.06], b: [0.2, 0.5, 0.45] },
      { name: 'silver-blue to amber', a: [0.34, 0.42, 0.5], b: [0.5, 0.3, 0.05] },
    ],
  };
  const leaf = star === 'red' ? 'orange' : star === 'white' ? 'yellow' : star;
  const pg = pigments[leaf][r.int(3)]!;
  const moons: { name: string; tint: RGB }[] = [
    { name: 'pale ochre', tint: [1.0, 0.88, 0.62] }, { name: 'rust', tint: [1.0, 0.62, 0.45] }, { name: 'bone white', tint: [0.96, 0.95, 0.9] },
    { name: 'blue-grey', tint: [0.72, 0.8, 0.95] },
  ];
  const moon = moons[r.int(moons.length)]!;
  // aurora colours come from the gases that glow: oxygen green and violet, or reds and pinks without it
  const oxygenRich = !!sky.oxygen;
  return {
    ...(twin ? { twin } : {}),
    star, starName: STARS[star].name,
    starColor: jitter(starColor, r, 0.06).map((c) => c * power) as RGB, starSize: size,
    star2Color: mate.color, star2Size: sk.range(0.5, 1.1) * Math.min(size, mate.size), star2Angle, star2Lift: sk.range(-0.12, 0.2),
    moonSize: sk.range(0.55, 1.6), moonTilt: sk.range(0.03, 0.5), moonStart: sk.range(0, Math.PI * 2), moonPace: sk.range(0.6, 1.8),
    moon2Size: sk.range(0.25, 0.7), moon2Tilt: sk.range(0.1, 0.7), moon2Pace: sk.range(1.6, 3.2),
    skyName: sky.name, skyWhy: sky.why, skyColor: jitter(sky.sky, r, 0.12), duskColor: sky.dusk, airDensity: r.range(sky.density[0], sky.density[1]),
    oceanName: sea.name, oceanWhy: sea.why, oceanShallow: jitter(sea.shallow, r, 0.12), oceanDeep: sea.deep,
    rockA, rockB, rockC, sand, soil,
    pigmentName: pg.name, pigmentWhy: LEAF_WHY[leaf], pigmentA: jitter(pg.a, r, 0.15), pigmentB: jitter(pg.b, r, 0.15),
    moonName: moon.name, moonTint: moon.tint,
    auroraLow: oxygenRich ? [0.15, 1.0, 0.5] : [1.0, 0.25, 0.35],
    auroraHigh: oxygenRich ? [0.55, 0.25, 1.0] : [1.0, 0.45, 0.8],
  };
}

const v = (c: RGB) => uniform(new Vector3(c[0], c[1], c[2]));
/** Uniforms every material reads the world's look from. */
export const uLook = {
  star: v([1, 0.95, 0.85]), sky: v([0.2, 0.42, 1]), dusk: v([1, 0.42, 0.18]), air: uniform(1),
  oceanShallow: v([0.1, 0.5, 0.5]), oceanDeep: v([0, 0.03, 0.1]),
  rockA: v([0.4, 0.3, 0.25]), rockB: v([0.25, 0.25, 0.28]), rockC: v([0.5, 0.4, 0.3]), sand: v([0.7, 0.6, 0.4]), soil: v([0.25, 0.18, 0.12]),
  pigmentA: v([0.1, 0.3, 0.1]), pigmentB: v([0.3, 0.3, 0.05]), moon: v([1, 1, 1]), auroraLow: v([0.15, 1, 0.5]), auroraHigh: v([0.55, 0.25, 1]),
  starSize: uniform(1), star2: v([0.75, 0.86, 1]), star2Size: uniform(1),
};

export function applyLook(look: WorldLook): void {
  const set = (u: { value: unknown }, c: RGB) => (u.value as Vector3).set(c[0], c[1], c[2]);
  set(uLook.star, look.starColor); set(uLook.sky, look.skyColor); set(uLook.dusk, look.duskColor);
  uLook.air.value = look.airDensity;
  set(uLook.oceanShallow, look.oceanShallow); set(uLook.oceanDeep, look.oceanDeep);
  set(uLook.rockA, look.rockA); set(uLook.rockB, look.rockB); set(uLook.rockC, look.rockC); set(uLook.sand, look.sand); set(uLook.soil, look.soil);
  set(uLook.pigmentA, look.pigmentA); set(uLook.pigmentB, look.pigmentB); set(uLook.moon, look.moonTint);
  set(uLook.auroraLow, look.auroraLow); set(uLook.auroraHigh, look.auroraHigh);
  uLook.starSize.value = look.starSize;
  set(uLook.star2, look.star2Color); uLook.star2Size.value = look.star2Size;
}
