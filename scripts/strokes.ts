// What an Experiment's stroke does to a people: a small world is grown until history is under way, the stroke is
// given a number of times at once (heat, iceage, flood, meteor; 0 times is the world left alone, to compare with),
// and the warmth of the land, the ice, the towns, the people and what their land can feed are printed 25, 100, 500,
// 1,000, 2,000 and 4,000 years on.
// Usage: npx vite-node scripts/strokes.ts <seed> <heat|iceage|flood|meteor> <times> [gridN, default 17]
import { Simulation } from '../src/sim/simulation';
const [seed = 'amber-reef-101', tool = 'heat', times = '6', n = '17'] = process.argv.slice(2);
const sim = new Simulation(seed, Number(n));
for (let t = 0; t < 600e6 && !sim.civ.historyLive; t += 15000) sim.step(15000);
for (let i = 0; i < 40; i++) sim.step(25);
const civ = sim.civ as unknown as { capacity(s: unknown, st: unknown): number; settlements: { ruined: number; pop: number }[] };
const line = (label: string) => { const live = civ.settlements.filter((s) => s.ruined < 0); const reg = sim.regions; let fert = 0, lt = 0, k = 0; for (let r = 0; r < reg.fertility.length; r++) if (reg.land[r]! > 0.3) { fert += reg.fertility[r]!; lt += reg.landTemp[r]!; k++; } console.log(label.padEnd(18), 'mean temp', sim.climate.meanTemp.toFixed(1), 'land', (lt / k).toFixed(1), 'fertility', (fert / k).toFixed(3), 'ice', sim.climate.iceFraction.toFixed(2), 'towns', live.length, 'people', live.reduce((a, s) => a + s.pop, 0).toFixed(0), 'room', live.reduce((a, s) => a + civ.capacity(sim, s), 0).toFixed(0), 'era', sim.civ.h.topEra); };
line('before');
for (let i = 0; i < Number(times); i++) sim.intervene(tool, 0, 1);
for (const y of [25, 100, 500, 1000, 2000, 4000]) { while (sim.simYear % 1e9 >= 0) { sim.step(25); if (((sim as unknown as { _y?: number })._y = ((sim as unknown as { _y?: number })._y ?? 0) + 25) >= y) break; } line(`${tool} x${times} +${y}y`); }
