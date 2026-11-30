// How fast a history goes, and how it ends, at a given stride: a small world is grown to history and walked on at
// the stride given (1 year, as at the pace of history; 25, as a skip to an age takes it) until it is settled or
// gone or has had fifteen thousand years. Prints the year of history at which each age was first reached, how the
// history ended and when, and what held it back: the dark ages, plagues, wars and collapses on the way.
// Usage: npx vite-node scripts/pace.ts <seed> [stride in years, default 1] [gridN, default 17]
import { Simulation } from '../src/sim/simulation';
import { ERAS } from '../src/sim/history/eras';
const [seed = 'amber-reef-101', stride = '1', n = '17'] = process.argv.slice(2);
const STRIDE = Math.max(1, Number(stride));
const sim = new Simulation(seed, Number(n));
for (let t = 0; t < 900e6 && !sim.civ.historyLive; t += 15000) sim.step(15000);
if (!sim.civ.historyLive) { console.log(`${seed}: no history in 900 million years`); process.exit(0); }
const began = sim.simYear, from = sim.events.events.length;
const reached: number[] = [];
let y = 0, top = -1;
for (; y < 15000 && sim.civ.historyLive; y += STRIDE) { sim.step(STRIDE); while (sim.civ.h.topEra > top) { top++; reached[top] = y; } }
const h = sim.civ.h, ev = sim.events.events.slice(from);
const count = (re: RegExp) => ev.filter((e) => re.test(e.type)).length;
const live = h.nations.filter((x) => x.ended < 0);
const how = !sim.civ.historyActive ? 'the people are gone' : (h.peace ?? -1) >= 0 ? `settled into the long peace ${Math.round(h.peace! - began)} years in` : 'still going at fifteen thousand years';
console.log(`${seed}, stride ${STRIDE}: ${how}; highest age ${top} (${ERAS[Math.max(0, top)]!.name}); ${live.length} countries living of ${h.nations.length}, ${sim.civ.settlements.filter((s) => s.ruined < 0).length} towns`);
console.log(`  ages first reached, in years of history: ${reached.map((r, i) => `${i}:${r}`).join('  ')}`);
console.log(`  on the way: knowledge lost ${count(/knowledge-lost/)}, dark ages ${count(/dark-age/)}, collapses ${count(/nation-collapse|nation-fall/)}, wars ${count(/^war$/)}, great plagues ${(h.plagues ?? []).length}, world wars ${(h.great ?? []).filter((g: { world?: boolean }) => g.world).length}`);
const peace = ev.find((e) => /long-peace|peace-begins|settled/.test(e.type)) ?? ev.filter((e) => e.importance >= 3).pop();
if (peace) console.log(`  last great notice: [${peace.type}] ${peace.title}: ${peace.description.slice(0, 220)}`);
