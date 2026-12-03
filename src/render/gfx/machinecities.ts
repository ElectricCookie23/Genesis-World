// Machine cities (system E76): the places the built minds raise for themselves, where nothing grows and no one lives.
// Low, windowless, without streets, ringed with collectors; their lights are not laid out for eyes.
import { BoxGeometry, BufferAttribute, CylinderGeometry, InstancedBufferAttribute, MeshBasicNodeMaterial, Vector3, type BufferGeometry, type Texture } from 'three/webgpu';
import { abs, attribute, cross, dot, float, floor, fract, max, mix, normalLocal, normalize, positionGeometry, sin, smoothstep, step, uniform, varying, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Grid } from '../../sim/world';
import type { CellSnapshot } from '../../shared/protocol';
import { townBoost, uSunDir, uTime } from '../common';
import { uLook } from './look';
import { Copies } from './packed';
import type { PlanetData } from './planetdata';
import { groundRadiusNode } from './terrain';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
/** Most there can be, how far apart they stand (radians), and how far from any town. */
const MOST = 24, APART = 0.16, AWAY = 0.07;

const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/**
 * Where they stand: bare land, desert or ice, away from towns and from each other. Those already standing (`have`) keep
 * their places, and the next are added after them.
 */
export function machineSites(grid: Grid, cells: Pick<CellSnapshot, 'vegetation' | 'elevation' | 'seaLevel'>, towns: number[], count: number, have: number[] = []): number[] {
  const { pos, neighbors, ncount } = grid, sites = have.slice(0, count);
  const near = (a: number, b: number, angle: number): boolean => pos[a * 3]! * pos[b * 3]! + pos[a * 3 + 1]! * pos[b * 3 + 1]! + pos[a * 3 + 2]! * pos[b * 3 + 2]! > Math.cos(angle);
  if (sites.length >= count) return sites;
  const bare: number[] = [];
  for (let i = 0; i < grid.count; i++) {
    if (cells.elevation[i]! <= cells.seaLevel + 0.08 || cells.vegetation[i]! >= 0.08) continue;
    // (not on a shore, nor on the side of a mountain)
    let good = true;
    for (let k = 0; k < ncount[i]! && good; k++) { const e = cells.elevation[neighbors[i * 6 + k]!]!; good = e > cells.seaLevel && Math.abs(e - cells.elevation[i]!) < 1.2; }
    if (good) bare.push(i);
  }
  bare.sort((a, b) => hash(a) - hash(b));
  for (const c of bare) {
    if (sites.length >= count) break;
    if (sites.some((s) => near(s, c, APART)) || towns.some((t) => near(t, c, AWAY))) continue;
    sites.push(c);
  }
  return sites;
}

/** One city, about one unit from its middle to its edge: blocks on a six-sided plan, and collectors standing round it. */
function buildCity(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const add = (g: BufferGeometry, part: number): void => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); q.setAttribute('part', new BufferAttribute(new Float32Array(q.attributes.position!.count).fill(part), 1)); parts.push(q); };
  const GAP = 0.135;
  for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
    const x = GAP * 1.5 * a, z = GAP * Math.sqrt(3) * (b + a / 2), r = Math.hypot(x, z);
    if (r > 0.74) continue;
    const own = hash(a * 31 + b * 7 + 3);
    if (own < 0.16 && r > 0.2) continue;
    // (lowest at the rim, highest a little off the middle; nothing tall)
    const tall = (0.05 + 0.2 * own * own) * (1.15 - r) + (r < 0.08 ? 0.16 : 0);
    add(new CylinderGeometry(GAP * 0.86, GAP * 0.94, tall + 0.1, 6).rotateY(Math.PI / 6).translate(x, tall / 2 - 0.05, z), 0);
  }
  for (let k = 0; k < 30; k++) { const a = (k / 30) * Math.PI * 2; add(new BoxGeometry(0.012, 0.13, 0.15).rotateZ(0.5).rotateY(-a).translate(Math.cos(a) * 0.94, 0.06, Math.sin(a) * 0.94), 1); }
  return mergeGeometries(parts)!;
}

export class MachineCities {
  readonly mesh: Copies;
  private readonly iDir = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
  private readonly uSize = uniform(0.004);
  private sites: number[] = [];

  constructor(private grid: Grid, data: PlanetData, erosionTex: Texture) {
    const g = buildCity();
    g.setAttribute('iDir', this.iDir);
    const dir: N = attribute('iDir', 'vec3'), p: N = positionGeometry, part: N = attribute('part', 'float');
    const east: N = normalize(cross(vec3(0, 1, 0.001), dir)), north: N = cross(east, dir);
    // every block finds the ground under itself
    const at: N = normalize(dir.add(east.mul(p.x).add(north.mul(p.z)).mul(this.uSize)));
    const material = new MeshBasicNodeMaterial();
    material.positionNode = at.mul(groundRadiusNode(data, erosionTex, at).add(p.y.mul(this.uSize)));
    const n: N = normalLocal, nW: N = varying(normalize(east.mul(n.x).add(dir.mul(n.y)).add(north.mul(n.z))));
    const vP: N = varying(p), vPart: N = varying(part), vDir: N = varying(dir);
    const sunUp: N = dot(vDir, uSunDir), day: N = smoothstep(-0.12, 0.22, sunUp);
    const lit: N = vec3(uLook.star).mul(max(dot(nW, uSunDir), 0).mul(0.8).add(0.22)).mul(day.mul(0.97).add(0.03));
    // dark metal, and collectors that shine a little
    const body: N = mix(vec3(0.09, 0.09, 0.11), vec3(0.16, 0.2, 0.32), vPart).mul(lit).mul(1.6);
    // thin lines of light that run outward along the blocks, each sixth of the city to a beat of its own
    const r: N = (vec2 as any)(vP.x, vP.z).length(), wedge: N = floor(sin(vP.x.mul(9).add(vP.z.mul(5))).mul(3));
    const run: N = step(0.9, fract(r.mul(7).sub(uTime.mul(0.22)).add(wedge.mul(0.37)))).mul(step(0.35, abs(nW.dot(vDir))));
    const seam: N = step(0.94, fract(vP.y.mul(26))).mul(step(abs(nW.dot(vDir)), 0.5)).mul(step(0.55, fract(wedge.mul(0.71).add(floor(uTime.mul(0.5)).mul(0.13)))));
    material.colorNode = body.add(vec3(0.5, 1.5, 2.1).mul(max(run, seam)).mul(float(1).sub(vPart)).mul(float(1.15).sub(day)));
    this.mesh = new Copies(g, material, MOST);
    this.mesh.count = 0;
  }

  /** How many there are by now. */
  set(count: number, cells: CellSnapshot | undefined, towns: number[]): void {
    const want = Math.min(MOST, count);
    if (!cells || want === this.sites.length) return;
    this.sites = machineSites(this.grid, cells, towns, want, this.sites);
    this.sites.forEach((c, i) => this.iDir.setXYZ(i, this.grid.pos[c * 3]!, this.grid.pos[c * 3 + 1]!, this.grid.pos[c * 3 + 2]!));
    this.iDir.needsUpdate = true;
  }

  /** Where the nth stands, as a direction (for a look at it). */
  place(i: number): Vector3 | null { const c = this.sites[i]; return c === undefined ? null : new Vector3(this.grid.pos[c * 3]!, this.grid.pos[c * 3 + 1]!, this.grid.pos[c * 3 + 2]!); }

  update(dist: number): void {
    this.uSize.value = 0.0034 * townBoost(dist);
    this.mesh.count = dist < 2.2 ? this.sites.length : 0;
  }
}
