// Things in the sky that the simulation keeps but that were only ever read about: the other worlds of the star system
// as lights among the stars (E91, with the green of a neighbour that has caught life, E92, and the linked world, E98),
// the dark world that passes through (E93), the collectors round the star (E80), and the wreckage that closes the
// sky (E67). Nothing here changes the world: it is drawn from what the worker reports.
import { daylight } from '../lighting';
import { AdditiveBlending, DoubleSide, InstancedBufferAttribute, Mesh, MeshBasicNodeMaterial, PlaneGeometry, SphereGeometry, Vector3 } from 'three/webgpu';
import { atan, attribute, cameraPosition, cos, cross, dot, float, length, max, mix, mx_fractal_noise_float, normalize, normalLocal, positionGeometry, sin, smoothstep, sqrt, uniform, uv, vec3 } from 'three/tsl';
import { uSunDir, uTime } from '../common';
import { Copies } from './packed';
import { uLook } from './look';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** How far off the sky's bodies are hung: just beyond the moon, inside the far edge of what is drawn. */
export const SKY_AT = 8;
const MAX_BODIES = 5;

export interface SkyBody { au: number; period: number; phase: number; size: number; hue: number; life: number; kind: string }

/** By day, from inside the air, the sky outshines faint lights as it does the stars. */
function dayVeil(): N {
  const camR = length(cameraPosition);
  return float(1).sub(float(1).sub(smoothstep(1.035, 1.06, camR)).mul(daylight(cameraPosition.div(camR))));
}

function hueToRgb(h: number, s: number, l: number): [number, number, number] {
  const f = (n: number) => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}

/**
 * Where another world of the system stands in the sky: the angle between it and the star, seen from here.
 * Both go round the star in one plane; `year` moves them along.
 */
export function elongation(homeAu: number, body: { au: number; period: number; phase: number }, year: number): number {
  const mine = (year / Math.pow(Math.max(0.05, homeAu), 1.5)) * Math.PI * 2;
  const theirs = body.phase + (year / Math.max(1e-6, body.period)) * Math.PI * 2;
  const hx = Math.cos(mine) * homeAu, hy = Math.sin(mine) * homeAu;
  const bx = Math.cos(theirs) * body.au, by = Math.sin(theirs) * body.au;
  // from the direction of the star (which is at the middle) round to the direction of the body
  return Math.atan2(by - hy, bx - hx) - Math.atan2(-hy, -hx);
}

export class SkyWorks {
  readonly meshes: Mesh[] = [];
  private bodies: Copies;
  private bodyDir: InstancedBufferAttribute;
  private bodyLook: InstancedBufferAttribute;
  private list: SkyBody[] = [];
  private homeAu = 1;
  private linked = false;
  private rogue: Mesh;
  private rogueFrom = -1e9;
  private rogueFor = 0;
  private rogueA = new Vector3(1, 0, 0);
  private rogueB = new Vector3(0, 0, 1);
  private swarm: Mesh;
  private readonly uSwarm = uniform(0);
  private debris: Copies;
  private readonly uDebris = uniform(0);

  constructor(seed = 1) {
    // ---- the other worlds: steady lights, a fixed small size on the screen
    {
      const g = new PlaneGeometry(1, 1);
      this.bodyDir = new InstancedBufferAttribute(new Float32Array(MAX_BODIES * 3), 3);
      this.bodyLook = new InstancedBufferAttribute(new Float32Array(MAX_BODIES * 4), 4); // colour, size
      g.setAttribute('iDir', this.bodyDir);
      g.setAttribute('iLook', this.bodyLook);
      const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
      const d: N = attribute('iDir', 'vec3'), look: N = attribute('iLook', 'vec4');
      const centre: N = d.mul(SKY_AT);
      const toCam: N = cameraPosition.sub(centre);
      const right: N = normalize(cross(vec3(0, 1, 0), toCam).add(vec3(1e-4, 0, 0)));
      const upB: N = normalize(cross(toCam, right));
      material.positionNode = centre.add(right.mul(positionGeometry.x).add(upB.mul(positionGeometry.y)).mul(length(toCam).mul(look.w)));
      const r = length(uv().sub(0.5));
      // a small hard disc with a soft glow round it: a planet does not twinkle
      const disc = float(1).sub(smoothstep(0.07, 0.11, r)).mul(1.6).add(float(1).sub(smoothstep(0.0, 0.5, r)).pow(3).mul(0.5));
      material.colorNode = look.xyz.mul(disc).mul(dayVeil());
      this.bodies = new Copies(g, material, MAX_BODIES);
      this.bodies.count = 0;
      this.bodies.renderOrder = 3;
      this.meshes.push(this.bodies);
    }
    // ---- the dark world passing: a black disc with a thin lit edge, crossing the sky
    {
      const material = new MeshBasicNodeMaterial();
      const lit = max(dot(normalLocal, uSunDir), 0);
      // (lit by this star as it goes by, as the moon is: quite black it could not be seen against the night)
      // its air froze and fell as snow long ago, and lies between black ridges
      const rough: N = mx_fractal_noise_float((normalLocal as any).mul(3.4), 5, 2.2, 0.55);
      material.colorNode = vec3(0.02, 0.02, 0.032).add(mix(vec3(0.07, 0.065, 0.09), vec3(0.36, 0.35, 0.42), smoothstep(-0.12, 0.3, rough)).mul(vec3(uLook.star)).mul(lit.pow(0.8)).mul(0.75));
      this.rogue = new Mesh(new SphereGeometry(1, 32, 20), material);
      this.rogue.visible = false;
      this.rogue.frustumCulled = false;
      this.rogue.renderOrder = 2;
      this.meshes.push(this.rogue);
    }
    // ---- the collectors round the star: broken arcs of glitter beside it
    {
      const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
      const c: N = uv().sub(0.5).mul(2);
      const r = length(c), th: N = atan(c.y, c.x);
      let arcs: N = float(0);
      // three rings of them, each in pieces, turning slowly
      for (let k = 0; k < 3; k++) {
        const radius = 0.42 + k * 0.2;
        const band = float(1).sub(smoothstep(0.004, 0.028, r.sub(radius).abs()));
        const pieces = smoothstep(0.1, 0.5, sin(th.mul(3 + k * 2).add(uTime.mul(0.05 * (k % 2 ? -1 : 1))).add(k * 1.7)));
        const glitter = sin(th.mul(140 + k * 37).add(uTime.mul(2.2 + k))).mul(0.5).add(0.5).pow(4).mul(1.6).add(0.35);
        arcs = arcs.add(band.mul(pieces).mul(glitter));
      }
      // (bright enough to show against the day sky beside the star, where they are most often looked for)
      material.colorNode = vec3(uLook.star).mul(arcs).mul(this.uSwarm).mul(4);
      this.swarm = new Mesh(new PlaneGeometry(2.6, 2.6), material);
      this.swarm.visible = false;
      this.swarm.frustumCulled = false;
      this.swarm.renderOrder = 3;
      this.swarm.matrixAutoUpdate = false;
      this.meshes.push(this.swarm);
    }
    // ---- wreckage in low orbit: many faint tumbling specks in a band, thick when the sky has closed
    {
      const count = 260;
      let s = seed >>> 0 || 1;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      const g = new PlaneGeometry(1, 1);
      const a = new Float32Array(count * 4), b = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) {
        const inc = rnd() * rnd() * 1.1, node = rnd() * Math.PI * 2;
        a.set([Math.sin(inc) * Math.cos(node), Math.cos(inc), Math.sin(inc) * Math.sin(node), 1.045 + rnd() * 0.07], i * 4);
        b.set([rnd() * Math.PI * 2, 0.09 + rnd() * 0.08, rnd(), rnd()], i * 4);
      }
      g.setAttribute('iOrbit', new InstancedBufferAttribute(a, 4));
      g.setAttribute('iPhase', new InstancedBufferAttribute(b, 4));
      const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
      const o: N = attribute('iOrbit', 'vec4'), ph: N = attribute('iPhase', 'vec4');
      const n: N = o.xyz;
      const u: N = normalize(cross(n, vec3(0.3, 0.1, 0.9)));
      const v: N = cross(n, u);
      const ang = ph.x.add(uTime.mul(ph.y));
      const centre: N = u.mul(cos(ang)).add(v.mul(sin(ang))).mul(o.w);
      const toCam: N = cameraPosition.sub(centre);
      const right: N = normalize(cross(vec3(0, 1, 0), toCam));
      const upB: N = normalize(cross(toCam, right));
      const shown = smoothstep(ph.z.sub(0.02), ph.z.add(0.02), this.uDebris.mul(1.04));
      material.positionNode = centre.add(right.mul(positionGeometry.x).add(upB.mul(positionGeometry.y)).mul(length(toCam).mul(0.003)).mul(shown));
      const along = dot(centre, uSunDir);
      const off = sqrt(max(dot(centre, centre).sub(along.mul(along)), 0));
      const lit = max(smoothstep(0.98, 1.02, off), smoothstep(-0.05, 0.05, along));
      // each piece tumbles: it catches the light for a moment and is gone again
      const tumble = sin(uTime.mul(ph.w.mul(5).add(2)).add(ph.x.mul(13))).mul(0.5).add(0.5).pow(8).mul(3).add(0.5);
      const r = length(uv().sub(0.5));
      material.colorNode = vec3(0.8, 0.78, 0.72).mul(lit).mul(tumble).mul(float(1).sub(smoothstep(0.1, 0.5, r))).mul(shown).mul(dayVeil());
      this.debris = new Copies(g, material, count);
      this.debris.frustumCulled = false;
      this.debris.renderOrder = 6;
      this.debris.visible = false;
      this.meshes.push(this.debris);
    }
  }

  /** The star system as the worker reports it, and whether another world has been linked to this one. */
  setSystem(homeAu: number, bodies: SkyBody[], linked: boolean): void {
    this.homeAu = homeAu;
    this.list = bodies.slice(0, MAX_BODIES);
    this.linked = linked;
  }

  /** How much of the star's light the collectors catch (0 to about 0.04), how much wreckage is up (0..1) and whether the sky is closed. */
  setWorks(shade: number, debris: number, closed: boolean): void {
    this.uSwarm.value = Math.max(0, Math.min(1, shade / 0.04));
    this.swarm.visible = shade > 0.0005;
    const d = closed ? 1 : Math.max(0, Math.min(0.5, debris * 0.5));
    this.uDebris.value = d;
    this.debris.visible = d > 0.02;
  }

  /** The dark world passes across the sky the camera is looking at (its forward, right and up), for so many seconds. */
  showRogue(seconds: number, forward: Vector3, right: Vector3, up: Vector3, time: number): void {
    // across the part of the sky the camera is turned to, from one side to the other, a little above the middle
    // (from orbit that takes it behind the planet on the way)
    this.rogueA.copy(forward).addScaledVector(right, -1.25).addScaledVector(up, 0.5).normalize();
    this.rogueB.copy(forward).addScaledVector(right, 1.25).addScaledVector(up, 0.5).normalize();
    this.rogueFrom = time;
    this.rogueFor = seconds;
  }

  /** Where planet `n` of the list stands in the sky, and where the dark world is. */
  place(n: number): Vector3 { return new Vector3().fromBufferAttribute(this.bodyDir, n).multiplyScalar(SKY_AT); }
  get shown(): number { return this.bodies.count; }
  get darkWorld(): Mesh { return this.rogue; }

  /** Is the dark world in the sky just now? */
  get roguePassing(): boolean { return this.rogue.visible; }

  /** For checks: draw the collectors round this direction, not round the star (which a check can rarely get into the frame). */
  swarmAt: Vector3 | null = null;

  /** Each frame: where the other worlds stand for the year shown, the collectors beside the star, the dark world on its way across. */
  update(time: number, year: number, sun: Vector3): void {
    // the plane the worlds go round in: square to the planet's axis, near enough
    const s = SkyWorks.a.copy(sun);
    const flatLen = Math.hypot(s.x, s.z) || 1;
    const fx = s.x / flatLen, fz = s.z / flatLen;
    let n = 0;
    for (const b of this.list) {
      const e = elongation(this.homeAu, b, year);
      const ce = Math.cos(e), se = Math.sin(e);
      // (a little off the plane, so that they do not all lie on one line)
      const lift = Math.sin(b.phase * 3.1 + n) * 0.07;
      const dir = SkyWorks.b.set(fx * ce - fz * se, s.y * 0.6 + lift, fx * se + fz * ce).normalize();
      this.bodyDir.setXYZ(n, dir.x, dir.y, dir.z);
      const first = n === 0 && this.linked;
      // the colour of its own ground or cloud; greener once it has caught life; the linked world shows blue-white
      let [r, g, bl] = hueToRgb(b.hue, 0.45, 0.62);
      if (b.life > 0) { g = Math.min(1, g + 0.35 * Math.min(1, b.life)); r *= 0.85; }
      if (first) { r = 0.6; g = 0.8; bl = 1; }
      // a world inside this one's path is lit side-on at best; a giant far out is steady and bright
      const bright = (first ? 1.6 : 1) * (0.55 + 0.6 * Math.min(1, b.size)) / Math.sqrt(Math.max(0.4, Math.abs(b.au - this.homeAu) + 0.3));
      this.bodyLook.setXYZW(n, r * bright, g * bright, bl * bright, 0.011 + 0.006 * Math.min(1, b.size) + (first ? 0.004 : 0));
      n++;
    }
    this.bodies.count = n;
    this.bodyDir.needsUpdate = true; this.bodyLook.needsUpdate = true;
    // the collectors: a sheet facing the planet, at the star's place in the sky
    if (this.swarm.visible) {
      if (this.swarmAt) sun = this.swarmAt;
      const up = Math.abs(sun.y) > 0.95 ? SkyWorks.b.set(1, 0, 0) : SkyWorks.b.set(0, 1, 0);
      const x = SkyWorks.c.crossVectors(up, sun).normalize();
      const y = SkyWorks.d.crossVectors(sun, x).normalize();
      this.swarm.matrix.makeBasis(x, y, sun);
      this.swarm.matrix.setPosition(sun.x * SKY_AT, sun.y * SKY_AT, sun.z * SKY_AT);
      this.swarm.matrixWorldNeedsUpdate = true;
    }
    // the dark world: along its arc, largest at the middle of the passage
    const age = time - this.rogueFrom;
    const on = age >= 0 && age < this.rogueFor;
    this.rogue.visible = on;
    if (on) {
      const t = age / this.rogueFor;
      const dir = SkyWorks.b.copy(this.rogueA).lerp(this.rogueB, t).normalize();
      const size = 0.15 + 0.6 * Math.sin(Math.PI * t);
      this.rogue.position.set(dir.x * (SKY_AT - 1), dir.y * (SKY_AT - 1), dir.z * (SKY_AT - 1));
      this.rogue.scale.setScalar(size);
    }
  }

  private static a = new Vector3();
  private static b = new Vector3();
  private static c = new Vector3();
  private static d = new Vector3();
}
