// The civilization layers as textures: who owns the land, where the cities glow and in what colour,
// where borders run, and the road and sea-lane network. Rebuilt whenever the settlements change.
import type { CubeTexture } from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { Grid } from '../../sim/world';
import type { CellSnapshot, NationInfo, SettlementInfo, SpeciesInfo } from '../../shared/protocol';
import type { CubeBake } from './cubebake';
import { LineField } from './linefield';
import { carryOn } from '../../util/slice';
import { buildLayers, buildNetworks, deriveNations, type CivLayers, type Nation, type Unrest } from './nations';

/** 1 when the Night Map overlay is on: borders, territory wash and names. */
export const uNightMap = uniform(0);

export class CivMap {
  /** bytes: rgb = light colour of the nation here, a = city glow */
  readonly a: CubeTexture;
  /** bytes: r = border edge (0 on a border), g = technology, b = war flicker, a = darkness (plague, collapse) */
  readonly b: CubeTexture;
  /** Roads (codes 1..127 by importance) and sea lanes (128..255). */
  readonly roads: LineField;
  nations: Nation[] = [];
  private layers?: CivLayers;
  private settlements: SettlementInfo[] = [];
  private unrest = new Map<number, Unrest>();
  private netKey = '';
  private dirty = false;
  private lastBuild = -1e9;
  private pts = new Float32Array(3 * 256);
  roadCount = 0;
  laneCount = 0;
  /** Sea lanes as chains of points (x, y, z triples), for the boats. */
  lanes: Float32Array[] = [];
  get towns(): SettlementInfo[] { return this.settlements; }

  constructor(private grid: Grid, private bake: CubeBake, roadSize = 512) {
    this.a = bake.create(false);
    this.b = bake.create(false);
    this.roads = new LineField(roadSize);
    // start with "no border anywhere"
    bake.fill(this.b, 0, new Float32Array(grid.count).fill(1));
    bake.commit(this.b);
  }

  setSettlements(list: SettlementInfo[], known?: NationInfo[]): void {
    const before = new Map(this.settlements.map((t) => [t.id, t.scars?.at(-5)]));
    this.settlements = list;
    // a town that has just lost a third or more of itself goes dark for a while (five numbers a scar: year, kind, share, ...)
    for (const t of list) if (before.has(t.id) && t.scars && t.scars.at(-3)! >= 0.33 && t.scars.at(-5) !== before.get(t.id)) this.disturb(t.cell, 'plague');
    if (known) this.known = known;
    this.dirty = true;
  }
  /** Nations as the simulation has them (empty before history begins). */
  private known: NationInfo[] = [];

  /** Festival nights (system E30), by the simulation's nation id: what each does to the lights of that nation's towns. */
  private feasts = new Map<number, NonNullable<Unrest['feast']>>();
  private feastKey = '';
  setFeasts(byNation: Map<number, NonNullable<Unrest['feast']>>): void {
    const key = [...byNation.entries()].map(([id, f]) => `${id}:${f.glow}:${f.dark}:${f.flicker}:${f.colour ? f.colour.join('/') : ''}`).sort().join(',');
    if (key === this.feastKey) return;
    this.feastKey = key;
    this.feasts = byNation;
    // (a festival begins and ends on its day: the lights change at once)
    this.dirty = true;
    this.lastBuild = -1e9;
  }

  /** Armies in the field (system E33): where each is camped and how large it is. */
  private camps: { cell: number; size: number }[] = [];
  setCamps(list: { cell: number; size: number }[]): void {
    const key = (l: { cell: number; size: number }[]) => l.map((c) => `${c.cell}:${Math.round(c.size)}`).join(',');
    if (key(list) === key(this.camps)) return;
    this.camps = list;
    this.dirty = true;
  }

  /** A war or a plague at a settlement: its lights flicker or go dark for a while. */
  disturb(cell: number, kind: 'war' | 'plague'): void {
    for (const s of this.settlements) {
      if (s.cell !== cell) continue;
      const u = this.unrest.get(s.id) ?? { war: 0, dark: 0 };
      if (kind === 'war') u.war = 1; else u.dark = 1;
      this.unrest.set(s.id, u);
      this.dirty = true;
    }
  }

  /** The layers being made again, a few milliseconds a frame: all at once, a new town held up the picture for a tenth of a second. */
  private job: Iterator<unknown> | null = null;

  /** Call every frame; rebuilds at most every couple of seconds, and only when something changed. True when a rebuild is finished. */
  update(cells: CellSnapshot | undefined, species: Map<number, SpeciesInfo>, now: number, dt: number): boolean {
    if (this.job) {
      if (!carryOn(this.job, 4)) return false;
      this.job = null;
      return true;
    }
    // unrest fades in real time so it can be seen at any simulation speed
    let fading = false;
    for (const [id, u] of this.unrest) {
      u.war = Math.max(0, u.war - dt / 40); u.dark = Math.max(0, u.dark - dt / 70);
      if (u.war <= 0 && u.dark <= 0) this.unrest.delete(id); else fading = true;
    }
    if (!cells || now - this.lastBuild < (fading ? 1500 : 2500) || (!this.dirty && !fading)) return false;
    this.lastBuild = now;
    this.dirty = false;
    this.job = this.rebuild(cells, species);
    return false;
  }

  private *rebuild(cells: CellSnapshot, species: Map<number, SpeciesInfo>): Generator<void> {
    const towns = this.settlements;
    this.nations = deriveNations(towns, this.grid, species, this.known);
    yield;
    let lights = this.unrest;
    if (this.feasts.size) {
      lights = new Map(this.unrest);
      for (const st of towns) { const f = st.nation !== undefined ? this.feasts.get(st.nation) : undefined; if (f && st.ruined < 0) lights.set(st.id, { war: lights.get(st.id)?.war ?? 0, dark: lights.get(st.id)?.dark ?? 0, feast: f }); }
    }
    this.layers = buildLayers(this.grid, cells, towns, this.nations, lights, this.layers, this.camps);
    yield;
    const L = this.layers, b = this.bake;
    let channel = 0;
    for (const layer of [L.r, L.g, L.b, L.glow]) { b.fill(this.a, channel++, layer); yield; }
    channel = 0;
    for (const layer of [L.edge, L.tech, L.war, L.dark]) { b.fill(this.b, channel++, layer); yield; }
    b.commit(this.a);
    b.commit(this.b);
    // roads change only when towns appear, fall, or cross a technology threshold
    const key = towns.map((s) => `${s.id}:${s.ruined >= 0 ? 'x' : Math.floor(s.tech * 5)}`).join(',');
    if (key !== this.netKey) {
      this.netKey = key;
      const net = buildNetworks(this.grid, cells, towns);
      yield;
      this.roads.clear();
      const { pos } = this.grid;
      const stamp = (path: number[], code: number, bend: number, ease = 0): number => {
        const n = Math.min(path.length, 256);
        for (let i = 0; i < n; i++) { const c = path[i]!; this.pts[i * 3] = pos[c * 3]!; this.pts[i * 3 + 1] = pos[c * 3 + 1]!; this.pts[i * 3 + 2] = pos[c * 3 + 2]!; }
        // a ship does not tack from cell to cell: every point is drawn toward the two beside it, a few times over
        for (; ease > 0; ease--) for (let i = 3, was = [0, 1, 2].map((k) => this.pts[k]!); i < (n - 1) * 3; i++) { const p = this.pts[i]!; this.pts[i] = (was[i % 3]! + 2 * p + this.pts[i + 3]!) / 4; was[i % 3] = p; }
        this.roads.chain(this.pts, n, () => code, bend);
        return n;
      };
      for (const r of net.roads) { stamp(r.cells, Math.max(1, Math.min(127, Math.round(r.importance * 127))), 0.0012); yield; }
      const lanes: Float32Array[] = [];
      for (const l of net.lanes) { lanes.push(this.pts.slice(0, 3 * stamp(l.cells, 128 + Math.max(0, Math.min(127, Math.round(l.importance * 127))), 0.0006, 5))); yield; }
      this.lanes = lanes;
      this.roads.commit();
      this.roadCount = net.roads.length;
      this.laneCount = net.lanes.length;
    }
  }
}
