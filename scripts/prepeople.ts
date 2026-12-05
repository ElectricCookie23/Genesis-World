// Before its people, what does a world say? Every title and text a world writes before its first settlement, and
// everything a world of animals writes when walked a year at a time (some things, the weather's bad years among
// them, happen only at that pace), read for words that need people: towns, streets, crops, wells, writing, kings,
// ships. Most of what it prints is figure of speech ("a wall of water", "the magnetic field") and is for a reader
// to judge; a card that says "fields and low streets are under brown water" in a world 44 million years old is not.
// Usage: npx vite-node scripts/prepeople.ts <gridN> <seed> [seed ...]
import { Simulation } from '../src/sim/simulation';

const [nArg = '24', ...seedArgs] = process.argv.slice(2);
const seeds = seedArgs.length ? seedArgs : ['amber-reef-101'];
const WORDS = /\b(town|towns|city|cities|village|street|streets|field|fields|crop|crops|harvest|harvests|well|wells|wall|walls|written|write|wrote|record|records|recorded|country|countries|nation|nations|king|queen|people|peoples|farmer|farmers|herders?|sailors?|ships?|priests?|temple|market|road|roads|houses?|roofs?|stores|stored|sleep|children|families|army|armies|soldiers?|scholars?|books?|maps?|named|called|remember(ed)?|legend|story|stories|done about|driven)\b/i;
type Found = Map<string, { n: number; eg: string }>;
const read = (found: Found, type: string, texts: string[]): void => {
  for (const t of texts) { const m = WORDS.exec(t); if (m) { const k = `${type}: "${m[0].toLowerCase()}"`; const f = found.get(k) ?? { n: 0, eg: t.slice(0, 200) }; f.n++; found.set(k, f); } }
};
const print = (found: Found): void => { for (const [k, f] of [...found].sort((a, b) => b[1].n - a[1].n).slice(0, 40)) console.log(`   ${String(f.n).padStart(4)}  ${k}   e.g. ${f.eg}`); };

for (const seed of seeds) {
  // the whole time before the first settlement, at the pace of ages
  const sim = new Simulation(seed, Number(nArg));
  while (sim.simYear < 400e6 && sim.civ.settlements.length === 0) sim.step(15000);
  const firstTown = sim.events.events.find((e) => e.type === 'settlement')?.id ?? sim.events.events.length;
  const found: Found = new Map();
  for (const e of sim.events.events) { if (e.id >= firstTown) break; read(found, e.type, [e.title, e.description]); }
  console.log(`${seed}: ${firstTown} events before the first settlement (year ${Math.round(sim.simYear / 1e6)} My); ${found.size} kinds of people's word`);
  print(found);
  // a world of animals a year at a time for five thousand years, carbon poured into the air half way
  const slow = new Simulation(seed, Number(nArg));
  while (slow.simYear < 400e6 && slow.creatures.species.filter((s) => s.extinctYear < 0 && s.pop > 0).length < 20) slow.step(15000);
  const from = slow.events.events.length, y0 = slow.simYear, found2: Found = new Map();
  for (let y = 0; y < 5000 && slow.civ.settlements.length === 0; y++) { if (y === 2500) slow.intervene('carbon', 0, 1); slow.step(1); }
  for (const e of slow.events.events.slice(from)) read(found2, e.type, [e.title, e.description]);
  console.log(`${seed}: among animals from year ${Math.round(y0 / 1e6)} My, ${Math.round(slow.simYear - y0)} years a year at a time, ${slow.events.events.length - from} events; ${found2.size} kinds of people's word`);
  print(found2);
}
