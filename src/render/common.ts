// Shared uniforms and constants for every render module.
import { Vector3, Vector4 } from 'three/webgpu';
import { dot, exp, float, max, mix, select, smoothstep, sqrt, step, uniform, vec3 } from 'three/tsl';

/** Scene units per km of elevation. Planet radius is 1. */
export const EXAG = 0.0056;
export const CLOUD_RADIUS = 1.03;
export const ATMO_RADIUS = 1.06;
export const MOON_DISTANCE = 5.5;
export const MOON_RADIUS = 0.2;

export const uSunDir = uniform(new Vector3(1, 0, 0));
export const uMoonDir = uniform(new Vector3(0, 0, 1));
/** Animation clock in seconds (always runs, even when the sim is paused). */
export const uTime = uniform(0);
/** Current sea level in km relative to datum. */
export const uSeaKm = uniform(0);
/** Tide strength in km of water. */
export const uTideKm = uniform(0.035);
/** How much moonlight the nights have: 1 for a moon like ours, less for a small or far one, a glimmer of ring-shine
 *  or starlight with none (src/sim/moons.ts). The tide above follows the moons too. */
export const uMoonLight = uniform(1);
/** Opening sequence controls. */
export const uMolten = uniform(0);
export const uAtmo = uniform(1);
export const uOceanFill = uniform(1);
export const uCloudAmount = uniform(1);
export const uSteam = uniform(0);
/** Daily rotation angle of the sky relative to the ground. */
export const uSkyAngle = uniform(0);
/** Era colour grade: multiply tint and haze tint. */
export const uGradeTint = uniform(new Vector3(1, 1, 1));
export const uHazeTint = uniform(new Vector3(0.42, 0.62, 1.0));
export const uHazeAmount = uniform(0);
export const uFlash = uniform(0);
/**
 * 1 while the world is shown through a sense that picks out living bodies (warmth, the electric sense): animals are
 * then drawn in one colour no other thing in the picture has, far brighter than anything else, and the filter finds
 * them by it. (It used to guess what was alive from the colours of the picture, and lit up the plants and the ground.)
 */
export const uSenseMark = uniform(0);
/** That colour. */
export const SENSE_MARK = [8, 0, 8] as const;

/**
 * One ruler for everything that stands on the ground. Near it, a metre is about 8e-5 planet radii: a standing eye is at
 * 1.6 m (`EYE_HEIGHT`), a house is two floors, a tree 8 to 24 m, the largest animal 10 m. From high up plants and
 * animals are drawn larger so that forests and herds can be seen; buildings keep their size on the way down.
 */
const TOWN_GROW = 1.8, WILD_NEAR = 0.3, WILD_FAR = 0.55;
/** How much larger than its base size everything in a town is drawn, by the camera's distance. */
export const townBoost = (dist: number): number => Math.max(TOWN_GROW, 1 + Math.min(1.6, dist * 3.2));
/** A town's radius on the ground, seen from near. */
export const townRadius = (size: number, tech: number): number => (0.0025 + 0.02 * size * (0.25 + 0.75 * tech)) * TOWN_GROW;
/** A step of a town's plan on the ground, seen from near. */
export const PLAN_UNIT = 0.00062 * TOWN_GROW;
/** How large plants and animals are drawn, of the size they have from high up, by the camera's distance. */
export function wildScale(dist: number): number {
  const t = Math.max(0, Math.min(1, Math.log(Math.max(1e-6, dist) / 0.03) / Math.log(0.8 / 0.03)));
  return WILD_NEAR + (WILD_FAR - WILD_NEAR) * t * t * (3 - 2 * t);
}

export function radiusForElevation(km: number): number {
  return 1 + km * EXAG;
}

/** Lightning bolts: xyz = unit direction of the strike, w = brightness (decays in a blink). */
export const uBolts = [0, 1, 2, 3].map(() => uniform(new Vector4(0, 1, 0, 0)));

/** A second sun for binary systems: direction and strength (0 when there is only one). */
export const uSun2Dir = uniform(new Vector3(-1, 0, 0));
export const uSun2 = uniform(0);
/** 1 when the planet has a ring: a band of shadow lies along the equator. */
export const uRing = uniform(0);
/** How strongly sea life glows at night, 0..1. */
export const uSeaGlow = uniform(0.35);
/** 1 when the camera is under water. */
export const uUnderwater = uniform(0);
/** Under water: rgb = the colour things fade into with distance, w = how fast (per planet radius). */
export const uWaterFog = uniform(new Vector4(0.02, 0.18, 0.22, 180));
/** 0..1: how strongly the data overlay (temperature, rain, life, people) covers the surface. */
export const uOverlay = uniform(0);
/** The latest meteor strike: xyz = where, w = seconds since (negative = none). */
export const uImpact = uniform(new Vector4(0, 1, 0, -1));
/**
 * The light of a meteor strike on the ground or the sea at `dir`: a flash, then a thin broken front of fire that races
 * outward with a fading glow behind it. `grain` (0..1) is what breaks it up.
 */
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export function strikeLight(dir: any, grain: any): any {
  // (clamped before the root: the root of a negative number turned the whole surface black when no strike was under way)
  const age = max(uImpact.w, 0), ang = sqrt(max(float(2).sub(dot(dir, uImpact.xyz).mul(2)), 0));
  const ahead = ang.sub(age.mul(0.085)), wide = sqrt(age).mul(0.0025).add(0.004);
  const front = select(ahead.greaterThan(0), exp(ahead.div(wide).mul(ahead.div(wide)).negate()), exp(ahead.div(wide.mul(2.2)))).mul(smoothstep(0.2, 0.7, grain).mul(0.85).add(0.15)).mul(exp(age.mul(-0.32)));
  const ball = ang.div(age.mul(0.03).add(0.022));
  const flash = exp(ball.mul(ball).negate()).mul(exp(age.mul(-0.9)));
  return mix(vec3(3.6, 1.1, 0.2), vec3(6, 4, 2.1), front.mul(front)).mul(front).add(vec3(9, 6.5, 4).mul(flash)).mul(step(0, uImpact.w)).div(max(uExposure, 1));
}
/** Ash and smoke columns: xyz = source direction, w = strength (0 = none). */
export const uPlumes = [0, 1, 2, 3].map(() => uniform(new Vector4(0, 1, 0, 0)));
/** Per plume: xyz = which way the wind carries it (a tangent, in radians of lean), w = 1 for volcanic ash, 0 for wood smoke. */
export const uPlumeWind = [0, 1, 2, 3].map(() => uniform(new Vector4(0, 0, 0, 1)));
/** Changes every frame while temporal anti-aliasing is on, so dithered effects average out over time; 0 otherwise. */
export const uDitherFrame = uniform(0);
/** Scene brightness multiplier chosen by the auto exposure. */
export const uExposure = uniform(1);
/** How young the land is, 1..0: craters from the time the world formed are still on it, and weather wears them away. */
export const uYouth = uniform(0);
/** Ground mist near the camera, 0..1. */
export const uFog = uniform(0);
/** A rainbow opposite the star, 0..1. */
export const uRainbow = uniform(0);
/** Heat shimmer over hot ground near the camera, 0..1. */
export const uShimmer = uniform(0);
/** The latest mass hatching at sea: xyz = where, w = seconds since (negative = none). */
export const uHatch = uniform(new Vector4(0, 1, 0, -1));
/** A drought or a bloom on the land: its middle, and its age in seconds (negative: none). `uMarkBloom` is 1 for a bloom. */
export const uMark = uniform(new Vector4(0, 1, 0, -1));
export const uMarkBloom = uniform(0);
/** A tsunami: where it began, and its age in seconds (negative: none). */
export const uWave = uniform(new Vector4(0, 1, 0, -1));
/** 1 while the fungal network view is on; 1 while the fossil view is on. */
export const uFungal = uniform(0);
export const uFossil = uniform(0);
