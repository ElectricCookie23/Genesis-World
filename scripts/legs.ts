// How do the animals that live on land get about? For each seed, at the dawn of history (or 200 My): how many living
// land species are limbless, finned, legged or winged, and their shares of all land animals.
// Usage: npx vite-node scripts/legs.ts <gridN> <seed> [seed ...]
import { Simulation } from '../src/sim/simulation';
import { G, limbKind, P } from '../src/sim/genetics';
const [n = '21', ...seeds] = process.argv.slice(2);
for (const seed of seeds.length ? seeds : ['amber-reef-101']) {
  const sim = new Simulation(seed, Number(n)), cr = sim.creatures;
  while (sim.simYear < 200e6 && !sim.civ.historyActive) sim.step(15000);
  const kinds = [0, 0, 0, 0], heads = [0, 0, 0, 0];
  let sea = 0;
  for (const s of cr.species) {
    if (s.extinctYear >= 0 || !s.name) continue;
    if (cr.speciesMean(s.id, P.LandUse, true) <= 0.5) { sea++; continue; }
    const k = s.ref[G.LimbPairs]! > 0.12 ? limbKind(s.ref[G.LimbType]!) : 0;
    kinds[k]!++; heads[k]! += s.pop;
  }
  const all = heads.reduce((a, b) => a + b, 0) || 1;
  const builders = sim.civ.historyActive ? cr.species[sim.civ.settlements.find((t) => t.ruined < 0)?.species ?? -1] : undefined;
  console.log(`${seed} ${(sim.simYear / 1e6).toFixed(0)} My${sim.civ.historyActive ? '' : ' (no history)'}: land species limbless ${kinds[0]}, fins ${kinds[1]}, legs ${kinds[2]}, wings ${kinds[3]}; animals ${heads.map((x) => Math.round((100 * x) / all) + '%').join(' / ')}; sea species ${sea}; builders' limbs ${builders ? ['none', 'fins', 'legs', 'wings'][limbKind(builders.ref[G.LimbType]!)] : '-'}`);
}
