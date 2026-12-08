// Terrain generation, tectonics, volcanoes, erosion, drainage, sea level.
import { Math } from '../shared/dmath';
import { RNG } from './rng';
import { fbm, makeNoise, ridged } from './noise';
import { placeName } from './names';
import { nearestCell, type Plate, type World } from './world';

export interface Hotspot {
  x: number; y: number; z: number;
  strength: number;
  cell: number;
}

export interface VolcanoSite {
  cell: number;
  name: string;
  hotspot: boolean;
  eruptions: number;
}

export interface GeologyState {
  hotspots: Hotspot[];
  volcanoes: VolcanoSite[];
  /** Boundary convergence per cell (positive = colliding), refreshed with tectonics. */
  convergence: Float32Array;
  /** Target ocean fraction for this seed. */
  oceanFraction: number;
}

function assignPlates(world: World, rng: RNG): void {
  const { grid } = world;
  const count = grid.count;
  const plateCount = 10 + rng.int(8);
  const plate = new Int32Array(count).fill(-1);
  const frontier: number[] = [];
  const plates: Plate[] = [];
  for (let p = 0; p < plateCount; p++) {
    let c = rng.int(count);
    while (plate[c] !== -1) c = rng.int(count);
    plate[c] = p;
    frontier.push(c);
    const [ax, ay, az] = rng.unitVector();
    plates.push({ continental: false, ax, ay, az, speed: rng.range(0.004, 0.016) });
  }
  // Randomised flood fill gives irregular, organic plate shapes.
  while (frontier.length) {
    const k = rng.int(frontier.length);
    const c = frontier[k]!;
    frontier[k] = frontier[frontier.length - 1]!;
    frontier.pop();
    const p = plate[c]!;
    const nc = grid.ncount[c]!;
    for (let j = 0; j < nc; j++) {
      const nb = grid.neighbors[c * 6 + j]!;
      if (plate[nb] === -1) {
        plate[nb] = p;
        frontier.push(nb);
      }
    }
  }
  const order = plates.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    const t = order[i]!;
    order[i] = order[j]!;
    order[j] = t;
  }
  const continentalCount = Math.max(3, Math.round(plateCount * rng.range(0.34, 0.48)));
  for (let i = 0; i < continentalCount; i++) plates[order[i]!]!.continental = true;
  for (let i = 0; i < count; i++) world.plate[i] = plate[i]!;
  world.plates = plates;
}

/** Signed plate convergence at each boundary cell. */
export function computeConvergence(world: World, out: Float32Array): void {
  const { grid, plates, plate } = world;
  const { pos, neighbors, ncount } = grid;
  out.fill(0);
  for (let i = 0; i < grid.count; i++) {
    const pi = plate[i]!;
    const A = plates[pi]!;
    const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!;
    let best = 0;
    for (let j = 0; j < ncount[i]!; j++) {
      const nb = neighbors[i * 6 + j]!;
      const pn = plate[nb]!;
      if (pn === pi) continue;
      const B = plates[pn]!;
      // velocity = axis x position * speed
      const vax = (A.ay * z - A.az * y) * A.speed, vay = (A.az * x - A.ax * z) * A.speed, vaz = (A.ax * y - A.ay * x) * A.speed;
      const vbx = (B.ay * z - B.az * y) * B.speed, vby = (B.az * x - B.ax * z) * B.speed, vbz = (B.ax * y - B.ay * x) * B.speed;
      let dx = pos[nb * 3]! - x, dy = pos[nb * 3 + 1]! - y, dz = pos[nb * 3 + 2]! - z;
      const dl = Math.hypot(dx, dy, dz) || 1;
      dx /= dl; dy /= dl; dz /= dl;
      const conv = ((vax - vbx) * dx + (vay - vby) * dy + (vaz - vbz) * dz) / 0.02;
      if (Math.abs(conv) > Math.abs(best)) best = conv;
    }
    out[i] = Math.max(-1, Math.min(1, best));
  }
}

function spread(grid: World['grid'], field: Float32Array, passes: number, decay: number): void {
  const { neighbors, ncount, count } = grid;
  const tmp = new Float32Array(count);
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < count; i++) {
      let m = field[i]!;
      for (let j = 0; j < ncount[i]!; j++) {
        const v = field[neighbors[i * 6 + j]!]! * decay;
        if (v > m) m = v;
      }
      tmp[i] = m;
    }
    field.set(tmp);
  }
}

export function smoothField(grid: World['grid'], field: Float32Array, passes: number, amount: number): void {
  const { neighbors, ncount, count } = grid;
  const tmp = new Float32Array(count);
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < count; i++) {
      let s = 0;
      const nc = ncount[i]!;
      for (let j = 0; j < nc; j++) s += field[neighbors[i * 6 + j]!]!;
      tmp[i] = field[i]! * (1 - amount) + (s / nc) * amount;
    }
    field.set(tmp);
  }
}

/**
 * How Earth's land stands above its sea and its sea floor lies below it, in km, at even steps from the shore to the
 * highest peak and the deepest trench (ETOPO: docs/REAL_DATA.md). Most land is low and most sea is deep, because the
 * crust of a rocky planet comes in two kinds; the shelf is a little wider here, since a cell is a hundred kilometres.
 */
const LAND = [0.01, 0.07, 0.14, 0.21, 0.31, 0.42, 0.58, 0.85, 1.23, 2.1, 5.9], SEA = [0.01, 0.25, 1.9, 3.1, 3.65, 4.05, 4.4, 4.7, 5.03, 5.4, 8.2];
const along = (curve: number[], t: number): number => { const x = t * (curve.length - 1), i = Math.min(curve.length - 2, Math.floor(x)); return curve[i]! + (curve[i + 1]! - curve[i]!) * (x - i); };

/** Give land and sea the heights and depths of a real rocky planet, each place keeping its rank: coasts stay where they are. */
function realRelief(elev: Float32Array, rng: RNG): void {
  // (some worlds are flatter and some more rugged than Earth, their seas shallower or deeper)
  const high = rng.range(0.75, 1.5), deep = rng.range(0.75, 1.1);
  const order = Array.from(elev.keys()).sort((a, b) => elev[a]! - elev[b]!), sea = order.findIndex((i) => elev[i]! > 0), land = order.length - sea;
  order.forEach((i, k) => { elev[i] = k < sea ? -deep * along(SEA, 1 - (k + 0.5) / sea) : high * along(LAND, (k - sea + 0.5) / land); });
}

export function generateTerrain(world: World, rng: RNG): GeologyState {
  const { grid } = world;
  const { pos, count } = grid;
  assignPlates(world, rng.fork('plates'));
  const nr = rng.fork('terrain-noise');
  const continentNoise = makeNoise(nr);
  const detailNoise = makeNoise(nr);
  const ridgeNoise = makeNoise(nr);
  const warpNoise = makeNoise(nr);

  const elev = world.elevation;
  for (let i = 0; i < count; i++) elev[i] = world.plates[world.plate[i]!]!.continental ? 0.7 : -3.4;
  smoothField(grid, elev, 10, 0.7);

  const convergence = new Float32Array(count);
  computeConvergence(world, convergence);
  const up = new Float32Array(count);
  const down = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const c = convergence[i]!;
    if (c === 0) continue;
    const cont = world.plates[world.plate[i]!]!.continental;
    if (c > 0) {
      if (cont) up[i] = 5.2 * c;
      else {
        // oceanic side: trench next to continents, island arcs between oceanic plates
        let nextToContinent = false;
        for (let j = 0; j < grid.ncount[i]!; j++) {
          if (world.plates[world.plate[grid.neighbors[i * 6 + j]!]!]!.continental) nextToContinent = true;
        }
        if (nextToContinent) down[i] = 2.6 * c;
        else up[i] = 3.6 * c;
      }
    } else if (cont) down[i] = 1.4 * -c;
    else up[i] = 1.3 * -c;
  }
  spread(grid, up, 7, 0.74);
  spread(grid, down, 3, 0.6);
  smoothField(grid, up, 2, 0.5);

  const hs = rng.fork('hotspots');
  const hotspots: Hotspot[] = [];
  const hotspotCount = 4 + hs.int(4);
  for (let h = 0; h < hotspotCount; h++) {
    const [x, y, z] = hs.unitVector();
    hotspots.push({ x, y, z, strength: hs.range(0.6, 1), cell: 0 });
  }

  for (let i = 0; i < count; i++) {
    const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!;
    const wx = x + 0.25 * warpNoise(x * 2, y * 2, z * 2);
    const wy = y + 0.25 * warpNoise(x * 2 + 9.1, y * 2, z * 2);
    const wz = z + 0.25 * warpNoise(x * 2, y * 2 + 4.7, z * 2);
    const cont = fbm(continentNoise, wx * 1.25, wy * 1.25, wz * 1.25, 5);
    const detail = fbm(detailNoise, x * 5, y * 5, z * 5, 4);
    const ridge = ridged(ridgeNoise, x * 7, y * 7, z * 7, 3);
    let e = elev[i]! + cont * 2.6 + detail * 0.55;
    e += up[i]! * (0.35 + 1.1 * ridge) - down[i]!;
    for (const h of hotspots) {
      const d = x * h.x + y * h.y + z * h.z;
      if (d > 0.995) e += h.strength * 4.2 * Math.pow((d - 0.995) / 0.005, 1.5);
    }
    // gentle plateau shaping: flatten lowlands, sharpen peaks
    if (e > 0) e = Math.pow(e, 1.18) * 0.82;
    elev[i] = e;
  }
  const oceanFraction = rng.range(0.6, 0.76);
  const sorted = Float32Array.from(elev).sort();
  const sea = sorted[Math.floor(count * oceanFraction)]!;
  for (let i = 0; i < count; i++) elev[i] = elev[i]! - sea;
  realRelief(elev, rng.fork('relief'));
  world.seaLevel = 0;
  for (const h of hotspots) {
    let best = 0, bd = -2;
    for (let i = 0; i < count; i++) {
      const d = pos[i * 3]! * h.x + pos[i * 3 + 1]! * h.y + pos[i * 3 + 2]! * h.z;
      if (d > bd) { bd = d; best = i; }
    }
    h.cell = best;
  }
  for (let i = 0; i < count; i++) {
    // base fertility: young volcanic and lowland soils are richer
    world.fertility[i] = Math.max(0.15, Math.min(1, 0.5 + 0.25 * fbm(detailNoise, pos[i * 3]! * 3 + 31, pos[i * 3 + 1]! * 3, pos[i * 3 + 2]! * 3, 2)));
  }
  const volcanoes: VolcanoSite[] = [];
  const vr = rng.fork('volcanoes');
  for (const h of hotspots) volcanoes.push({ cell: h.cell, name: placeName(vr), hotspot: true, eruptions: 0 });
  const candidates: number[] = [];
  for (let i = 0; i < count; i++) if (convergence[i]! > 0.45 && elev[i]! > -0.5) candidates.push(i);
  const wanted = Math.min(candidates.length, 40 + vr.int(20));
  for (let k = 0; k < wanted; k++) {
    const c = candidates[vr.int(candidates.length)]!;
    if (!volcanoes.some((v) => v.cell === c)) volcanoes.push({ cell: c, name: placeName(vr), hotspot: false, eruptions: 0 });
  }
  return { hotspots, volcanoes, convergence, oceanFraction };
}

class MinHeap {
  private keys: Float32Array;
  private vals: Int32Array;
  size = 0;
  constructor(cap: number) {
    this.keys = new Float32Array(cap);
    this.vals = new Int32Array(cap);
  }
  push(key: number, val: number): void {
    let i = this.size++;
    const { keys, vals } = this;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p]! <= key) break;
      keys[i] = keys[p]!;
      vals[i] = vals[p]!;
      i = p;
    }
    keys[i] = key;
    vals[i] = val;
  }
  pop(): number {
    const { keys, vals } = this;
    const top = vals[0]!;
    const n = --this.size;
    const key = keys[n]!, val = vals[n]!;
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= n) break;
      if (c + 1 < n && keys[c + 1]! < keys[c]!) c++;
      if (keys[c]! >= key) break;
      keys[i] = keys[c]!;
      vals[i] = vals[c]!;
      i = c;
    }
    keys[i] = key;
    vals[i] = val;
    return top;
  }
}

/**
 * Drainage by priority flood from the ocean: every land cell gets a downhill
 * neighbour that always reaches the sea, then rainfall is accumulated into flow.
 */
export function computeDrainage(world: World): void {
  const { grid, elevation, seaLevel, downhill, flow, moisture, water } = world;
  const { count, neighbors, ncount } = grid;
  const visited = new Uint8Array(count);
  const heap = new MinHeap(count * 2);
  const order = new Int32Array(count);
  let landCount = 0;
  for (let i = 0; i < count; i++) {
    downhill[i] = -1;
    flow[i] = 0;
    if (elevation[i]! <= seaLevel) {
      visited[i] = 1;
      water[i] = seaLevel - elevation[i]!;
      // only shoreline ocean cells need to seed the flood
      for (let j = 0; j < ncount[i]!; j++) {
        if (elevation[neighbors[i * 6 + j]!]! > seaLevel) {
          heap.push(elevation[i]!, i);
          break;
        }
      }
    } else water[i] = 0;
  }
  while (heap.size) {
    const c = heap.pop();
    for (let j = 0; j < ncount[c]!; j++) {
      const nb = neighbors[c * 6 + j]!;
      if (visited[nb]) continue;
      visited[nb] = 1;
      downhill[nb] = c;
      order[landCount++] = nb;
      heap.push(Math.max(elevation[nb]!, elevation[c]!) + 1e-4, nb);
    }
  }
  // order is from the coast inland, so walk it backwards to accumulate downstream
  // rain plus meltwater: snowfields on warm-enough ground feed the rivers below them
  for (let k = 0; k < landCount; k++) { const c = order[k]!; flow[c] = moisture[c]! + (world.snow[c]! > 0.5 && world.temperature[c]! > -4 ? Math.min(0.6, world.snow[c]! * 0.08) : 0); }
  for (let k = landCount - 1; k >= 0; k--) {
    const c = order[k]!;
    const d = downhill[c]!;
    if (d >= 0 && elevation[d]! > seaLevel) flow[d] = flow[d]! + flow[c]!;
  }
}

/** The cells within so many cell-widths of a start cell, and how many of them each is away. */
export function cellsWithin(grid: World['grid'], start: number, radius: number): { cells: number[]; dist: number[] } {
  const { pos } = grid;
  const step = Math.sqrt((4 * Math.PI) / grid.count) * 1.07;
  const cells = [start];
  const dist = [0];
  const seen = new Set<number>([start]);
  for (let k = 0; k < cells.length; k++) {
    const c = cells[k]!;
    for (let j = 0; j < grid.ncount[c]!; j++) {
      const nb = grid.neighbors[c * 6 + j]!;
      if (seen.has(nb)) continue;
      seen.add(nb);
      // (as the crow flies: counted from cell to cell, every crater and fall of ash was a hexagon)
      const d = Math.hypot(pos[nb * 3]! - pos[start * 3]!, pos[nb * 3 + 1]! - pos[start * 3 + 1]!, pos[nb * 3 + 2]! - pos[start * 3 + 2]!) / step;
      if (d <= radius + 0.25) { cells.push(nb); dist.push(d); }
    }
  }
  return { cells, dist };
}

/** Apply an eruption to the terrain. Returns the affected cells. magnitude 0..1. */
export function erupt(world: World, site: VolcanoSite, magnitude: number): number[] {
  const { grid, elevation, ash, lava, vegetation, fertility } = world;
  const c = site.cell;
  site.eruptions++;
  const build = 0.04 + 0.35 * magnitude;
  // a cone only stands so far above its surroundings before it slumps
  let around = 0;
  for (let j = 0; j < grid.ncount[c]!; j++) around += elevation[grid.neighbors[c * 6 + j]!]!;
  around /= grid.ncount[c]!;
  if (elevation[c]! < 6.5 && elevation[c]! - around < 2.6) elevation[c] = elevation[c]! + build;
  for (let j = 0; j < grid.ncount[c]!; j++) {
    const nb = grid.neighbors[c * 6 + j]!;
    if (elevation[nb]! < elevation[c]! - 0.3) elevation[nb] = elevation[nb]! + build * 0.45;
  }
  const radius = Math.round(2 + 9 * magnitude);
  const { cells, dist } = cellsWithin(grid, c, radius);
  for (let k = 0; k < cells.length; k++) {
    const i = cells[k]!;
    const f = Math.pow(1 - dist[k]! / (radius + 1), 1.4);
    ash[i] = Math.max(ash[i]!, f * (0.5 + 0.5 * magnitude));
    vegetation[i] = vegetation[i]! * (1 - 0.92 * f);
    if (dist[k]! <= 1 + Math.round(magnitude * 2)) lava[i] = Math.max(lava[i]!, 1 - dist[k]! * 0.3);
    fertility[i] = Math.min(1, fertility[i]! + 0.2 * f);
  }
  return cells;
}

/** Meteor impact: crater, rim, ash blanket. size 0..1. Returns affected cells and their distance. */
export function impact(world: World, cell: number, size: number): { cells: number[]; dist: number[]; radius: number } {
  const { grid, elevation, ash, lava, vegetation } = world;
  const radius = Math.round(3 + 9 * size);
  const { cells, dist } = cellsWithin(grid, cell, radius * 3);
  for (let k = 0; k < cells.length; k++) {
    const i = cells[k]!;
    const d = dist[k]! / radius;
    if (d < 0.75) elevation[i] = elevation[i]! - (1.2 + 2.2 * size) * (1 - d * d);
    else if (d < 1.2) elevation[i] = elevation[i]! + (0.5 + 0.9 * size) * (1 - Math.abs(d - 0.95) / 0.3);
    const f = Math.max(0, 1 - d / 3);
    ash[i] = Math.max(ash[i]!, f);
    vegetation[i] = vegetation[i]! * (1 - f);
    if (d < 1) lava[i] = 1;
  }
  return { cells, dist, radius };
}

/** Mountain building: land rises where plates collide. Erosion keeps it in check. */
export function uplift(world: World, convergence: Float32Array, amount: number): void {
  const { grid, elevation, plates, plate } = world;
  for (let i = 0; i < grid.count; i++) {
    const c = convergence[i]!;
    if (c > 0.35 && plates[plate[i]!]!.continental && elevation[i]! < 6.5) elevation[i] = elevation[i]! + c * amount;
  }
}

/** Glaciers grind coastal valleys below sea level; when the ice goes, the sea floods in as fjords. */
export function carveFjords(world: World, amount: number): void {
  const { grid, elevation, seaLevel, snow } = world;
  for (let i = 0; i < grid.count; i++) {
    const h = elevation[i]! - seaLevel;
    if (h <= 0 || h > 0.9 || snow[i]! < 10) continue;
    for (let j = 0; j < grid.ncount[i]!; j++) {
      if (elevation[grid.neighbors[i * 6 + j]!]! <= seaLevel) { elevation[i] = elevation[i]! - amount; break; }
    }
  }
}

/** Slow erosion: sharp peaks wear down toward their surroundings. Returns true if anything moved. */
export function erode(world: World, amount: number): boolean {
  const { grid, elevation, seaLevel } = world;
  let changed = false;
  for (let i = 0; i < grid.count; i++) {
    const e = elevation[i]!;
    if (e <= seaLevel + 0.5) continue;
    let s = 0;
    const nc = grid.ncount[i]!;
    for (let j = 0; j < nc; j++) s += elevation[grid.neighbors[i * 6 + j]!]!;
    const excess = e - s / nc - 1.1;
    if (excess > 0) {
      elevation[i] = e - excess * amount;
      changed = true;
    }
  }
  return changed;
}

/**
 * Continental drift. Plate outlines stay fixed in space and the crust slides across them like a conveyor:
 * each cell takes the terrain that was upstream of it. Where the upstream point lies on another plate,
 * the plates are pulling apart there and fresh ocean floor wells up.
 * years is the time step; returns nothing but rewrites elevation.
 */
export function driftPlates(world: World, years: number): void {
  const { grid, elevation, plates, plate } = world;
  const { pos, count } = grid;
  const next = new Float32Array(count);
  const my = years / 1e6;
  for (let i = 0; i < count; i++) {
    const p = plates[plate[i]!]!;
    const a = -p.speed * my; // rotate backwards to find where this crust came from
    const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!;
    const c = Math.cos(a), s = Math.sin(a), d = (p.ax * x + p.ay * y + p.az * z) * (1 - c);
    const qx = x * c + (p.ay * z - p.az * y) * s + p.ax * d;
    const qy = y * c + (p.az * x - p.ax * z) * s + p.ay * d;
    const qz = z * c + (p.ax * y - p.ay * x) * s + p.az * d;
    const j = nearestCell(grid, qx, qy, qz, i);
    if (j === i) next[i] = elevation[i]!;
    else if (plate[j] === plate[i]) next[i] = elevation[i]! * 0.35 + elevation[j]! * 0.65;
    else next[i] = Math.min(elevation[i]!, -2.6) * 0.5 + -2.6 * 0.5 + (elevation[i]! > 0 ? elevation[i]! * 0.25 : 0);
  }
  elevation.set(next);
}

/** Number of separate large landmasses, and the share of all land held by the biggest. */
export function countContinents(world: World): { count: number; largestShare: number } {
  const { grid, elevation, seaLevel } = world;
  const seen = new Uint8Array(grid.count);
  let total = 0, largest = 0, continents = 0;
  const stack: number[] = [];
  for (let i = 0; i < grid.count; i++) {
    if (seen[i] || elevation[i]! <= seaLevel) continue;
    let size = 0;
    stack.push(i);
    seen[i] = 1;
    while (stack.length) {
      const c = stack.pop()!;
      size++;
      for (let j = 0; j < grid.ncount[c]!; j++) {
        const nb = grid.neighbors[c * 6 + j]!;
        if (!seen[nb] && elevation[nb]! > seaLevel) { seen[nb] = 1; stack.push(nb); }
      }
    }
    total += size;
    if (size > largest) largest = size;
    if (size > grid.count * 0.012) continents++;
  }
  return { count: continents, largestShare: total ? largest / total : 0 };
}
