// Air traffic over the towns of a late age: small craft in streams along lanes above the roofs, with a white light
// ahead and a red one behind at night. Nothing in the simulation flies them: where a town knows enough, they are there.
import { InstancedBufferAttribute, MeshBasicNodeMaterial, OctahedronGeometry, Vector3, type Texture } from 'three/webgpu';
import { attribute, cos, cross, dot, float, fract, mix, normalize, positionGeometry, sin, smoothstep, step, uniform, varying, vec3 } from 'three/tsl';
import type { SettlementInfo } from '../../shared/protocol';
import type { Grid } from '../../sim/world';
import { townRadius, uSunDir, uTime } from '../common';
import { settlementSize } from './nations';
import { Copies } from './packed';
import type { PlanetData } from './planetdata';
import { groundRadiusNode } from './terrain';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

const CAP = 900;
/** What a town has to know before anything flies over it. */
const FLIES = 1.0;

export class Traffic {
  readonly mesh: Copies;
  private iDir = new InstancedBufferAttribute(new Float32Array(CAP * 3), 3);
  private iLane = new InstancedBufferAttribute(new Float32Array(CAP * 4), 4); // heading, how far to the side, passes a second (signed), height
  private iTown = new InstancedBufferAttribute(new Float32Array(CAP * 2), 2); // half the length of the lane, seed
  private uSize = uniform(0.00025);
  private towns: SettlementInfo[] = [];
  private last = new Vector3(9, 9, 9);
  private dirty = true;

  constructor(private grid: Grid, data: PlanetData, erosionTex: Texture) {
    const g = new OctahedronGeometry(1).scale(2, 0.35, 0.75);
    g.setAttribute('iDir', this.iDir); g.setAttribute('iLane', this.iLane); g.setAttribute('iTown', this.iTown);
    const dir: N = attribute('iDir', 'vec3'), lane: N = attribute('iLane', 'vec4'), town: N = attribute('iTown', 'vec2');
    const east: N = normalize(vec3(dir.z.negate(), 0, dir.x)), north: N = cross(dir, east);
    const ahead: N = east.mul(cos(lane.x)).add(north.mul(sin(lane.x))), side: N = cross(dir, ahead);
    const t: N = fract(town.y.add(uTime.mul(lane.z))).mul(2).sub(1);
    const way: N = ahead.mul(step(0, lane.z).mul(2).sub(1));
    const at: N = normalize(dir.add(ahead.mul(t.mul(town.x))).add(side.mul(lane.y)));
    // (they come and go at the ends of the lane by growing and shrinking)
    const size: N = this.uSize.mul(float(1).sub(t.abs().pow(8)));
    const p: N = positionGeometry;
    const material = new MeshBasicNodeMaterial();
    material.positionNode = at.mul(groundRadiusNode(data, erosionTex, dir).add(lane.w)).add(way.mul(p.x).add(dir.mul(p.y)).add(side.mul(p.z)).mul(size));
    const night: N = varying(float(1).sub(smoothstep(-0.12, 0.22, dot(dir, uSunDir))));
    const front: N = varying(p.x), own: N = varying(fract(town.y.mul(37.7)));
    const body: N = mix(vec3(0.75, 0.78, 0.82), vec3(0.45, 0.5, 0.62), own).mul(float(1.05).sub(night));
    const lights: N = mix(vec3(2.6, 0.25, 0.15), vec3(2.2, 2.4, 2.8), step(0, front)).mul(step(1.2, front.abs()));
    material.colorNode = body.add(lights.mul(night.mul(0.9).add(0.12)));
    this.mesh = new Copies(g, material, CAP);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  setTowns(list: SettlementInfo[]): void { this.towns = list.filter((t) => t.ruined < 0 && t.tech >= FLIES); this.dirty = true; }

  private nextLaunch = 0;
  /** The town a ship goes up from just now, or -1: every half minute or so, from one of the greatest that can. */
  launch(time: number): number {
    if (time < this.nextLaunch) return -1;
    this.nextLaunch = time + 18 + Math.random() * 25;
    const ports = this.towns.filter((t) => t.tech >= 1.04).sort((a, b) => b.pop - a.pop).slice(0, 12);
    return ports.length ? ports[Math.floor(Math.random() * ports.length)]!.cell : -1;
  }

  update(focus: Vector3, dist: number): void {
    if (dist > 0.25 || !this.towns.length) { this.mesh.count = 0; this.dirty = true; return; }
    // (a craft is three metres long; a little larger from further off, or they cannot be seen)
    this.uSize.value = 0.00012 * Math.max(1, Math.min(2.5, dist / 0.014));
    if (!this.dirty && focus.distanceToSquared(this.last) < 0.0001) return;
    this.dirty = false;
    this.last.copy(focus);
    const pos = this.grid.pos;
    const near = this.towns.map((t) => ({ t, d: focus.x * pos[t.cell * 3]! + focus.y * pos[t.cell * 3 + 1]! + focus.z * pos[t.cell * 3 + 2]! })).filter((x) => x.d > 0.97).sort((a, b) => b.d - a.d).slice(0, 6);
    let n = 0;
    for (const { t } of near) {
      const size = settlementSize(t.pop), R = townRadius(size, t.tech), lanes = 3 + Math.floor(size * 7);
      for (let l = 0; l < lanes; l++) {
        const h = (k: number): number => { const v = Math.sin(t.id * 12.9898 + l * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
        const heading = Math.floor(h(1) * 6) * (Math.PI / 6) + (t.id % 7) * 0.3, craft = 6 + Math.floor(size * 16 * h(2));
        for (let c = 0; c < craft && n < CAP; c++, n++) {
          this.iDir.setXYZ(n, pos[t.cell * 3]!, pos[t.cell * 3 + 1]!, pos[t.cell * 3 + 2]!);
          this.iLane.setXYZW(n, heading, (h(3) - 0.5) * R * 1.4, (0.02 + 0.03 * h(4)) * (l % 2 ? 1 : -1), 0.0012 + 0.0035 * h(5));
          this.iTown.setXY(n, R * 1.5, (c + 0.6 * h(9 + c)) / craft);
        }
      }
    }
    this.mesh.count = n;
    this.iDir.needsUpdate = this.iLane.needsUpdate = this.iTown.needsUpdate = true;
  }
}
