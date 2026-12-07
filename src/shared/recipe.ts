// The recipe of a world: the facts about its star and its sky that follow from its seed, before anything happens on it.
// Every number here is taken from (or simplified from) a peer-reviewed source in the science library, docs/science/library.json,
// and the DOI is written beside it. The world is alien; the physics that decides what kind of world it is, is not.
//
// Both the simulation (how the world behaves) and the picture (how it looks) read this, so a red sun in the sky is
// a red dwarf in the rules too.
import { Math } from './dmath';
import { RNG, hashSeed } from '../sim/rng';

export type StarType = 'red' | 'orange' | 'yellow' | 'white' | 'blue-white';

export interface StarClass {
  /** Spectral class, as astronomers write it. */
  spectral: 'M' | 'K' | 'G' | 'F' | 'A';
  /** Typical mass, in suns. */
  mass: number;
  /** Typical surface temperature, kelvin. */
  kelvin: number;
  /** Light given out, in suns. */
  luminosity: number;
  /** Time on the main sequence (its long steady life), billions of years. */
  lifeGyr: number;
  /** Share of stars of this kind that have a stellar companion. */
  companions: number;
  /** Strong flares a year when the star is young (scaled into game time below). 0: flares too weak to matter at a habitable distance. */
  youngFlares: number;
  /** Whether a planet warm enough for water is close enough that tides stop its spin and settle its axis upright. */
  tideLocked: boolean;
  /** How strongly ice cools a world under this star's light, against ice under the Sun's. */
  iceCools: number;
}

/**
 * The kinds of star.
 * - Mass, temperature and light: main-sequence values. Light from mass follows L ∝ M^~4 above half a sun and steeper
 *   below it (mass-luminosity relation for M dwarfs, Benedict et al. 2016, 10.3847/0004-6256/152/5/141;
 *   intermediate-mass stars, Malkov 2007, 10.1111/j.1365-2966.2007.12086.x).
 * - Lifetime: t ≈ 10 Gyr · M / L (the fuel a star has over the rate it burns it).
 * - Companions: multiplicity surveys. M dwarfs about 27% (Ward-Duong et al. 2015, 10.1093/mnras/stv384),
 *   Sun-like stars 46% (Raghavan et al. 2010, 10.1088/0067-0049/190/1/1), F stars about 50%
 *   (Tokovinin 2012, 10.1088/0067-0049/203/2/30), A stars about 44% or more within 75 pc (De Rosa et al. 2014, 10.1093/mnras/stt1932).
 * - Flares: young M dwarfs flare often and strongly, and flare less as they age; K dwarfs much less
 *   (Davenport et al. 2019, 10.3847/1538-4357/aafb76; HAZMAT IV, Loyd et al. 2018, 10.3847/1538-4357/aae2ae;
 *   rotation and XUV through a star's life, Johnstone et al. 2021, 10.1051/0004-6361/202038407).
 * - Tidal locking: around M dwarfs the habitable zone lies so close that the planet's spin is slowed to match its orbit
 *   (Kasting et al. 1993, 10.1006/icar.1993.1010; circulation of synchronous planets, Haqq-Misra et al. 2018, 10.3847/1538-4357/aa9f1f).
 * - Ice: it throws visible light back and soaks up the near infrared a cool star mostly gives, so ice ages hardly feed
 *   themselves around red stars (von Paris et al. 2013, 10.1089/ast.2013.0993), and by the same rule do so more around hot
 *   ones. The sizes are ours.
 */
export const STAR_CLASSES: Record<StarType, StarClass> = {
  red: { spectral: 'M', mass: 0.35, kelvin: 3300, luminosity: 0.015, lifeGyr: 200, companions: 0.27, youngFlares: 20, tideLocked: true, iceCools: 0.35 },
  orange: { spectral: 'K', mass: 0.75, kelvin: 4600, luminosity: 0.3, lifeGyr: 25, companions: 0.41, youngFlares: 2, tideLocked: false, iceCools: 0.7 },
  yellow: { spectral: 'G', mass: 1.0, kelvin: 5770, luminosity: 1, lifeGyr: 10, companions: 0.46, youngFlares: 0, tideLocked: false, iceCools: 1 },
  white: { spectral: 'F', mass: 1.35, kelvin: 6600, luminosity: 3.2, lifeGyr: 4.2, companions: 0.5, youngFlares: 0, tideLocked: false, iceCools: 1.35 },
  'blue-white': { spectral: 'A', mass: 2.0, kelvin: 8600, luminosity: 16, lifeGyr: 1.25, companions: 0.44, youngFlares: 0, tideLocked: false, iceCools: 1.5 },
};

/**
 * How often each kind of star is the sun of a world like this.
 * By number, the stars near the Sun are about 75% M, 12% K, 7.5% G, 3% F and 0.6% A (the initial mass function:
 * Bastian et al. 2010, 10.1146/annurev-astro-082708-101642). Rocky planets in the habitable zone
 * are common around M dwarfs (Kopparapu 2013, 10.1088/2041-8205/767/1/l8; HADES,
 * Pinamonti et al. 2022, 10.1051/0004-6361/202142828). This is a game where life has to have time to begin, and players
 * should meet every kind of sun, so the counts are flattened: M is still the most common, and A, whose steady life is
 * shorter than the time Earth took to grow complex life, is the rarest.
 */
export const STAR_ODDS: [StarType, number][] = [
  ['red', 0.4],
  ['orange', 0.26],
  ['yellow', 0.2],
  ['white', 0.1],
  ['blue-white', 0.04],
];

export interface WorldRecipe {
  star: StarType;
  starClass: StarClass;
  /** The roll that chose the star (0..1), shared with the picture so its other colours stay where they were. */
  starRoll: number;
  /** How a game year of the star's life compares with a Sun-like star's: >1 lives longer, <1 shorter (clamped for play). */
  lifeScale: number;
  /** Chance a world of this seed has a second sun that a planet can still keep a steady orbit around (or beside). */
  binaryChance: number;
  /** Natural strong flares per game year while young, and the year by which that has fallen to a third. */
  flareRate: number;
  flareFade: number;
  /** Axial tilt range, degrees. */
  tiltRange: [number, number];
  /** Chance of no moon, and of two moons (one is the rest). */
  noMoon: number;
  twoMoons: number;
}

/** The share of binaries that leave room for a planet with a stable, habitable orbit: the pair must be either very
 *  close (the planet circles both) or very wide (it circles one). Long-term stability of planets in binaries
 *  (MNRAS 2021, 10.1093/mnras/stab2324); circumbinary habitable zones, Kane & Hinkel 2013 (10.1088/0004-637x/777/2/166). */
const STABLE_PAIR = 0.5;

/** Everything about a world's star and sky that its seed decides. Pure: the same seed always gives the same recipe. */
export function worldRecipe(seed: string): WorldRecipe {
  // the first draw of the look stream: the picture has always taken its star from here, so seeds keep their other colours
  const starRoll = new RNG(hashSeed(`look:${seed}`)).next();
  let acc = 0, star: StarType = 'blue-white';
  for (const [t, p] of STAR_ODDS) { acc += p; if (starRoll < acc) { star = t; break; } }
  return recipeOf(star, starRoll);
}

/** The recipe for a given kind of star (worldRecipe picks the kind from the seed). */
export function recipeOf(star: StarType, starRoll = 0.5): WorldRecipe {
  const k = STAR_CLASSES[star];
  // lifetime scales the timeline, but a game must still reach its later ages and not end before life starts
  const lifeScale = Math.max(0.5, Math.min(2.5, Math.pow(k.lifeGyr / 10, 0.35)));
  // 20 strong flares a year in reality is, at game pace (each simulated step covers centuries), a world-shaping
  // flare every few hundred thousand years at first; it fades as the star spins down (Davenport 2019, Johnstone 2021)
  const flareRate = k.youngFlares > 0 ? k.youngFlares / 4e6 : 0;
  const flareFade = star === 'red' ? 300e6 : 120e6;
  // tides around an M dwarf erode a planet's obliquity toward upright (obliquity of habitable-zone
  // planets, Atobe et al. 2004, 10.1016/j.icarus.2003.11.017); elsewhere the spread is wide
  const tiltRange: [number, number] = k.tideLocked ? [0, 8] : star === 'yellow' ? [14, 30] : [6, 40];
  // a planet close to a small star has a small Hill sphere, and stellar tides draw moons out or drop them
  // (Impact of tides on the potential for exoplanets to host exomoons, Tokadjian & Piro 2020, 10.3847/1538-3881/abb29e;
  // exomoons in low-mass star systems, Zollinger et al. 2017, 10.1093/mnras/stx1861)
  const noMoon = star === 'red' ? 0.45 : star === 'orange' ? 0.18 : 0.1;
  const twoMoons = star === 'red' ? 0.12 : 0.35;
  return { star, starClass: k, starRoll, lifeScale, binaryChance: k.companions * STABLE_PAIR, flareRate, flareFade, tiltRange, noMoon, twoMoons };
}

/** A moon as the seed makes it: its size (radius, about 1 for a moon like Earth's) and its distance (planet radii; Earth's
 *  Moon is at 60). */
export interface MoonBody { size: number; dist: number }

/**
 * How many moons a world is born with, from one roll (0..1), and what they are.
 * Rocky planets gather moons from the debris of giant impacts (Canup & Asphaug 2001, 10.1038/35089010; several impacts,
 * Rufu et al. 2017, 10.1038/ngeo2866), so most have one or two and some none; around a small star the planet is close
 * in, its hold on a moon weak, and stellar tides draw moons away (Tokadjian & Piro 2020, 10.3847/1538-3881/abb29e).
 * The distances spread wide: a moon forms near the Roche limit and is pushed outward by the tides it raises, over
 * billions of years (lunar recession, Farhat et al. 2022, 10.1051/0004-6361/202243445).
 */
export function moonSystem(seed: string, star: StarType, roll: number): MoonBody[] {
  const cut: Record<StarType, number[]> = {
    red: [0.45, 0.85, 0.96, 1],
    orange: [0.18, 0.66, 0.87, 0.97],
    yellow: [0.1, 0.65, 0.88, 0.97],
    white: [0.12, 0.62, 0.86, 0.96],
    'blue-white': [0.15, 0.62, 0.86, 0.96],
  };
  let n = 4;
  for (let k = 0; k < 4; k++) if (roll < cut[star][k]!) { n = k; break; }
  const r = new RNG(hashSeed(`moons:${seed}`));
  const out: MoonBody[] = [];
  for (let k = 0; k < n; k++) {
    const size = k === 0 ? r.range(0.55, 1.6) : r.range(0.25, 0.75);
    // log-uniform between eight and seventy planet radii (closer moons are young, or doomed)
    const dist = 12 * Math.pow(60 / 12, r.next());
    out.push({ size, dist });
  }
  return out.sort((a, b) => b.size - a.size);
}

/** The pull of the tides, Earth's (Moon and Sun) being about 1.46: each moon's mass over the cube of its distance, and the star's. */
export function tideOf(moons: MoonBody[]): number {
  let t = 0.46;
  for (const m of moons) t += Math.pow(m.size, 3) * Math.pow(60 / m.dist, 3);
  return Math.min(300, t);
}
