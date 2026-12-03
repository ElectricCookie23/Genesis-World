// What moves in a late city besides the craft overhead: vehicles along its streets, and signs of light turning about
// its towers. Both are drawn from the data of the streets and towers themselves (as their shadows are), so they cost
// the page nothing to keep.
import { AdditiveBlending, BoxGeometry, BufferAttribute, CatmullRomCurve3, DoubleSide, IcosahedronGeometry, MeshBasicNodeMaterial, PlaneGeometry, TubeGeometry, Vector3, type BufferGeometry, type InterleavedBufferAttribute, type Texture } from 'three/webgpu';
import { attribute, cos, cross, dot, float, floor, fract, mix, normalize, positionGeometry, sin, smoothstep, step, uv, varying, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uSunDir, uTime } from '../common';
import { Copies } from './packed';
import type { PlanetData } from './planetdata';
import { groundRadiusNode } from './terrain';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
type Shared = Record<'iDir' | 'iQuat' | 'iData' | 'iLight' | 'iForm', InterleavedBufferAttribute>;

const rotate = (v: N, q: N): N => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
const share = (g: BufferGeometry, from: Shared, names: (keyof Shared)[]): void => { for (const n of names) g.setAttribute(n, from[n]); };
const nightAt = (dir: N): N => varying(float(1).sub(smoothstep(-0.12, 0.22, dot(dir, uSunDir))));

/**
 * One vehicle each way on every stretch of street. They all move in step, a stretch at a time, so that a vehicle that
 * leaves one stretch comes onto the next: a street is a moving stream, with nothing to steer.
 */
export function streetTraffic(data: PlanetData, erosionTex: Texture, from: Shared, cap: number): Copies {
  // a low body that narrows to the front, and a cabin on it
  const part = (l: number, h: number, w: number, x: number, y: number, nose: number): BufferGeometry => {
    const b = new BoxGeometry(l, h, w).translate(x, y, 0), p = b.attributes.position!;
    for (let i = 0; i < p.count; i++) if (p.getX(i) > x && p.getY(i) > y) p.setX(i, p.getX(i) - nose);
    return b;
  };
  const g = mergeGeometries([1, -1].flatMap((lane) => [part(0.2, 0.032, 0.075, 0, 0.026, 0.03), part(0.1, 0.028, 0.062, -0.015, 0.056, 0.03)].map((b) => {
    // (the second car is the first turned round)
    if (lane < 0) b.rotateY(Math.PI);
    b.setAttribute('lane', new BufferAttribute(new Float32Array(b.attributes.position!.count).fill(lane), 1));
    return b;
  })))!;
  share(g, from, ['iDir', 'iQuat', 'iData', 'iLight']);
  const dir: N = attribute('iDir', 'vec3'), d: N = attribute('iData', 'vec4'), lane: N = attribute('lane', 'float');
  const p: N = positionGeometry;
  const t: N = fract(uTime.mul(0.45).add(lane.mul(0.25))).sub(0.5);
  // (from the Age of Engines; in the last ages they ride clear of the ground)
  const there: N = step(0.85, d.w), clear: N = smoothstep(1.05, 1.15, d.w).mul(0.07);
  const local: N = rotate((vec3 as any)(p.x.add(t.mul(lane)), p.y.add(clear), p.z.add(lane.mul(0.085))).mul(d.x).mul(there), attribute('iQuat', 'vec4'));
  const lift: N = dot(local, dir), at: N = normalize(dir.add(local.sub(dir.mul(lift))));
  const material = new MeshBasicNodeMaterial();
  material.positionNode = at.mul(groundRadiusNode(data, erosionTex, at).add(lift));
  const night = nightAt(dir), front: N = varying(p.x.mul(lane)), top: N = varying(p.y);
  const own: N = varying(fract(dot(dir, vec3(911, 677, 433))));
  const paint: N = mix(mix(vec3(0.62, 0.2, 0.16), vec3(0.2, 0.34, 0.55), step(0.4, own)), vec3(0.75, 0.74, 0.7), step(0.7, own));
  const lamps: N = mix(vec3(2.2, 0.2, 0.1), vec3(2.2, 2.0, 1.5), step(0, front)).mul(step(0.094, front.abs()));
  material.colorNode = mix(paint, vec3(0.08, 0.1, 0.13), step(0.044, top).mul(step(top, 0.066))).mul(float(1.03).sub(night)).add(lamps.mul(night.mul(0.9).add(0.1)));
  const mesh = new Copies(g, material, cap);
  mesh.count = 0;
  return mesh;
}

/**
 * What stands beside a street: a raised kerb along both sides once streets are paved, and at every other stretch a lamp,
 * a stalk that curls over the road with a pod of light hanging from it in the colour of the country's lights.
 */
export function streetSides(data: PlanetData, erosionTex: Texture, from: Shared, cap: number): Copies {
  // (which part each corner belongs to: 0 kerb, 1 stalk, 2 pod)
  const as = (b: BufferGeometry, part: number): BufferGeometry => {
    const q = b.index ? b.toNonIndexed() : b;
    q.setAttribute('part', new BufferAttribute(new Float32Array(q.attributes.position!.count).fill(part), 1));
    return q;
  };
  const stalk = new CatmullRomCurve3([[0, -0.1, 0.25], [0, 0.22, 0.25], [0, 0.4, 0.23], [0, 0.46, 0.16], [0, 0.4, 0.11]].map(([x, y, z]) => new Vector3(x, y, z)));
  const g = mergeGeometries([
    ...[-0.2, 0.2].map((z) => as(new BoxGeometry(1.1, 0.02, 0.05).translate(0, 0.008, z), 0)),
    as(new TubeGeometry(stalk, 9, 0.009, 5), 1), as(new IcosahedronGeometry(0.028, 1).scale(1, 1.5, 1).translate(0, 0.365, 0.11), 2),
  ])!;
  share(g, from, ['iDir', 'iQuat', 'iData', 'iLight']);
  const dir: N = attribute('iDir', 'vec3'), d: N = attribute('iData', 'vec4'), part: N = attribute('part', 'float'), p: N = positionGeometry;
  const own: N = fract(sin(dot(dir, vec3(9110, 6770, 4330))).mul(43758.5));
  const lamp: N = step(0.5, part);
  // (lamps from the first towns of stone, at every other stretch and on either side; kerbs once the streets are paved)
  const there: N = mix(step(0.5, d.w), step(0.34, d.w).mul(step(0.5, own)), lamp);
  const side: N = mix(float(1), step(0.75, own).mul(2).sub(1), lamp);
  const local: N = rotate((vec3 as any)(p.x, p.y, p.z.mul(side)).mul(d.x).mul(there), attribute('iQuat', 'vec4'));
  const lift: N = dot(local, dir), at: N = normalize(dir.add(local.sub(dir.mul(lift))));
  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  material.positionNode = at.mul(groundRadiusNode(data, erosionTex, at).add(lift));
  const night = nightAt(dir), vPart: N = varying(part), light: N = varying(attribute('iLight', 'vec3'));
  const stone: N = mix(vec3(0.5, 0.48, 0.45), vec3(0.16, 0.15, 0.19), step(0.5, vPart)).mul(float(1.04).sub(night));
  material.colorNode = mix(stone, light.mul(night.mul(1.8).add(0.35)), step(1.5, vPart));
  const mesh = new Copies(g, material, cap);
  mesh.count = 0;
  return mesh;
}

/**
 * Trains on a railway. Each stretch of track knows its number along the line (the second number of `iData`) and draws
 * the one carriage that is on it; a carriage keeps its own number as it passes from stretch to stretch, so four in
 * every seventeen make a train with a gap behind it. `height` is the rail's, in plan units; `ways` is 2 for a double line.
 */
export function trains(data: PlanetData, erosionTex: Texture, from: Shared, cap: number, height: number, ways: 1 | 2): Copies {
  const g = mergeGeometries((ways === 2 ? [1, -1] : [1]).map((lane) => {
    const b = new BoxGeometry(0.92, 0.17, 0.13).translate(0, height + 0.1, 0);
    b.setAttribute('lane', new BufferAttribute(new Float32Array(b.attributes.position!.count).fill(lane), 1));
    return b;
  }))!;
  share(g, from, ['iDir', 'iQuat', 'iData', 'iLight']);
  const dir: N = attribute('iDir', 'vec3'), d: N = attribute('iData', 'vec4'), lane: N = attribute('lane', 'float');
  const p: N = positionGeometry, T: N = uTime.mul(1.1).add(lane.mul(3.3));
  const number: N = d.y.sub(lane.mul(floor(T)));
  const there: N = step(fract(number.div(17).add(0.01)), 4 / 17).mul(step(0.8, d.w));
  const local: N = rotate((vec3 as any)(p.x.add(fract(T).sub(0.5).mul(lane)), p.y, p.z.add(ways === 2 ? lane.mul(0.1) : 0)).mul(d.x).mul(there), attribute('iQuat', 'vec4'));
  const lift: N = dot(local, dir), at: N = normalize(dir.add(local.sub(dir.mul(lift))));
  const material = new MeshBasicNodeMaterial();
  material.positionNode = at.mul(groundRadiusNode(data, erosionTex, at).add(lift));
  const night = nightAt(dir), x: N = varying(p.x), y: N = varying(p.y.sub(height)), light: N = varying(attribute('iLight', 'vec3'));
  const pane: N = step(0.1, y).mul(step(y, 0.155)).mul(step(0.25, fract(x.mul(9))));
  material.colorNode = mix(mix(vec3(0.74, 0.76, 0.8), light.mul(0.6), step(y, 0.055)), vec3(0.07, 0.09, 0.12), pane).mul(float(1.04).sub(night)).add(vec3(1.5, 1.25, 0.8).mul(pane).mul(night));
  const mesh = new Copies(g, material, cap);
  mesh.count = 0;
  return mesh;
}

/** Signs of light that turn slowly about some of the towers of one kind. `tall` is the height of the tower's model. */
export function towerSigns(data: PlanetData, erosionTex: Texture, from: Shared, cap: number, tall: number, seed: number): Copies {
  const g: BufferGeometry = new PlaneGeometry(1.5, 0.8, 8, 1);
  share(g, from, ['iDir', 'iQuat', 'iData', 'iLight', 'iForm']);
  const dir: N = attribute('iDir', 'vec3'), d: N = attribute('iData', 'vec4'), form: N = attribute('iForm', 'vec4');
  const p: N = positionGeometry, own: N = fract(d.y.mul(71.3).add(seed));
  // (bent round the tower it turns about; only on some, only where they know how, and not on one being built)
  const there: N = step(0.62, own).mul(step(0.95, d.w)).mul(step(0, d.z));
  const a: N = uTime.mul(0.22).mul(step(0.8, own).mul(2).sub(1)).add(own.mul(40)).add(p.x.mul(0.95));
  const up: N = float(tall).mul(0.52 + 0.1 * seed).add(own.mul(tall * 0.25)).mul(form.x).add(p.y);
  const local: N = rotate((vec3 as any)(cos(a).mul(1.02).mul(form.y), up, sin(a).mul(1.02).mul(form.y)).mul(d.x).mul(there), attribute('iQuat', 'vec4'));
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
  material.positionNode = dir.mul(groundRadiusNode(data, erosionTex, dir)).add(local);
  // rows of blocks that come and go: writing no one here can read
  const vOwn: N = varying(own), light: N = varying(attribute('iLight', 'vec3')), c: N = uv();
  const cell: N = floor((vec2 as any)(c.x.mul(14).add(floor(uTime.mul(0.8).add(vOwn.mul(9)))), c.y.mul(4)));
  const on: N = step(0.45, fract(sin(dot(cell, vec2(12.99, 78.23)).add(vOwn.mul(50))).mul(43758.5)));
  const block: N = step(0.12, fract(c.x.mul(14))).mul(step(0.22, fract(c.y.mul(4))));
  const edge: N = step(0.97, c.y.sub(0.5).abs().mul(2));
  const hue: N = mix(light, mix(vec3(0.2, 1.2, 1.1), vec3(1.3, 0.3, 0.9), step(0.85, vOwn)), step(0.72, vOwn));
  material.colorNode = hue.mul(on.mul(block).mul(0.8).add(edge).add(0.07)).mul(nightAt(dir).mul(0.85).add(0.28));
  const mesh = new Copies(g, material, cap);
  mesh.count = 0;
  mesh.renderOrder = 4;
  return mesh;
}
