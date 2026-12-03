// A moon coming apart, as it is drawn. The simulation decides what becomes of the pieces (src/sim/moons.ts); this plays
// it out in real seconds whatever the speed of the years, so that it can be watched: the moon shakes and its seams
// glow, it breaks with a flash, and the pieces then go the way the sim says. Into a ring, spreading along the old path
// and wrapping round the world while the ring fades in; into a cloud that drifts and rains some of its pieces onto the
// planet; or outward, thrown clear and lost.
import { BufferAttribute, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, Quaternion, Vector3, type Mesh, type Scene } from 'three';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { attribute, dot, float, max, mix, normalize, normalWorld, uniform, vec3 } from 'three/tsl';
import { RNG } from '../../sim/rng';
import { uSunDir } from '../common';
import { uLook } from './look';

export type BreakOutcome = 'ring' | 'ringmoon' | 'rubble' | 'scatter';

const N = 72;
/** Seconds the moon shakes before it gives way; and how long each kind of breakup is shown. */
const SHAKE = 1.6;
const LENGTH: Record<BreakOutcome, number> = { ring: 22, ringmoon: 22, rubble: 34, scatter: 12 };

interface Piece { size: number; spin: Vector3; off: Vector3; ringR: number; phase: number; falls: boolean; fallAt: number; out: Vector3; speed: number }

export class MoonBreak {
  readonly mesh: InstancedMesh;
  private readonly glow = uniform(0);
  private pieces: Piece[] = [];
  private t = -1;
  private outcome: BreakOutcome = 'ring';
  private moon: Mesh | null = null;
  private home = new Vector3();
  private homeR = 5.5;
  private homeAngle = 0;
  private homeTilt = 0;
  private moonSize = 1;
  private spin0 = Number.NaN;
  /** Set when the moon gives way: the scene flashes for it. */
  onBreak: (() => void) | null = null;
  /** Called once for each piece that reaches the planet. */
  onFall: ((dir: Vector3) => void) | null = null;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3();

  constructor(scene: Scene) {
    const geo = new IcosahedronGeometry(1, 0);
    // (each piece is shaded a little differently, like the different rock of a moon's crust and core)
    const shade = new Float32Array(geo.attributes.position!.count * 3);
    for (let i = 0; i < shade.length; i++) shade[i] = 0.42 + ((i * 7919) % 13) / 60;
    geo.setAttribute('color', new BufferAttribute(shade, 3));
    const mat = new MeshBasicNodeMaterial();
    const ndl = max(dot(normalize(normalWorld), uSunDir), 0);
    const rock = attribute('color', 'vec3').mul(vec3(uLook.moon)).mul(vec3(uLook.star)).mul(ndl.mul(1.4).add(0.03));
    // newly broken faces glow red-orange, and cool
    mat.colorNode = mix(rock, vec3(1.0, 0.45, 0.12).mul(1.6), this.glow.mul(float(0.85)));
    this.mesh = new InstancedMesh(geo, mat, N);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
  }

  get running(): boolean { return this.t >= 0; }
  get makesRing(): boolean { return this.outcome === 'ring' || this.outcome === 'ringmoon'; }
  /** Whether the broken moon itself is still to be drawn (it shakes before it gives way). */
  get holdsMoon(): boolean { return this.t >= 0 && this.t < SHAKE; }

  /** Begin: `moon` is the mesh of the moon that breaks, where it is now; `angle` and `tilt` describe its path. */
  start(outcome: BreakOutcome, moon: Mesh, angle: number, tilt: number, seed: number): void {
    this.outcome = outcome;
    this.moon = moon;
    this.t = 0;
    this.spin0 = Number.NaN;
    this.home.copy(moon.position);
    this.homeR = moon.position.length();
    this.homeAngle = angle;
    this.homeTilt = tilt;
    this.moonSize = moon.scale.x;
    const r = new RNG(seed >>> 0);
    this.pieces = [];
    for (let k = 0; k < N; k++) {
      const [x, y, z] = r.unitVector();
      this.pieces.push({
        size: (k < 6 ? r.range(0.05, 0.085) : r.range(0.012, 0.045)) * this.moonSize,
        spin: new Vector3(r.range(-2, 2), r.range(-2, 2), r.range(-2, 2)),
        off: new Vector3(x, y, z).multiplyScalar(r.range(0.04, 0.16) * this.moonSize),
        ringR: r.range(1.5, 2.2), phase: k / N + r.range(-0.4, 0.4) / N,
        falls: outcome === 'scatter' ? r.chance(0.08) : outcome === 'rubble' ? r.chance(0.28) : r.chance(0.1),
        fallAt: r.range(3, 14),
        out: new Vector3(x, y * 0.6, z), speed: r.range(0.25, 1),
      });
    }
  }

  stop(): void { this.t = -1; this.mesh.visible = false; if (this.moon) this.moon.position.copy(this.home); this.moon = null; }

  /** Advance by dt real seconds; `spin` is the far moon's angle on its path. Returns how far a ring has drawn in (0..1), for the ring to be shown by. */
  frame(dt: number, spin: number): number {
    if (this.t < 0) return 0;
    const was = this.t;
    if (Number.isNaN(this.spin0)) this.spin0 = spin;
    // (how far round its path the moon would have gone since it broke; the pieces keep going round with it)
    spin -= this.spin0;
    this.t += dt;
    const t = this.t;
    // the shaking: small at first, then violent
    if (t < SHAKE && this.moon) {
      const a = Math.pow(t / SHAKE, 2) * 0.03 * this.moonSize;
      this.moon.position.set(this.home.x + Math.sin(t * 91) * a, this.home.y + Math.sin(t * 77 + 1) * a, this.home.z + Math.cos(t * 83) * a);
      this.moon.visible = true;
      this.glow.value = Math.max(0, t / SHAKE - 0.4);
      this.mesh.visible = false;
      return 0;
    }
    if (was < SHAKE) { if (this.moon) { this.moon.position.copy(this.home); this.moon.visible = false; } this.onBreak?.(); }
    const after = t - SHAKE, len = LENGTH[this.outcome];
    if (after > len) { this.stop(); return 1; }
    this.glow.value = Math.max(0, 1 - after / 6);
    this.mesh.visible = true;
    const fade = Math.min(1, (len - after) / 4);
    const o = this.outcome;
    const ringIn = o === 'ring' || o === 'ringmoon' ? smooth(Math.min(1, after / (len * 0.75))) : 0;
    for (let k = 0; k < N; k++) {
      const pc = this.pieces[k]!;
      let scale = pc.size;
      if (o === 'ring' || o === 'ringmoon') {
        // each piece slides inward along a widening spiral, and the band they make wraps round the world
        const u = smooth(Math.min(1, after / (len * 0.7)));
        const rad = this.homeR + (pc.ringR - this.homeR) * u;
        const ang = this.homeAngle + (pc.phase - 0.5) * Math.PI * 2 * Math.pow(u, 1.4) + spin * (0.25 + 1.5 * u);
        const tilt = this.homeTilt * (1 - u);
        this.p.set(Math.cos(ang) * rad, Math.sin(tilt) * Math.sin(ang) * rad, Math.sin(ang) * rad);
        this.p.addScaledVector(pc.off, Math.max(0, 1 - u * 1.5) + after * 0.02);
        // (they dwindle into the ring's own glitter)
        scale *= (1 - u * 0.75) * fade;
      } else if (o === 'rubble') {
        // a long cloud along the old path, drifting apart; some pieces fall in
        const u = Math.min(1, after / 20);
        const ang = this.homeAngle + spin * 0.5 + (pc.phase - 0.5) * 1.4 * u;
        const rad = this.homeR + (pc.off.x / Math.max(1e-3, this.moonSize)) * 2.2 * u;
        this.p.set(Math.cos(ang) * rad, Math.sin(this.homeTilt) * Math.sin(ang) * rad, Math.sin(ang) * rad).addScaledVector(pc.off, 1 + after * 0.15);
        if (pc.falls && after > pc.fallAt) {
          const f = Math.min(1, (after - pc.fallAt) / 2.5);
          this.p.lerp(this.s.copy(this.p).setLength(1.0), f * f);
          if (f >= 1) { scale = 0; if (pc.fallAt > -1) { this.onFall?.(this.s.copy(this.p).normalize()); pc.fallAt = -1e9; } }
        }
        scale *= fade;
      } else {
        // thrown clear
        this.p.copy(this.home).addScaledVector(pc.out, after * pc.speed * 0.9).addScaledVector(pc.off, 1);
        scale *= Math.max(0, 1 - after / LENGTH.scatter);
      }
      this.q.setFromAxisAngle(this.s.copy(pc.spin).normalize(), t * pc.spin.length());
      this.m.compose(this.p, this.q, this.s.setScalar(Math.max(0, scale)));
      this.mesh.setMatrixAt(k, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    return ringIn;
  }
}

function smooth(x: number): number { return x * x * (3 - 2 * x); }
