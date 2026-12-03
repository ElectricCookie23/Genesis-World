// A sheet of the faces animals may have: the same animal, with one gene after another made to stand out.
// Usage: npx vite-node scripts/checks/faces.ts <out.svg>   (then scripts/checks/speciessheet.ts draws whole animals)
import { writeFileSync } from 'node:fs';
import { buildCreatureModel, faceOf } from '../../src/render/gfx/creaturemesh';
import { G } from '../../src/sim/genetics';
const SHOWN: [string, Partial<Record<number, number>>][] = [
  ['plain jaw', {}], ['mandibles', { [G.Segments]: 0.9 }], ['split jaws', { [G.Aggression]: 0.8 }], ['trumpet', { [G.Hearing]: 0.8 }], ['drill', { [G.Burrow]: 0.9 }], ['crescent', { [G.Echo]: 0.9 }],
  ['band eye', { [G.Sight]: 1 }], ['mask', { [G.Territorial]: 0.9 }], ['comb', { [G.Migration]: 0.9 }], ['no head', { [G.Head]: 0.2 }], ['flower', { [G.EyeCount]: 0.05 }], ['two heads', { [G.Segments]: 0.65, [G.Neck]: 0.6 }],
];
let svg = '';
SHOWN.forEach(([name, set], k) => {
  const g = new Float32Array(G.COUNT as number).fill(0.2);
  Object.assign(g, { [G.Size]: 0.5, [G.LimbType]: 0.6, [G.LimbPairs]: 0.5, [G.LimbLength]: 0.6, [G.Neck]: 0.45, [G.Tail]: 0.5, [G.Head]: 0.8, [G.Water]: 0.1, [G.EyeCount]: 0.34, [G.EyeSize]: 0.6, [G.BodyRatio]: 0.35, [G.HeatTol]: 0.4, [G.Armor]: 0.05, [G.Horn]: 0.05, [G.Ornament]: 0.1, [G.Glow]: 0.05, [G.Toxicity]: 0.05, [G.Venom]: 0.05, [G.Hearing]: 0.2, [G.Sociality]: 0.4, [G.Electric]: 0.05, [G.Echo]: 0.1, [G.Smell]: 0.1, [G.Diet]: 0.3, [G.Hue]: (k * 0.13 + 0.05) % 1, [G.Hue2]: (k * 0.13 + 0.45) % 1, ...set });
  const geo = buildCreatureModel(g).geometry, p = geo.getAttribute('position'), c = geo.getAttribute('color'), e = geo.getAttribute('emissive'), idx = geo.index!, tris: [number, string][] = [];
  const ox = (k % 4) * 480 + 120, oy = Math.floor(k / 4) * 520 + 480, yaw = 0.75, pitch = 0.25;
  const at = (i: number): number[] => { const x = p.getX(i) * Math.cos(yaw) - p.getZ(i) * -Math.sin(yaw), z = p.getX(i) * Math.sin(yaw) * -1 + p.getZ(i) * Math.cos(yaw), y = p.getY(i) * Math.cos(pitch) - z * Math.sin(pitch) * 0.5; return [x, y, z]; };
  // the head fills the frame: look at the front half of the animal only
  for (let t = 0; t < idx.count; t += 3) {
    const [a, b, d] = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
    const A = at(a), B = at(b), D = at(d); if (Math.max(p.getX(a), p.getX(b), p.getX(d)) < 0.1) continue;
    const u = [B[0]! - A[0]!, B[1]! - A[1]!, B[2]! - A[2]!], v = [D[0]! - A[0]!, D[1]! - A[1]!, D[2]! - A[2]!], nx = u[1]! * v[2]! - u[2]! * v[1]!, ny = u[2]! * v[0]! - u[0]! * v[2]!, nz = u[0]! * v[1]! - u[1]! * v[0]!, l = Math.hypot(nx, ny, nz) || 1, lit = 0.5 + 0.5 * Math.abs((nx * 0.3 + ny * 0.7 + nz * 0.6) / l);
    const col = [0, 1, 2].map((ch) => Math.round(255 * Math.min(1, (c.getComponent(a, ch) * lit + e.getComponent(a, ch))) ** 0.6)), s = 330;
    tris.push([(A[2]! + B[2]! + D[2]!) / 3, `<path d="M${[A, B, D].map((q) => `${(ox + (q[0]! - 0.35) * s).toFixed(1)} ${(oy - (q[1]! - 0.1) * s).toFixed(1)}`).join('L')}Z" fill="rgb(${col})" stroke="rgb(${col})" stroke-width="0.6"/>`]);
  }
  tris.sort((x, y) => x[0] - y[0]);
  svg += `<text x="${ox - 90}" y="${oy - 440}" font-family="monospace" font-size="17">${name} (${faceOf(g)})</text>` + tris.map((t) => t[1]).join('');
});
writeFileSync(process.argv[2] ?? 'faces.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1560" viewBox="0 0 1920 1560"><rect width="100%" height="100%" fill="#d9d4c7"/>${svg}</svg>`);
