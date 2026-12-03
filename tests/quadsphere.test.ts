import { MeshBasicNodeMaterial, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { QuadSphere } from '../src/render/gfx/quadsphere';

/** The cube face and the place on it (0..1) that a direction falls on: the way back from `faceDirection`. */
function placeOf(d: Vector3): [number, number, number] {
  const { x, y, z } = d, ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  const [f, u, v] = ax >= ay && ax >= az ? (x > 0 ? [0, -z / ax, -y / ax] : [1, z / ax, -y / ax]) : ay >= az ? (y > 0 ? [2, x / ay, z / ay] : [3, x / ay, -z / ay]) : z > 0 ? [4, x / az, -y / az] : [5, -x / az, -y / az];
  return [f!, (u! + 1) / 2, (v! + 1) / 2];
}

describe('the patches of ground that are drawn', () => {
  it('cover everything the camera can see, and little of what it cannot', () => {
    const sphere = new QuadSphere(new MeshBasicNodeMaterial(), 4, 4000), patch = sphere.mesh.geometry.getAttribute('qpatch');
    let seen = 0, seed = 7;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 40; k++) {
      const cam = new PerspectiveCamera(45, 1.6, 1e-5, 10), up = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), side = new Vector3(rnd(), rnd(), rnd()).cross(up).normalize();
      const height = [0.0005, 0.01, 0.1, 1.5][k % 4]!;
      cam.position.copy(up).multiplyScalar(1 + height); cam.up.copy(up);
      // near the ground it looks along it; from high up it looks down
      cam.lookAt(height > 0.5 ? new Vector3() : cam.position.clone().addScaledVector(side, 1).addScaledVector(up, -0.15));
      sphere.update(cam, 2.5, 9);
      for (let i = 0; i < 400; i++) {
        const d = up.clone().addScaledVector(side, (rnd() - 0.3) * height * 8).add(new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(height * 4)).normalize();
        const p = d.clone().multiplyScalar(0.97 + rnd() * 0.06), q = p.clone().applyMatrix4(cam.matrixWorldInverse);
        if (q.z > -1e-5 || d.angleTo(up) > Math.acos(1 / (1 + height))) continue;
        q.applyMatrix4(cam.projectionMatrix);
        if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue;
        seen++;
        const [f, u, v] = placeOf(d);
        let found = false;
        for (let n = 0; n < sphere.patchCount && !found; n++) { const s = patch.getZ(n); found = patch.getW(n) === f && u >= patch.getX(n) - 1e-9 && u <= patch.getX(n) + s + 1e-9 && v >= patch.getY(n) - 1e-9 && v <= patch.getY(n) + s + 1e-9; }
        expect(found, `height ${height}, view ${k}`).toBe(true);
      }
    }
    expect(seen).toBeGreaterThan(500);
    // an ordinary view along the ground draws much less than one that sees nearly all round
    const count = (fov: number): number => { const cam = new PerspectiveCamera(fov, 1.6, 1e-5, 10); cam.position.set(0, 1.004, 0); cam.up.set(0, 1, 0); cam.lookAt(1, 0.9, 0); sphere.update(cam, 2.5, 14); return sphere.patchCount; };
    expect(count(45)).toBeLessThan(count(175) * 0.85);
  });
});
