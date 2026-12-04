// What the far ages put in the sky (`sim/future.ts`, `farther`): moons that were built, fleets and their battles, a war
// moon and the world it breaks, a gate between stars, and worlds that came here from elsewhere. Nothing is made until a
// world has it, so an early world pays nothing.
import {
  AdditiveBlending, BufferAttribute, CircleGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4,
  Mesh, MeshBasicNodeMaterial, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3, type BufferGeometry,
} from 'three/webgpu';
import { abs, attribute, cameraPosition, cos, cross, dot, float, floor, fract, length, max, mix, mx_fractal_noise_float, normalGeometry, normalLocal, normalWorld, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, step, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { FarWorks } from '../../sim/future';
import { RNG } from '../../sim/rng';
import { uSunDir, uTime } from '../common';
import { Copies } from './packed';
import { uLook } from './look';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

export interface FarWorld { hue: number; size: number }
const hash = (c: N): N => fract(sin(dot(c, vec2(127.1, 311.7))).mul(43758.5453));
const star = (): N => vec3(uLook.star as any);
const own = (key: string): N => uniform(0).onObjectUpdate(({ object }: N) => object.userData[key] ?? 0);
/** Made moons: how far out, how large, how fast round and how far tilted. */
const MOONS = [[2.35, 0.1, 0.021, 0.35], [3.0, 0.075, 0.034, -0.6], [4.2, 0.16, 0.013, 0.85]] as const;
const WAR_AT = 3.5, WAR_SIZE = 0.2;
export const WORLDS_AT = 7;
const glowing = (): MeshBasicNodeMaterial => new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });

/** A hull like a seed pod with ribs, pointing along +x, one unit long. `part` is 1 on its engine. */
function hull(): BufferGeometry {
  const body = new LatheGeometry([[0, -0.5], [0.07, -0.46], [0.1, -0.3], [0.075, 0], [0.11, 0.18], [0.05, 0.42], [0, 0.5]].map(([r, y]) => new Vector2(r, y)), 9).rotateZ(-Math.PI / 2);
  const ribs = [-0.28, -0.1, 0.12].map((x, i) => new TorusGeometry(0.17 - i * 0.03, 0.012, 4, 14).rotateY(Math.PI / 2).translate(x, 0, 0));
  const engine = new CircleGeometry(0.085, 9).rotateY(-Math.PI / 2).translate(-0.505, 0, 0);
  return mergeGeometries([body, ...ribs, engine].map((g, i) => { const q = g.toNonIndexed(); q.setAttribute('part', new BufferAttribute(new Float32Array(q.attributes.position!.count).fill(i === 4 ? 1 : 0), 1)); return q; }))!;
}

export class FarSky {
  readonly group = new Group();
  readonly moons: Mesh[] = [];
  fleet?: Copies;
  war?: Group;
  private core?: Mesh;
  private slices: Mesh[] = [];
  private uCore = uniform(0);
  gate?: Group;
  readonly worlds: Mesh[] = [];
  private planet?: Mesh;
  private doomed?: Mesh;
  private beam?: Mesh;
  private flash?: Mesh;
  private rubble?: InstancedMesh;
  private uHot = uniform(0);
  battle?: Group;
  private uBattle = uniform(0);
  private battleFrom = -1e9;
  private battleFor = 0;
  private breakFrom = -1e9;
  readonly ruinAt = new Vector3(0.6, 0.35, -0.7).normalize();
  private aimFrom = new Vector3();
  private state: FarWorks['warMoon'] = '';
  private told = false;
  private m = new Matrix4();
  private q = new Quaternion();
  private a = new Vector3();
  private b = new Vector3();

  private add<T extends Mesh | Group>(o: T): T { o.traverse((x) => { x.frustumCulled = false; }); this.group.add(o); return o; }

  /** What this world has in its sky now. */
  set(far: FarWorks, worlds: FarWorld[], broken: boolean): void {
    while (this.moons.length < Math.ceil(far.moons)) this.moons.push(this.add(this.makeMoon(this.moons.length)));
    this.moons.forEach((m, i) => { m.visible = far.moons > i; m.userData.done = Math.min(1, far.moons - i); });
    if (far.fleets && !this.fleet) this.fleet = this.add(this.makeFleet());
    if (this.fleet) this.fleet.visible = far.fleets;
    if (far.warMoon && !this.war) this.makeWar();
    if (this.war) this.war.visible = !!far.warMoon;
    this.state = far.warMoon;
    if (far.gate && !this.gate) this.gate = this.add(this.makeGate());
    if (this.gate) this.gate.visible = far.gate;
    while (this.worlds.length < worlds.length) { const w = this.add(this.makeWorld(this.worlds.length)); w.userData.grown = this.told ? 0 : 1; this.worlds.push(w); }
    this.worlds.forEach((w, i) => { w.visible = i < worlds.length; if (worlds[i]) { w.userData.hue = worlds[i]!.hue; w.userData.size = 0.2 + 0.28 * worlds[i]!.size; } });
    if (broken && !this.rubble) this.makeRuin();
    if (this.rubble) this.rubble.visible = broken;
    this.told = true;
  }

  // ------------------------------------------------------------------ what each thing is made of

  /** Plates, the seams between them, and the lights of those who live there. */
  private plates(across: number): { metal: N; seam: N; cell: N } {
    // (plates of three sizes, in blocks of four by four, some blocks darker than others: all alike, it was a mirror ball)
    const c: N = (vec2 as any)(uv().x.mul(across), uv().y.mul(across / 2)), block: N = floor(c.div(4)), b: N = hash(block);
    const size: N = step(0.35, b).add(step(0.72, b).mul(2)).add(1), cell: N = floor(c.div(size)).add(block.mul(17)), f: N = fract(c.div(size)).mul(size);
    const seam: N = max(step(f.x, 0.09), step(f.y, 0.09));
    return { metal: vec3(0.5, 0.5, 0.54).mul(hash(cell).mul(0.3).add(0.45)).mul(hash(block.add(5)).mul(0.6).add(0.75)).mul(float(1).sub(seam.mul(0.55))), seam, cell };
  }

  private lit(n: N = normalWorld): N { return star().mul(max(dot(n, uSunDir), 0).mul(1.25)).add(0.018); }

  private makeMoon(i: number): Mesh {
    const material = new MeshBasicNodeMaterial({ side: DoubleSide, alphaTest: 0.5 });
    const { metal, seam, cell } = this.plates(96), done = own('done'), seed = own('seed');
    // an unfinished moon is its frame, with plates on it here and there
    material.opacityNode = max(seam, step(hash(cell.add(seed)), done.mul(1.02)));
    const night: N = float(1).sub(smoothstep(-0.08, 0.16, dot(normalWorld, uSunDir)));
    const streets: N = floor((vec2 as any)(uv().x.mul(330), uv().y.mul(165))), town: N = smoothstep(0.5, 0.75, hash(floor(uv().mul((vec2 as any)(14, 8))).add(seed)));
    const lamps: N = step(0.72, hash(streets)).mul(town.mul(0.9).add(0.08));
    // a deep street right round it, always lit
    const belt: N = smoothstep(0.05, 0.035, abs(normalLocal.y.sub(0.12)));
    material.colorNode = metal.mul(this.lit()).mul(float(1).sub(belt.mul(0.6))).add(vec3(1.5, 1.1, 0.6).mul(lamps).mul(night)).add(vec3(0.25, 1.1, 1.2).mul(belt).mul(0.8).mul(step(0.35, fract(uv().x.mul(90)))));
    const mesh = new Mesh(new SphereGeometry(MOONS[i]![1], 48, 28), material);
    mesh.userData.seed = i * 7.3;
    return mesh;
  }

  private makeFleet(): Copies {
    const g = hull(), squads = 7, each = 9, r = new RNG(5), a = new Float32Array(squads * each * 4), b = new Float32Array(squads * each * 4);
    for (let s = 0; s < squads; s++) {
      const [x, y, z] = r.unitVector(), at = r.range(0, 6.28), out = r.range(1.24, 1.75), pace = r.range(0.018, 0.035);
      for (let k = 0; k < each; k++) {
        const row = Math.ceil(k / 2), side = k % 2 ? 1 : -1;
        a.set([x, y, z, out + r.range(-0.008, 0.008)], (s * each + k) * 4);
        // (one great ship at the head of each squadron, the others in two lines behind it)
        b.set([at - row * 0.04, pace, k ? r.range(0.02, 0.036) : 0.12, side * row * 0.028], (s * each + k) * 4);
      }
    }
    g.setAttribute('iOrbit', new InstancedBufferAttribute(a, 4)); g.setAttribute('iPhase', new InstancedBufferAttribute(b, 4));
    const o: N = attribute('iOrbit', 'vec4'), ph: N = attribute('iPhase', 'vec4'), n: N = o.xyz, part: N = varying(attribute('part', 'float'));
    const u: N = normalize(cross(n, vec3(0.3, 0.1, 0.9))), v: N = cross(n, u), t: N = ph.x.add(uTime.mul(ph.y));
    const up: N = u.mul(cos(t)).add(v.mul(sin(t))), fwd: N = v.mul(cos(t)).sub(u.mul(sin(t)));
    const turn = (p: N): N => fwd.mul(p.x).add(up.mul(p.y)).add(n.mul(p.z));
    const material = new MeshBasicNodeMaterial({ side: DoubleSide });
    material.positionNode = up.mul(o.w).add(n.mul(ph.w)).add(turn(positionGeometry).mul(ph.z));
    const nW: N = varying(normalize(turn(normalGeometry))), x: N = varying(positionGeometry.x), y: N = varying(positionGeometry.y);
    const ports: N = step(0.6, fract(x.mul(46))).mul(step(0.6, fract(y.mul(60)))).mul(step(part, 0.5));
    material.colorNode = vec3(0.46, 0.47, 0.52).mul(this.lit(nW)).add(vec3(1.2, 1.0, 0.6).mul(ports).mul(0.35)).mul(float(1).sub(part)).add(vec3(0.6, 1.6, 2.6).mul(part));
    return new Copies(g, material, squads * each);
  }

  private makeWar(): void {
    const g = (this.war = new Group());
    const metal = new MeshBasicNodeMaterial({ side: DoubleSide });
    const { metal: plate, cell } = this.plates(60);
    const edge: N = smoothstep(0.96, 1, abs(uv().y.mul(2).sub(1)));
    metal.colorNode = plate.mul(0.55).mul(this.lit()).add(vec3(2.4, 0.5, 0.9).mul(this.uCore).mul(edge)).add(vec3(1.2, 0.35, 0.3).mul(step(0.94, hash(cell))).mul(0.5));
    // five slices of a ball, each closed above and below, held apart round a light
    for (let i = 0; i < 5; i++) {
      const t0 = (i / 5) * Math.PI, t1 = ((i + 1) / 5) * Math.PI;
      const cap = (t: number): BufferGeometry => new CircleGeometry(Math.max(0.001, Math.sin(t)), 40).rotateX(-Math.PI / 2).translate(0, Math.cos(t), 0);
      const s = new Mesh(mergeGeometries([new SphereGeometry(1, 40, 6, 0, Math.PI * 2, t0, t1 - t0), cap(t0), cap(t1)])!, metal);
      this.slices.push(s); g.add(s);
    }
    for (let k = 0; k < 3; k++) g.add(new Mesh(new CylinderGeometry(0.012, 0.07, 0.9, 5).rotateZ(0.42).translate(0.5, 1.7, 0).rotateY((k / 3) * Math.PI * 2), metal));
    const light = glowing();
    light.colorNode = vec3(2.6, 0.7, 1.3).mul(this.uCore).mul(sin(uTime.mul(3)).mul(0.15).add(0.85));
    this.core = new Mesh(new CylinderGeometry(0.2, 0.2, 2.3, 20, 1, true), light);
    g.add(this.core);
    g.scale.setScalar(WAR_SIZE);
    this.add(g);
  }

  private makeGate(): Group {
    const g = new Group(), frame = new MeshBasicNodeMaterial(), film = glowing();
    frame.colorNode = vec3(0.5, 0.5, 0.56).mul(this.lit()).add(vec3(0.4, 1.4, 1.8).mul(step(0.8, fract(uv().x.mul(36).sub(uTime.mul(0.4))))));
    const r: N = length(uv().sub(0.5)).mul(2);
    film.colorNode = vec3(0.25, 0.7, 1.2).mul(sin(r.mul(26).sub(uTime.mul(2.4))).mul(0.5).add(0.5).pow(3).mul(0.5).add(r.pow(4).mul(0.9))).mul(0.6);
    g.add(new Mesh(new TorusGeometry(0.34, 0.02, 8, 72), frame), new Mesh(new CircleGeometry(0.335, 64), film));
    return g;
  }

  private makeWorld(i: number): Mesh {
    const material = new MeshBasicNodeMaterial(), hue = own('hue'), n: N = normalLocal, p: N = n.mul(1.9).add(own('seed'));
    const tint = (at: N, s: number, l: number): N => (vec3 as any)(0, 0.333, 0.667).add(at).mul(6.283).cos().mul(s).add(l);
    const land: N = mx_fractal_noise_float(p, 5, 2.1, 0.52), cloud: N = smoothstep(0.08, 0.42, mx_fractal_noise_float(p.mul((vec3 as any)(1.3, 2.4, 1.3)).add(uTime.mul(0.004)), 4, 2.2, 0.55));
    const sea: N = tint(hue.add(0.45), 0.12, 0.13), ground: N = mix(tint(hue, 0.22, 0.26), tint(hue.add(0.12), 0.18, 0.42), smoothstep(0.1, 0.45, land));
    const face: N = mix(mix(mix(sea, ground, smoothstep(0.0, 0.03, land)), vec3(0.85, 0.9, 0.95), smoothstep(0.8, 0.9, abs(n.y).add(land.mul(0.15)))), vec3(0.95, 0.95, 0.95), cloud.mul(0.75));
    const V: N = normalize(cameraPosition.sub(positionWorld)), rim: N = pow(float(1).sub(max(dot(normalWorld, V), 0)), 3);
    const day: N = smoothstep(-0.15, 0.3, dot(normalWorld, uSunDir));
    // its own towns, on its night side
    const towns: N = step(0.7, hash(floor((vec2 as any)(uv().x.mul(700), uv().y.mul(350))))).mul(smoothstep(0.1, 0.35, mx_fractal_noise_float(p.mul(5), 2, 2.1, 0.5))).mul(smoothstep(0.02, 0.12, land)).mul(float(1).sub(day));
    material.colorNode = face.mul(this.lit()).add(tint(hue.add(0.5), 0.3, 0.6).mul(rim).mul(day.mul(0.9).add(0.06))).add(vec3(1.3, 0.9, 0.5).mul(towns).mul(0.5));
    const mesh = new Mesh(new SphereGeometry(1, 48, 32), material);
    mesh.userData.seed = i * 13.7 + 3;
    return mesh;
  }

  /** A planet or star of this system seen from near (from home it is a point or a blank disc of light): `null` puts it away. */
  nearPlanet(at: Vector3 | null, size = 0, kind: 'rock' | 'giant' | 'ice' | 'star' | 'star2' = 'rock', hue = 0, life = 0): void {
    if (!at) { if (this.planet) this.planet.visible = false; return; }
    if (!this.planet) {
      const material = new MeshBasicNodeMaterial(), n: N = normalLocal, h = own('hue'), k = own('kind');
      const tint = (a: N, s: number, l: number): N => (vec3 as any)(0, 0.333, 0.667).add(a).mul(6.283).cos().mul(s).add(l);
      const rough: N = mx_fractal_noise_float(n.mul(3.1), 5, 2.2, 0.55), flow: N = mx_fractal_noise_float(n.mul((vec3 as any)(2, 9, 2)).add(uTime.mul(0.006)), 4, 2.1, 0.5);
      const rock: N = mix(vec3(0.2, 0.17, 0.15), vec3(0.52, 0.46, 0.4), smoothstep(-0.35, 0.45, rough)).add(tint(h, 0.05, 0));
      const giant: N = mix(tint(h, 0.16, 0.4), tint(h.add(0.09), 0.12, 0.68), smoothstep(-0.7, 0.7, sin(n.y.mul(21).add(flow.mul(3.4)))));
      // ice, with long dark cracks where the shell has split
      const ice: N = mix(vec3(0.3, 0.36, 0.42), vec3(0.8, 0.88, 0.93), smoothstep(0.0, 0.06, abs(rough))).mul(flow.mul(0.15).add(0.95));
      const ground: N = mix(rock, vec3(0.16, 0.34, 0.15), smoothstep(0.02, 0.2, rough.negate()).mul(own('life')));
      // a star: cells of rising gas, dark spots, and an edge that is dimmer and redder because less deep gas is seen there
      const V: N = normalize(cameraPosition.sub(positionWorld)), face: N = max(dot(normalWorld, V), 0);
      const cells: N = mx_fractal_noise_float(n.mul(26).add(uTime.mul(0.05)), 3, 2.1, 0.5), spots: N = smoothstep(0.34, 0.46, mx_fractal_noise_float(n.mul((vec3 as any)(2.4, 5, 2.4)).add(9), 4, 2.2, 0.5));
      const hue2: N = mix(vec3(uLook.star as any), vec3(uLook.star2 as any), step(3.5, k)), fire: N = hue2.pow(3).mul(1.5).mul(cells.mul(0.35).add(0.85)).mul(float(1).sub(spots.mul(0.75))).mul(mix(vec3(0.5, 0.28, 0.16), vec3(1, 1, 1), face.pow(0.55)));
      material.colorNode = mix(mix(mix(ground, giant, step(0.5, k)), ice, step(1.5, k)).mul(this.lit()), fire, step(2.5, k));
      this.planet = this.add(new Mesh(new SphereGeometry(1, 64, 40), material));
    }
    this.planet.visible = true; this.planet.position.copy(at); this.planet.scale.setScalar(size);
    this.planet.userData.kind = ['rock', 'giant', 'ice', 'star', 'star2'].indexOf(kind); this.planet.userData.hue = hue; this.planet.userData.life = Math.min(1, life);
  }

  private makeRuin(): void {
    const material = new MeshBasicNodeMaterial();
    material.colorNode = vec3(0.4, 0.36, 0.34).mul(this.lit()).add(vec3(2.2, 0.8, 0.25).mul(this.uHot));
    this.rubble = this.add(new InstancedMesh(new IcosahedronGeometry(1, 0), material, 110));
    this.scatter(1);
  }

  /** The pieces of the broken world: `t` 0 when it goes, 1 when they have spread as far as they will. */
  private scatter(t: number): void {
    const r = new RNG(11), side = this.b.crossVectors(this.ruinAt, this.a.set(0, 1, 0)).normalize().clone();
    for (let i = 0; i < this.rubble!.count; i++) {
      const [x, y, z] = r.unitVector(), far = r.next() * 0.55 * t + 0.1, size = 0.012 + 0.07 * r.next() ** 3, along = (r.next() - 0.5) * 1.7 * t;
      this.a.copy(this.ruinAt).multiplyScalar(WORLDS_AT).addScaledVector(side, along); this.a.x += x * far; this.a.y += y * far * 0.6; this.a.z += z * far;
      this.q.set(x, y, z, r.next()).normalize();
      this.rubble!.setMatrixAt(i, this.m.compose(this.a, this.q, this.b.set(size, size * 0.8, size * 1.2)));
    }
    this.rubble!.instanceMatrix.needsUpdate = true;
  }

  private makeBattle(): Group {
    const g = new Group(), n = 120, r = new RNG(3), bolt = new PlaneGeometry(1, 1), lots = new Float32Array(n * 4), where = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { lots.set([r.next(), r.range(0.5, 1.3), i % 2, r.next()], i * 4); where.set([r.gauss() * 0.1, r.gauss() * 0.09, r.gauss() * 0.06], i * 3); }
    bolt.setAttribute('iLot', new InstancedBufferAttribute(lots, 4)); bolt.setAttribute('iAt', new InstancedBufferAttribute(where, 3));
    const l: N = attribute('iLot', 'vec4'), at: N = attribute('iAt', 'vec3'), p: N = positionGeometry, way: N = l.z.mul(2).sub(1), t: N = fract(uTime.mul(l.y).add(l.x));
    // three in four are shots going across; the rest are where one has struck
    const hit: N = step(0.75, l.w), burst: N = pow(sin(t.mul(Math.PI)), 6).mul(0.05);
    const shots = glowing();
    shots.positionNode = mix((vec3 as any)(t.sub(0.5).mul(0.62).mul(way).add(p.x.mul(0.06)), at.y.add(p.y.mul(0.0045)).add(at.x.mul(t.sub(0.5))), at.z), (vec3 as any)(way.mul(0.24).add(at.x.mul(0.7)).add(p.x.mul(burst)), at.y.add(p.y.mul(burst)), at.z), hit);
    const round: N = smoothstep(0.5, 0.05, length(uv().sub(0.5)));
    shots.colorNode = mix(mix(vec3(0.3, 2.2, 1.6), vec3(2.6, 0.5, 0.25), varying(l.z) as N), vec3(3, 1.9, 0.8), varying(hit) as N).mul(round).mul(this.uBattle);
    const ships = new MeshBasicNodeMaterial({ side: DoubleSide }), part: N = varying(attribute('part', 'float'));
    ships.colorNode = vec3(0.4, 0.4, 0.45).mul(this.lit()).add(vec3(1.2, 1.1, 0.9).mul(0.06)).add(vec3(2, 1.2, 0.5).mul(part));
    const line = new InstancedMesh(hull(), ships, 18);
    for (let i = 0; i < 18; i++) {
      const s = i % 2 ? 1 : -1, size = i < 2 ? 0.16 : r.range(0.03, 0.06);
      line.setMatrixAt(i, this.m.compose(this.a.set(s * (0.24 + r.next() * 0.12), r.gauss() * 0.09, r.gauss() * 0.05), this.q.setFromAxisAngle(this.b.set(0, 1, 0), s > 0 ? Math.PI : 0), this.b.setScalar(size)));
    }
    g.add(line, new Copies(bolt, shots, n));
    return g;
  }

  // ------------------------------------------------------------------ what happens

  /** Two fleets meet beside the planet, where the camera can see them, for so many seconds. */
  fight(seconds: number, eye: Vector3, right: Vector3, up: Vector3, time: number): void {
    this.battle ??= this.add(this.makeBattle());
    const side = this.b.copy(eye).normalize();
    this.battle.position.copy(side).multiplyScalar(Math.min(1.25, 1 + (eye.length() - 1) * 0.4)).addScaledVector(right, 0.5 * Math.min(1, eye.length() - 1)).addScaledVector(up, 0.22 * Math.min(1, eye.length() - 1));
    this.battle.scale.setScalar(Math.min(1, Math.max(0.12, (eye.length() - 1) * 0.5)));
    this.battle.lookAt(eye);
    this.battleFrom = time; this.battleFor = seconds;
  }

  /** The war moon breaks a world, in the part of the sky the camera is turned to. */
  breakWorld(eye: Vector3, forward: Vector3, right: Vector3, up: Vector3, time: number): void {
    if (!this.war) this.makeWar();
    this.ruinAt.copy(forward).addScaledVector(right, 0.72).addScaledVector(up, 0.3).normalize();
    // (from orbit it comes between the eye and the planet, to one side, so that the planet is not in the way of what it does)
    if (eye.length() > 1.9) this.aimFrom.copy(eye).addScaledVector(forward, 1.55).addScaledVector(right, 0.34).addScaledVector(up, -0.2);
    else this.aimFrom.copy(forward).multiplyScalar(0.6).addScaledVector(right, -0.6).addScaledVector(up, 0.7).normalize().multiplyScalar(2.4);
    if (!this.doomed) {
      this.doomed = this.add(this.makeWorld(9)); this.doomed.userData.hue = 0.55; this.doomed.scale.setScalar(0.34);
      const ray = glowing(), burst = glowing();
      ray.colorNode = vec3(3, 0.9, 1.6).mul(sin(uTime.mul(40)).mul(0.12).add(0.9));
      this.beam = this.add(new Mesh(new CylinderGeometry(0.02, 0.012, 1, 10, 1, true).rotateX(Math.PI / 2), ray));
      burst.colorNode = vec3(3, 2.2, 1.6).mul(pow(smoothstep(0.5, 0, length(uv().sub(0.5))), 2)).mul(this.uHot).mul(2);
      this.flash = this.add(new Mesh(new PlaneGeometry(1, 1), burst));
    }
    if (!this.rubble) this.makeRuin();
    this.breakFrom = time;
  }

  /** Their paths cross the place the view is from: what comes too near goes round it, and does not fill the screen. */
  private clear(o: Mesh | Group, eye: Vector3, least: number): void {
    const away = this.b.copy(o.position).sub(eye), d = away.length();
    if (d < least && d > 1e-4) o.position.copy(eye).addScaledVector(away, least / d);
  }

  update(time: number, dt: number, eye: Vector3): void {
    this.moons.forEach((m, i) => {
      const [far, , pace, tilt] = MOONS[i]!, a = time * pace + i * 2.1;
      m.position.set(Math.cos(a) * far, Math.sin(a) * Math.sin(tilt) * far, Math.sin(a) * Math.cos(tilt) * far);
      m.rotation.y = time * 0.03;
    });
    if (this.gate) { const a = time * 0.008 + 4; this.gate.position.set(Math.cos(a) * 2.7, 0.5, Math.sin(a) * 2.7); this.gate.rotation.y = -a + 0.9; }
    this.worlds.forEach((w, i) => {
      const a = i * 1.75 + 0.6 + time * 0.0012;
      // (a world that comes while it is watched grows out of the dark)
      w.userData.grown = Math.min(1, w.userData.grown + dt / 30);
      const g = w.userData.grown * (2 - w.userData.grown);
      w.position.set(Math.cos(a), [0.22, -0.3, 0.45, -0.1][i % 4]!, Math.sin(a)).normalize().multiplyScalar(WORLDS_AT + (1 - g) * 2);
      w.scale.setScalar(Math.max(0.001, w.userData.size * g)); w.rotation.y = time * 0.01;
    });
    if (this.gate) this.clear(this.gate, eye, 1.9);
    this.moons.forEach((m, i) => this.clear(m, eye, MOONS[i]![1] * 7));
    // ---- the war moon: its slices, its light, and what it does
    const t = time - this.breakFrom, firing = t >= 0 && t < 30;
    if (this.war?.visible) {
      const a = time * 0.011 + 1;
      this.war.position.set(Math.cos(a) * WAR_AT, Math.sin(a) * 1.1, Math.sin(a) * WAR_AT * 0.95);
      this.clear(this.war, eye, 1.7);
      if (firing) { this.war.position.lerp(this.aimFrom, Math.min(1, t / 3, (30 - t) / 3)); this.war.quaternion.setFromUnitVectors(this.a.set(0, 1, 0), this.b.copy(this.ruinAt).multiplyScalar(WORLDS_AT).sub(this.war.position).normalize()); }
      const down = this.state === 'fallen' && !firing;
      this.slices.forEach((s, i) => { s.visible = this.state !== 'building' || i !== 1 && i !== 3; s.position.set(down ? Math.sin(i * 2.4) * 0.35 : 0, (2 - i) * (down ? 0.42 : 0.15), 0); s.rotation.set(down ? Math.sin(i * 1.7) * 0.35 : 0, time * 0.05 * (i % 2 ? -1 : 1), down ? Math.cos(i * 2.9) * 0.3 : 0); });
      const want = firing ? (t < 9 ? 1 + t * 0.35 : 0.8) : this.state === 'armed' ? 0.8 : this.state === 'fallen' ? 0.04 : 0.1;
      this.uCore.value += (want - this.uCore.value) * Math.min(1, dt * 2);
    }
    if (this.doomed && this.beam && this.flash && this.rubble && this.war) {
      const at = this.a.copy(this.ruinAt).multiplyScalar(WORLDS_AT);
      this.doomed.visible = t >= 0 && t < 8; this.doomed.position.copy(at); this.doomed.rotation.y = time * 0.02;
      this.beam.visible = t > 5 && t < 9;
      if (this.beam.visible) { const gap = at.distanceTo(this.war.position); this.beam.position.copy(at).add(this.war.position).multiplyScalar(0.5); this.beam.lookAt(at); this.beam.scale.set(1.2, 1.2, gap); }
      this.uHot.value = t < 7 || t > 60 ? 0 : t < 8 ? t - 7 : Math.exp(-(t - 8) / 2.6);
      this.flash.visible = t > 7 && t < 24; this.flash.position.copy(at); this.flash.lookAt(eye); this.flash.scale.setScalar(1 + Math.min(4, Math.max(0, t - 7) * 0.9));
      if (t >= 0 && t < 40) { this.rubble.visible = t > 7.8; this.scatter(1 - Math.exp(-Math.max(0, t - 7.8) / 9)); }
    }
    if (this.battle) {
      const b = time - this.battleFrom;
      this.battle.visible = b >= 0 && b < this.battleFor;
      this.uBattle.value = Math.min(1, b / 2, (this.battleFor - b) / 4);
    }
  }
}
