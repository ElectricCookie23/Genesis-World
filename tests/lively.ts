// A world for tests that need a busy history. Evolution decides how a world's peoples fare, so any change to it (or
// another kind of processor) makes a given seed's history rich or poor: tests ask for a busy world, not for a seed.
import { Simulation } from '../src/sim/simulation';

const SEEDS = ['red-delta-5', 'pale-moss-12', 'amber-reef-101', 'slate-iris-707', 'iron-coast-77', 'ember-moss-404', 'violet-dune-7', 'coral-dune-303'];

/** The first of the seeds' worlds (21 across, run `years` past the dawn, `step` at a time) that will do. */
export function livelyWorld(years: number, will: (sim: Simulation) => boolean = busy, step = 5): Simulation {
  for (const seed of SEEDS) {
    const sim = new Simulation(seed, 21);
    for (let t = 0; t < 200e6 && !sim.civ.historyActive; t += 15000) sim.step(15000);
    if (!sim.civ.historyActive) continue;
    for (let y = 0; y < years; y += step) sim.step(step);
    if (will(sim)) return sim;
  }
  throw new Error(`none of ${SEEDS.length} worlds has the history this test needs: the histories have grown poor`);
}

/** Many countries, wars between them, and an age of cities. */
function busy(sim: Simulation): boolean {
  const wars = sim.events.events.filter((e) => e.type === 'war' && Number(e.data?.nation ?? -1) >= 0 && Number(e.data?.foe ?? -1) >= 0 && e.data!.nation !== e.data!.foe);
  return sim.civ.h.nations.length >= 15 && wars.length >= 8 && sim.civ.h.topEra >= 5;
}
