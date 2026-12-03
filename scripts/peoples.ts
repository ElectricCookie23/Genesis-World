// How far does a world's first people get? For each seed, five thousand years after the dawn: countries, towns, people,
// the age reached, how the history stands, and what the people had to work with (the size and warmth of their continent).
// For judging a change to evolution or land by what it does to the histories that follow.
// Usage: npx vite-node scripts/peoples.ts <gridN> <seed> [seed ...]
import { Simulation } from '../src/sim/simulation';
import { G } from '../src/sim/genetics';
import { vision } from '../src/sim/senses';
const [n = '21', ...seeds] = process.argv.slice(2);
for (const seed of seeds.length ? seeds : ['amber-reef-101']) {
  const sim = new Simulation(seed, Number(n)), w = sim.world, g = sim.grid;
  while (sim.simYear < 300e6 && !sim.civ.historyActive) sim.step(15000);
  if (!sim.civ.historyActive) { console.log(`${seed}: no history by 300 My`); continue; }
  const dawn = sim.simYear, first = sim.civ.settlements.find((t) => t.ruined < 0)!, s = sim.creatures.species[first.species]!, regions = s.regions;
  const seen = new Set([first.cell]), queue = [first.cell];
  let warm = 0, cold = 0;
  for (const c of queue) { if (w.temperature[c]! > 2 && w.temperature[c]! < 30) warm++; else cold++; for (let k = 0; k < g.ncount[c]!; k++) { const b = g.neighbors[c * 6 + k]!; if (!seen.has(b) && w.elevation[b]! > w.seaLevel) { seen.add(b); queue.push(b); } } }
  for (let y = 0; y < 5000; y += 5) sim.step(5);
  const h = sim.civ.h, towns = sim.civ.settlements.filter((t) => t.ruined < 0);
  console.log(`${seed} dawn ${(dawn / 1e6).toFixed(0)} My: +5000 y ${h.nations.length} countries ever (${h.nations.filter((x) => x.ended < 0).length} now), ${towns.length} towns, ${Math.round(towns.reduce((a, t) => a + t.pop, 0))}k people, age ${h.topEra}, peace ${h.peace ?? -1}, ${(h.wars ?? []).length} wars kept | continent ${((100 * seen.size) / g.count).toFixed(0)}% of the world, ${Math.round((100 * warm) / (warm + cold))}% of it mild; the people lived in ${regions} regions, heat/cold tolerance ${s.ref[G.HeatTol]!.toFixed(2)}/${s.ref[G.ColdTol]!.toFixed(2)}, sight ${vision(s.ref).acuity.toFixed(2)} (eyes ${s.ref[G.EyeCount]!.toFixed(2)}/${s.ref[G.EyeSize]!.toFixed(2)}/${s.ref[G.Sight]!.toFixed(2)}, night ${s.ref[G.Nocturnal]!.toFixed(2)}), mind ${s.ref[G.Intelligence]!.toFixed(2)}, aggression ${s.ref[G.Aggression]!.toFixed(2)}`);
}
