// The simulation's state as cube-map textures, re-baked from every snapshot.
// Every surface layer (terrain, ocean, clouds, night lights) reads the planet from these.
import type { CubeTexture } from 'three/webgpu';
import { cubeTexture, vec3 } from 'three/tsl';
import type { Grid } from '../../sim/world';
import type { CellSnapshot, PlantInfo } from '../../shared/protocol';
import { PG } from '../../sim/genetics';
import { CubeBake } from './cubebake';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** How deep (km) the sea may be in a cell with so many land cells round it. */
const NOTCH = [0.7, 0.7, 0.55, 0.28, 0.14, 0.09, 0.07];
/**
 * The height a cell is drawn at (km). Land has a shallow shelf about it, and an island that is a single cell stands a little
 * out of the sea: with deep water right beside it, what showed of one was smaller than a dot of the height map, and square.
 */
export function drawnHeight(grid: Pick<Grid, 'neighbors' | 'ncount'>, elevation: ArrayLike<number>, sea: number, i: number): number {
  const e = elevation[i]!;
  let land = 0, high = -Infinity;
  for (let k = 0; k < grid.ncount[i]!; k++) { const b = elevation[grid.neighbors[i * 6 + k]!]!; if (b > sea) land++; if (b > high) high = b; }
  // (shallows too: where they fell four kilometres from one cell to the next, their edge was a row of square steps)
  // A notch in the coast is shallower the more land is round it, so that the shore cuts its corner: the cells of a coast
  // zigzag, and a shore that followed them ran in steps.
  if (e <= sea) return high > sea - 0.35 ? Math.max(e, sea - NOTCH[land]!) : e;
  return land < 2 ? Math.max(e, sea + 0.35) : e;
}

export class PlanetData {
  readonly bake: CubeBake;
  /** float: r = elevation (km), g = temperature (C), b = moisture 0..1, a = snow depth (m) */
  readonly height: CubeTexture;
  /** bytes: r = vegetation, g = canopy height, b = ash, a = lava or fire heat */
  readonly cover: CubeTexture;
  /** bytes: r = farmland, g = reef (0.5 = none, above = living, below = bleached), b = plankton, a = cloud cover */
  readonly life: CubeTexture;
  /** bytes: r = ground worn by migrating herds, g = leaf hue gene of the main plant, b = wind strength, a = sea ice */
  readonly extra: CubeTexture;
  /** bytes: rgb = data overlay colour (temperature, rain, life or people), when one is switched on */
  readonly overlay: CubeTexture;
  /** bytes: r = how far the ground has been levelled for a town */
  readonly level: CubeTexture;
  private scratch: Float32Array;
  private frame = 0;

  constructor(private grid: Grid, size: number) {
    this.bake = new CubeBake(grid, size);
    this.height = this.bake.create(true);
    this.cover = this.bake.create(false);
    this.life = this.bake.create(false);
    this.extra = this.bake.create(false);
    this.overlay = this.bake.create(false);
    this.level = this.bake.create(false);
    this.scratch = new Float32Array(grid.count);
  }

  /** Paint the data overlay from per-cell linear RGB (three floats per cell). */
  setOverlay(colors: Float32Array): void {
    const s = this.scratch, n = this.grid.count;
    for (let ch = 0; ch < 3; ch++) {
      for (let i = 0; i < n; i++) s[i] = Math.sqrt(Math.max(0, colors[i * 3 + ch]!));
      this.bake.fill(this.overlay, ch, s);
    }
    this.bake.commit(this.overlay);
  }

  setLevel(level: Float32Array): void { this.bake.fill(this.level, 0, level); this.bake.commit(this.level); }

  /** Cells at the centres of storms. */
  storms: number[] = [];

  /** What is left to bake of the latest snapshot, one step a frame (see `update`). */
  private steps: (() => void)[] = [];

  /**
   * Bake a snapshot. All of it at once took 25 to 45 ms, every second or two: the picture stopped each time. A new
   * world is baked at once; after that each channel and each upload waits for a frame of its own (`work`).
   */
  update(cells: CellSnapshot, plants: Map<number, PlantInfo>, full: boolean): void {
    const b = this.bake, s = this.scratch, n = this.grid.count;
    this.frame++;
    // (a change of the land that had not been baked yet is not lost to the next snapshot)
    const land = full || cells.terrainChanged || this.landWaiting;
    this.landWaiting = land;
    const steps: (() => void)[] = [];
    const fill = (tex: CubeTexture, ch: number, values: ArrayLike<number>, scale = 1, offset = 0): void => { steps.push(() => b.fill(tex, ch, values, scale, offset)); };
    const made = (tex: CubeTexture, ch: number, value: (i: number) => number): void => { steps.push(() => { for (let i = 0; i < n; i++) s[i] = value(i); b.fill(tex, ch, s); }); };
    const commit = (tex: CubeTexture): void => { steps.push(() => b.commit(tex)); };
    // (a world's air is still filling with water in its first half million years, and from space it had no weather at
    // all: a planet with seas is mostly cloud)
    let cloud = 0;
    for (let i = 0; i < n; i++) cloud += cells.cloud[i]!;
    const thicker = Math.max(1, Math.min(3.5, (0.22 * n) / Math.max(1, cloud)));
    // storms leave six-sided patches of cells full of cloud, which looked like a nut from orbit. Other cloud stays under
    // 0.6, so that is the most drawn, but for the middle of a storm (volclouds.ts draws the shape of a cyclone itself)
    const storms = new Set(this.storms);
    // terrain and climate
    if (land) made(this.height, 0, (i) => drawnHeight(this.grid, cells.elevation, cells.seaLevel, i));
    fill(this.height, 1, cells.temperature); fill(this.height, 2, cells.moisture); fill(this.height, 3, cells.snow); commit(this.height);
    fill(this.cover, 0, cells.vegetation); fill(this.cover, 1, cells.canopy); fill(this.cover, 2, cells.ash); fill(this.cover, 3, cells.lava); commit(this.cover);
    fill(this.life, 0, cells.fields); fill(this.life, 1, cells.reef, 0.5, 0.5); fill(this.life, 2, cells.bloom); made(this.life, 3, (i) => (storms.has(i) ? Math.max(0.3, cells.cloud[i]!) : Math.min(0.6, cells.cloud[i]!)) * thicker); commit(this.life);
    fill(this.extra, 0, cells.trail ?? cells.lights);
    made(this.extra, 1, (i) => { const p = plants.get(cells.flora[i]!); return p ? p.genes[PG.LeafHue]! : 0.5; });
    made(this.extra, 2, (i) => Math.min(1, Math.hypot(cells.windE[i]!, cells.windN[i]!) * 0.7));
    // (a share that follows the cold, not yes or no for a whole cell: the edge of the polar ice went in six-sided steps)
    made(this.extra, 3, (i) => Math.max(0, Math.min(1, 0.475 - (cells.temperature[i]! + 3) / 9)));
    commit(this.extra);
    // hot springs: the same scattered land cells that puff steam
    if (land) { made(this.overlay, 3, (i) => (cells.elevation[i]! > cells.seaLevel && ((i * 2654435761) >>> 0) % 2600 === 0 ? 1 : 0)); commit(this.overlay); }
    steps.push(() => { this.landWaiting = false; });
    this.steps = steps;
    if (full) while (this.steps.length) this.work();
  }
  private landWaiting = false;

  /** One step of what is left to bake. Called every frame. */
  work(): void { this.steps.shift()?.(); }
}

export interface PlanetDataOverlay { setOverlay(colors: Float32Array): void }
/**
 * Sample one of the planet's cube maps along a world direction.
 * Three mirrors the x axis of ordinary cube textures; this undoes it so directions mean what they say.
 */
export function samplePlanet(tex: CubeTexture, dir: any): any {
  return cubeTexture(tex, vec3(dir.x.negate(), dir.y, dir.z));
}
