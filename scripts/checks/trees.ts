// A sheet of the trees of a few planets: a row for each planet, a column for each kind.
// Usage: npx vite-node scripts/checks/trees.ts <out.svg> [planet seed ...]
import { writeFileSync } from 'node:fs';
import { TREES, buildPlant, lowPlan, treePlan } from '../../src/render/gfx/plantmesh';
import { hashSeed } from '../../src/sim/rng';
const seeds = process.argv.slice(3), worlds = seeds.length ? seeds : ['amber-reef-101', 'iron-coast-77', 'slate-iris-707', 'coral-dune-303', 'violet-dune-7'];
const W = 300, H = 330;
let svg = '';
const KINDS = process.env.LOW ? (['shrub', 'fern', 'mushroom', 'flower', 'tuft', 'fan'] as const) : TREES;
worlds.forEach((seed, row) => KINDS.forEach((form, col) => {
  const world = hashSeed(seed) % 100000, plan = KINDS === TREES ? treePlan(form, world) : { trunk: form, crown: lowPlan(form, world) }, g = buildPlant(form, 1, world), p = g.getAttribute('position'), c = g.getAttribute('color'), card = g.getAttribute('card'), idx = g.index!, tris: [number, string][] = [];
  const ox = col * W + W / 2, oy = row * H + H - 24, hue = (world % 360), s = 230;
  const at = (i: number): number[] => { const x = p.getX(i) * 0.82 - p.getZ(i) * 0.57, z = p.getX(i) * 0.57 + p.getZ(i) * 0.82; return [x, p.getY(i) * 0.97 - z * 0.22, z]; };
  for (let t = 0; t < idx.count; t += 3) {
    const i = idx.getX(t), [A, B, D] = [at(i), at(idx.getX(t + 1)), at(idx.getX(t + 2))] as [number[], number[], number[]];
    const u = B.map((v, k) => v - A[k]!), v = D.map((q, k) => q - A[k]!), n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], l = Math.hypot(...n) || 1, lit = 0.55 + 0.45 * Math.abs((n[0]! * 0.4 + n[1]! * 0.75 + n[2]! * 0.5) / l);
    const wood = card.getZ(i) === 0, bulb = card.getZ(i) === 5, fill = bulb ? 'hsl(50,95%,75%)' : wood ? `rgb(${[0, 1, 2].map((k) => Math.round(255 * Math.min(1, c.getComponent(i, k) * lit) ** 0.55))})` : `hsl(${hue},45%,${Math.round(42 * lit * c.getX(i))}%)`;
    tris.push([(A[2]! + B[2]! + D[2]!) / 3, `<path d="M${[A, B, D].map((q) => `${(ox + q[0]! * s).toFixed(1)} ${(oy - q[1]! * s).toFixed(1)}`).join('L')}Z" fill="${fill}" stroke="${fill}" stroke-width="0.4"/>`]);
  }
  tris.sort((x, y) => x[0] - y[0]);
  svg += `<text x="${ox - 130}" y="${row * H + 18}" font-family="monospace" font-size="12">${seed}: ${plan.trunk} + ${plan.crown} (${idx.count / 3})</text>${tris.map((t) => t[1]).join('')}`;
}));
writeFileSync(process.argv[2] ?? 'trees.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 6}" height="${H * worlds.length}"><rect width="100%" height="100%" fill="#d9d4c7"/>${svg}</svg>`);
