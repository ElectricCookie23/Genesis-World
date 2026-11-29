// An Experiment put down on the largest town of a small world: the world is grown until history is under way and
// left for a while so that the town is built of something, then the stroke is given once on the town's own place
// ('none' leaves the world alone, to compare with). Printed 1, 10, 100 and 500 years on: the town's people and
// scars, all towns and people, the sea and the share of land, how high the town stands above the sea, what grows
// at it, and the kinds of events since the stroke.
// Usage: npx vite-node scripts/aim.ts <seed> <none|lightning|mountain|flood|plague|meteor|burst|tilt|...> [gridN, default 17] [years of history first, default 1500]
import { Simulation } from '../src/sim/simulation';
const [seed = 'amber-reef-101', tool = 'lightning', n = '17', wait = '1500'] = process.argv.slice(2);
const sim = new Simulation(seed, Number(n));
for (let t = 0; t < 600e6 && !sim.civ.historyLive; t += 15000) sim.step(15000);
for (let i = 0; i < Number(wait); i++) sim.step(1);
const live = () => sim.civ.settlements.filter((s) => s.ruined < 0);
const town = [...live()].sort((a, b) => b.pop - a.pop)[0]!;
const w = sim.world;
const land = () => { let k = 0; for (let i = 0; i < w.elevation.length; i++) if (w.elevation[i]! > w.seaLevel) k++; return k / w.elevation.length; };
const state = (label: string) => console.log(label.padEnd(10), `town ${town.name} pop ${town.pop.toFixed(1)}${town.ruined >= 0 ? ' RUINED' : ''} scars ${(town.scars ?? []).map((s) => `${s.kind}:${s.share.toFixed(2)}`).join(',') || 'none'} | towns ${live().length} people ${live().reduce((a, s) => a + s.pop, 0).toFixed(0)} | sea ${w.seaLevel.toFixed(3)} land ${(land() * 100).toFixed(1)}% town height above sea ${(w.elevation[town.cell]! - w.seaLevel).toFixed(2)} | veg at town ${w.vegetation[town.cell]!.toFixed(2)}`);
state('before');
const from = sim.events.events.length;
if (tool !== 'none') sim.intervene(tool, town.cell, 1);
let done = 0;
for (const y of [1, 10, 100, 500]) {
  while (done < y) { sim.step(1); done++; }
  state(`+${y}y`);
  if (y === 10 || y === 100) { const types = new Map<string, number>(); for (const e of sim.events.events.slice(from)) types.set(e.type, (types.get(e.type) ?? 0) + 1); console.log('           events since:', [...types].map(([t, c]) => `${t}${c > 1 ? ' x' + c : ''}`).join(', ').slice(0, 300)); }
}
