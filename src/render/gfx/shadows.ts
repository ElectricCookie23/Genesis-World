// Shadows on the ground. Trees, buildings and animals used to stand on the land with nothing under them, like
// models set down on a table. Each now has a soft dark patch lying on the ground, reaching away from the star: long
// at dusk and dawn, short at noon, gone at night and under cloud. They are not true shadows (nothing is traced):
// one flat patch for each thing, drawn from the same per-thing data as the thing itself.
import { DoubleSide, MeshBasicNodeMaterial, PlaneGeometry, Vector3, type BufferGeometry, type InterleavedBufferAttribute, type Texture } from 'three/webgpu';
import { attribute, cross, dot, float, max, normalize, positionGeometry, smoothstep, step, uniform, uv, varying, vec3 } from 'three/tsl';
import { EXAG, uSeaKm, uSunDir } from '../common';
import { Copies } from './packed';
import type { PlanetData } from './planetdata';
import { groundRadiusNode } from './terrain';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

export interface ShadowShape {
  /** How tall the thing stands and how wide its crown or roof is, as multiples of its size (the first number of `iData`). */
  tall: number;
  wide: number;
  /** How dark at most, 0..1. */
  dark: number;
}

/**
 * The geometry and material of a shadow patch that shares its per-thing data (`iDir`: where it stands, `iData`: its
 * size first) with the mesh of the things themselves.
 */
export function groundShadow(data: PlanetData, erosionTex: Texture, cloudShadow: (p: N) => N, iDir: InterleavedBufferAttribute, iData: InterleavedBufferAttribute, shape: ShadowShape, cap: number): Copies {
  const g: BufferGeometry = new PlaneGeometry(1, 1, 6, 2);
  g.setAttribute('iDir', iDir);
  g.setAttribute('iData', iData);
  let material = made.get(data);
  if (!material) made.set(data, (material = shadowMaterial(data, erosionTex, cloudShadow)));
  const mesh = new Copies(g, material, cap);
  mesh.userData.shade = new Vector3(shape.tall, shape.wide, shape.dark);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

/** One shader for every shadow of a planet (each kind of thing had its own, all prepared at the start): how tall, wide and dark it is comes with the mesh. */
const made = new WeakMap<PlanetData, MeshBasicNodeMaterial>();

function shadowMaterial(data: PlanetData, erosionTex: Texture, cloudShadow: (p: N) => N): MeshBasicNodeMaterial {
  const shape: N = uniform(new Vector3()).onObjectUpdate(({ object }: N) => object.userData.shade);
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  material.polygonOffset = true; material.polygonOffsetFactor = -6; material.polygonOffsetUnits = -6;
  // (where it stands may be given as a place in space, as an animal's is: only its direction is used)
  const aDir: N = normalize(attribute('iDir', 'vec3')), aData: N = attribute('iData', 'vec4');
  const size: N = aData.x;
  const tall: N = size.mul(shape.x);
  // which way the shadow falls: away from the star, along the ground
  const sunUp = dot(aDir, uSunDir);
  const flat: N = uSunDir.sub(aDir.mul(sunUp));
  const away: N = normalize(flat.negate().add(vec3(1e-5, 0, 0)));
  const side: N = normalize(cross(aDir, away));
  // its length is the height over the tangent of the star's height in the sky, and no more than a few heights
  const reach = tall.mul(float(1).sub(sunUp.mul(sunUp)).max(0).sqrt().div(sunUp.max(0.2))).min(tall.mul(3.5));
  const wide = size.mul(shape.y);
  // the patch: from a little behind the foot out to the end of the reach
  const u: N = (positionGeometry as any).x.add(0.5), v: N = (positionGeometry as any).y;
  // (wider than the thing itself all round: with the star high the shadow is mostly under it, and what shows is the
  // darkening of the ground about its foot)
  const along = u.mul(reach.add(wide.mul(1.7))).sub(wide.mul(0.85));
  const flatPos: N = aDir.add(away.mul(along)).add(side.mul(v.mul(wide.mul(1.7))));
  const dir: N = normalize(flatPos);
  // it lies on the ground wherever the ground goes, a hair above it (higher, it was a dark sheet across every trunk seen from the ground)
  material.positionNode = dir.mul(groundRadiusNode(data, erosionTex, dir).add(size.mul(0.015)));
  const vUv: N = varying(uv());
  const vUp: N = varying(sunUp);
  const vBase: N = varying(aDir);
  // nothing lays a shadow on the sea bed through the sea
  const vDry: N = varying(step(float(1).add(uSeaKm.mul(EXAG)), groundRadiusNode(data, erosionTex, aDir)));
  const c = vUv.sub(0.5).mul(2);
  // soft at the edges, darkest near the foot
  // (dark right out to near the edge: fading from the middle, all that showed past the thing's own foot was a faint ring)
  const soft = float(1).sub(smoothstep(0.72, 1, c.x.mul(c.x).add(c.y.mul(c.y)).sqrt()));
  const nearFoot = float(1).sub(vUv.x.mul(0.3));
  // only by day, fading as the star nears the horizon, and not where cloud already shades the ground
  const day = smoothstep(0.02, 0.2, vUp);
  material.colorNode = vec3(0.01, 0.012, 0.03);
  material.opacityNode = soft.mul(nearFoot).mul(day).mul(max(cloudShadow(vBase), 0.25).sub(0.25).div(0.75)).mul(shape.z).mul(step01(size)).mul(vDry);
  return material;
}

/** 1 where a thing is really there (its size is not nothing): unused places in the buffers have size 0. */
function step01(size: N): N { return smoothstep(0, 1e-7, size); }
