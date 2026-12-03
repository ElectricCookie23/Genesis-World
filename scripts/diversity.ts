// How different from each other are the animals of a world, and does each way of life have someone living it?
// For each seed after so many million years: living species, how far apart they are in their genes (the mean spread of a
// gene, where 0.29 would be dice), how many hunt, carry armour, horns or venom, glow or show off, and the range of sizes.
// Usage: npx vite-node scripts/diversity.ts <gridN> <My> <seed> [seed ...]
import { Simulation } from '../src/sim/simulation';
import { G, GENE_COUNT, HUNTER_DIET, limbKind, sizeMetres } from '../src/sim/genetics';
const [n = '21', my = '80', ...seeds] = process.argv.slice(2);
for (const seed of seeds.length ? seeds : ['amber-reef-101']) {
  const t0 = Date.now(), sim = new Simulation(seed, Number(n));
  while (sim.simYear < Number(my) * 1e6) sim.step(15000);
  const live = sim.creatures.species.filter((s) => s.extinctYear < 0 && s.name), k = Math.max(1, live.length);
  let spread = 0;
  for (let g = 0; g < GENE_COUNT; g++) { const m = live.reduce((a, s) => a + s.ref[g]!, 0) / k; spread += Math.sqrt(live.reduce((a, s) => a + (s.ref[g]! - m) ** 2, 0) / k); }
  const has = (g: number, x: number): number => live.filter((s) => s.ref[g]! > x).length;
  const sizes = live.map((s) => sizeMetres(s.ref[G.Size]!)).sort((a, b) => a - b), limbs = [0, 0, 0, 0];
  for (const s of live) limbs[s.ref[G.LimbPairs]! > 0.12 ? limbKind(s.ref[G.LimbType]!) : 0]!++;
  console.log(`${seed} ${my} My: ${live.length} species (${sim.creatures.species.length} ever), spread ${(spread / GENE_COUNT).toFixed(3)}; hunters ${has(G.Diet, HUNTER_DIET)}, armour ${has(G.Armor, 0.45)}, horns ${has(G.Horn, 0.22)}, venom ${has(G.Venom, 0.3)}, glow ${has(G.Glow, 0.5)}, showy ${has(G.Ornament, 0.25)}; limbs none/fins/legs/wings ${limbs.join('/')}; land ${live.filter((s) => s.ref[G.Water]! < 0.5).length}; sizes ${sizes.length ? `${sizes[0]!.toFixed(2)} / ${sizes[sizes.length >> 1]!.toFixed(2)} / ${sizes[sizes.length - 1]!.toFixed(2)} m` : '-'} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
