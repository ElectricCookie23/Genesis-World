// Chunked cube-sphere with quadtree level of detail.
// One square grid patch is instanced for every visible quadtree leaf; the vertex shader places each
// patch on its cube face, projects it onto the sphere and lets the caller displace it. Patches split
// as the camera approaches, and a downward skirt around every patch hides the cracks between levels.
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedMesh, type Material, Matrix4, type PerspectiveCamera, Vector3 } from 'three/webgpu';
import { Fn, attribute, normalize, select, vec3 } from 'three/tsl';
import { faceDirection } from './cubebake';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** Direction on the unit sphere for a point of a cube face. u, v in -1..1. Must match cubebake.faceDirection. */
export const faceDirectionNode = Fn(([face, u, v]: [N, N, N]) => {
  const px = vec3(1, v.negate(), u.negate());
  const nx = vec3(-1, v.negate(), u);
  const py = vec3(u, 1, v);
  const ny = vec3(u, -1, v.negate());
  const pz = vec3(u, v.negate(), 1);
  const nz = vec3(u.negate(), v.negate(), -1);
  return normalize(select(face.lessThan(0.5), px, select(face.lessThan(1.5), nx, select(face.lessThan(2.5), py, select(face.lessThan(3.5), ny, select(face.lessThan(4.5), pz, nz))))));
});

export interface PatchNodes {
  /** Unit direction of this vertex on the sphere. */
  dir: N;
  /** Size of the patch as a fraction of a cube face (1 = whole face). */
  size: N;
  /** 1 on skirt vertices, 0 elsewhere. */
  skirt: N;
}

/** Nodes describing the current vertex of a patch. Use inside the material's positionNode. */
export function patchNodes(): PatchNodes {
  const patch: N = attribute('qpatch', 'vec4');
  const local: N = attribute('position', 'vec3');
  const u = patch.x.add(local.x.mul(patch.z)).mul(2).sub(1);
  const v = patch.y.add(local.y.mul(patch.z)).mul(2).sub(1);
  return { dir: faceDirectionNode(patch.w, u, v), size: patch.z, skirt: local.z };
}

/** The lowest sea bed and the highest peak there may be, as distances from the middle of the planet. */
const LOW = 0.93, HIGH = 1.07;

export class QuadSphere {
  readonly mesh: InstancedMesh;
  private readonly patch: InstancedBufferAttribute;
  private readonly max: number;
  private readonly tmp: [number, number, number] = [0, 0, 0];
  private readonly centre = new Vector3();
  private count = 0;
  /** The four sides of what the camera sees (left, right, below, above): a normal pointing in, and a distance. */
  private readonly sides = new Float64Array(16);
  private readonly view = new Matrix4();
  /** Deepest level reached in the last update (for diagnostics). */
  deepest = 0;

  /**
   * @param segments quads along one side of a patch
   * @param maxPatches most patches drawn at once
   */
  constructor(material: Material, segments: number, maxPatches: number) {
    this.max = maxPatches;
    const S = segments;
    const positions: number[] = [];
    const index: number[] = [];
    // the grid itself
    for (let y = 0; y <= S; y++) for (let x = 0; x <= S; x++) positions.push(x / S, y / S, 0);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const a = y * (S + 1) + x, b = a + 1, c = a + S + 1, d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    }
    // skirts: a second ring of edge vertices that hangs down, joined to the edge
    const edge: number[] = [];
    for (let x = 0; x <= S; x++) edge.push(x); // bottom
    for (let y = 1; y <= S; y++) edge.push(y * (S + 1) + S); // right
    for (let x = S - 1; x >= 0; x--) edge.push(S * (S + 1) + x); // top
    for (let y = S - 1; y >= 1; y--) edge.push(y * (S + 1)); // left
    const first = positions.length / 3;
    for (const e of edge) positions.push(positions[e * 3]!, positions[e * 3 + 1]!, 1);
    for (let i = 0; i < edge.length; i++) {
      const a = edge[i]!, b = edge[(i + 1) % edge.length]!;
      const sa = first + i, sb = first + ((i + 1) % edge.length);
      // both windings, so the skirt shows whichever side the camera is on
      index.push(a, b, sa, b, sb, sa, a, sa, b, b, sa, sb);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setIndex(index);
    this.patch = new InstancedBufferAttribute(new Float32Array(maxPatches * 4), 4);
    geometry.setAttribute('qpatch', this.patch);
    this.mesh = new InstancedMesh(geometry, material, maxPatches);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  /**
   * Choose the patches to draw for a camera (in the planet's own space): those above the horizon and within its view.
   * @param split a patch splits when the camera is closer than split x its width
   * @param maxLevel deepest quadtree level
   * @param keep optional test that can drop a leaf patch (for example sea patches that lie wholly inland)
   */
  update(eye: PerspectiveCamera, split: number, maxLevel: number, keep?: (face: number, x0: number, y0: number, size: number) => boolean): void {
    this.count = 0;
    this.deepest = 0;
    const camera = eye.position, sides = this.sides;
    eye.updateMatrixWorld();
    const m = this.view.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse).elements;
    for (let k = 0; k < 4; k++) {
      const row = k >> 1, sign = k & 1 ? -1 : 1, a = m[3]! + sign * m[row]!, b = m[7]! + sign * m[4 + row]!, c = m[11]! + sign * m[8 + row]!, l = Math.hypot(a, b, c);
      sides[k * 4] = a / l; sides[k * 4 + 1] = b / l; sides[k * 4 + 2] = c / l; sides[k * 4 + 3] = (m[15]! + sign * m[12 + row]!) / l;
    }
    const camR = camera.length();
    // nothing beyond the horizon is visible; mountains get a small allowance
    const horizon = Math.acos(Math.min(1, 1 / Math.max(1.0001, camR))) + 0.06;
    const cx = camera.x / camR, cy = camera.y / camR, cz = camera.z / camR;
    // reserve = patches still owed to parts of the tree not yet visited, so that running short of patches makes the
    // ground coarser somewhere instead of leaving a hole in it
    const visit = (face: number, x0: number, y0: number, size: number, level: number, reserve: number): void => {
      if (this.count >= this.max) return;
      faceDirection(face, (x0 + size / 2) * 2 - 1, (y0 + size / 2) * 2 - 1, this.tmp);
      const d = this.tmp;
      const angle = Math.acos(Math.max(-1, Math.min(1, d[0] * cx + d[1] * cy + d[2] * cz)));
      // a patch of this size spans at most about this angle from its centre
      const reach = size * 1.25;
      if (angle - reach > horizon) return;
      // nor is what lies outside the view (the whole ground behind the camera was drawn: near a town, two thirds of it).
      // The patch is somewhere on the line from the lowest bed to the highest peak under its middle, give or take its own size.
      for (let k = 0; k < 16; k += 4) {
        const along = sides[k]! * d[0] + sides[k + 1]! * d[1] + sides[k + 2]! * d[2];
        if (Math.max(along * LOW, along * HIGH) + sides[k + 3]! < -1.6 * size) return;
      }
      this.centre.set(d[0], d[1], d[2]);
      const dist = Math.max(0, this.centre.distanceTo(camera) - reach * 0.5);
      // toward the corners of a cube face the same patch covers less of the sphere, so it needs splitting later
      const uc = (x0 + size / 2) * 2 - 1, vc = (y0 + size / 2) * 2 - 1;
      const shrink = Math.pow(1 + uc * uc + vc * vc, -0.75);
      if (level < maxLevel && dist < size * shrink * split && this.count + reserve + 4 <= this.max) {
        const h = size / 2;
        visit(face, x0, y0, h, level + 1, reserve + 3);
        visit(face, x0 + h, y0, h, level + 1, reserve + 2);
        visit(face, x0, y0 + h, h, level + 1, reserve + 1);
        visit(face, x0 + h, y0 + h, h, level + 1, reserve);
        return;
      }
      if (keep && !keep(face, x0, y0, size)) return;
      if (level > this.deepest) this.deepest = level;
      this.patch.setXYZW(this.count++, x0, y0, size, face);
    };
    // start with the face under the camera so that, if patches run short, it is the far side that goes without
    const ax = Math.abs(cx), ay = Math.abs(cy), az = Math.abs(cz);
    const near = ax >= ay && ax >= az ? (cx > 0 ? 0 : 1) : ay >= az ? (cy > 0 ? 2 : 3) : cz > 0 ? 4 : 5;
    const order = [near, ...[0, 1, 2, 3, 4, 5].filter((f) => f !== near)];
    order.forEach((face, k) => visit(face, 0, 0, 1, 0, 5 - k));
    this.mesh.count = this.count;
    this.patch.needsUpdate = true;
  }

  get patchCount(): number {
    return this.count;
  }
}
