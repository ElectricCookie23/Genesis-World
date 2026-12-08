// What a people builds, seen up close: huts, houses, halls, towers, domes and spires scattered
// around each settlement by its size and technology, a school on the high ground where its people write, and
// boats working the sea lanes. All of it is instanced models that find the ground in the vertex
// shader, lit like everything else, with windows that light up at night in the nation's own colour.
import { EYE_HEIGHT } from '../camera';
import {
  BufferAttribute, BufferGeometry, DoubleSide, type InterleavedBufferAttribute, MeshBasicNodeMaterial, Quaternion, Vector3,
  type Texture,
} from 'three/webgpu';
import { Copies, packAttributes } from './packed';
import {
  abs, attribute, cameraPosition, cos, cross, dot, float, floor, fract, max, min, mix, normalGeometry, normalize, positionGeometry, positionWorld, sin, smoothstep, step,
  uniform, varying, vec2, vec3,
} from 'three/tsl';
import { ign } from './flora';
import { stretch, streetSides, streetTraffic, towerSigns, trains } from './streetlife';
import { groundShadow } from './shadows';
import type { Grid } from '../../sim/world';
import type { CellSnapshot, SettlementInfo } from '../../shared/protocol';
import { EXAG, uHazeTint, uMoonDir, uMoonLight, uSeaKm, uSunDir, uTime, PLAN_UNIT, townBoost } from '../common';
import { secondSun } from '../lighting';
import { uLook } from './look';
import { settlementSize, type Nation, type Unrest } from './nations';
import { MAX_PLOTS, buildingSites, planCity, stageOf, watchable, type CityPlan, type CitySite, type District, type Site } from './cityplan';
import type { PlanetData } from './planetdata';
import type { GroundSampler } from './ground';
import { standing } from '../../sim/history/decay';
import { CALAMITIES, REBUILDS, plotFate, rebuildYears, type Scar } from '../../sim/history/calamity';
import { architectureOf, borrowFashion, builtTech, builtYear, fashionOf, materialOf, roofCode, type Architecture, type Fashion } from './architecture';
import type { SpeciesInfo, WonderInfo } from '../../shared/protocol';
import { groundRadiusNode } from './terrain';
import { eclipseLight } from './eclipse';
import { carryOn } from '../../util/slice';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

// (gable: the wall under the end of a ridge. It is wall on a gabled house and roof on a hipped one: system E14.)
const PART = { wall: 0, roof: 1, windows: 2, flame: 3, sail: 4, hull: 5, road: 6, water: 7, gable: 8, leaf: 9, bronze: 10 } as const;
export const BUILDINGS = ['hut', 'house', 'hall', 'tower', 'dome', 'spire', 'boat', 'road', 'wall', 'gate', 'scaffold', 'hoist', 'crane', 'cart', 'rail', 'canal', 'arch', 'pole', 'pipe', 'pylon', 'lake',
  // what only a late age builds: the Age of Engines, of Signals, of Orbit, and the Age Beyond
  'factory', 'rowhouse', 'slab', 'highrise', 'mast', 'skytower', 'hangar', 'arcology', 'needle', 'pod', 'disc',
  // and what gives its quarters their own look: a park, a tower of terraces with trees on them, a landing tower, a standing ring
  'garden', 'grove', 'landing', 'halo',
  // a railway on legs above the great streets, and a covered way from tower to tower
  'skyrail', 'bridge',
  // the wonders (system E19)
  'observatory', 'sungate', 'stepmound', 'greatspire', 'pyramid', 'column', 'beacon', 'obelisk', 'greatbell', 'greatdome'] as const;
/** The models that lie along the ground corner by corner (streets, walls and everything built between towns). */
const DRAPED = new Set<string>(['road', 'wall', 'rail', 'canal', 'arch', 'pole', 'pipe', 'pylon', 'skyrail']);
/** How high the rails run above the great streets, in plan units. */
const SKYRAIL = 0.95;
/** What a covered way can be hung from. */
const TALL = new Set<string>(['highrise', 'skytower', 'slab', 'grove', 'tower', 'spire', 'arcology']);
/** What is drawn for each kind of network between towns (system E15), and how far to the side of the road it runs, in plan units. */
const NETWORK_MODEL: { model: (typeof BUILDINGS)[number]; aside: number; every: number }[] = [
  { model: 'road', aside: 0, every: 1 }, { model: 'arch', aside: -0.5, every: 1 }, { model: 'canal', aside: -1.1, every: 1 }, { model: 'rail', aside: 0.75, every: 1 },
  { model: 'pole', aside: 1.35, every: 1 }, { model: 'pipe', aside: -1.75, every: 1 }, { model: 'pylon', aside: 2.1, every: 2 },
];
/** Where the roof of each kind begins, in the units its model is drawn in. */
const EAVES: Partial<Record<(typeof BUILDINGS)[number], number>> = { hut: 0.42, house: 0.5, hall: 0.75, tower: 2.3, dome: 0.5, spire: 1.6,
  factory: 0.6, rowhouse: 0.62, slab: 1.7, highrise: 3.9, mast: 3.6, skytower: 5.2, hangar: 0.3, arcology: 2.9, needle: 7.4, pod: 0.75, disc: 0.62 };
/** How tall each kind of building stands, in the units its model is drawn in: what scaffolding has to reach. */
export const HEIGHT: Partial<Record<(typeof BUILDINGS)[number], number>> = { hut: 1.0, house: 0.92, hall: 1.25, tower: 2.55, dome: 1.2, spire: 4.3,
  factory: 2.3, rowhouse: 1.0, slab: 1.75, highrise: 4.7, mast: 3.9, skytower: 6.4, hangar: 0.95, arcology: 3.5, needle: 8.6, pod: 1.55, disc: 1.0, grove: 4.1, landing: 2.3, halo: 4.6,
  observatory: 1.85, sungate: 2.32, stepmound: 2.3, greatspire: 6.2, pyramid: 2.3, column: 4.5, beacon: 4.5, obelisk: 4.2, greatbell: 4.0, greatdome: 2.35 };
/**
 * The wonders (system E19): which model stands for each kind, how much ground it covers (the radius plots keep
 * clear of, in model units), how far from the middle of town it likes to stand (0 at the square, 1 at the edge),
 * and whether its windows are lit at night.
 */
export const WONDER_MODEL: Record<string, { model: (typeof BUILDINGS)[number]; foot: number; out: number; lit: number }> = {
  observatory: { model: 'observatory', foot: 1.35, out: 1, lit: 0.12 },
  sungate: { model: 'sungate', foot: 1.85, out: 1.15, lit: 0 },
  'crater-stair': { model: 'stepmound', foot: 1.4, out: 1, lit: 0.2 },
  'fire-watch': { model: 'stepmound', foot: 1.4, out: 1, lit: 0.2 },
  'first-tower': { model: 'greatspire', foot: 0.8, out: 0.25, lit: 0.4 },
  tomb: { model: 'pyramid', foot: 1.5, out: 1.2, lit: 0.1 },
  victory: { model: 'column', foot: 0.6, out: 0.3, lit: 0 },
  lighthouse: { model: 'beacon', foot: 0.8, out: 1.3, lit: 0.3 },
  memorial: { model: 'obelisk', foot: 0.75, out: 0.35, lit: 0 },
  'great-bell': { model: 'greatbell', foot: 1.2, out: 0.55, lit: 0 },
  'peace-hall': { model: 'greatdome', foot: 1.65, out: 0.5, lit: 0.45 },
};
const WONDER_MODELS = new Set<string>(Object.values(WONDER_MODEL).map((w) => w.model));
/** How large a wonder is drawn, as a model unit in planet radii (before the boost every building gets from high up). */
const WONDER_SIZE = 0.0014;
/** For how many years after a town shut its gates against a sickness the barriers on its roads are drawn (system E37): about as long as a sickness stays abroad. */
export const CORDON_SHOWN = 6;
/** The barriers are of rough dark timber whatever the town is built of, and the watch huts burn a plain yellow lamp. */
const CORDON_TIMBER: readonly number[] = [0.3, 0.22, 0.15];
const CORDON_LAMP: readonly number[] = [1.0, 0.82, 0.4];
/**
 * How brightly a town's windows burn while its country keeps a festival (system E30): brighter for a festival of
 * lights (never more than fully lit), and almost dark on the night when no lamp is lit. Without a festival, as usual.
 */
export function feastLit(usual: number, feast?: { glow: number; dark: number }): number {
  if (!feast) return usual;
  return Math.max(0, Math.min(1, usual * feast.glow)) * (1 - 0.9 * feast.dark);
}
/** For how many seconds of the visitor's time a town's burnt quarter is drawn in flames after word of the fire arrives (system E20), and the light it throws. */
export const BURN_SECONDS = 7;
const FIRE_LIGHT: readonly number[] = [1.0, 0.42, 0.08];
/** How wide the lake behind a dam is drawn, as a radius in plan units (system E16). */
export const LAKE_RADIUS = 3;
/** How far to either side of its middle line the two halves of a broad street are laid, in plan units (system E20). */
export const BROAD_STREET = 0.16;

/**
 * Is this street one of the broad ones (system E20)? A country that has made a law about building after a great
 * fire lays out every street from then on wide enough that a fire cannot cross it; the streets that were there
 * before stay as narrow as they were, and the roads out of town are roads. `fireLaw` is the year of the law (-1: none).
 */
export function streetBroad(rank: number, order: number, plots: number, founded: number, now: number, fireLaw: number): boolean {
  return rank === 1 && fireLaw >= 0 && builtYear(order, plots, founded, now) >= fireLaw;
}
export type Building = (typeof BUILDINGS)[number];

type V3 = [number, number, number];

/** A small mesh builder for boxes, roofs and rings. Every vertex carries a part id and a uv for windows. */
class Shape {
  pos: number[] = []; nrm: number[] = []; part: number[] = []; uv: number[] = []; idx: number[] = [];
  /** What is added from here on is built by some owners and not by others: 0 is the plain building, 1 to 4 its extras. Carried as the tenths of the part id. */
  extra = 0;
  quad(a: V3, b: V3, c: V3, d: V3, part: number, uw = 1, vh = 1): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const i = this.pos.length / 3;
    for (const [p, u, v] of [[a, 0, 0], [b, uw, 0], [c, uw, vh], [d, 0, vh]] as [V3, number, number][]) { this.pos.push(...p); this.nrm.push(nx, ny, nz); this.part.push(part + this.extra / 10); this.uv.push(u, v); }
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  private tri(a: V3, b: V3, c: V3, part: number): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const i = this.pos.length / 3;
    for (const p of [a, b, c]) { this.pos.push(...p); this.nrm.push(nx, ny, nz); this.part.push(part + this.extra / 10); this.uv.push(0.5, 0.5); }
    this.idx.push(i, i + 1, i + 2);
  }
  /** Four walls and a flat top. Sides carry `part`; uv counts windows across and floors up. */
  box(cx: number, y0: number, cz: number, w: number, h: number, d: number, part: number, topPart: number = PART.roof): void {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
    const cols = (len: number) => Math.max(1, Math.round(len / 0.22)), rows = Math.max(1, Math.round(h / 0.3));
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], part, cols(w), rows);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], part, cols(w), rows);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], part, cols(d), rows);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], part, cols(d), rows);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], topPart);
  }
  /** A ridged roof over a rectangle. */
  gable(cx: number, y0: number, cz: number, w: number, h: number, d: number): void {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y0 + h, cz], [x0, y0 + h, cz], PART.roof);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y0 + h, cz], [x1, y0 + h, cz], PART.roof);
    this.tri([x1, y0, z1], [x1, y0, z0], [x1, y0 + h, cz], PART.gable);
    this.tri([x0, y0, z0], [x0, y0, z1], [x0, y0 + h, cz], PART.gable);
  }
  /** A round wall or a cone: rings of points around the y axis. */
  ring(cx: number, cz: number, y0: number, r0: number, y1: number, r1: number, sides: number, part: number, turn = 0): void {
    for (let k = 0; k < sides; k++) {
      const a0 = (k / sides) * Math.PI * 2 + turn, a1 = ((k + 1) / sides) * Math.PI * 2 + turn;
      const p = (a: number, r: number, y: number): V3 => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
      if (r1 < 1e-4) this.tri(p(a1, r0, y0), p(a0, r0, y0), [cx, y1, cz], part);
      else this.quad(p(a1, r0, y0), p(a0, r0, y0), p(a0, r1, y1), p(a1, r1, y1), part, 1, Math.max(1, Math.round((y1 - y0) / 0.3)));
    }
  }
  /** A round turret under a cap that swells out over it and comes to a point. */
  turret(x: number, z: number, r: number, wall: number, top: number): void {
    const h = top - wall;
    this.ring(x, z, 0, r, wall, r, 8, PART.windows);
    this.ring(x, z, wall, r, wall + h * 0.22, r * 1.4, 8, PART.roof);
    this.ring(x, z, wall + h * 0.22, r * 1.4, wall + h * 0.55, r * 0.95, 8, PART.roof);
    this.ring(x, z, wall + h * 0.55, r * 0.95, top, 0, 8, PART.roof);
  }
  /** A stalk with a swollen end: what a house breathes through. */
  vent(x: number, z: number, y: number, top: number): void {
    const b = top - y;
    this.ring(x, z, y, 0.03, y + b * 0.6, 0.025, 5, PART.wall);
    this.ring(x, z, y + b * 0.6, 0.025, y + b * 0.8, 0.07, 5, PART.wall);
    this.ring(x, z, y + b * 0.8, 0.07, top, 0.02, 5, PART.hull);
  }
  /** A tree: a trunk and a round crown. */
  tree(x: number, z: number, y: number, h: number): void {
    this.ring(x, z, y, h * 0.07, y + h * 0.5, h * 0.05, 5, PART.hull);
    this.ring(x, z, y + h * 0.4, h * 0.1, y + h * 0.65, h * 0.36, 7, PART.leaf);
    this.ring(x, z, y + h * 0.65, h * 0.36, y + h, 0, 7, PART.leaf);
  }
  /** A great hoop standing on its edge, its face to +z, lit round the inside. */
  hoop(y: number, r: number, thick: number, deep: number, sides: number): void {
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2, b = ((k + 1) / sides) * Math.PI * 2, d = deep / 2, i = r - thick;
      const p = (t: number, q: number, z: number): V3 => [Math.cos(t) * q, y + Math.sin(t) * q, z];
      this.quad(p(a, r, d), p(a, r, -d), p(b, r, -d), p(b, r, d), PART.windows, 1, 2);
      this.quad(p(a, i, -d), p(a, i, d), p(b, i, d), p(b, i, -d), PART.flame);
      this.quad(p(a, i, d), p(a, r, d), p(b, r, d), p(b, i, d), PART.wall);
      this.quad(p(a, r, -d), p(a, i, -d), p(b, i, -d), p(b, r, -d), PART.wall);
    }
  }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nrm), 3));
    g.setAttribute('bpart', new BufferAttribute(new Float32Array(this.part), 1));
    g.setAttribute('buv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setIndex(this.idx);
    return g;
  }
}

/** How high the plain strip at the foot of a wall is. */
const FOOT = 0.03;

/**
 * Cut every triangle until no edge climbs more than `most`, so that a wall can curve. Each edge is judged by itself
 * and cut in the middle, so the triangles on both sides of it still meet. (Nothing bends below the ground: the posts down
 * there, cut like the walls, were nine in ten of a house's triangles.)
 */
export function cutByHeight(source: BufferGeometry, most: number): BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source;
  const names = Object.keys(g.attributes), sizes = names.map((n) => g.getAttribute(n).itemSize), yAt = sizes.slice(0, names.indexOf('position')).reduce((a, b) => a + b, 0) + 1;
  const vertex = (i: number): number[] => names.flatMap((n, k) => Array.from({ length: sizes[k]! }, (_, c) => g.getAttribute(n).getComponent(i, c)));
  const todo: number[][][] = [], done: number[][] = [];
  for (let i = 0; i < g.getAttribute('position').count; i += 3) {
    const t = [vertex(i), vertex(i + 1), vertex(i + 2)], high = t.filter((v) => v[yAt]! > FOOT), low = t.filter((v) => v[yAt]! <= FOOT);
    // a strip along the foot of every wall: it is what the shader draws down into the ground (with the whole wall drawn
    // down, its lowest windows were stretched into black sheets)
    if (!high.length || !low.length || low.some((v) => v[yAt]! < -0.01)) { todo.push(t); continue; }
    const alone = high.length === 1 ? high[0]! : low[0]!, k = t.indexOf(alone), b = t[(k + 1) % 3]!, c = t[(k + 2) % 3]!;
    const at = (q: number[]): number[] => { const f = (FOOT - alone[yAt]!) / (q[yAt]! - alone[yAt]!); return alone.map((v, n) => v + (q[n]! - v) * f); };
    const ab = at(b), ac = at(c);
    todo.push([alone, ab, ac], [ab, b, c], [ab, c, ac]);
  }
  for (let t = todo.pop(); t; t = todo.pop()) {
    const climb = [0, 1, 2].map((e) => Math.abs(Math.max(0, t![e]![yAt]!) - Math.max(0, t![(e + 1) % 3]![yAt]!))), e = climb.indexOf(Math.max(...climb));
    if (climb[e]! <= most) { done.push(...t); continue; }
    const a = t[e]!, b = t[(e + 1) % 3]!, c = t[(e + 2) % 3]!, m = a.map((v, i) => (v + b[i]!) / 2);
    todo.push([a, m, c], [m, b, c]);
  }
  const out = new BufferGeometry();
  let at = 0;
  names.forEach((n, k) => { const from = at; at += sizes[k]!; out.setAttribute(n, new BufferAttribute(new Float32Array(done.flatMap((v) => v.slice(from, from + sizes[k]!))), sizes[k]!)); });
  return out;
}

export function buildBuilding(kind: Building): BufferGeometry {
  const s = new Shape();
  // Under every building is the post it would stand on if its builders lifted their floors (system E13): below the
  // ground, and so unseen, for everyone else. And in its front wall a doorway, which is as tall as its builders make it.
  if (HEIGHT[kind] !== undefined && !WONDER_MODELS.has(kind)) {
    for (const [x, z] of [[-0.24, -0.18], [0.24, -0.18], [-0.24, 0.18], [0.24, 0.18]] as [number, number][]) s.box(x, -2.2, z, 0.07, 2.2, 0.07, PART.hull, PART.hull);
    const front = kind === 'hut' ? 0.47 : kind === 'house' ? 0.36 : kind === 'hall' ? 0.46 : kind === 'tower' ? 0.32 : kind === 'dome' ? 0.71 : 0.5;
    s.box(0, 0, front, 0.16, 0.3, 0.03, PART.hull, PART.hull);
  }
  switch (kind) {
    case 'hut':
      s.ring(0, 0, 0, 0.45, 0.42, 0.45, 9, PART.wall);
      s.ring(0, 0, 0.42, 0.6, 1.0, 0, 9, PART.roof);
      // a cooking fire by the door: at night a village is points of firelight, not dark boxes
      s.ring(0.72, 0.18, 0, 0.09, 0.24, 0, 5, PART.flame);
      break;
    case 'house':
      // windowed walls, so that houses show lamplight at night like the larger buildings
      s.box(0, 0, 0, 1.0, 0.5, 0.7, PART.windows);
      s.gable(0, 0.5, 0, 1.1, 0.42, 0.8);
      s.extra = 1; s.turret(0.46, 0.3, 0.16, 0.56, 1.0);
      s.extra = 2; s.box(-0.22, 0, -0.48, 0.5, 0.34, 0.36, PART.windows); s.ring(-0.22, -0.48, 0.34, 0.36, 0.48, 0, 4, PART.roof, Math.PI / 4);
      s.extra = 3; for (const x of [-0.28, -0.14]) s.vent(x, -0.1, 0.6, x < -0.2 ? 1.02 : 0.94);
      // (a porch: a shell over the door, on two stalks)
      s.extra = 4; s.quad([-0.26, 0.36, 0.6], [0.26, 0.36, 0.6], [0.2, 0.46, 0.34], [-0.2, 0.46, 0.34], PART.roof); for (const x of [-0.22, 0.22]) s.box(x, 0, 0.57, 0.025, 0.37, 0.025, PART.hull, PART.hull);
      break;
    case 'hall':
      s.box(0, 0, 0, 1.6, 0.75, 0.9, PART.windows);
      s.gable(0, 0.75, 0, 1.7, 0.5, 1.0);
      s.box(0.5, 0, 0.6, 0.5, 0.5, 0.4, PART.wall);
      // a round end, fins up the long walls, a lantern on the ridge, a turret at the back
      s.extra = 1; s.ring(-0.8, 0, 0, 0.42, 0.62, 0.42, 10, PART.windows); s.ring(-0.8, 0, 0.62, 0.48, 0.9, 0.34, 10, PART.roof); s.ring(-0.8, 0, 0.9, 0.34, 1.02, 0, 10, PART.roof);
      s.extra = 2; for (const x of [-0.6, -0.2, 0.2, 0.6]) for (const z of [-1, 1]) if (z < 0 || x < 0.2) s.quad([x, 0, z * 0.45], [x, 0, z * 0.66], [x, 0.5, z * 0.56], [x, 0.74, z * 0.45], PART.wall);
      s.extra = 3; s.ring(0, 0, 1.0, 0.13, 1.2, 0.13, 8, PART.flame); s.ring(0, 0, 1.2, 0.2, 1.35, 0, 8, PART.roof);
      s.extra = 4; s.turret(0.72, -0.42, 0.18, 0.85, 1.35);
      break;
    case 'tower':
      s.box(0, 0, 0, 0.62, 2.3, 0.62, PART.windows);
      s.box(0, 2.3, 0, 0.42, 0.25, 0.42, PART.wall);
      // galleries round it, a side stair in a tube, a swollen top
      s.extra = 1; for (const y of [0.9, 1.6]) { s.ring(0, 0, y, 0.4, y + 0.06, 0.56, 10, PART.hull); s.ring(0, 0, y + 0.06, 0.56, y + 0.07, 0.4, 10, PART.wall); }
      s.extra = 2; s.ring(-0.36, 0, 0, 0.15, 1.9, 0.13, 8, PART.windows); s.ring(-0.36, 0, 1.9, 0.17, 2.1, 0, 8, PART.roof);
      s.extra = 3; s.ring(0, 0, 2.2, 0.3, 2.36, 0.46, 10, PART.windows); s.ring(0, 0, 2.36, 0.46, 2.62, 0, 10, PART.roof);
      break;
    case 'dome': {
      s.ring(0, 0, 0, 0.7, 0.5, 0.7, 12, PART.windows);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI / 2, b = ((i + 1) / 4) * Math.PI / 2; s.ring(0, 0, 0.5 + Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0.5 + Math.sin(b) * 0.7, Math.cos(b) * 0.7, 12, PART.roof); }
      break;
    }
    // ---- the Age of Engines: sheds with saw-tooth roofs under a tall stack, and homes in long rows
    case 'factory':
      s.box(0, 0, 0, 1.9, 0.6, 1.0, PART.wall);
      for (let i = 0; i < 4; i++) { const x = -0.71 + i * 0.475; s.box(x - 0.11, 0.6, 0, 0.02, 0.3, 1.0, PART.windows); s.gable(x, 0.6, 0, 0.475, 0.3, 1.0); }
      s.ring(0.7, -0.75, 0, 0.14, 2.2, 0.09, 8, PART.wall);
      s.ring(0.7, -0.75, 2.2, 0.1, 2.3, 0.1, 8, PART.hull);
      break;
    case 'rowhouse':
      s.box(0, 0, 0, 2.0, 0.62, 0.62, PART.windows);
      s.gable(0, 0.62, 0, 2.06, 0.38, 0.7);
      for (let i = 0; i < 4; i++) s.box(-0.75 + i * 0.5, 0.75, -0.12, 0.1, 0.34, 0.1, PART.wall);
      // round bays along the front, or a turret at one end, or vents along the ridge
      s.extra = 1; for (let i = 0; i < 4; i++) { s.ring(-0.75 + i * 0.5, 0.31, 0, 0.13, 0.48, 0.13, 7, PART.windows); s.ring(-0.75 + i * 0.5, 0.31, 0.48, 0.16, 0.6, 0, 7, PART.roof); }
      s.extra = 2; s.turret(1.0, 0.2, 0.2, 0.72, 1.12);
      s.extra = 3; for (let i = 0; i < 3; i++) s.vent(-0.5 + i * 0.5, 0.08, 0.8, 1.12);
      break;
    // ---- the Age of Signals: flat-roofed blocks, towers stepped back as they rise, and masts
    case 'slab':
      s.box(0, 0, 0, 1.5, 1.7, 0.55, PART.windows);
      s.box(0.5, 1.7, 0, 0.3, 0.12, 0.3, PART.wall);
      break;
    case 'highrise':
      s.box(0, 0, 0, 0.95, 1.7, 0.95, PART.windows);
      s.box(0, 1.7, 0, 0.72, 1.4, 0.72, PART.windows);
      s.box(0, 3.1, 0, 0.46, 0.8, 0.46, PART.windows);
      s.box(0, 3.9, 0, 0.05, 0.8, 0.05, PART.hull, PART.flame);
      break;
    case 'mast':
      for (let i = 0; i < 6; i++) { const w = 0.34 - i * 0.045; s.box(0, i * 0.6, 0, w, 0.6, w, PART.hull); s.box(0, i * 0.6 + 0.56, 0, w + 0.14, 0.04, w + 0.14, PART.hull); }
      s.ring(0.22, 0, 2.5, 0.02, 2.75, 0.26, 10, PART.wall);
      s.box(0, 3.6, 0, 0.03, 0.3, 0.03, PART.hull, PART.flame);
      break;
    // ---- the Age of Orbit: a tower that narrows to a collar and a lantern, and wide low sheds for what flies
    case 'skytower':
      s.ring(0, 0, 0, 0.62, 2.6, 0.4, 14, PART.windows);
      s.ring(0, 0, 2.6, 0.4, 5.2, 0.3, 14, PART.windows);
      s.ring(0, 0, 4.1, 0.3, 4.25, 0.62, 14, PART.wall);
      s.ring(0, 0, 4.25, 0.62, 4.4, 0.34, 14, PART.roof);
      s.ring(0, 0, 5.2, 0.42, 5.6, 0.42, 14, PART.windows);
      s.ring(0, 0, 5.6, 0.42, 6.0, 0, 14, PART.roof);
      s.box(0, 6.0, 0, 0.03, 0.4, 0.03, PART.hull, PART.flame);
      break;
    case 'hangar':
      s.box(0, 0, 0, 2.2, 0.3, 1.3, PART.wall);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI, b = ((i + 1) / 5) * Math.PI; const y0 = 0.3 + Math.sin(a) * 0.65, y1 = 0.3 + Math.sin(b) * 0.65, z0 = -Math.cos(a) * 0.65, z1 = -Math.cos(b) * 0.65; s.box(0, Math.min(y0, y1), (z0 + z1) / 2, 2.2, Math.abs(y1 - y0) + 0.02, Math.abs(z1 - z0), PART.roof, PART.roof); }
      break;
    // ---- the Age Beyond: whole quarters under one roof, needles, and homes like seed-heads on stalks
    case 'arcology':
      for (let i = 0; i < 5; i++) { const w = 2.6 - i * 0.48; s.box(0, i * 0.58, 0, w, 0.58, w, PART.windows, PART.roof); }
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI / 2, b = ((i + 1) / 3) * Math.PI / 2; s.ring(0, 0, 2.9 + Math.sin(a) * 0.6, Math.cos(a) * 0.5, 2.9 + Math.sin(b) * 0.6, Math.cos(b) * 0.5, 12, PART.flame); }
      break;
    case 'needle':
      s.ring(0, 0, 0, 0.55, 1.2, 0.22, 10, PART.windows);
      s.ring(0, 0, 1.2, 0.22, 7.4, 0.1, 10, PART.windows);
      for (const y of [2.6, 4.4, 6.0]) { s.ring(0, 0, y, 0.12, y + 0.08, 0.5, 14, PART.wall); s.ring(0, 0, y + 0.08, 0.5, y + 0.16, 0.5, 14, PART.flame); s.ring(0, 0, y + 0.16, 0.5, y + 0.3, 0.12, 14, PART.roof); }
      s.ring(0, 0, 7.4, 0.1, 8.6, 0, 10, PART.flame);
      break;
    case 'pod':
      s.ring(0, 0, 0, 0.09, 0.75, 0.07, 6, PART.hull);
      for (let i = -3; i < 3; i++) { const a = (i / 3) * Math.PI / 2, b = ((i + 1) / 3) * Math.PI / 2; s.ring(0, 0, 1.1 + Math.sin(a) * 0.42, Math.cos(a) * 0.52, 1.1 + Math.sin(b) * 0.42, Math.cos(b) * 0.52, 10, i === -1 || i === 0 ? PART.windows : PART.roof); }
      break;
    case 'disc':
      s.ring(0, 0, 0, 0.2, 0.5, 0.16, 8, PART.wall);
      s.ring(0, 0, 0.5, 0.2, 0.62, 1.0, 16, PART.roof);
      s.ring(0, 0, 0.62, 1.0, 0.8, 1.0, 16, PART.windows);
      s.ring(0, 0, 0.8, 1.0, 1.0, 0.25, 16, PART.roof);
      s.ring(0, 0, 1.0, 0.25, 1.0, 0, 16, PART.flame);
      break;
    case 'skyrail':
      s.box(0, SKYRAIL - 0.07, 0, 1.12, 0.05, 0.34, PART.wall, PART.road);
      for (const z of [-0.1, 0.1]) s.box(0, SKYRAIL - 0.02, z, 1.12, 0.02, 0.05, PART.hull, PART.hull);
      s.box(0, 0, 0, 0.07, SKYRAIL - 0.07, 0.07, PART.wall);
      break;
    case 'bridge':
      // one unit long, stretched from tower to tower
      s.box(0, 0, 0, 1, 0.16, 0.16, PART.windows, PART.roof); s.box(0, -0.03, 0, 1, 0.03, 0.2, PART.wall);
      break;
    case 'garden':
      // a park: paths across it, a pool, and trees
      s.box(0, 0, 0, 1.5, 0.012, 0.14, PART.road, PART.road); s.box(0, 0, 0, 0.14, 0.014, 1.5, PART.road, PART.road);
      s.ring(0.4, -0.4, 0, 0.26, 0.016, 0.26, 12, PART.wall); s.ring(0.4, -0.4, 0.016, 0.24, 0.018, 0, 12, PART.water);
      for (const [x, z, h] of [[-0.45, -0.45, 0.75], [-0.35, 0.5, 0.9], [0.5, 0.42, 0.7], [-0.62, 0.12, 0.55], [0.22, 0.62, 0.5], [0.66, 0.05, 0.6], [-0.15, -0.65, 0.6]] as const) s.tree(x, z, 0, h);
      break;
    case 'grove':
      // terraces that turn as they climb, with trees round the edge of each
      for (let i = 0; i < 5; i++) {
        const y = i * 0.72, r = 0.78 - i * 0.1;
        s.ring(0, 0, y, r * 0.72, y + 0.6, r * 0.72, 12, PART.windows);
        s.ring(0, 0, y + 0.6, r * 0.72, y + 0.66, r, 12, PART.wall); s.ring(0, 0, y + 0.66, r, y + 0.72, r, 12, PART.wall); s.ring(0, 0, y + 0.72, r, y + 0.72, 0, 12, PART.leaf);
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + i * 0.5; s.tree(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, y + 0.72, 0.34); }
      }
      break;
    case 'landing':
      s.ring(0, 0, 0, 0.3, 1.5, 0.2, 10, PART.windows);
      for (const [x, z, y] of [[0, 0, 1.5], [0.75, 0.2, 1.0], [-0.55, -0.6, 2.0]] as const) { s.ring(x, z, y, 0.1, y + 0.08, 0.6, 18, PART.wall); s.ring(x, z, y + 0.08, 0.6, y + 0.13, 0.6, 18, PART.flame); s.ring(x, z, y + 0.13, 0.6, y + 0.13, 0, 18, PART.road); }
      s.ring(0.75, 0.2, 0, 0.07, 1.0, 0.07, 6, PART.hull); s.ring(-0.55, -0.6, 0, 0.08, 2.0, 0.08, 6, PART.hull);
      break;
    case 'halo':
      s.hoop(2.35, 2.2, 0.26, 0.34, 40);
      s.box(-0.75, 0, 0, 0.5, 0.5, 0.7, PART.windows); s.box(0.75, 0, 0, 0.5, 0.5, 0.7, PART.windows);
      break;
    case 'spire':
      s.ring(0, 0, 0, 0.5, 1.6, 0.4, 8, PART.windows);
      s.ring(0, 0, 1.6, 0.4, 3.2, 0.24, 8, PART.windows);
      s.ring(0, 0, 3.2, 0.24, 4.3, 0, 8, PART.roof);
      break;
    case 'boat':
      // a hull that narrows to the bow (+x), a mast with a sail, and a lamp at the stern
      s.ring(0, 0, -0.02, 0.0, 0.0, 0.0, 3, PART.hull);
      for (const [x0, x1, w0, w1] of [[-0.5, 0.1, 0.2, 0.22], [0.1, 0.55, 0.22, 0.02]] as [number, number, number, number][]) {
        for (const side of [1, -1]) {
          const a: V3 = [x0, -0.06, 0], b: V3 = [x1, -0.06, 0], c: V3 = [x1, 0.12, side * w1], d: V3 = [x0, 0.12, side * w0];
          if (side > 0) s.quad(a, b, c, d, PART.hull); else (s as any).quad(b, a, d, c, PART.hull);
        }
        s.quad([x0, 0.1, w0], [x1, 0.1, w1], [x1, 0.1, -w1], [x0, 0.1, -w0], PART.hull);
      }
      s.box(0, 0.1, 0, 0.03, 0.75, 0.03, PART.hull, PART.hull);
      s.quad([0.02, 0.22, 0.0], [0.02, 0.8, 0.0], [0.36, 0.72, 0.1], [0.4, 0.26, 0.12], PART.sail);
      s.ring(-0.45, 0, 0.14, 0.035, 0.24, 0, 5, PART.flame);
      break;
    case 'road':
      // one stretch of street, a plan unit long (+x), lying on the ground
      for (const [a, b, c, d] of stretch(0.18, 0.02)) s.quad(a!, b!, c!, d!, PART.road);
      // (its sides are lit as its top is, or where one stretch lies a little above the next there was a black line)
      s.nrm = s.nrm.map((_, i) => (i % 3 === 1 ? 1 : 0));
      break;
    case 'wall':
      // one stretch of town wall with a walk along the top and three merlons
      s.box(0, 0, 0, 1.06, 0.5, 0.2, PART.wall, PART.wall);
      for (const x of [-0.36, 0, 0.36]) s.box(x, 0.5, 0.06, 0.16, 0.12, 0.08, PART.wall, PART.wall);
      break;
    case 'scaffold': {
      // poles and ledgers round a building one unit high: the shader stretches it to the height of what it stands round
      const w = 0.72, d = 0.6, t = 0.03;
      for (const [x, z] of [[-w, -d], [w, -d], [-w, d], [w, d], [0, -d], [0, d]] as [number, number][]) s.box(x, 0, z, t, 1.04, t, PART.hull, PART.hull);
      for (const y of [0.24, 0.5, 0.76, 1.0]) {
        for (const z of [-d, d]) s.box(0, y, z, w * 2 + t, t, t, PART.hull, PART.hull);
        for (const x of [-w, w]) s.box(x, y, 0, t, t, d * 2 + t, PART.hull, PART.hull);
      }
      // a ramp of planks up one side
      s.box(0, 0.24, -d - 0.06, w * 2, 0.012, 0.1, PART.sail, PART.sail);
      s.box(0, 0.5, d + 0.06, w * 2, 0.012, 0.1, PART.sail, PART.sail);
      break;
    }
    case 'hoist':
      // a timber crane: a post, a jib braced back to it and a treadwheel at its foot
      s.box(0, 0, 0, 0.07, 1.9, 0.07, PART.hull, PART.hull);
      s.box(0.42, 1.82, 0, 0.9, 0.06, 0.06, PART.hull, PART.hull);
      s.box(-0.2, 1.5, 0, 0.36, 0.05, 0.05, PART.hull, PART.hull);
      s.ring(-0.16, 0, 0.02, 0.3, 0.12, 0.3, 10, PART.hull);
      s.box(0.84, 1.2, 0, 0.02, 0.62, 0.02, PART.sail, PART.sail);
      break;
    case 'crane':
      // a tower crane: a mast, a long jib with its load line, a short counter-jib with its weight, a cab
      s.box(0, 0, 0, 0.11, 3.5, 0.11, PART.wall, PART.wall);
      s.box(0.95, 3.46, 0, 2.1, 0.07, 0.08, PART.wall, PART.wall);
      s.box(-0.45, 3.46, 0, 0.7, 0.07, 0.08, PART.wall, PART.wall);
      s.box(-0.72, 3.26, 0, 0.2, 0.2, 0.16, PART.hull, PART.hull);
      s.box(0.06, 3.2, 0.1, 0.16, 0.2, 0.14, PART.windows, PART.wall);
      s.box(1.6, 2.5, 0, 0.02, 0.96, 0.02, PART.hull, PART.hull);
      break;
    case 'rail':
      // a stretch of railway: sleepers and two rails
      for (const x of [-0.42, -0.14, 0.14, 0.42]) s.box(x, 0, 0, 0.07, 0.02, 0.32, PART.wall, PART.wall);
      for (const z of [-0.1, 0.1]) s.box(0, 0.02, z, 1.1, 0.025, 0.03, PART.hull, PART.hull);
      break;
    case 'canal':
      // a stretch of canal: water between two banks, and a towpath
      s.box(0, 0, 0, 1.1, 0.015, 0.42, PART.water, PART.water);
      for (const z of [-0.26, 0.26]) s.box(0, 0, z, 1.1, 0.04, 0.1, PART.road, PART.road);
      break;
    case 'arch':
      // one span of an aqueduct: two piers, the arch between them, the channel on top
      for (const x of [-0.5, 0.5]) s.box(x, 0, 0, 0.14, 0.72, 0.2, PART.wall, PART.wall);
      s.box(0, 0.62, 0, 1.1, 0.12, 0.2, PART.wall, PART.wall);
      s.box(0, 0.74, 0, 1.1, 0.02, 0.1, PART.water, PART.water);
      break;
    case 'pole':
      // a telegraph pole with its crossbar and the wire to the next
      s.box(0, 0, 0, 0.035, 0.7, 0.035, PART.hull, PART.hull);
      s.box(0, 0.62, 0, 0.03, 0.03, 0.2, PART.hull, PART.hull);
      for (const z of [-0.08, 0.08]) s.box(0, 0.65, z, 1.1, 0.008, 0.008, PART.hull, PART.hull);
      break;
    case 'pipe':
      // a stretch of pipeline on its cradles
      s.box(0, 0.07, 0, 1.1, 0.1, 0.1, PART.wall, PART.wall);
      for (const x of [-0.35, 0.35]) s.box(x, 0, 0, 0.06, 0.07, 0.16, PART.hull, PART.hull);
      break;
    case 'lake':
      // the water behind a dam (system E16): a level sheet a little above the ground at its middle, so that the
      // higher ground round it is its shore
      // (drawn facing both ways: which way a flat fan faces depends on the order its corners are given in)
      s.ring(0, 0, 0.09, 1, 0.09, 0, 28, PART.water);
      s.ring(0, 0, 0.075, 0.001, 0.075, 1, 28, PART.water);
      break;
    case 'pylon':
      // a power pylon: a tapering tower, two cross-arms, and the lines to the next (two plan units on)
      s.box(0, 0, 0, 0.16, 0.7, 0.16, PART.wall, PART.wall);
      s.box(0, 0.7, 0, 0.1, 0.9, 0.1, PART.wall, PART.wall);
      for (const y of [1.2, 1.5]) s.box(0, y, 0, 0.04, 0.04, y > 1.3 ? 0.5 : 0.7, PART.wall, PART.wall);
      for (const z of [-0.33, 0.33]) s.box(0, 1.2, z, 2.2, 0.01, 0.01, PART.hull, PART.hull);
      for (const z of [-0.23, 0.23]) s.box(0, 1.5, z, 2.2, 0.01, 0.01, PART.hull, PART.hull);
      break;
    case 'cart':
      // a builders' handcart, seen from far above: a loaded bed on two wheels, and its shafts
      // (no figures are drawn anywhere in the game: the owner's direction. The carts stand for the people at work.)
      s.box(0, 0.16, 0, 0.5, 0.2, 0.3, PART.hull, PART.sail);
      for (const z of [-0.19, 0.19]) s.box(0, 0, z, 0.3, 0.3, 0.05, PART.hull, PART.hull);
      for (const z of [-0.1, 0.1]) s.box(0.4, 0.2, z, 0.34, 0.03, 0.03, PART.hull, PART.hull);
      break;
    // ---- the wonders (system E19). Each faces along +x.
    case 'observatory': {
      // a terrace, a great drum, a dome over it, and the slot in the dome from rim to crown, lying along x
      s.box(0, 0, 0, 2.7, 0.12, 2.7, PART.road, PART.road);
      s.ring(0, 0, 0.12, 0.95, 0.78, 0.95, 16, PART.windows);
      s.ring(0, 0, 0.78, 1.03, 0.86, 1.03, 16, PART.wall);
      s.ring(0, 0, 0.86, 1.03, 0.86, 0, 16, PART.wall);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI / 2, b = ((i + 1) / 6) * Math.PI / 2; s.ring(0, 0, 0.86 + Math.sin(a) * 0.95, Math.cos(a) * 0.95, 0.86 + Math.sin(b) * 0.95, Math.cos(b) * 0.95, 16, PART.roof); }
      for (let i = 0; i < 7; i++) { const a = (0.12 + i * 0.22); s.box(Math.cos(a) * 0.93, 0.86 + Math.sin(a) * 0.93 - 0.08, 0, 0.16, 0.16, 0.17, PART.hull, PART.hull); }
      // a smaller dome beside it, for the instruments that watch the rest of the sky
      s.ring(-0.95, 0.95, 0.12, 0.3, 0.5, 0.3, 10, PART.wall);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI / 2, b = ((i + 1) / 3) * Math.PI / 2; s.ring(-0.95, 0.95, 0.5 + Math.sin(a) * 0.3, Math.cos(a) * 0.3, 0.5 + Math.sin(b) * 0.3, Math.cos(b) * 0.3, 10, PART.roof); }
      break;
    }
    case 'sungate':
      // three stones, each the size of a hill: two uprights and the lintel across them; the way through runs along x.
      // Round them a ring of twelve lesser stones.
      for (const z of [-0.62, 0.62]) s.box(0, 0, z, 0.46, 1.9, 0.52, PART.wall, PART.wall);
      s.box(0, 1.9, 0, 0.54, 0.42, 2.0, PART.wall, PART.wall);
      for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2; s.box(Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7, 0.22, i % 3 === 0 ? 0.8 : 0.55, 0.22, PART.wall, PART.wall); }
      break;
    case 'stepmound':
      // six steps, a great stair up the front, a watch-house on top and a beacon on its roof
      for (let t = 0; t < 6; t++) s.box(0, t * 0.26, 0, 2.7 - t * 0.38, 0.26, 2.7 - t * 0.38, PART.wall, PART.wall);
      for (let t = 0; t < 6; t++) s.box(1.35 - t * 0.19 + 0.1, 0, 0, 0.22, (t + 1) * 0.26 - 0.08, 0.5, PART.road, PART.road);
      s.box(0, 1.56, 0, 0.52, 0.36, 0.52, PART.windows, PART.roof);
      s.ring(0, 0, 1.92, 0.15, 2.3, 0, 6, PART.flame);
      break;
    case 'greatspire':
      // a tower in four stages, each narrower than the one below, and a lantern at its head
      s.box(0, 0, 0, 1.5, 0.2, 1.5, PART.road, PART.road);
      s.ring(0, 0, 0.2, 0.6, 1.6, 0.5, 8, PART.windows);
      s.ring(0, 0, 1.6, 0.58, 1.72, 0.58, 8, PART.wall); s.ring(0, 0, 1.72, 0.58, 1.72, 0, 8, PART.wall);
      s.ring(0, 0, 1.72, 0.44, 3.2, 0.36, 8, PART.windows);
      s.ring(0, 0, 3.2, 0.43, 3.3, 0.43, 8, PART.wall); s.ring(0, 0, 3.3, 0.43, 3.3, 0, 8, PART.wall);
      s.ring(0, 0, 3.3, 0.3, 4.6, 0.22, 8, PART.windows);
      s.ring(0, 0, 4.6, 0.29, 4.7, 0.29, 8, PART.wall); s.ring(0, 0, 4.7, 0.29, 4.7, 0, 8, PART.wall);
      s.ring(0, 0, 4.7, 0.13, 5.0, 0.13, 6, PART.flame);
      s.ring(0, 0, 5.0, 0.24, 6.2, 0, 8, PART.roof);
      break;
    case 'pyramid':
      // a mountain of dressed stone on a paved court, a capstone in the colour of the house, and the gatehouse of the tomb at its foot
      s.box(0, 0, 0, 3.0, 0.08, 3.0, PART.road, PART.road);
      s.ring(0, 0, 0.08, 1.9, 2.0, 0.17, 4, PART.wall, Math.PI / 4);
      s.ring(0, 0, 2.0, 0.17, 2.3, 0, 4, PART.roof, Math.PI / 4);
      s.box(1.62, 0.08, 0, 0.5, 0.32, 0.7, PART.wall, PART.roof);
      break;
    case 'column':
      // a stepped base, a shaft carved in bands from foot to head, and a bronze flame at its head
      s.box(0, 0, 0, 1.2, 0.3, 1.2, PART.wall, PART.wall);
      s.box(0, 0.3, 0, 0.8, 0.26, 0.8, PART.wall, PART.wall);
      s.ring(0, 0, 0.56, 0.3, 3.6, 0.25, 12, PART.wall);
      s.box(0, 3.6, 0, 0.72, 0.14, 0.72, PART.wall, PART.wall);
      s.ring(0, 0, 3.74, 0.2, 4.0, 0.26, 8, PART.roof);
      s.ring(0, 0, 4.0, 0.26, 4.5, 0, 8, PART.roof);
      break;
    case 'beacon':
      // a square keep, a round tower on it, a gallery, and the lamp
      s.box(0, 0, 0, 1.5, 0.36, 1.5, PART.wall, PART.road);
      s.box(0, 0.36, 0, 0.95, 1.1, 0.95, PART.windows, PART.wall);
      s.ring(0, 0, 1.46, 0.4, 3.6, 0.27, 12, PART.wall);
      s.ring(0, 0, 3.6, 0.42, 3.7, 0.42, 12, PART.wall); s.ring(0, 0, 3.7, 0.42, 3.7, 0, 12, PART.wall);
      s.ring(0, 0, 3.7, 0.2, 4.15, 0.2, 8, PART.flame);
      s.ring(0, 0, 4.15, 0.3, 4.5, 0, 8, PART.roof);
      break;
    case 'obelisk':
      // one stone, stood upright on a stepped base, with nothing written on it
      s.box(0, 0, 0, 1.5, 0.14, 1.5, PART.road, PART.road);
      s.box(0, 0.14, 0, 0.9, 0.2, 0.9, PART.wall, PART.wall);
      s.ring(0, 0, 0.34, 0.36, 3.8, 0.2, 4, PART.wall, Math.PI / 4);
      s.ring(0, 0, 3.8, 0.2, 4.2, 0, 4, PART.wall, Math.PI / 4);
      break;
    case 'greatbell':
      // a bell as tall as a hill, hung in a frame of two stone piers and a beam; it swings along x
      s.box(0, 0, 0, 2.2, 0.3, 1.5, PART.wall, PART.road);
      for (const z of [-0.95, 0.95]) s.box(0, 0.3, z, 0.5, 3.3, 0.36, PART.wall, PART.wall);
      s.box(0, 3.6, 0, 0.6, 0.4, 2.5, PART.wall, PART.wall);
      // the bell: a crown, shoulders, a long waist and a flaring lip
      s.ring(0, 0, 3.3, 0.16, 3.6, 0.16, 8, PART.hull);
      s.ring(0, 0, 3.3, 0.5, 3.3, 0, 24, PART.bronze);
      s.ring(0, 0, 3.0, 0.62, 3.3, 0.5, 24, PART.bronze);
      s.ring(0, 0, 1.5, 0.74, 3.0, 0.62, 24, PART.bronze);
      s.ring(0, 0, 1.0, 0.98, 1.5, 0.74, 24, PART.bronze);
      s.ring(0, 0, 0.6, 0.1, 1.2, 0.1, 6, PART.hull);
      break;
    case 'greatdome':
      // a round hall with a door on every side, a ring of columns about it, and one dome over all with an eye open to the sky
      s.box(0, 0, 0, 3.3, 0.14, 3.3, PART.road, PART.road);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; s.box(Math.cos(a) * 1.36, 0.14, Math.sin(a) * 1.36, 0.15, 0.82, 0.15, PART.wall, PART.wall); }
      s.ring(0, 0, 0.14, 1.08, 1.08, 1.08, 16, PART.windows);
      s.ring(0, 0, 0.96, 1.48, 1.08, 1.48, 16, PART.wall); s.ring(0, 0, 1.08, 1.48, 1.08, 0, 16, PART.wall);
      for (let i = 0; i < 5; i++) { const a = (i / 6) * Math.PI / 2, b = ((i + 1) / 6) * Math.PI / 2; s.ring(0, 0, 1.08 + Math.sin(a) * 1.3, Math.cos(a) * 1.3, 1.08 + Math.sin(b) * 1.3, Math.cos(b) * 1.3, 16, PART.roof); }
      s.ring(0, 0, 1.08 + Math.sin(5 / 6 * Math.PI / 2) * 1.3, Math.cos(5 / 6 * Math.PI / 2) * 1.3, 2.35, 0.2, 16, PART.wall);
      break;
    case 'gate':
      // two towers either side of the road and a lintel over it
      for (const z of [-0.42, 0.42]) { s.box(0, 0, z, 0.4, 0.95, 0.34, PART.wall, PART.wall); s.box(0, 0.95, z, 0.48, 0.12, 0.42, PART.wall, PART.roof); }
      s.box(0, 0.55, 0, 0.3, 0.22, 0.5, PART.wall, PART.wall);
      break;
  }
  return s.build();
}

interface Slot { mesh: Copies; iDir: InterleavedBufferAttribute; iQuat: InterleavedBufferAttribute; iData: InterleavedBufferAttribute; iTint: InterleavedBufferAttribute; iLight: InterleavedBufferAttribute; iForm: InterleavedBufferAttribute; iWall: InterleavedBufferAttribute; iStyle: InterleavedBufferAttribute; iShape: InterleavedBufferAttribute; cap: number; n: number; }

/** A colour turned round the colour wheel by a share of a full turn, and made lighter or darker. */
export function turnHue(c: readonly number[], turn: number, tone: number): number[] {
  // rotate about the grey axis
  const a = turn * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), k = (1 - cs) / 3, q = Math.sqrt(1 / 3) * sn;
  const r = c[0]!, g = c[1]!, b = c[2]!;
  const out = [r * (cs + k) + g * (k - q) + b * (k + q), r * (k + q) + g * (cs + k) + b * (k - q), r * (k - q) + g * (k + q) + b * (cs + k)];
  return out.map((v) => Math.max(0, Math.min(1, v * tone)));
}

function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export type TownInfo = SettlementInfo;
/** A wonder on its town's plan (system E19): where, how much ground it covers, and how it is drawn. */
interface WonderSpot { w: WonderInfo; x: number; y: number; r: number; how: (typeof WONDER_MODEL)[string] }

/** How many plots a town of this many people (thousands) and this knowledge fills. */
export function townPlots(pop: number, tech: number): number {
  const size = settlementSize(pop);
  return Math.min(MAX_PLOTS, Math.round(5 + 300 * size * size * (0.3 + 0.7 * tech)));
}

/** Kinds that stand up from the ground without a height of their own in `HEIGHT`: someone walking goes round these too. */
const ALSO_SOLID = new Set<string>(['wall', 'scaffold', 'crane']);

/** How wide the shadow of each kind is, in the units its model is drawn in (the rest are about one unit across). */
const SHADOW_WIDE: Partial<Record<Building, number>> = { hall: 1.6, tower: 0.75, dome: 1.4, factory: 1.9, rowhouse: 2.0, slab: 1.5, highrise: 1.0, mast: 0.45, skytower: 1.25, hangar: 2.2, arcology: 2.6, pod: 1.0, disc: 2.0, stepmound: 2.4, pyramid: 2.4, greatdome: 2.4 };

/** How large the buildings of the late ages are drawn (the others are sized where they are placed). */
const LATE_SIZE: Partial<Record<Building, number>> = { factory: 0.00056, rowhouse: 0.00042, slab: 0.00054, highrise: 0.0007, mast: 0.00042, skytower: 0.0008, hangar: 0.00066, arcology: 0.00105, needle: 0.00082, pod: 0.00044, disc: 0.00058, garden: 0.0006, grove: 0.0006, landing: 0.00055, halo: 0.0013 };
/** Built to a drawing, whatever their builders' tradition of walls. */
const STRAIGHT = new Set<string>(['landing', 'halo']);

/** What stands on a plot: by its quarter, how near the middle it is, and how far the town has come. `r` is the plot's own luck. */
export function buildingFor(district: District, central: number, era: number, r: number, arch?: Architecture): Building {
  const kind = plainBuilding(district, central, era, r);
  if (!arch) return kind;
  // Builders who dig, or who are at home in water, build round and low: no towers until their engineers insist,
  // and domes where others raise halls. Fliers want height from the start: their homes are towers to perch on.
  const lowly = arch.round > 0.6 || arch.lift < -0.2;
  if (lowly && (kind === 'tower' || kind === 'spire') && era < 0.9) return 'dome';
  // (and in the late ages they keep to what is low and round where others go up)
  if (lowly && (kind === 'highrise' || kind === 'slab') && era < 1.1) return r < 0.5 ? 'dome' : 'hall';
  if (lowly && kind === 'house' && r > 0.55) return 'hut';
  if (lowly && kind === 'hall' && r > 0.5) return 'dome';
  if (arch.flier > 0.5 && kind === 'house' && era >= 0.3 && r < 0.35 + 0.25 * arch.flier) return 'tower';
  return kind;
}

/** What a quarter of a late city is given over to. */
export type Quarter = 'plain' | 'gardens' | 'spires' | 'landings' | 'domes' | 'old town';
/** Which quarter of its city a plot lies in: the city is cut into rings and sectors, and each is given a use. */
export function quarterOf(x: number, y: number, seed: number): Quarter {
  const r = Math.hypot(x, y), ring = Math.floor(r / 5), parts = 3 + ring * 2;
  const sector = Math.floor(((Math.atan2(y, x) / (Math.PI * 2) + 1.0001 + hash(seed * 1.7 + ring)) % 1) * parts);
  const h = hash(seed * 7.3 + ring * 31.7 + sector * 5.9);
  return h < 0.3 ? 'plain' : h < 0.47 ? 'gardens' : h < 0.62 ? 'spires' : h < 0.75 ? 'landings' : h < 0.87 ? 'domes' : 'old town';
}
/** What stands on a plot of a late city, its quarter taken into account. */
export function inQuarter(quarter: Quarter, kind: Building, era: number, r: number): Building {
  switch (quarter) {
    case 'gardens': return r < 0.34 ? 'garden' : r < 0.6 ? 'grove' : kind;
    case 'spires': return r < 0.6 ? (era >= 1.18 && r < 0.2 ? 'needle' : era >= 1.1 ? 'skytower' : 'highrise') : kind;
    case 'landings': return r < 0.35 ? 'landing' : r < 0.55 ? (era >= 1.1 ? 'hangar' : 'factory') : kind;
    case 'domes': return r < 0.5 ? 'dome' : r < 0.72 && era >= 1.1 ? 'pod' : kind;
    case 'old town': return r < 0.55 ? 'house' : r < 0.8 ? 'rowhouse' : 'hall';
    default: return kind;
  }
}

function plainBuilding(district: District, central: number, era: number, r: number): Building {
  if (era < 0.3) return district === 'market' && r < 0.2 && era > 0.22 ? 'house' : 'hut';
  // From the Age of Engines on, each age builds what no age before it could, so that a town can be told by its
  // skyline: stacks and saw-tooth sheds; then flat blocks, stepped towers and masts; then tapering towers and wide
  // sheds for what flies; and beyond that whole quarters under one roof, needles, and homes on stalks.
  if (era >= 1.18) {
    if (district === 'market') return r < 0.3 ? 'needle' : r < 0.6 ? 'arcology' : r < 0.85 ? 'skytower' : 'disc';
    if (district === 'school') return r < 0.6 ? 'disc' : 'dome';
    if (district === 'workshops' || district === 'docks') return r < 0.4 ? 'hangar' : r < 0.92 ? 'disc' : 'mast';
    return central > 0.55 && r < 0.22 ? 'arcology' : central > 0.4 && r > 0.9 ? 'needle' : r < 0.72 ? 'pod' : 'disc';
  }
  if (era >= 1.1) {
    if (district === 'market') return r < 0.35 ? 'skytower' : r < 0.85 ? 'highrise' : 'dome';
    if (district === 'school') return r < 0.5 ? 'dome' : 'slab';
    if (district === 'workshops' || district === 'docks') return r < 0.4 ? 'hangar' : r < 0.48 ? 'mast' : r < 0.8 ? 'slab' : 'factory';
    return central > 0.45 && r < 0.35 ? 'highrise' : central > 0.7 && r > 0.93 ? 'skytower' : r < 0.75 ? 'slab' : 'pod';
  }
  if (era >= 1.0) {
    if (district === 'market') return r < 0.55 ? 'highrise' : r < 0.85 ? 'tower' : 'dome';
    if (district === 'school') return r < 0.5 ? 'dome' : 'hall';
    if (district === 'workshops') return r < 0.4 ? 'factory' : r < 0.48 ? 'mast' : 'slab';
    if (district === 'docks') return r < 0.5 ? 'hall' : 'slab';
    return central > 0.45 && r < 0.3 ? 'highrise' : r < 0.6 ? 'slab' : r < 0.85 ? 'rowhouse' : 'house';
  }
  if (era >= 0.85) {
    if (district === 'market') return r < 0.3 ? 'spire' : r < 0.8 ? 'tower' : 'dome';
    if (district === 'school') return r < 0.5 ? 'dome' : 'hall';
    if (district === 'workshops') return r < 0.6 ? 'factory' : 'hall';
    if (district === 'docks') return r < 0.3 ? 'factory' : r < 0.7 ? 'hall' : 'house';
    return central > 0.5 && r < 0.2 ? 'tower' : central > 0.3 && r < 0.6 ? 'rowhouse' : 'house';
  }
  if (district === 'market') return era < 0.6 ? (r < 0.5 ? 'hall' : 'house') : era < 0.85 ? (r < 0.4 ? 'tower' : 'hall') : r < 0.3 ? 'spire' : r < 0.8 ? 'tower' : 'dome';
  if (district === 'school') return era < 0.6 ? (r < 0.6 ? 'hall' : 'house') : r < 0.5 ? 'dome' : 'hall';
  if (district === 'docks') return r < 0.55 ? 'hall' : 'house';
  if (district === 'workshops') return era < 0.6 ? (r < 0.3 ? 'hall' : r < 0.45 ? 'hut' : 'house') : era < 0.85 ? (r < 0.5 ? 'hall' : 'house') : r < 0.2 ? 'tower' : r < 0.7 ? 'hall' : 'house';
  // homes: houses, with the odd hut at the edge of an early town and towers toward the middle of a late one
  if (era < 0.6) return central < 0.25 && r < 0.3 ? 'hut' : 'house';
  if (era < 0.85) return central > 0.55 && r < 0.18 ? 'tower' : 'house';
  return central > 0.45 && r < 0.4 ? 'tower' : r > 0.95 ? 'dome' : 'house';
}

/** Things that move or stretch in a way of their own. */
const ALONE = new Set<string>(['bridge', 'scaffold', 'hoist', 'crane', 'cart']);

export class Towns {
  /** The shadow each kind of building lays on the ground. */
  private shadows = new Map<Building, Copies>();
  /** Vehicles on the streets and signs on the towers, each with the kind whose data it is drawn from. */
  private riders: [Building, Copies][] = [];
  /** The most any country of the world knows (from the simulation's report): no town is drawn in a later age than that. */
  worldTech = 0;
  /** How near the camera a building begins to be left out (set each frame from the camera's height). */
  readonly uNear = uniform(0.0006);
  /** The colour of this world's leaves, for its parks. */
  readonly uLeaf = uniform(new Vector3(0.1, 0.3, 0.1));
  /** How far the camera is on foot in a street (0 to 1, from the camera): then the buildings beside it are drawn whole. */
  afoot = 0;
  /** The ground each town drawn now stands on: its middle (a unit vector) and how far its plots reach, in planet radii. */
  private grounds: { id: number; x: number; y: number; z: number; r: number }[] = [];
  /**
   * How much ground each kind of building takes: half its length and half its depth where it meets the ground, in
   * the units its model is drawn in, measured from the model itself (its lowest third, so that a disc on a stalk
   * or a roof that overhangs can be walked under). Kinds that lie on the ground are not here.
   */
  private footprints = new Map<Building, [number, number]>();
  readonly meshes: Copies[] = [];
  /** Most buildings drawn at once. */
  budget = 4000;
  private slots = new Map<Building, Slot>();
  private settlements: TownInfo[] = [];
  private nationOf = new Map<number, Nation>();
  private lanes: Float32Array[] = [];
  private cells?: CellSnapshot;
  private lastFocus = new Vector3(9, 9, 9);
  private lastDist = -1;
  private dirty = true;

  constructor(private grid: Grid, data: PlanetData, erosionTex: Texture, cloudShadow: (p: N) => N, cap = 4000) {
    this.budget = cap;
    const rotate = (v: N, q: N): N => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
    const made = new Map<string, MeshBasicNodeMaterial>();
    const tall: N = uniform(1).onObjectUpdate(({ object }: N) => object.userData.tall), eave: N = uniform(1).onObjectUpdate(({ object }: N) => object.userData.eave);
    for (const kind of BUILDINGS) {
      const boat = kind === 'boat';
      const slotCap = boat ? 96 : kind === 'house' || kind === 'road' ? cap : kind === 'hut' || kind === 'wall' ? Math.ceil(cap / 2) : kind === 'rail' || kind === 'canal' || kind === 'arch' || kind === 'pole' || kind === 'pipe' || kind === 'pylon' ? Math.ceil(cap / 8) : WONDER_MODELS.has(kind) ? 24 : kind === 'gate' || kind === 'lake' ? 64 : kind === 'scaffold' || kind === 'hoist' || kind === 'crane' ? 48 : kind === 'cart' ? 160 : Math.ceil(cap / 4);
      const curved = HEIGHT[kind] !== undefined && !WONDER_MODELS.has(kind) && !STRAIGHT.has(kind);
      const g = HEIGHT[kind] !== undefined ? cutByHeight(buildBuilding(kind), curved ? Math.max(0.5, HEIGHT[kind]! / 8) : 1e9) : buildBuilding(kind);
      if (HEIGHT[kind] !== undefined || ALSO_SOLID.has(kind)) {
        const at = g.getAttribute('position');
        let top = 0;
        for (let i = 0; i < at.count; i++) top = Math.max(top, at.getY(i));
        let hx = 0, hz = 0;
        for (let i = 0; i < at.count; i++) if (at.getY(i) <= top * 0.34 && Math.round(g.getAttribute('bpart').getX(i) * 10) % 10 === 0) { hx = Math.max(hx, Math.abs(at.getX(i))); hz = Math.max(hz, Math.abs(at.getZ(i))); }
        this.footprints.set(kind, [hx, hz]);
      }
      // per-building data in one shared buffer (WebGPU allows 8 vertex buffers per draw; separately these made 9)
      const { iDir, iQuat, iData, iTint, iLight, iForm, iWall, iStyle, iShape } = packAttributes(g, [
        { name: 'iDir', size: 3 }, { name: 'iQuat', size: 4 }, { name: 'iData', size: 4 }, // iData: size, seed, share of windows lit at night, technology
        { name: 'iTint', size: 3 }, { name: 'iLight', size: 3 },
        // how its builders build (system E13): height and width as multiples of the plain model, floor lifted on posts
        // (positive) or sunk (negative), how far out into the water they will build; and what their walls are made of
        { name: 'iForm', size: 4 }, { name: 'iWall', size: 3 },
        // its style: how steep its roof, how many windows, how much ornament
        { name: 'iStyle', size: 3 },
        // the outline of its walls and the shape of its windows: see `Architecture.shape`
        { name: 'iShape', size: 4 },
      ], slotCap, { instanced: true }) as { iDir: InterleavedBufferAttribute; iQuat: InterleavedBufferAttribute; iData: InterleavedBufferAttribute; iTint: InterleavedBufferAttribute; iLight: InterleavedBufferAttribute; iForm: InterleavedBufferAttribute; iWall: InterleavedBufferAttribute; iStyle: InterleavedBufferAttribute; iShape: InterleavedBufferAttribute };
      // One shader for all the buildings that are drawn alike: what differs between them is how tall they are and where their
      // roofs begin, which each carries with it. (One for each of the eighty kinds was seconds of work, at the start.)
      const plan = [boat, DRAPED.has(kind), HEIGHT[kind] !== undefined, curved, kind === 'house' || kind === 'hall', ALONE.has(kind) ? kind : ''].join();
      let material = made.get(plan);
      if (!material) {
        material = new MeshBasicNodeMaterial({ side: DoubleSide });
        made.set(plan, material);
        const aDir: N = attribute('iDir', 'vec3'), aQuat: N = attribute('iQuat', 'vec4'), aData: N = attribute('iData', 'vec4');
        // boats ride the sea, rocking a little; everything else stands on the ground
        const bobbing = sin(uTime.mul(1.3).add(aData.y.mul(40))).mul(0.000006);
        const radius: N = boat ? float(1).add(uSeaKm.mul(EXAG)).add(bobbing) : groundRadiusNode(data, erosionTex, aDir);
        const base: N = aDir.mul(radius);
        const roll: N = boat ? (vec3 as any)(0, sin(uTime.mul(1.1).add(aData.y.mul(30))).mul(0.06).mul((positionGeometry as any).z), 0) : vec3(0, 0, 0);
        // Nothing is built in the water. Sites are chosen by the nearest cell, but the drawn ground is blended between
        // cells and can dip under the tide inside a land cell: such a building shrinks to nothing (huts stood half
        // under water in the surf).
        const aForm: N = attribute('iForm', 'vec4');
        const shaped = HEIGHT[kind] !== undefined;
        // A people of the water builds out into the shallows (system E13): its buildings stand where the bottom is a
        // little under the surface, with their floors no deeper than a part of their own height.
        const seaR: N = float(1).add(uSeaKm.mul(EXAG));
        const depthOk: N = shaped ? aForm.w.mul(0.00011) : float(0);
        const dry: N = boat ? float(1) : step(seaR.add(0.00002).sub(depthOk), radius);
        // which of the extras this one was built with: two in five have each, by the building's own number
        const tenth: N = fract((attribute('bpart', 'float') as any).add(0.02)).mul(10).floor();
        const has: N = (max as any)(step(tenth, 0.5), step(fract(aData.y.mul(tenth.mul(17.3).add(13.7))), 0.42));
        let facing: N = normalGeometry;
        if (DRAPED.has(kind)) {
          // Streets and walls lie along the ground: every corner finds the ground under itself, where a building
          // stands level on the ground under its middle. (As rigid slabs, stretches of road on a slope were half
          // buried and a street read as a row of dashes.)
          // A stretch whose middle is under water is not drawn at all, and a corner that would fall in the water is
          // pulled back to the middle of its stretch. (Seen on a real GPU: paving running off the shore into the sea.)
          const local: N = rotate((positionGeometry as any).mul(aData.x).mul(dry), aQuat);
          const lift: N = dot(local, aDir);
          const flat: N = local.sub(aDir.mul(lift));
          const shore: N = float(1).add(uSeaKm.mul(EXAG)).add(0.00002);
          const reach: N = groundRadiusNode(data, erosionTex, normalize(aDir.add(flat)));
          const above: N = step(shore, reach);
          const under: N = normalize(aDir.add(flat.mul(above)));
          material.positionNode = under.mul(mix(radius, reach, above).add(lift.mul(above)).add(0.000003));
        } else {
          let geo: N = (positionGeometry as any).add(roll);
          if (HEIGHT[kind] !== undefined) {
            // A building under construction (system E12) carries how far along it is as a negative number where a
            // finished one carries its share of lit windows. It is drawn up to that height and no further: the
            // foundation first, the walls rising, the roof closing over last.
            // the roof first, as steep as its builders like it: everything above the eaves is stretched
                      const aStyle: N = attribute('iStyle', 'vec3');
            // (the roof's pitch and its shape come in one number: see `roofCode`)
            const hipSteps: N = floor(aStyle.x.mul(0.1));
            const pitch: N = aStyle.x.sub(hipSteps.mul(10));
            // (system E14) a hipped roof: the ridge stops short of the ends of the house, so the roof slopes down at both
            // ends as well; half-hipped, it stops half as short
            const ridgeIn: N = kind === 'house' || kind === 'hall' ? hipSteps.mul(0.31).mul(step(eave.add(0.01), geo.y)).mul(step(tenth, 0.5)) : float(0);
            geo = (vec3 as any)(geo.x.mul(float(1).sub(ridgeIn)), (min as any)(geo.y, eave).add((max as any)(geo.y.sub(eave), 0).mul(pitch)), geo.z);
            // a wall goes on down into the ground, or on a slope its lower side stood in the air (not under a floor lifted on posts)
            geo = geo.sub((vec3 as any)(0, step(geo.y.abs(), 0.002).mul(step(aForm.z, 0.01)).mul(0.9), 0));
            if (curved) {
              // the outline of its builders' tradition, a little different in every building; the taller, the more of it
              const aShape: N = attribute('iShape', 'vec4'), much: N = tall.div(3).min(1);
              const v: N = geo.y.div(tall).clamp(0, 1), own: N = fract(aData.y.mul(17.3)).mul(0.9).add(0.5).mul(much);
              const wide: N = float(1).sub(aShape.x.mul(v).mul(own)).add(aShape.y.mul(sin(v.mul(Math.PI))).mul(own));
              const turn: N = aShape.z.mul(v).mul(own).mul(step(1.5, tall));
              const turned = (p: N): N => (vec3 as any)(p.x.mul(cos(turn)).add(p.z.mul(sin(turn))), p.y, p.z.mul(cos(turn)).sub(p.x.mul(sin(turn))));
              geo = turned(geo.mul((vec3 as any)(wide, 1, wide)));
              facing = turned(facing);
            }
            // then its builders' proportions (system E13): as tall and as wide as they build
            geo = geo.mul((vec3 as any)(aForm.y, aForm.x, aForm.y));
            // (what is left of a wreck ends in broken walls, each corner at a height of its own: level, it was a black box)
            const broken: N = fract(sin(dot((positionGeometry as any).xz, vec2(37.1, 91.7)).add(aData.y.mul(50))).mul(4375.5)).mul(1.1).add(0.35);
            const built: N = aData.z.negate().mul(tall.mul(1.02)).mul(aForm.x).mul(mix(float(1), broken, step(aData.w, -0.5)));
            const rising: N = step(aData.z, -0.0005);
            geo = (vec3 as any)(geo.x, (min as any)(geo.y, mix(float(1e3), built, rising)), geo.z);
            // then its floor is lifted on its posts, or sunk into the ground so that only the top shows
            // (a lift is a height in model units; a sink is a share of the building's own height, so that a mound always shows)
            geo = geo.add((vec3 as any)(0, mix(aForm.z, aForm.z.mul(aForm.x).mul(tall), step(aForm.z, 0)), 0));
          } else if (kind === 'bridge') {
            // (its form is how high it hangs and how far it reaches, in plan units)
            geo = (vec3 as any)(geo.x.mul(aForm.y), geo.y.add(aForm.x), geo.z);
          } else if (kind === 'scaffold') {
            // as tall as what it stands round
            geo = geo.mul((vec3 as any)(1, aData.w, 1));
          } else if (kind === 'hoist' || kind === 'crane') {
            // the jib swings slowly back and forth over the work
            const a: N = sin(uTime.mul(0.4).add(aData.y.mul(40))).mul(0.9);
            geo = (vec3 as any)(geo.x.mul(cos(a)).add(geo.z.mul(sin(a))), geo.y, geo.z.mul(cos(a)).sub(geo.x.mul(sin(a))));
          } else if (kind === 'cart') {
            // carts going to and fro along the front of the site
            geo = geo.add((vec3 as any)(sin(uTime.mul(1.1).add(aData.y.mul(50))).mul(2.6), 0, sin(uTime.mul(0.7).add(aData.y.mul(31))).mul(0.9)));
          }
          // (standing in the shallows, a building's floor is at the surface less a part of its height, not on the bottom)
          const stand: N = shaped ? (max as any)(radius, seaR.sub(aData.x.mul(tall).mul(aForm.x).mul(0.45))) : radius;
          material.positionNode = aDir.mul(stand).add(rotate(geo.mul(aData.x).mul(dry).mul(curved ? has : 1), aQuat));
        }
        const nW: N = varying(normalize(rotate(facing, aQuat)));
        const vPart: N = varying(attribute('bpart', 'float'));
        const vUv: N = varying(attribute('buv', 'vec2'));
        const vData: N = varying(aData);
        const vTint: N = varying(attribute('iTint', 'vec3')), vLight: N = varying(attribute('iLight', 'vec3'));
        const vBase: N = varying(base);
        const is = (k: number): N => step(abs(vPart.sub(k)), 0.5);
        const tech: N = vData.w;
        // walls go from mud and timber to stone to pale composite as a people learns to build
        // (system E13) what the land gives: a town's walls are of its own material while it is young, dressed stone
        // of the same cast in its middle ages, and keep a memory of it under the pale composites of a late age
        const local: N = varying(attribute('iWall', 'vec3'));
        const wall: N = mix(mix(local, mix(vec3(0.56, 0.54, 0.5), local, 0.45), smoothstep(0.25, 0.6, tech)), mix(vec3(0.78, 0.8, 0.82).mul(vTint.mul(0.6).add(0.55)), local, 0.22), smoothstep(0.75, 0.98, tech))
          .mul(fract(vData.y.mul(7.3)).mul(0.45).add(0.72))
          // (some walls are faced in the country's own colour, more of them as its people learn to make it)
          .mul(mix(vec3(1, 1, 1), vTint.mul(1.15).add(0.12), step(0.55, fract(vData.y.mul(23.9))).mul(smoothstep(0.3, 0.9, tech)).mul(curved ? 0.75 : 0)));
        const roof: N = mix(vec3(0.42, 0.34, 0.18), vTint.mul(0.55).add(0.08), smoothstep(0.3, 0.55, tech));
        // windows: a grid on the wall; each pane is lit or dark for the whole night
        // (system E13) a people that wants many windows cuts them closer together
        const vStyle: N = varying(attribute('iStyle', 'vec3'));
        const wUv: N = (vec2 as any)(vUv.x.mul(vStyle.y), vUv.y);
        const cell: N = floor(wUv);
        // the shape of a window is its builders' own: panes, round, tall slits or long bands
        const px: N = fract(wUv.x), py: N = fract(vUv.y), vPane: N = varying(attribute('iShape', 'vec4').w);
        const within = (x0: number, x1: number, y0: number, y1: number): N => step(x0, px).mul(step(px, x1)).mul(step(y0, py)).mul(step(py, y1));
        const pane = (k: number): N => step(abs(vPane.sub(k)), 0.5);
        const inPane: N = within(0.22, 0.78, 0.3, 0.8).mul(pane(0)).add(step((vec2 as any)(px.sub(0.5), py.sub(0.55)).length(), 0.3).mul(pane(1))).add(within(0.36, 0.64, 0.12, 0.9).mul(pane(2))).add(within(0, 1, 0.42, 0.74).mul(pane(3)));
        const paneRnd = fract(sin(dot(cell.add(vData.y.mul(91)), vec2(127.1, 311.7))).mul(43758.5453));
        const litPane = step(paneRnd, vData.z).mul(inPane);
        const glass = inPane.mul(is(PART.windows));
        const up: N = normalize(vBase);
        const L: N = uSunDir, M: N = uMoonDir;
        const sunH = dot(up, L);
        const day = smoothstep(-0.12, 0.22, sunH);
        const night = float(1).sub(day);
        // (the end under a ridge is wall on a gabled house; on a hipped one it has become part of the roof)
        const hipped: N = step(0.5, floor(vStyle.x.mul(0.1)));
        let albedo: N = wall.mul(is(PART.wall).add(is(PART.windows))).add(roof.mul(is(PART.roof))).add(mix(wall, roof, hipped).mul(is(PART.gable))).add(vec3(0.86, 0.82, 0.7).mul(is(PART.sail))).add(vec3(0.2, 0.14, 0.1).mul(is(PART.hull)))
          // streets go from trodden earth to paving as a people learns to build
          .add(mix(vec3(0.4, 0.32, 0.22), vec3(0.47, 0.46, 0.44), smoothstep(0.4, 0.75, tech)).mul(is(PART.road)))
          // water in a canal or an aqueduct's channel
          .add(mix(vec3(uLook.oceanDeep), vec3(uLook.oceanShallow), 0.6).mul(is(PART.water)))
          // the parks are planted with what grows here
          .add(vec3(this.uLeaf as any).mul(fract(vData.y.mul(5.1)).mul(0.5).add(0.8)).mul(is(PART.leaf)));
        // cast metal: dark bronze, green where the rain runs down it
        albedo = albedo.add(mix(vTint.mul(0.42), vec3(0.2, 0.34, 0.27), smoothstep(0.2, 0.9, sin(vUv.x.mul(31)).mul(sin(vUv.x.mul(13).add(1))).mul(0.5).add(0.5)).mul(0.45)).mul(is(PART.bronze)));
        albedo = mix(albedo, vec3(0.06, 0.08, 0.1), glass.mul(0.85));
        // and one that decorates bands every floor of its walls in its own colour
        albedo = mix(albedo, vTint.mul(0.6).add(0.12), vStyle.z.mul(0.75).mul(step(0.86, fract(vUv.y))).mul(is(PART.wall).add(is(PART.windows))));
        // close up a roof is laid in rows of tiles, no two quite alike, and a wall is stained by the weather, most at its
        // foot (each was one flat colour, and a street looked like blocks of plastic)
        const near: N = float(1).sub(smoothstep(0.012, 0.04, cameraPosition.sub(positionWorld).length()));
        const row: N = floor(vUv.y.mul(11)), tile: N = floor(vUv.x.mul(16).add(fract(row.mul(0.5))));
        const laid: N = fract(sin(dot((vec2 as any)(tile, row).add(vData.y.mul(37)), vec2(127.1, 311.7))).mul(43758.5)).mul(0.3).add(0.8).mul(smoothstep(0, 0.22, fract(vUv.y.mul(11))).mul(0.35).add(0.65));
        const stained: N = smoothstep(0, 0.5, vUv.y).mul(0.22).add(0.78).mul(sin(vUv.x.mul(9.1).add(vData.y.mul(60))).mul(sin(vUv.x.mul(23.7).add(vUv.y.mul(1.7)))).mul(0.09).add(0.97));
        albedo = albedo.mul(mix(float(1), laid, is(PART.roof).mul(near))).mul(mix(float(1), stained, is(PART.wall).add(is(PART.windows)).mul(near)));
        // a wreck (system E20) carries a negative age: it is all of one colour, the colour of what wrecked it (char, rubble, mud, ash)
        const soot: N = sin(vBase.x.mul(9e4)).mul(sin(vBase.z.mul(7e4))).mul(0.25).add(sin(vUv.x.mul(11).add(vUv.y.mul(5))).mul(0.3)).add(1.35);
        albedo = mix(albedo, local.mul(fract(vData.y.mul(7.3)).mul(0.3).add(0.82)).mul(soot), step(vData.w, -0.5));
        const sunColor: N = mix(vec3(uLook.dusk), vec3(uLook.star), smoothstep(-0.05, 0.4, sunH));
        const sunVis = smoothstep(-0.08, 0.1, sunH).mul(cloudShadow(vBase)).mul(eclipseLight(vBase));
        const sky: N = mix(vec3(uHazeTint), vec3(0.6, 0.6, 0.6), 0.45).mul(0.4).mul(day).mul(dot(nW, up).mul(0.35).add(0.65));
        const moon: N = vec3(uLook.moon).mul(uMoonLight.mul(0.05)).mul(max(dot(nW, M), 0).mul(0.7).add(0.3)).mul(smoothstep(-0.1, 0.25, dot(up, M))).mul(night);
        const V: N = normalize(cameraPosition.sub(positionWorld));
        const glint = (max as any)(dot(V.add(L).normalize(), nW), 0).pow(60).mul(glass.add(is(PART.bronze).mul(0.5))).mul(sunVis).mul(1.2);
        let color: N = albedo.mul(sunColor.mul(max(dot(nW, L), 0).mul(0.85).add(0.15)).mul(sunVis).mul(1.1).add(secondSun(nW, up)).add(sky).add(moon).add(vec3(0.012, 0.016, 0.022))).add(sunColor.mul(glint));
        // the late ages light their buildings for show: a running line of light at every floor, on some of them, in the
        // country's colour or its opposite
        // (not on town walls, bridges and pipes: along a shore it was a band of glittering noise)
        const neon: N = !curved ? float(0) : step(0.93, fract(vUv.y)).mul(is(PART.wall).add(is(PART.windows))).mul(step(0.5, fract(vData.y.mul(51.3)))).mul(smoothstep(0.8, 0.95, tech)).mul(step(0, vData.z));
        // (and each building is lit in a colour of its own: the country's, lamp yellow, or rose)
        const ownLamp: N = fract(vData.y.mul(19.7)), late: N = smoothstep(0.55, 0.8, tech);
        const lamp: N = mix(vLight, mix(vec3(1.25, 0.74, 0.34), vec3(1.05, 0.34, 0.62), step(0.8, ownLamp)), step(0.42, ownLamp).mul(late));
        const neonColor: N = mix(lamp, (vec3 as any)(1.5, 1.5, 1.5).sub(vLight).max(0.1), step(0.75, fract(vData.y.mul(13.7))));
        color = color.add(neonColor.mul(neon).mul(sin(uTime.mul(1.6).add(vData.y.mul(40)).sub(vUv.y.mul(1.3))).mul(0.45).add(0.7)).mul(night.mul(1.3).add(0.04)));
        // lamplight in the nation's colour; fires burn day and night
        const flicker = sin(uTime.mul(9).add(vData.y.mul(60))).mul(0.2).add(0.85);
        // (system E20) a building on fire carries a share of lit windows of 2: flame shows through every window by day or
        // night, and the walls and roof glow with it, more toward the top, unsteadily
        const burn = step(1.5, vData.z);
        const blaze = sin(uTime.mul(13).add(vData.y.mul(47)).add(vUv.y.mul(5))).mul(0.3).add(0.7).mul(burn);
        color = color.add(vec3(2.0, 0.55, 0.06).mul(blaze).mul(inPane.mul(is(PART.windows)).add(is(PART.roof).mul(0.4)).add(is(PART.wall).mul(fract(vUv.y)).mul(0.22))));
        color = color.add(lamp.mul(litPane.mul(is(PART.windows))).mul(night).mul(mix(float(1.8), float(0.75), late)))
          .add(mix(vec3(3.4, 1.3, 0.25), vLight.mul(1.1), smoothstep(0.45, 0.75, tech)).mul(is(PART.flame)).mul(flicker).mul(night.mul(0.8).add(0.35)));
        material.colorNode = color;
        // Whatever of a building is right at the camera is not drawn, as with plants: low over a town the view went
        // inside a roof and showed the back of its walls.
        material.alphaTest = 0.5;
        material.opacityNode = step(ign().mul(0.999).add(0.0005), smoothstep(this.uNear.mul(0.4), this.uNear, cameraPosition.sub(positionWorld).length()));
      }
      const mesh = new Copies(g, material, slotCap);
      mesh.userData.tall = HEIGHT[kind] ?? 1; mesh.userData.eave = EAVES[kind] ?? HEIGHT[kind] ?? 1;
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.meshes.push(mesh);
      this.slots.set(kind, { mesh, iDir, iQuat, iData, iTint, iLight, iForm, iWall, iStyle, iShape, cap: slotCap, n: 0 });
      // what moves about the streets and towers of a late city is drawn from their own data
      const shared = { iDir, iQuat, iData, iLight, iForm };
      const rider = kind === 'road' ? streetTraffic(data, erosionTex, shared, slotCap) : kind === 'rail' ? trains(data, erosionTex, shared, slotCap, 0.045, 1) : kind === 'skyrail' ? trains(data, erosionTex, shared, slotCap, SKYRAIL, 2) : kind === 'highrise' || kind === 'skytower' || kind === 'slab' ? towerSigns(data, erosionTex, shared, slotCap, HEIGHT[kind]!, kind === 'slab' ? 0.3 : 0) : null;
      for (const extra of kind === 'road' ? [rider, streetSides(data, erosionTex, shared, slotCap)] : [rider]) if (extra) { this.riders.push([kind, extra]); this.meshes.push(extra); }
      // what stands up lays a shadow on the ground (not the things that lie along it, nor boats)
      if (HEIGHT[kind] !== undefined) {
        const shadow = groundShadow(data, erosionTex, cloudShadow, iDir, iData, { tall: HEIGHT[kind]!, wide: SHADOW_WIDE[kind] ?? 1.1, dark: 0.7 }, slotCap);
        this.shadows.set(kind, shadow);
        this.meshes.push(shadow);
      }
    }
  }

  setCells(cells: CellSnapshot): void {
    this.cells = cells;
  }

  /** What is being built in each town drawn lately (system E12): for the info card. */
  sites = new Map<number, { what: string; progress: number; years: number; stage: string }[]>();
  private lastYear = -1;
  private lastBuilt = 0;
  /** Is any town in view a wreck or being built again after a calamity (system E20)? Then it is redrawn as the years pass. */
  private mending = false;

  private byId = new Map<number, TownInfo>();

  /** The species on record: what a town's builders are like (system E13). */
  species: Map<number, SpeciesInfo> | null = null;
  private form: number[] = [1, 1, 0, 0];
  private wallColour: number[] = [0.5, 0.38, 0.27];
  private style: number[] = [1, 1, 0];
  private shape: number[] = [0, 0, 0, 0];
  private builders = new Map<number, Architecture>();

  /** How the builders of a town build, and of what: for the info card (system E13). */
  architecture(st: TownInfo): { arch: Architecture; material: string } | null {
    const arch = this.architectureFor(st.species);
    return arch && this.cells ? { arch, material: this.materialAt(st, arch).name } : null;
  }

  private architectureFor(species: number): Architecture | null {
    const known = this.builders.get(species);
    if (known) return known;
    const sp = this.species?.get(species);
    if (!sp) return null;
    const a = architectureOf(sp.genes);
    this.builders.set(species, a);
    return a;
  }

  private materialAt(st: TownInfo, arch: Architecture): ReturnType<typeof materialOf> {
    const c = this.cells!, i = st.cell;
    let coast = false;
    for (let j = 0; j < this.grid.ncount[i]!; j++) if (c.elevation[this.grid.neighbors[i * 6 + j]!]! <= c.seaLevel) coast = true;
    return materialOf({ temperature: c.temperature[i]!, moisture: c.moisture[i]!, canopy: c.canopy[i]!, height: c.elevation[i]! - c.seaLevel, coast, river: Math.min(1, c.flow[i]! * 4) }, arch.swimmer);
  }

  /** The drawn ground, sampled here on the page: where the shore really is and which way the land rises. */
  ground: GroundSampler | null = null;

  /** Plans of the towns drawn lately, by settlement id, each with the facts it was drawn from. */
  private plans = new Map<number, { key: string; plan: CityPlan; checked: number; wet: Map<number, boolean>; sea: number; water: number }>();
  /** Where each town's wonders stand on its plan (system E19), by town and by how much the town is enlarged for the view. */
  private wonderSpots = new Map<number, { n: number; checked: number; sea: number; spots: WonderSpot[] }>();
  private wonderTowns: TownInfo[] = [];

  /** Is the drawn ground under water at this direction? (By the sampled ground where there is one, else by the nearest cell.) */
  private wetAt(p: Vector3, hint: number, cells: CellSnapshot): boolean {
    const g = this.ground;
    if (g) return g.heightAt(p.x, p.y, p.z, g.cellAt(p.x, p.y, p.z, hint)) <= g.sea + 0.012;
    const { pos, neighbors, ncount } = this.grid;
    let cell = hint, best = p.x * pos[cell * 3]! + p.y * pos[cell * 3 + 1]! + p.z * pos[cell * 3 + 2]!;
    for (let j = 0; j < ncount[hint]!; j++) { const nb = neighbors[hint * 6 + j]!; const d = p.x * pos[nb * 3]! + p.y * pos[nb * 3 + 1]! + p.z * pos[nb * 3 + 2]!; if (d > best) { best = d; cell = nb; } }
    return cells.elevation[cell]! <= cells.seaLevel + 0.01;
  }

  /**
   * Where the wonders of a town stand (system E19), in the units of its plan. A stepped mound stands on the side of town
   * nearest what it faces, a lighthouse at the last dry ground toward the sea its ships cross, a column or a
   * standing stone near the square, a tomb outside the town altogether. Always on dry ground, and never two on
   * the same spot. Worked out again only when the sea moves.
   */
  private spotsOf(st: TownInfo, c: Vector3, east: Vector3, north: Vector3, cells: CellSnapshot, U: number, bucket: number): WonderSpot[] {
    const key = st.id * 16 + bucket, now = performance.now();
    const known = this.wonderSpots.get(key);
    const list = st.wonders!;
    if (known && known.n === list.length && now - known.checked < 9000 && Math.abs(known.sea - cells.seaLevel) < 5e-4) return known.spots;
    const { pos } = this.grid;
    const edge = 3.5 + 0.5 * Math.sqrt(townPlots(st.ruined >= 0 ? st.peak ?? st.pop : st.pop, st.tech));
    const probe = Towns.tmp3;
    const dry = (x: number, y: number): boolean => { probe.copy(c).addScaledVector(east, x * U).addScaledVector(north, y * U).normalize(); return !this.wetAt(probe, st.cell, cells); };
    const spots: WonderSpot[] = [];
    const turns = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.14];
    for (const w of list) {
      const how = WONDER_MODEL[w.kind] ?? WONDER_MODEL.memorial!;
      // (the ground it covers, in plan units: a wonder is enlarged for the view exactly as the plan is, a crowded people's plan less)
      const r = (how.foot * WONDER_SIZE) / (U / (1 + Math.min(1.6, (bucket / 4 - 1))));
      let b0 = hash(w.id * 7.31 + st.id * 0.37) * 6.2832;
      let ahead = false;
      if (w.toward >= 0 && w.toward !== st.cell) {
        const dx = pos[w.toward * 3]! - c.x, dy = pos[w.toward * 3 + 1]! - c.y, dz = pos[w.toward * 3 + 2]! - c.z;
        b0 = Math.atan2(dx * north.x + dy * north.y + dz * north.z, dx * east.x + dy * east.y + dz * east.z);
        ahead = true;
      }
      const free = (x: number, y: number): boolean => !spots.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 0.5);
      let best: [number, number] | null = null;
      if (w.kind === 'lighthouse') {
        // walk out toward the sea its ships cross until the ground ends; failing that, toward any sea there is
        for (const turn of turns) {
          const ca = Math.cos(b0 + turn), sa = Math.sin(b0 + turn);
          let last = 0;
          for (let d = 2; d <= edge * 2.2; d += 1) { if (!dry(ca * d, sa * d)) break; last = d; }
          if (last >= 2 && last < edge * 2.2 - 0.5 && free(ca * (last - 0.5), sa * (last - 0.5))) { best = [ca * (last - 0.5), sa * (last - 0.5)]; if (!ahead) b0 += turn; break; }
        }
      }
      const d0 = Math.max(1.2, how.out * edge);
      for (const scale of [1, 0.7, 0.45, 0.25]) {
        if (best) break;
        for (const turn of turns) {
          const x = Math.cos(b0 + turn) * d0 * scale, y = Math.sin(b0 + turn) * d0 * scale;
          if (!free(x, y) || !dry(x, y)) continue;
          best = [x, y];
          break;
        }
      }
      if (!best) best = [Math.cos(b0) * 1.2, Math.sin(b0) * 1.2];
      spots.push({ w, x: best[0], y: best[1], r, how });
    }
    if (this.wonderSpots.size > 400) this.wonderSpots.delete(this.wonderSpots.keys().next().value as number);
    this.wonderSpots.set(key, { n: list.length, checked: now, sea: cells.seaLevel, spots });
    return spots;
  }

  /**
   * Draw the wonders (system E19): every frame, from any height. They are the one work of hands that shows from
   * orbit, so they grow with distance further than towns do. One being built is drawn up to the height the work
   * has reached; one in a ruin loses its top over thousands of years, long after the town round it is mounds.
   */
  private drawWonders(focus: Vector3, dist: number, simYear: number): void {
    for (const k of WONDER_MODELS) this.slots.get(k as Building)!.n = 0;
    const cells = this.cells;
    if (cells && dist < 3.4 && this.wonderTowns.length) {
      const { pos } = this.grid;
      const boost = townBoost(dist), far = Math.min(8, boost + Math.max(0, dist - 0.5) * 5);
      const reach = Math.cos(Math.min(1.45, 0.3 + dist));
      const c = new Vector3(), east = new Vector3(), north = new Vector3(), up = new Vector3(), fwd = new Vector3();
      const form = this.form, wall = this.wallColour, style = this.style;
      this.form = [1, 1, 0, 0];
      this.shape = [0, 0, 0, 0];
      for (const st of this.wonderTowns) {
        c.set(pos[st.cell * 3]!, pos[st.cell * 3 + 1]!, pos[st.cell * 3 + 2]!);
        if (c.dot(focus) < reach) continue;
        east.set(-c.z, 0, c.x).normalize();
        north.crossVectors(c, east);
        const nat = this.nationOf.get(st.id);
        const tint = nat ? nat.signature : [0.6, 0.4, 0.3], light = nat ? nat.color : [1.0, 0.5, 0.14];
        const arch = this.architectureFor(st.species);
        const U = 0.00062 * boost * (arch ? arch.spacing : 1);
        for (const g of this.spotsOf(st, c, east, north, cells, U, Math.round(boost * 4))) {
          const w = g.w;
          // how far the work has got (in a town that was left before it was finished, as far as it had got then)
          const until = st.ruined >= 0 ? Math.min(simYear, st.ruined) : simYear;
          const progress = Math.min(1, (until - w.year) / Math.max(1, w.done - w.year));
          if (progress <= 0.01) continue;
          const left = st.ruined >= 0 ? standing(Math.max(0, simYear - st.ruined) / 6, 1.2) : null;
          if (left && left.share <= 0.02) continue;
          const tall = Math.min(progress, left ? Math.max(0.15, left.height) : 1);
          up.copy(c).addScaledVector(east, g.x * U).addScaledVector(north, g.y * U).normalize();
          // which way it faces: at what it was built to face, along the line the sky fixed for it, or at the town
          if (w.toward >= 0 && w.toward !== st.cell) fwd.set(pos[w.toward * 3]! - up.x, pos[w.toward * 3 + 1]! - up.y, pos[w.toward * 3 + 2]! - up.z);
          else if (Number.isFinite(w.bearing)) fwd.copy(north).multiplyScalar(Math.cos(w.bearing)).addScaledVector(east, Math.sin(w.bearing));
          else if (Math.hypot(g.x, g.y) > 2) fwd.copy(east).multiplyScalar(-g.x).addScaledVector(north, -g.y);
          else { const a = hash(w.id * 3.7) * 6.2832; fwd.copy(east).multiplyScalar(Math.cos(a)).addScaledVector(north, Math.sin(a)); }
          fwd.addScaledVector(up, -fwd.dot(up)).normalize();
          const worn = left ? 1 - left.share : 0;
          this.wallColour = [0.66 * (1 - 0.5 * worn) + 0.1 * worn, 0.61 * (1 - 0.5 * worn) + 0.14 * worn, 0.52 * (1 - 0.5 * worn) + 0.08 * worn];
          this.style = [1, 1, w.kind === 'memorial' ? 0 : w.kind === 'tomb' || w.kind === 'sungate' ? 0.25 : 1];
          const colour = w.kind === 'great-bell' ? [1.0, 0.66, 0.26] : tint;
          const shade = left ? [colour[0]! * (1 - 0.6 * worn) + 0.2 * worn, colour[1]! * (1 - 0.6 * worn) + 0.3 * worn, colour[2]! * (1 - 0.6 * worn) + 0.17 * worn] : colour;
          this.put(g.how.model, up, 0, WONDER_SIZE * far, hash(w.id * 17.3), tall < 0.995 ? -tall : left ? 0 : g.how.lit, 0.5, shade, light, fwd);
        }
      }
      this.form = form; this.wallColour = wall; this.style = style;
    }
    for (const k of WONDER_MODELS) {
      const s = this.slots.get(k as Building)!;
      // (a model no one has built yet is not drawn at all, so that its shader is never made)
      if (s.n === 0 && s.mesh.count === 0) continue;
      s.mesh.count = s.n;
      s.mesh.visible = s.n > 0;
      s.iDir.needsUpdate = true;
    }
  }

  /** A town being replayed from its first huts: which, since when (seconds) and over how long. */
  private lapse: { id: number; start: number; seconds: number } | null = null;

  /** Replay the growth of one town from nothing to what it is now (system E11). */
  timelapse(id: number, seconds = 16): void {
    // (by the clock on the wall: the scene's own clock runs slow when frames are slow, and a replay must still end)
    this.lapse = { id, start: performance.now() / 1000, seconds };
    this.dirty = true;
  }

  /** True while a time-lapse is running: the towns are then redrawn every frame. */
  get lapsing(): boolean { return !!this.lapse; }

  /**
   * The plan of a town, from where it stands and what has happened to it: the roads lead toward its
   * neighbours, the shore is where the sea is, the land rises where it rises. Kept until those facts change.
   */
  private planFor(st: TownInfo, c: Vector3, east: Vector3, north: Vector3, nat: Nation | undefined, cells: CellSnapshot, wade = 0): { plan: CityPlan; wet: Map<number, boolean>; water: number } {
    // (the ground is read again every few seconds at most: a town is redrawn many times a second while its building
    // sites are being watched, and the shore does not move that fast)
    const now = performance.now();
    const known = this.plans.get(st.id);
    if (known && now - known.checked < 4000 && Math.abs(known.sea - cells.seaLevel) < 1e-4) return known;
    const { pos, neighbors, ncount } = this.grid;
    const { elevation, seaLevel } = cells;
    const local = (i: number): [number, number, number] => {
      const dx = pos[i * 3]! - c.x, dy = pos[i * 3 + 1]! - c.y, dz = pos[i * 3 + 2]! - c.z;
      const e = dx * east.x + dy * east.y + dz * east.z, n = dx * north.x + dy * north.y + dz * north.z;
      return [e, n, Math.hypot(e, n)];
    };
    // the nearest other towns, its own nation's first: roads lead to them
    const near: { a: number; d: number }[] = [];
    for (const o of this.settlements) {
      if (o.id === st.id || o.ruined >= 0) continue;
      const dot = pos[o.cell * 3]! * c.x + pos[o.cell * 3 + 1]! * c.y + pos[o.cell * 3 + 2]! * c.z;
      if (dot < 0.955) continue;
      const [e, n, d] = local(o.cell);
      near.push({ a: Math.atan2(n, e), d: d * (o.nation === st.nation ? 0.7 : 1) });
    }
    near.sort((a, b) => a.d - b.d);
    // the sea, and the lie of the land, from the cells around
    let wx = 0, wy = 0, shore = Infinity, gx = 0, gy = 0, steep = 0;
    const here = elevation[st.cell]!;
    for (let j = 0; j < ncount[st.cell]!; j++) {
      const nb = neighbors[st.cell * 6 + j]!;
      const [e, n, d] = local(nb);
      if (elevation[nb]! <= seaLevel) { wx += e / d; wy += n / d; shore = Math.min(shore, (d * 0.5) / PLAN_UNIT); }
      else { const rise = elevation[nb]! - here; gx += (e / d) * rise; gy += (n / d) * rise; steep = Math.max(steep, Math.abs(rise)); }
    }
    const g = this.ground;
    if (g) {
      // look outward along sixteen bearings for the nearest water, and feel which way the ground rises
      wx = 0; wy = 0; shore = Infinity; gx = 0; gy = 0; steep = 0;
      const U0 = PLAN_UNIT, probe = new Vector3();
      const high = (x: number, y: number): number => { probe.copy(c).addScaledVector(east, x * U0).addScaledVector(north, y * U0).normalize(); return g.heightAt(probe.x, probe.y, probe.z, g.cellAt(probe.x, probe.y, probe.z, st.cell)) - g.sea; };
      const centre = high(0, 0);
      for (let b = 0; b < 16; b++) {
        const a = (b / 16) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        for (let r = 2; r <= 26; r += 2) if (high(ca * r, sa * r) <= 0.012) { if (r < shore - 0.5) { shore = r; wx = ca; wy = sa; } else if (r < shore + 2.5) { wx += ca * 0.5; wy += sa * 0.5; } break; }
        const rise = high(ca * 6, sa * 6) - centre;
        if (rise > -0.5) { gx += ca * rise; gy += sa * rise; steep = Math.max(steep, Math.abs(rise) * 0.25); }
      }
    }
    const coastal = Number.isFinite(shore);
    const walls: number[] = [];
    for (let i = 0; st.walls && i + 1 < st.walls.length; i += 2) walls.push(townPlots(st.walls[i]!, st.walls[i + 1]!));
    const site: CitySite = {
      seed: (st.id * 2654435761) >>> 0,
      roads: near.slice(0, 4).map((x) => Math.round(x.a * 8) / 8),
      coast: coastal ? Math.round(Math.atan2(wy, wx) * 8) / 8 : 0,
      // (a people of the water counts the shallows as ground to build on: its plan reaches out past the shore)
      shore: coastal ? Math.max(2, Math.round(shore) - 1) + Math.round(5 * wade) : Infinity,
      uphill: Math.round(Math.atan2(gy, gx) * 8) / 8,
      slope: Math.round(Math.min(1, steep * 2.5) * 10) / 10,
      school: st.tech >= 0.35, port: coastal && (!!st.overseas || st.tech > 0.36 || wade > 0.3), capital: !!nat && nat.capital === st.id, walls,
      // (system E36) a town planted as a colony keeps the ruled plan it was surveyed with
      ...(st.planted ? { planted: true } : {}),
    };
    const key = JSON.stringify(site);
    const have = this.plans.get(st.id);
    if (have && have.key === key && Math.abs(have.sea - cells.seaLevel) < 1e-4) { have.checked = now; return have; }
    // (which way the water lies, for floods: toward the sea if there is one near, else downhill)
    const made = { key, plan: planCity(site), checked: now, wet: new Map<number, boolean>(), sea: cells.seaLevel, water: coastal ? site.coast : site.uphill + Math.PI };
    if (this.plans.size > 96) this.plans.delete(this.plans.keys().next().value as number);
    this.plans.set(st.id, made);
    return made;
  }

  /** Towns with a fire burning in them now (system E20), by cell: the clock time (seconds) at which each stops being drawn in flames. */
  private burning = new Map<number, number>();
  /** Word of a fire in the town at this cell: its burnt quarter is drawn in flames for a few seconds, then as what the fire left. */
  burn(cell: number, seconds = BURN_SECONDS): void {
    this.burning.set(cell, performance.now() / 1000 + seconds);
    this.dirty = true;
  }
  /** How many towns are being drawn in flames (for checks). */
  get ablaze(): number { const now = performance.now() / 1000; let n = 0; for (const until of this.burning.values()) if (until > now) n++; return n; }

  /** The festivals being kept now, by country (system E30). */
  private feasts = new Map<number, NonNullable<Unrest['feast']>>();
  private feastKey = '';
  setFeasts(byNation: Map<number, NonNullable<Unrest['feast']>>): void {
    const key = [...byNation.entries()].map(([id, f]) => `${id}:${f.glow}:${f.dark}:${f.colour ? f.colour.join('/') : ''}`).sort().join(',');
    if (key === this.feastKey) return;
    this.feastKey = key;
    this.feasts = byNation;
    this.dirty = true;
  }

  /** Settlements, the nations they belong to, and the sea lanes (chains of points) boats follow. */
  setTowns(settlements: TownInfo[], nations: Nation[], lanes: Float32Array[]): void {
    this.settlements = settlements;
    this.byId.clear();
    for (const s of settlements) this.byId.set(s.id, s);
    this.nationOf.clear();
    for (const n of nations) for (const m of n.members) this.nationOf.set(m, n);
    this.wonderTowns = settlements.filter((s) => s.wonders && s.wonders.length);
    this.lanes = lanes;
    this.dirty = true;
  }

  /**
   * The town whose ground a point is on (a unit vector), of the towns drawn now: its id, or -1 on open land. `margin`
   * widens or narrows every town's ground by that many times its own reach (0.15 keeps someone walking out of a
   * town on foot until they are a little past its last houses).
   */
  townAt(p: Vector3, margin = 0): number {
    let best = -1, near = Infinity;
    for (const g of this.grounds) {
      const d = Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z);
      if (d < g.r * (1 + margin) && d < near) { near = d; best = g.id; }
    }
    return best;
  }

  /**
   * The nearest stretch of street to a point (a unit vector), of the towns drawn now, written into `out`; false if
   * no street is drawn. For setting someone down in a town: on a street, not in a house.
   */
  private readonly probe = new Vector3();
  streetNear(p: Vector3, out: Vector3, dry: (x: number, y: number, z: number) => boolean): boolean {
    const s = this.slots.get('road');
    if (!s || s.n === 0) return false;
    // (the pieces' numbers are read through their own accessors: all of a piece's data lies in one shared row)
    const dir = s.iDir;
    let best = -1, near = Infinity;
    for (let i = 0; i < s.n; i++) {
      const dx = dir.getX(i) - p.x, dy = dir.getY(i) - p.y, dz = dir.getZ(i) - p.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < near && dry(dir.getX(i), dir.getY(i), dir.getZ(i)) && !this.solidAt(this.probe.set(dir.getX(i), dir.getY(i), dir.getZ(i)), EYE_HEIGHT)) { near = d; best = i; }
    }
    if (best < 0) return false;
    out.set(dir.getX(best), dir.getY(best), dir.getZ(best));
    return true;
  }

  /**
   * Is there a building where this point is? For walking: a point (a unit vector) is taken when it lies within
   * the footprint of anything that stands up from the ground (not a road, a rail, a wall's gate, a boat or a cart).
   * A footprint is the model's own outline on the ground, turned as the building is; `reach` is the walker's own
   * half-width in planet radii.
   */
  solidAt(p: Vector3, reach = 0): boolean {
    for (const [kind, foot] of this.footprints) {
      const s = this.slots.get(kind);
      if (!s || s.n === 0) continue;
      const dir = s.iDir, data = s.iData, quat = s.iQuat, form = s.iForm;
      // (nothing is wider than this: a quick way past everything far off)
      const most = Math.hypot(foot[0], foot[1]) * 2.5;
      for (let i = 0; i < s.n; i++) {
        const size = data.getX(i);
        const dx = p.x - dir.getX(i), dy = p.y - dir.getY(i), dz = p.z - dir.getZ(i);
        const far = most * size + reach;
        if (dx * dx + dy * dy + dz * dz > far * far) continue;
        // along the building's own length and depth: its model's x and z axes, turned as the building is turned
        const qx = quat.getX(i), qy = quat.getY(i), qz = quat.getZ(i), qw = quat.getW(i);
        const ax = 1 - 2 * (qy * qy + qz * qz), ay = 2 * (qx * qy + qz * qw), az = 2 * (qx * qz - qy * qw);
        const bx = 2 * (qx * qz + qy * qw), by = 2 * (qy * qz - qx * qw), bz = 1 - 2 * (qx * qx + qy * qy);
        const wide = Math.max(0.5, form.getY(i) || 1);
        if (Math.abs(dx * ax + dy * ay + dz * az) < foot[0] * size * wide + reach && Math.abs(dx * bx + dy * by + dz * bz) < foot[1] * size * wide + reach) return true;
      }
    }
    return false;
  }

  private put(kind: Building, up: Vector3, yaw: number, size: number, seed: number, lit: number, tech: number, tint: readonly number[], light: readonly number[], fwd?: Vector3): void {
    const s = this.slots.get(kind)!;
    if (s.n >= s.cap) return;
    const i = s.n++;
    const q = Towns.q, y = Towns.y;
    if (fwd) {
      // boats point along their course
      const right = Towns.tmp.crossVectors(fwd, up).normalize();
      const f = Towns.tmp2.crossVectors(up, right).normalize();
      const m = Towns.m;
      m[0] = f.x; m[1] = f.y; m[2] = f.z; m[3] = up.x; m[4] = up.y; m[5] = up.z; m[6] = right.x; m[7] = right.y; m[8] = right.z;
      // quaternion from the basis (columns: forward, up, right)
      const tr = m[0]! + m[4]! + m[8]!;
      if (tr > 0) { const k = Math.sqrt(tr + 1) * 2; q.set((m[5]! - m[7]!) / k, (m[6]! - m[2]!) / k, (m[1]! - m[3]!) / k, k / 4); }
      else if (m[0]! > m[4]! && m[0]! > m[8]!) { const k = Math.sqrt(1 + m[0]! - m[4]! - m[8]!) * 2; q.set(k / 4, (m[3]! + m[1]!) / k, (m[6]! + m[2]!) / k, (m[5]! - m[7]!) / k); }
      else if (m[4]! > m[8]!) { const k = Math.sqrt(1 + m[4]! - m[0]! - m[8]!) * 2; q.set((m[3]! + m[1]!) / k, k / 4, (m[7]! + m[5]!) / k, (m[6]! - m[2]!) / k); }
      else { const k = Math.sqrt(1 + m[8]! - m[0]! - m[4]!) * 2; q.set((m[6]! + m[2]!) / k, (m[7]! + m[5]!) / k, k / 4, (m[1]! - m[3]!) / k); }
    } else {
      q.setFromUnitVectors(Towns.Y, up);
      y.setFromAxisAngle(Towns.Y, yaw);
      q.multiply(y);
    }
    s.iDir.setXYZ(i, up.x, up.y, up.z);
    s.iQuat.setXYZW(i, q.x, q.y, q.z, q.w);
    s.iData.setXYZW(i, size, seed, lit, tech);
    s.iTint.setXYZ(i, tint[0]!, tint[1]!, tint[2]!);
    s.iLight.setXYZ(i, light[0]!, light[1]!, light[2]!);
    const f = this.form, w = this.wallColour;
    s.iForm.setXYZW(i, f[0]!, f[1]!, f[2]!, f[3]!);
    s.iWall.setXYZ(i, w[0]!, w[1]!, w[2]!);
    const look = this.style;
    s.iStyle.setXYZ(i, look[0]!, look[1]!, look[2]!);
    // (half the buildings keep to the custom of the place; the rest try something else)
    const o = this.shape, h = hash(seed * 913.7 + 1.3), h2 = hash(seed * 377.1 + 5.9);
    s.iShape.setXYZW(i, o[0]! + (h - 0.5) * 0.35, o[1]! + (h2 - 0.4) * 0.3, o[2]! * (h2 < 0.35 ? 1 : 0.2), h < 0.5 ? o[3]! : Math.floor(h2 * 4));
  }
  private static q = new Quaternion();
  private static y = new Quaternion();
  private static Y = new Vector3(0, 1, 0);
  private static tmp = new Vector3();
  private static tmp2 = new Vector3();
  private static tmp3 = new Vector3();
  private static m: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];

  /** Rebuild the towns near the camera when it moves; boats move every frame. */
  update(focus: Vector3, dist: number, time: number, simYear = 0, yearsPerSecond = 0): void {
    // (as many shadows as there were buildings a frame ago)
    for (const [kind, shadow] of this.shadows) shadow.count = this.slots.get(kind)!.mesh.count;
    for (const [kind, rider] of this.riders) rider.count = dist < (kind === 'road' ? 0.05 : 0.2) ? this.slots.get(kind)!.mesh.count : 0;
    // (seen from a street the houses beside the eye are the view: only what the eye is all but touching is left out)
    this.uNear.value = Math.max(0.00015, Math.min(0.0011, dist * 0.3)) * (1 - this.afoot) + 0.000012 * this.afoot;
    const cells = this.cells;
    const show = dist < 0.55 && !!cells && this.settlements.length > 0;
    if (!show) {
      this.job = null;
      if (this.lastDist >= 0) { for (const [k, s] of this.slots) if (!WONDER_MODELS.has(k)) s.mesh.count = 0; this.lastDist = -1; }
      this.drawWonders(focus, dist, simYear);
      return;
    }
    const moved = this.lastDist < 0 || focus.distanceToSquared(this.lastFocus) > Math.pow(Math.min(0.03, dist * 0.15), 2) || dist > this.lastDist * 1.22 || Math.abs(townBoost(dist) - townBoost(this.lastDist)) > 0.15
      // (coming nearer, what stands is already there and keeps its size: made again only where more of it is drawn)
      || (dist < 0.2) !== (this.lastDist < 0.2) || (dist < 0.05) !== (this.lastDist < 0.05);
    const boost = townBoost(dist);
    const wall = performance.now() / 1000;
    if (this.lapse && wall - this.lapse.start > this.lapse.seconds + 0.5) { this.lapse = null; this.dirty = true; }
    // (a fire that has burned out: the town is drawn again, as what the fire left)
    for (const [cell, until] of this.burning) if (until <= wall) { this.burning.delete(cell); this.dirty = true; }
    // building sites are worth drawing from close by, while time runs slowly enough to watch them: then the towns
    // are redrawn as the work advances, a dozen times a second at most
    // (not at 10x: a year a second, cranes and half-built houses came and went like a flickering lamp)
    const working = dist < 0.14 && yearsPerSecond < 0.5;
    if (working && Math.abs(simYear - this.lastYear) > 0.0008 && wall - this.lastBuilt > 0.12) this.dirty = true;
    // a town building itself again after a calamity changes over years, not days: watched at any speed, twice a second
    if (this.mending && dist < 0.3 && Math.abs(simYear - this.lastYear) > 0.5 && wall - this.lastBuilt > 1) this.dirty = true;
    if (!this.job && (moved || this.dirty || this.lapse)) {
      this.dirty = false;
      this.lastYear = simYear; this.lastBuilt = wall;
      this.lastFocus.copy(focus);
      // (the first towns to come into view, and a time-lapse, are drawn at once; the rest a few milliseconds a frame)
      const whole = this.lastDist < 0 || !!this.lapse;
      this.lastDist = dist;
      this.job = this.raise(cells!, dist, simYear, yearsPerSecond, working);
      if (whole) { carryOn(this.job, Infinity); this.job = null; }
    } else if (this.job && carryOn(this.job, 4)) this.job = null;
    // ---- boats: a few on every sea lane, sailing back and forth
    const boats = this.slots.get('boat')!;
    boats.n = 0;
    const a = new Vector3(), b = new Vector3(), p = new Vector3(), f = new Vector3();
    const view = Math.cos(Math.min(0.6, 0.1 + dist));
    for (let li = 0; li < this.lanes.length && boats.n < boats.cap; li++) {
      const lane = this.lanes[li]!, steps = lane.length / 3;
      if (steps < 3) continue;
      const fleet = 1 + (steps > 14 ? 1 : 0) + (steps > 30 ? 1 : 0);
      for (let k = 0; k < fleet; k++) {
        // there and back again
        const phase = (time * 0.012 * (0.7 + 0.6 * hash(li * 31 + k)) / Math.max(4, steps) * 10 + k / fleet + hash(li)) % 2;
        const back = phase > 1;
        const t = (back ? 2 - phase : phase) * (steps - 1);
        const i0 = Math.min(steps - 2, Math.floor(t)), ft = t - i0;
        a.fromArray(lane, i0 * 3);
        b.fromArray(lane, i0 * 3 + 3);
        p.copy(a).lerp(b, ft).normalize();
        if (p.dot(focus) < view) continue;
        f.copy(b).sub(a);
        if (back) f.negate();
        f.addScaledVector(p, -f.dot(p)).normalize();
        this.put('boat', p, 0, 0.0007 * boost, hash(li * 97 + k * 13), 1, 0.7, [0.6, 0.5, 0.4], [1.0, 0.8, 0.5], f);
      }
    }
    boats.mesh.count = boats.n;
    boats.iDir.needsUpdate = true;
    this.drawWonders(focus, dist, simYear);
  }

  /** The towns being drawn again (see `raise`): what is on screen stays as it was until they are all done. */
  private job: Iterator<unknown> | null = null;

  /** Draw the towns near `lastFocus` afresh, one town at a time. */
  private *raise(cells: CellSnapshot, dist: number, simYear: number, yearsPerSecond: number, working: boolean): Generator<void> {
    const { pos, neighbors, ncount } = this.grid;
    const { elevation, seaLevel } = cells;
    const focus = this.lastFocus, boost = townBoost(dist), wall = performance.now() / 1000;
    const sites: typeof this.sites = new Map(), grounds: typeof this.grounds = [];
    this.mending = false;
    for (const [k, s] of this.slots) if (k !== 'boat' && !WONDER_MODELS.has(k)) s.n = 0;
    const reachCos = Math.cos(Math.min(0.5, 0.08 + dist * 0.7));
    const up = new Vector3(), east = new Vector3(), north = new Vector3(), c = new Vector3(), fwd = new Vector3();
    let total = 0;
    for (const st of this.settlements) {
      if (total >= this.budget) continue;
      // A town no one lives in still stands, for a while (system E18): fewer of its buildings each century, and
      // less of each. Plants do not keep clear of it, so the forest comes up through its streets.
      // (one destroyed at a stroke is roofless from the first day; five numbers a scar: year, kind, share, ...)
      const blow = st.scars?.length ? st.scars.slice(-5) : undefined, razed = blow && blow[2]! >= 0.85 && st.ruined - blow[0]! < 60;
      const left = st.ruined >= 0 ? standing(Math.max(0, simYear - st.ruined) + (razed ? 160 : 0), st.tech) : null;
      if (left && (left.share <= 0.02 || st.tech < 0.3)) continue;
      c.set(pos[st.cell * 3]!, pos[st.cell * 3 + 1]!, pos[st.cell * 3 + 2]!);
      if (c.dot(focus) < reachCos) continue;
      const nat = this.nationOf.get(st.id);
      const tint = nat ? nat.signature : [0.6, 0.4, 0.3];
      const festival = st.ruined < 0 && st.nation !== undefined && st.nation >= 0 ? this.feasts.get(st.nation) : undefined;
      const light = festival && festival.colour ? festival.colour : nat ? nat.color : [1.0, 0.5, 0.14];
      const size = settlementSize(left ? st.peak ?? st.pop : st.pop);
      east.set(-c.z, 0, c.x).normalize();
      north.crossVectors(c, east);
      // about half the windows at most: with four in five lit and bright, every tower wore a wide pink halo at night
      // (system E30) a town of a country keeping a festival is lit for it from close by as well as from orbit: its
      // windows burn brighter and in the festival's colour, or on the night of no lamps hardly at all
      const feast = left ? undefined : festival;
      const ablaze = !left && (this.burning.get(st.cell) ?? 0) > wall;
      const lit = left ? 0 : feastLit(st.tech < 0.3 ? 0.15 : Math.min(0.55, 0.22 + 0.3 * st.tech), feast);
      // What gets built follows how many people there are as well as what they know: a few hundred farmers with
      // advanced neighbours do not raise tower blocks and domes. (Seen on a real GPU: a town of 503 drawn as a
      // modern skyline.) Small places stay huts, houses and a hall whatever the age.
      // A time-lapse (system E11) replays the same town from its first huts to what it is now.
      const lapse = this.lapse && this.lapse.id === st.id ? Math.min(1, Math.max(0, wall - this.lapse.start) / this.lapse.seconds) : 1;
      // A small town lags behind what its country knows. (The lag used to be a ceiling set by size alone, at a
      // level below the last two ages: no town of any size could look like the Age of Orbit or the Age Beyond,
      // and every late city was the same city. From the Age of Engines on a small town is at most a third of an age
      // behind, and a great city hardly at all.)
      // And a town builds in the manner of its country and its day, not only by what its own people have learned:
      // in a world that had reached the Age Beyond, one town in a thousand had the knowledge of the Age of Orbit
      // and three quarters still looked like the Age of Sails, so the world never looked like its age. A town is
      // drawn part of the way from what it knows toward the best of its country (and no further than the world
      // has got), the larger the town the further.
      // (toward the best of its country, and at least toward a quarter of an age behind the world's leading country:
      // ways of building travel)
      const reach = Math.max(st.tech, Math.min(Math.max((nat ? nat.tech : st.tech) + 0.12, this.worldTech - 0.25), this.worldTech));
      const drawnAs = st.tech + (reach - st.tech) * (0.35 + 0.6 * size);
      const eraNow = Math.min(drawnAs, Math.max(0.15 + size * 0.95, drawnAs >= 0.85 ? drawnAs - 0.3 * (1 - size) * (1 - size) : 0));
      const era = lapse < 1 ? Math.min(eraNow, 0.12 + (eraNow - 0.12) * Math.pow(lapse, 0.8)) : eraNow;
      // ---- the town is laid out on its plan: roads, streets, plots in the order they were built, walls
      // ---- how these builders build, and with what (system E13)
      const arch = this.architectureFor(st.species);
      const stuff = arch ? this.materialAt(st, arch) : null;
      const plain = [1, 1, 0, 0];
      const shapedForm = arch ? [arch.rise, arch.girth, arch.lift, arch.wade] : plain;
      this.wallColour = stuff ? stuff.wall : [0.5, 0.38, 0.27];
      const ownStyle = arch ? [arch.pitch, arch.windows, arch.ornament] : [1, 1, 0];
      this.style = ownStyle;
      // ---- the fashion of the day (system E14): each plot is built in the style of the years it was built in,
      // so the middle of an old town is old and its edge is new. Fashions are worked out a lifetime at a time.
      const culture = nat?.cultureId ?? st.species * 7919 + 5, lender = nat?.fashionFrom ?? -1, lent = nat?.fashionShare ?? 0;
      // (one people builds most worlds' towns: each culture turns its outline and its windows its own way)
      const base = arch ? arch.shape : [0, 0, 0, 0], own = (k: number): number => hash(culture * 3.17 + k * 11.3);
      this.shape = [base[0]! + (own(1) - 0.5) * 0.4, base[1]! + own(2) * 0.25, base[2]! + (own(3) - 0.5) * 1.6, (base[3]! + Math.floor(own(4) * 4)) % 4];
      const fashions = new Map<number, { style: number[]; tint: number[] }>();
      const fashionAt = (year: number): { style: number[]; tint: number[] } => {
        const span = Math.floor(year / 40);
        let f = fashions.get(span);
        if (!f) {
          let fashion: Fashion = fashionOf(culture, span * 40);
          if (lender >= 0 && lent > 0) fashion = borrowFashion(fashion, fashionOf(lender, span * 40), lent);
          f = { style: [roofCode(Math.max(0.5, Math.min(2.4, ownStyle[0]! * fashion.pitch)), fashion.roof), Math.max(0.5, Math.min(2, ownStyle[1]! * fashion.windows)), Math.max(0, Math.min(1, ownStyle[2]! + fashion.ornament))], tint: turnHue(tint, fashion.hue, fashion.tone) };
          fashions.set(span, f);
        }
        return f;
      };
      const nowYear = Math.max(simYear, st.founded);
      // (a ruin's roofs and walls go the colour of moss and lichen as it stands)
      const mossy = left ? [tint[0]! * left.share * 0.5 + 0.2 * (1 - left.share), tint[1]! * left.share * 0.5 + 0.3 * (1 - left.share), tint[2]! * left.share * 0.5 + 0.17 * (1 - left.share)] : tint;
      if (left) this.wallColour = this.wallColour.map((v, i) => v * (0.5 + 0.4 * left.share) + [0.1, 0.14, 0.08][i]! * (1 - left.share));
      this.form = plain;
      const laid = this.planFor(st, c, east, north, nat, cells!, arch ? arch.wade : 0);
      const plan = laid.plan, wetAt = laid.wet;
      // (a people that lives packed together builds its streets closer; the late ages build larger and spread wider,
      // so a city of the Age Beyond covers twice the ground of a town of the Age of Engines)
      const U = 0.00062 * boost * (arch ? arch.spacing : 1) * (era >= 1.18 ? 1.45 : era >= 1.1 ? 1.3 : era >= 1.0 ? 1.15 : 1);
      const full = Math.min(plan.plots.length, townPlots(left ? st.peak ?? st.pop : st.pop, st.tech));
      const count = Math.max(lapse < 1 ? 3 : 0, Math.round(full * lapse * lapse));
      const talls: number[][] = [];
      // (the ground this town stands on, for whoever walks into it: a town people live in, out to its last plot and a little over)
      if (!left) { let reach = 2; for (let k = 0; k < count; k++) reach = Math.max(reach, Math.hypot(plan.plots[k]!.x, plan.plots[k]!.y)); grounds.push({ id: st.id, x: c.x, y: c.y, z: c.z, r: (reach + 1.5) * U }); }
      let px = 0, py = 0;
      const at = (x: number, y: number): Vector3 => { px = x; py = y; return up.copy(c).addScaledVector(east, x * U).addScaledVector(north, y * U).normalize(); };
      const toward = (h: number): Vector3 => fwd.copy(east).multiplyScalar(Math.cos(h)).addScaledVector(north, Math.sin(h));
      // (streets and walls keep to dry land; buildings of a people that wades may stand in the shallows)
      let shallows = false;
      const wet = (): boolean => {
        // by the ground as it is drawn, where that can be sampled (and remembered for this place in this town); else by the nearest cell
        if (this.ground) {
          const k = Math.round(px * 4) * 8192 + Math.round(py * 4) + Math.round(boost * 8) * 67108864 + (shallows ? 1073741824 : 0);
          let w = wetAt.get(k);
          if (w === undefined) { w = this.ground.heightAt(up.x, up.y, up.z, this.ground.cellAt(up.x, up.y, up.z, st.cell)) <= this.ground.sea + 0.012 - (shallows ? 0.1 * (arch ? arch.wade : 0) : 0); wetAt.set(k, w); }
          return w;
        }
        let cell = st.cell, best = up.x * pos[cell * 3]! + up.y * pos[cell * 3 + 1]! + up.z * pos[cell * 3 + 2]!;
        for (let j = 0; j < ncount[st.cell]!; j++) { const nb = neighbors[st.cell * 6 + j]!; const d = up.x * pos[nb * 3]! + up.y * pos[nb * 3 + 1]! + up.z * pos[nb * 3 + 2]!; if (d > best) { best = d; cell = nb; } }
        return elevation[cell]! <= seaLevel + 0.01;
      };
      // the ground its wonders stand on is kept clear of everything else (system E19)
      const great = st.wonders && st.wonders.length ? this.spotsOf(st, c, east, north, cells!, U, Math.round(boost * 4)) : null;
      const taken = (x: number, y: number): boolean => { if (great) for (const g of great) if (Math.hypot(x - g.x, y - g.y) < g.r) return true; return false; };
      // the school on the high ground: the largest hall in town, once its people write
      if (plan.school && lapse > 0.3 && (!left || left.share > 0.25)) { at(plan.school[0], plan.school[1]); if (!wet() && !taken(px, py)) { this.form = shapedForm; this.put('hall', up, 0, 0.00078 * boost * (arch ? arch.scale : 1), hash(st.id), left ? -Math.max(0.08, left.height) : lit, Math.min(era, 0.6), left ? mossy : tint, light, toward(Math.atan2(-plan.school[1], -plan.school[0]))); this.form = plain; total++; } }
      // streets: a stretch of road for every step of every street the town has reached (lanes stay footpaths)
      for (const street of plan.streets) {
        if (street.order > count || street.rank > 1 || (left && left.share < 0.75)) continue;
        const pts = street.points;
        const broad = !left && streetBroad(street.rank, street.order, count, st.founded, nowYear, st.codes ? st.codes[0]! : -1);
        // a road out of town is only made as far as the town has grown along it
        const made = street.rank === 0 ? Math.min(pts.length - 1, 2 + Math.ceil(Math.sqrt(count) * 1.25)) : pts.length - 1;
        for (let i = 1; i <= made; i++) {
          const [x0, y0] = pts[i - 1]!, [x1, y1] = pts[i]!;
          at((x0 + x1) / 2, (y0 + y1) / 2);
          if (wet() || taken(px, py)) continue;
          const along = Math.atan2(y1 - y0, x1 - x0);
          if (broad) {
            // (system E20) laid out after the law that followed the great fire: twice as broad, so that a fire cannot cross
            for (const side of [-BROAD_STREET, BROAD_STREET]) {
              at((x0 + x1) / 2 + Math.cos(along + Math.PI / 2) * side, (y0 + y1) / 2 + Math.sin(along + Math.PI / 2) * side);
              if (!wet()) this.put('road', up, 0, U, 0.5, 0, era, tint, light, toward(along));
            }
          } else this.put('road', up, 0, U, 0.5, 0, era, tint, light, toward(along));
          if (street.rank === 0 && !left && era >= 1 && size > 0.2 && dist < 0.2) { at((x0 + x1) / 2, (y0 + y1) / 2); this.put('skyrail', up, 0, U, i, 0, era, tint, light, toward(along)); }
        }
      }
      // walls: each as it was built, round the town of its day, with gates where the roads go through
      for (const wall of plan.walls) {
        if (wall.order > count || (left && left.share < 0.35)) continue;
        const pts = wall.points;
        for (let i = 1; i < pts.length; i++) {
          const [x0, y0] = pts[i - 1]!, [x1, y1] = pts[i]!;
          if (Number.isNaN(x0) || Number.isNaN(x1)) continue;
          // (not across a gateway)
          const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
          if (wall.gates.some((g) => (g[0] - mx) * (g[0] - mx) + (g[1] - my) * (g[1] - my) < 0.5)) continue;
          // in stretches about a plan unit long, however far apart the corners of the wall are
          const len = Math.hypot(x1 - x0, y1 - y0), parts = Math.max(1, Math.round(len)), heading = Math.atan2(y1 - y0, x1 - x0);
          for (let k = 0; k < parts; k++) {
            const t = (k + 0.5) / parts;
            at(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
            if (!wet()) this.put('wall', up, 0, U * (len / parts), 0.3, 0, era, tint, light, toward(heading));
          }
        }
        for (const g of wall.gates) { at(g[0], g[1]); if (!wet()) this.put('gate', up, 0, U * 1.25, 0.7, 0, era, tint, light, toward(Math.atan2(g[1], g[0]))); }
      }
      // ---- (system E16) the lake behind its dam: level water on the side of town the dammed river comes from, a little
      // way out past the last houses, and the dam itself across the valley on the town's side of it
      if (!left && lapse >= 1 && st.damAt !== undefined && st.damAt >= 0) {
        const gp = this.grid.pos, dc = st.damAt * 3;
        const de = gp[dc]! * east.x + gp[dc + 1]! * east.y + gp[dc + 2]! * east.z, dn = gp[dc]! * north.x + gp[dc + 1]! * north.y + gp[dc + 2]! * north.z;
        const bearing = Math.atan2(dn, de);
        let edge = 4;
        for (let k = 0; k < count; k += 7) edge = Math.max(edge, Math.hypot(plan.plots[k]!.x, plan.plots[k]!.y));
        const out = edge + LAKE_RADIUS + 1.5;
        at(Math.cos(bearing) * out, Math.sin(bearing) * out);
        if (!wet() && !taken(px, py)) {
          this.put('lake', up, 0, U * LAKE_RADIUS, hash(st.id * 71), 0, Math.max(era, 0.5), tint, light);
          for (const k of [-2.2, -1.1, 0, 1.1, 2.2]) {
            at(Math.cos(bearing) * (out - LAKE_RADIUS * 0.92) + Math.cos(bearing + Math.PI / 2) * k, Math.sin(bearing) * (out - LAKE_RADIUS * 0.92) + Math.sin(bearing + Math.PI / 2) * k);
            if (!wet()) this.put('wall', up, 0, U * 1.15, 0.3, 0, Math.max(era, 0.5), tint, light, toward(bearing + Math.PI / 2));
          }
        }
      }
      // ---- (system E37) a town that has shut its gates against a sickness, while the sickness is about: a barrier
      // of rough timber across every road where the made road ends, a watch hut beside it with its lamp burning
      // all night, and the gateways of its walls closed. (The wall a quarantine leaves behind is an ordinary wall,
      // drawn above; this is what marks the years of the quarantine itself.)
      if (!left && lapse >= 1 && st.cordon && simYear >= st.cordon.year && simYear - st.cordon.year < CORDON_SHOWN) {
        for (const street of plan.streets) {
          if (street.rank !== 0 || street.order > count) continue;
          const pts = street.points, made = Math.min(pts.length - 1, 2 + Math.ceil(Math.sqrt(count) * 1.25));
          if (made < 1) continue;
          const [x0, y0] = pts[made - 1]!, [x1, y1] = pts[made]!, heading = Math.atan2(y1 - y0, x1 - x0), across = heading + Math.PI / 2;
          at(x1, y1);
          if (wet() || taken(px, py)) continue;
          this.put('wall', up, 0, U * 1.4, 0.3, 0, 0.1, CORDON_TIMBER, light, toward(across));
          at(x1 + Math.cos(across) * 1.1 - Math.cos(heading) * 0.4, y1 + Math.sin(across) * 1.1 - Math.sin(heading) * 0.4);
          if (!wet() && !taken(px, py)) this.put('hut', up, 0, 0.00028 * boost * (arch ? arch.scale : 1), hash(st.id * 53 + street.order), 1, Math.max(era, 0.5), CORDON_TIMBER, CORDON_LAMP, toward(heading + Math.PI));
        }
        for (const wall of plan.walls) {
          if (wall.order > count) continue;
          for (const g of wall.gates) { at(g[0], g[1]); if (!wet()) this.put('wall', up, 0, U * 1.25, 0.3, 0, 0.1, CORDON_TIMBER, light, toward(Math.atan2(g[1], g[0]) + Math.PI / 2)); }
        }
      }
      // ---- what joins this town to others (system E15): each kind runs out of town toward the town it leads to, beside the road
      if (st.links && lapse >= 1 && dist < 0.2 && !left) {
        let edge = 4;
        for (let k = 0; k < count; k += 7) edge = Math.max(edge, Math.hypot(plan.plots[k]!.x, plan.plots[k]!.y));
        const seen = new Set<number>();
        for (let i = 0; i + 1 < st.links.length; i += 2) {
          const other = this.byId.get(st.links[i]!), kindOf = st.links[i + 1]!;
          const how = NETWORK_MODEL[kindOf];
          if (!other || !how || seen.has(other.id * 8 + kindOf)) continue;
          seen.add(other.id * 8 + kindOf);
          // which way, and how far: half way to the other town at most (it draws its own half), a good stretch at least
          const dx = pos[other.cell * 3]! - c.x, dy = pos[other.cell * 3 + 1]! - c.y, dz = pos[other.cell * 3 + 2]! - c.z;
          const e = dx * east.x + dy * east.y + dz * east.z, nn = dx * north.x + dy * north.y + dz * north.z;
          const heading = Math.atan2(nn, e), reach = Math.min(edge + 30, Math.max(edge + 6, (Math.hypot(e, nn) / U) * 0.5));
          const sx = Math.cos(heading + Math.PI / 2) * how.aside, sy = Math.sin(heading + Math.PI / 2) * how.aside;
          // an aqueduct comes right into the middle of town; the rest begin at its edge (roads within it are streets already)
          for (let r = kindOf === 1 ? 1.6 : kindOf === 0 ? edge : Math.max(2, edge * 0.5); r < reach; r += how.every) {
            at(Math.cos(heading) * r + sx, Math.sin(heading) * r + sy);
            if (wet()) continue;
            // (a railway's stretches are numbered along the line, for its trains)
            this.put(how.model, up, 0, U, how.model === 'rail' ? Math.round(r) : 0.5, 0, era, tint, light, toward(heading));
          }
        }
      }
      // ---- what is being built just now (system E12): each crew at one plot, at its stage
      const jobs: Site[] = working && lapse >= 1 && !left ? buildingSites(st.id * 7919 + 13, count, simYear, (i) => plan.plots[i]!.central).filter((j) => watchable(j, yearsPerSecond)) : [];
      const shown: { what: string; progress: number; years: number; stage: string }[] = [];
      const raise = (kind: Building, sz: number, seed: number, progress: number, heading: number, x: number, y: number): void => {
        // scaffolding to the height the work has reached, a crane of the age beside anything tall, builders in the street
        const tall = (HEIGHT[kind] ?? 1) * (arch ? arch.rise : 1);
        this.form = arch ? [1, arch.girth, Math.max(0, arch.lift), 0] : plain;
        this.put('scaffold', up, 0, sz * (kind === 'dome' || kind === 'hall' ? 1.45 : 1), seed, 0, tall * Math.min(1, progress + 0.2), tint, light, toward(heading));
        if (kind !== 'hut' && kind !== 'house' && progress < 0.96) { at(x + Math.cos(heading + 2.2) * 0.62, y + Math.sin(heading + 2.2) * 0.62); this.put(era >= 0.85 ? 'crane' : 'hoist', up, 0, sz * (era >= 0.85 ? 1 : 0.8) * Math.max(0.8, tall / (era >= 0.85 ? 3 : 1.7)), seed, 0, era, tint, light, toward(heading)); }
        this.form = plain;
        for (let w = 0; w < (kind === 'hut' ? 2 : 4); w++) { at(x + Math.cos(heading) * 0.5 + Math.cos(heading + 1.57) * (w - 1.5) * 0.22, y + Math.sin(heading) * 0.5 + Math.sin(heading + 1.57) * (w - 1.5) * 0.22); this.put('cart', up, 0, 0.00006 * boost, hash(seed * 977 + w * 31 + st.id), 0, era, tint, light, toward(heading + 1.57)); }
      };
      // great works (system E10): each one built stands on its place near the square; in a golden age the next is going up
      const works = Math.min(plan.monuments.length, st.monuments ?? 0);
      for (let m = 0; m < plan.monuments.length && lapse >= 1; m++) {
        const [mx, my] = plan.monuments[m]!;
        const going = m === works && !!nat?.golden && working && !left;
        if (m >= works && !going) break;
        at(mx, my);
        if (wet() || taken(mx, my)) continue;
        this.form = shapedForm;
        const kind: Building = m % 2 ? 'dome' : 'spire', sz = 0.00094 * boost, seed = hash(st.id * 53 + m * 7), heading = Math.atan2(-my, -mx);
        // a great work takes a generation: thirty years, which is how often the chronicle records one in a golden age
        const progress = going ? Math.max(0.04, (simYear / 30 + hash(st.id * 3 + m)) % 1) : 1;
        this.put(kind, up, 0, sz, seed, going ? -progress : left ? -Math.max(0.08, left.height) : lit, Math.max(era, 0.5), left ? mossy : tint, light, toward(heading));
        if (going) { raise(kind, sz, seed, progress, heading, mx, my); shown.push({ what: `a great ${kind}`, progress, years: 30, stage: stageOf(progress) }); }
        total++;
      }
      // a wonder going up: the cranes of its age at its foot, and it is listed with the other works
      if (great && !left && lapse >= 1) for (const g of great) {
        const progress = (simYear - g.w.year) / Math.max(1, g.w.done - g.w.year);
        if (progress >= 1) continue;
        for (let q = 0; q < 3; q++) { const a = q * 2.1 + g.w.id; at(g.x + Math.cos(a) * g.r * 0.95, g.y + Math.sin(a) * g.r * 0.95); if (!wet()) this.put(era >= 0.85 ? 'crane' : 'hoist', up, 0, 0.001 * boost * (era >= 0.85 ? 1 : 0.85), hash(g.w.id * 13 + q), 0, era, tint, light, toward(a)); }
        shown.push({ what: g.w.name, progress: Math.max(0, progress), years: g.w.done - g.w.year, stage: stageOf(Math.max(0.01, progress)) });
      }
      // ---- what calamities have done to it, and how it has built again (system E20)
      const scars: Scar[] = [];
      if (!left && st.scars) for (let i = 0; i + 4 < st.scars.length; i += 5) scars.push({ year: st.scars[i]!, kind: CALAMITIES[st.scars[i + 1]!] ?? 'fire', share: st.scars[i + 2]!, eventId: -1, rebuilt: REBUILDS[st.scars[i + 3]!] ?? '', toward: st.scars[i + 4]! >= 0 ? st.scars[i + 4]! : undefined });
      const codes = !left && st.codes ? st.codes : null;
      const marked = scars.length > 0 || !!codes;
      let townR = 3;
      if (marked) for (let k = 0; k < count; k++) { const r = Math.hypot(plan.plots[k]!.x, plan.plots[k]!.y); if (r > townR) townR = r; }
      // (in a time-lapse the town's whole life goes by in seconds: its calamities come at their place in it and last long enough to see)
      const lived = Math.max(1, nowYear - st.founded);
      const yearShown = lapse < 1 ? st.founded + lived * lapse : nowYear;
      const stretch = lapse < 1 ? Math.max(1, (0.07 * lived) / rebuildYears(st.tech)) : 1;
      const bearingTo = (cell: number): number => { const dx = pos[cell * 3]! - c.x, dy = pos[cell * 3 + 1]! - c.y, dz = pos[cell * 3 + 2]! - c.z; return Math.atan2(dx * north.x + dy * north.y + dz * north.z, dx * east.x + dy * east.y + dz * east.z); };
      const townWall = this.wallColour;
      for (let k = 0; k < count && total < this.budget; k++) {
        const plot = plan.plots[k]!;
        if (taken(plot.x, plot.y)) continue;
        const h3 = hash(st.id * 1299709 + k * 7), h2 = hash(st.id * 104729 + k * 17);
        at(plot.x, plot.y);
        // not in the sea (unless its builders wade)
        shallows = true;
        const drowned = wet();
        shallows = false;
        if (drowned) continue;
        const fate = marked ? plotFate(k, plot.x, plot.y, townR, lapse < 1 ? st.founded + lived * Math.sqrt(k / Math.max(1, full)) : builtYear(k, count, st.founded, nowYear), scars, codes ?? [-1, -1, -1], yearShown, st.tech, st.id, laid.water, bearingTo, stretch) : null;
        let kind = buildingFor(plot.district, plot.central, era, h3, arch ?? undefined);
        // (a town that has learned what an earthquake does builds nothing tall)
        if (fate && fate.braced && (kind === 'tower' || kind === 'spire')) kind = 'hall';
        if (fate && fate.braced && (kind === 'highrise' || kind === 'skytower' || kind === 'needle' || kind === 'mast')) kind = 'slab';
        // (a late city has quarters of its own kinds, and the greatest a ring that stands over all of it)
        const quarter = era >= 1 && !(fate && (fate.braced || fate.state !== 'standing')) ? quarterOf(plot.x, plot.y, st.id) : 'plain';
        if (era >= 1.02 && size > 0.3 && k === 7) kind = 'halo'; else if (quarter !== 'plain') kind = inQuarter(quarter, kind, era, h3);
        // (a park has no walls to raise: what is being built on its plot is a tower)
        if (kind === 'garden' && jobs.some((j) => j.plot === k)) kind = 'grove';
        this.form = shapedForm;
        if (fate && (fate.braced || fate.raised)) this.form = [shapedForm[0]! * (fate.braced ? 0.72 : 1), shapedForm[1]! * (fate.braced ? 1.12 : 1), fate.raised ? Math.max(shapedForm[2]!, 0.34) : shapedForm[2]!, shapedForm[3]!];
        const job = !fate || fate.state === 'standing' ? (jobs.length ? jobs.find((j) => j.plot === k) : undefined) : undefined;
        // built in the fashion of its day, of the stuff its builders could then work (what is going up now is of today)
        const look = fashionAt(job ? nowYear : fate ? fate.born : builtYear(k, count, st.founded, nowYear));
        let age = job ? era : Math.min(era, builtTech(k, count, era));
        // (stone and tile where the law, or the last fire, says so)
        // (pale dressed stone under roofs of fired tile, all of one red: the quarter that burned shows from the air for centuries)
        let roofTint = look.tint;
        if (fate && fate.stone) { this.wallColour = [0.74 * 0.8 + townWall[0]! * 0.2, 0.71 * 0.8 + townWall[1]! * 0.2, 0.65 * 0.8 + townWall[2]! * 0.2]; age = Math.max(age, 0.58); roofTint = [0.95 * 0.8 + look.tint[0]! * 0.2, 0.4 * 0.8 + look.tint[1]! * 0.2, 0.26 * 0.8 + look.tint[2]! * 0.2]; }
        this.style = look.style;
        // towers and spires stand above the trees and the largest animals (on a real GPU, animals on the skyline were
        // as tall as tower blocks, and from low altitude the blocks read as pins)
        const sz = (kind === 'hut' ? 0.00028 : kind === 'house' ? 0.0004 : kind === 'hall' ? 0.00048 : LATE_SIZE[kind] ?? 0.00064) * boost * (0.85 + 0.3 * h3) * (arch ? arch.scale : 1);
        // it faces its street
        if (ablaze && fate && fate.cause === 'fire' && fate.state === 'wreck') {
          // (system E20) the fire itself, for the few seconds after word of it arrives: the quarter that is about
          // to be black stumps stands in flames
          this.put(kind, up, 0, sz, h2, 2, age, roofTint, FIRE_LIGHT, toward(plot.yaw));
          this.mending = true;
        } else if (fate && (fate.state === 'wreck' || fate.state === 'given-up')) {
          // what a calamity left: black stumps after a fire, heaps after an earthquake, mud to the eaves after a flood, grey mounds under ash
          const gone = fate.state === 'given-up';
          const [stump, shade] = fate.cause === 'fire' ? [0.3, [0.09, 0.08, 0.07]] : fate.cause === 'quake' ? [0.2, [0.42, 0.4, 0.37]] : fate.cause === 'flood' ? [0.7, [0.34, 0.29, 0.21]] : [0.3, [0.5, 0.49, 0.48]];
          this.wallColour = gone ? shade.map((v, i) => v * 0.6 + [0.16, 0.22, 0.13][i]! * 0.4) : shade;
          this.put(kind, up, 0, sz, h2, -Math.max(0.06, (gone ? 0.45 : 1) * stump * (0.5 + hash(st.id * 31 + k * 13))), -1, this.wallColour, light, toward(plot.yaw));
          if (!gone) this.mending = true;
        } else if (fate && fate.state === 'rebuilding') {
          const progress = Math.max(0.04, fate.progress);
          this.put(kind, up, 0, sz, h2, -progress, age, roofTint, light, toward(plot.yaw));
          at(plot.x, plot.y);
          this.style = ownStyle;
          if (dist < 0.14) raise(kind, sz, h2, progress, plot.yaw, plot.x, plot.y);
          if (shown.length < 6) shown.push({ what: `a ${kind} again after the ${fate.cause === 'quake' ? 'earthquake' : fate.cause === 'ash' ? 'ashfall' : fate.cause}${fate.stone ? ', in stone' : fate.braced ? ', low and braced' : fate.raised ? ', on posts' : ''}`, progress, years: Math.round(rebuildYears(st.tech) * 0.3), stage: stageOf(progress) });
          this.mending = true;
        } else if (job) {
          const progress = Math.max(0.04, job.progress);
          this.put(kind, up, 0, sz, h2, -progress, age, roofTint, light, toward(plot.yaw));
          at(plot.x, plot.y);
          this.style = ownStyle;
          raise(kind, sz, h2, progress, plot.yaw, plot.x, plot.y);
          shown.push({ what: `a ${kind} in the ${plot.district === 'homes' ? 'streets of houses' : plot.district === 'market' ? 'market' : plot.district === 'school' ? 'school quarter' : plot.district}`, progress, years: job.years, stage: stageOf(progress) });
        } else if (left) {
          // what still stands of it: some buildings are gone altogether, the rest are broken off at some height
          if (h3 * 0.999 < left.share) this.put(kind, up, 0, sz, h2, -Math.max(0.08, left.height * (0.55 + 0.9 * hash(st.id * 31 + k * 13))), Math.min(age, 0.55), mossy, light, toward(plot.yaw));
        } else {
          this.put(kind, up, 0, sz, h2, lit, age, roofTint, light, toward(plot.yaw));
          if (era >= 1 && TALL.has(kind)) talls.push([plot.x, plot.y, (HEIGHT[kind]! * sz * this.form[0]!) / U, 0]);
        }
        this.style = ownStyle;
        this.wallColour = townWall;
        total++;
      }
      // covered ways between neighbouring towers, half way up the lower of the two; two to a tower at most
      if (dist < 0.2) for (let i = 0; i < talls.length; i++) for (let j = i + 1; j < talls.length; j++) {
        const p = talls[i]!, q = talls[j]!, dx = q[0]! - p[0]!, dy = q[1]! - p[1]!, far = Math.hypot(dx, dy), low = Math.min(p[2]!, q[2]!);
        if (far < 0.9 || far > 2.3 || low < 1.1 || p[3]! > 1 || q[3]! > 1 || hash(st.id * 3.1 + i * 17 + j) > 0.6) continue;
        p[3]!++; q[3]!++;
        at((p[0]! + q[0]!) / 2, (p[1]! + q[1]!) / 2);
        this.form = [low * (0.45 + 0.25 * hash(i * 7.7 + j)), far, 0, 0];
        this.put('bridge', up, 0, U, hash(i + j * 3.3), lit, era, tint, light, toward(Math.atan2(dy, dx)));
      }
      this.form = plain;
      if (shown.length) sites.set(st.id, shown);
      yield;
    }
    for (const [k, s] of this.slots) {
      if (k === 'boat' || WONDER_MODELS.has(k)) continue;
      s.mesh.count = s.n;
      s.iDir.needsUpdate = true; // one shared buffer: this uploads all of the instance data
    }
    this.sites = sites;
    this.grounds = grounds;
  }
}
