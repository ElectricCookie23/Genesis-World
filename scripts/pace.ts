// When does each chapter of the campaign come within reach? Plays worlds left alone and prints the year each goal is first met.
// Usage: npx vite-node scripts/pace.ts <gridN> <seed> [seed ...]
import { Simulation } from '../src/sim/simulation';

const [n = '24', ...seeds] = process.argv.slice(2);
for (const seed of seeds) {
  const sim = new Simulation(seed, Number(n)), met = new Map<string, number>(), w = sim.world;
  let most = 0;
  const check = (): void => {
    let land = 0, green = 0;
    for (let i = 0; i < w.elevation.length; i++) if (w.elevation[i]! > w.seaLevel) { land++; green += w.vegetation[i]!; }
    const live = sim.creatures.species.filter((s) => s.extinctYear < 0 && s.pop > 0);
    most = Math.max(most, live.length);
    const is: [string, boolean][] = [['plants on land', green / land > 0.01], ['an eighth green', green / land >= 0.125], ['an animal', live.length > 0], ['20 kinds', live.length >= 20], ['30 kinds', live.length >= 30], ['40 kinds', live.length >= 40], ['a people settles', sim.civ.settlements.length > 0]];
    for (const [k, v] of is) if (v && !met.has(k)) met.set(k, sim.simYear);
  };
  while (sim.simYear < 260e6 && !sim.civ.historyActive) { sim.step(15000); if (Math.floor(sim.simYear / 15000) % 10 === 0) check(); }
  check();
  console.log(`${seed}: ${[...met].map(([k, y]) => `${k} ${(y / 1e6).toFixed(1)}`).join(', ')} (most kinds ${most}; stopped at ${(sim.simYear / 1e6).toFixed(0)} My)`);
}
