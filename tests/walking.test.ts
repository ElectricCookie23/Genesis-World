// Walking over the ground: the view must not bounce with every bump of the land (owner, 2026-12-03).
import { describe, expect, it } from 'vitest';
import { OrbitCamera } from '../src/render/camera';

/**
 * The eye of someone standing on open ground, and a planet whose low ground has the bumps it has there now: up to
 * about a third of that eye's height either way, a few strides apart.
 */
const EYE = 0.00045;
const bumpy = (x: number, y: number, z: number): number => 1 + 0.00007 * (Math.sin(x * 9000) * Math.sin(z * 7000) + Math.sin(y * 8000));

function walk(ground: (x: number, y: number, z: number) => number, frames: number): number[] {
  const cam = new OrbitCamera(1.5);
  cam.groundRadius = ground;
  cam.setImmediate(0.3, 0.2, 0.01);
  cam.stand(EYE);
  for (let i = 0; i < 90; i++) cam.update(1 / 60);
  const heights: number[] = [];
  for (let i = 0; i < frames; i++) {
    cam.walk(EYE * 0.15, 0);
    cam.update(1 / 60);
    const p = cam.camera.position;
    heights.push(p.length() - ground(p.x / p.length(), p.y / p.length(), p.z / p.length()));
  }
  return heights;
}

describe('walking', () => {
  it('the eye rises and falls far less, frame to frame, than the ground it walks over', () => {
    const cam = new OrbitCamera(1.5);
    cam.groundRadius = bumpy;
    cam.setImmediate(0.3, 0.2, 0.01);
    cam.stand(EYE);
    for (let i = 0; i < 90; i++) cam.update(1 / 60);
    let groundStep = 0, eyeStep = 0, lastG = -1, lastE = -1;
    for (let i = 0; i < 300; i++) {
      cam.walk(EYE * 0.15, 0);
      cam.update(1 / 60);
      const p = cam.camera.position, r = p.length();
      const g = bumpy(p.x / r, p.y / r, p.z / r);
      if (lastG >= 0) { groundStep = Math.max(groundStep, Math.abs(g - lastG)); eyeStep = Math.max(eyeStep, Math.abs(r - lastE)); }
      lastG = g; lastE = r;
    }
    expect(groundStep).toBeGreaterThan(0);
    // the eye's largest jump in a frame is a small part of the ground's
    expect(eyeStep).toBeLessThan(groundStep * 0.35);
  });

  it('never puts the eye under the ground, and keeps it near its own height on flat land', () => {
    const over = walk(bumpy, 300);
    expect(Math.min(...over)).toBeGreaterThan(0);
    const flat = walk(() => 1, 120);
    for (const h of flat.slice(30)) expect(h).toBeCloseTo(EYE, 6);
  });
});
