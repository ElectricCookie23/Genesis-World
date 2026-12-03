// How like a real planet is a young one? Land share, the spread of heights and depths, and temperature and moisture by
// latitude, for a few seeds as the world begins and after some millions of years. Earth's own figures (ETOPO, NOAA)
// are in docs/REAL_DATA.md.   Usage: npx vite-node scripts/earthlike.ts <gridN> <My> <seed> [seed ...]
import { Simulation } from '../src/sim/simulation';
const [n = '41', my = '0', ...seeds] = process.argv.slice(2);
const f = (x: number, d = 2): string => x.toFixed(d);
for (const seed of seeds.length ? seeds : ['amber-reef-101']) {
  const sim = new Simulation(seed, Number(n)), w = sim.world, g = sim.grid, c = sim.climate;
  while (sim.simYear < Number(my) * 1e6) sim.step(15000);
  const h = Array.from(w.elevation, (e) => e - w.seaLevel).sort((a, b) => a - b), q = (p: number): string => f(h[Math.floor(p * (h.length - 1))]!, 1);
  const land = h.filter((x) => x > 0), sea = h.filter((x) => x <= 0), mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  console.log(`${seed} ${my} My: land ${f((100 * land.length) / h.length, 0)}%, mean land height ${f(mean(land))} km, mean sea depth ${f(-mean(sea))} km; heights at 0/5/10/25/50/75/90/95/99/100% of the surface: ${[0, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 1].map(q).join(' ')}`);
  const bands = Array.from({ length: 12 }, () => ({ t: 0, m: 0, n: 0, l: 0 }));
  for (let i = 0; i < g.count; i++) { const b = bands[Math.min(11, Math.floor((g.lat[i]! / Math.PI + 0.5) * 12))]!; b.t += c.meanT[i] || w.temperature[i]!; b.m += w.moisture[i]!; b.n++; if (w.elevation[i]! > w.seaLevel) b.l++; }
  console.log(`   temperature by 15 degrees, south to north: ${bands.map((b) => f(b.t / b.n, 0)).join(' ')} (mean ${f(c.meanTemp, 1)}); moisture: ${bands.map((b) => f(b.m / b.n)).join(' ')}; land %: ${bands.map((b) => f((100 * b.l) / b.n, 0)).join(' ')}`);
}
