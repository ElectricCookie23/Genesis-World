// A ship from another world over a town (`sim/future.ts`, visits). It comes down out of the sky, hangs over the roofs
// for a while with its small craft about it, and goes. It is shown for so many seconds of the visitor's own time, as
// comets are: at the pace of history the visit itself is over in a blink.
import { AdditiveBlending, ConeGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshBasicNodeMaterial, OctahedronGeometry, TorusGeometry, Vector2, Vector3 } from 'three/webgpu';
import { abs, dot, float, fract, max, normalWorld, positionLocal, sin, smoothstep, step, uniform, uv, vec3 } from 'three/tsl';
import { uSunDir, uTime } from '../common';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

export type VisitKind = 'watchers' | 'traders' | 'raiders' | 'settlers';
/** The light each kind carries, and the outline of its hull (radius, height), from the belly up. */
const LOOK: Record<VisitKind, { light: [number, number, number]; hull: [number, number][]; rings: number }> = {
  watchers: { light: [0.3, 1.3, 1.7], hull: [[0, -0.16], [0.5, -0.14], [1, 0], [0.55, 0.1], [0.4, 0.3], [0, 0.36]], rings: 1 },
  traders: { light: [1.9, 1.15, 0.35], hull: [[0, -0.5], [0.35, -0.42], [0.8, -0.1], [0.8, 0.2], [0.35, 0.5], [0.12, 0.9], [0, 0.95]], rings: 3 },
  raiders: { light: [2.4, 0.25, 0.12], hull: [[0, -0.7], [0.16, -0.3], [0.9, 0.02], [1.05, 0.12], [0.3, 0.2], [0.1, 0.5], [0, 0.5]], rings: 2 },
  settlers: { light: [0.5, 1.7, 0.6], hull: [[0, -0.35], [0.6, -0.3], [0.95, 0], [0.9, 0.4], [0.6, 0.75], [0, 0.85]], rings: 2 },
};

export class Visitors {
  readonly group = new Group();
  private uLight = uniform(new Vector3(1, 1, 1));
  private hull?: Mesh;
  private rings: Mesh[] = [];
  private beam: Mesh;
  private small: Mesh[] = [];
  private metal = new MeshBasicNodeMaterial({ side: DoubleSide });
  private glow = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
  private up = new Vector3(0, 1, 0);
  private from = -1e9;
  private lasts = 0;
  private ground = 1;

  constructor() {
    const L: N = vec3(this.uLight as any);
    // a dark hull with rows of lit ports that run round it
    const ports = step(0.72, fract(uv().x.mul(60).add(uTime.mul(0.15)))).mul(step(0.55, fract((positionLocal as any).y.mul(9))));
    this.metal.colorNode = vec3(0.17, 0.18, 0.22).mul(max(dot(normalWorld, uSunDir), 0).mul(1.5).add(0.22)).add(L.mul(ports).mul(0.8));
    this.glow.colorNode = L.mul(sin(uTime.mul(2.1)).mul(0.2).add(0.8));
    const beamMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
    beamMat.colorNode = L.mul(smoothstep(0, 0.9, uv().y).mul(0.16).add(0.03)).mul(float(0.75).add(abs(sin(uTime.mul(3).add(uv().y.mul(14)))).mul(0.25)));
    this.beam = new Mesh(new ConeGeometry(0.7, 1, 28, 1, true).translate(0, -0.5, 0), beamMat);
    const craft = new OctahedronGeometry(0.06).scale(1.8, 0.5, 1);
    for (let i = 0; i < 14; i++) this.small.push(new Mesh(craft, this.glow));
    this.group.add(this.beam, ...this.small);
    this.group.traverse((o) => { o.frustumCulled = false; });
    this.group.visible = false;
  }

  /** Bring a ship to this place (a unit vector) for so many seconds. */
  show(kind: VisitKind, dir: Vector3, ground: number, seconds: number, time: number): void {
    const look = LOOK[kind] ?? LOOK.watchers;
    for (const m of [this.hull, ...this.rings]) if (m) { this.group.remove(m); m.geometry.dispose(); }
    this.hull = new Mesh(new LatheGeometry(look.hull.map(([r, y]) => new Vector2(r, y)), 40), this.metal);
    this.rings = Array.from({ length: look.rings }, (_, i) => new Mesh(new TorusGeometry(1.12 + i * 0.2, 0.018, 6, 72).rotateX(Math.PI / 2), this.glow));
    for (const m of [this.hull, ...this.rings]) { m.frustumCulled = false; this.group.add(m); }
    (this.uLight.value as Vector3).set(...look.light);
    this.up.copy(dir); this.ground = ground; this.from = time; this.lasts = seconds;
  }

  update(time: number, dist: number): void {
    const t = time - this.from, on = t >= 0 && t < this.lasts;
    this.group.visible = on;
    if (!on) return;
    // down out of the sky in six seconds, and away in four
    const ease = (x: number): number => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
    const here = ease(t / 6) * ease((this.lasts - t) / 4);
    // a hundred metres across; larger from far off, so that it is seen from orbit
    const size = 0.0065 * (1 + Math.min(7, dist * 5)), above = size * 0.9 + 0.006, high = above + (1 - here) * 1.2;
    this.group.position.copy(this.up).multiplyScalar(this.ground + high + Math.sin(time * 0.7) * size * 0.04);
    this.group.quaternion.setFromUnitVectors(UP, this.up);
    this.group.scale.setScalar(size);
    if (this.hull) this.hull.rotation.y = time * 0.12;
    this.rings.forEach((r, i) => { r.rotation.set(Math.sin(time * 0.4 + i * 2) * 0.16, time * (i % 2 ? -0.3 : 0.2), Math.cos(time * 0.33 + i) * 0.16); });
    this.beam.visible = here > 0.98;
    this.beam.scale.set(1, above / size, 1);
    this.small.forEach((m, i) => { const a = time * (0.25 + (i % 5) * 0.07) * (i % 2 ? 1 : -1) + i * 1.9, r = 1.5 + (i % 4) * 0.35; m.position.set(Math.cos(a) * r, Math.sin(time * 0.6 + i) * 0.35 - 0.5, Math.sin(a) * r); m.rotation.y = -a; });
  }
}
const UP = new Vector3(0, 1, 0);
