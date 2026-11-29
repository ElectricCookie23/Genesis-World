// How a skip to the last age ends in a given world, walked the way the worker walks it: in boundary steps until
// history begins, then 25 years at a time until a people reaches the age, or the skip stops by itself (the people
// are gone, have settled into the long peace short of the age, or have had forty thousand years without reaching it).
// Prints the outcome, the age reached and the years of history walked. For finding worlds in which to see each
// ending in the page.
// Usage: npx vite-node scripts/skipscan.ts <seed> [age, default the last]
import { Simulation } from '../src/sim/simulation';
import { ERAS } from '../src/sim/history/eras';
import { skipStop } from '../src/sim/skip';
const [seed = 'amber-reef-101', ageArg = ''] = process.argv.slice(2);
const era = ageArg ? Number(ageArg) : ERAS.length - 1;
const sim = new Simulation(seed);
const t0 = Date.now();
let seen = false, lived = 0, why = '';
for (let t = 0; t < 1.5e9; ) {
  const live = sim.civ.historyLive;
  const d = live ? 25 : 15000;
  sim.step(d); t += d;
  if (sim.civ.historyLive && sim.civ.h.topEra >= era) { why = 'reached'; break; }
  if (live) { seen = true; lived += d; }
  const stop = skipStop(seen, sim.civ.historyActive, sim.civ.historyLive, lived);
  if (stop) { why = stop; break; }
}
console.log(`${seed}: ${why || 'nothing in 1.5 billion years'}; age reached ${sim.civ.h.topEra} (${ERAS[Math.max(0, sim.civ.h.topEra)]?.name}) of ${era}; ${lived} years of history walked; world year ${(sim.simYear / 1e6).toFixed(2)} My; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
