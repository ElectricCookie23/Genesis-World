// Ready-made worlds: one seed taken from nothing to each age in turn, saved at the start of each as a file the page
// can load in a few seconds. Usage: npx vite-node scripts/makeworlds.ts <seed> <outdir> [gridN] [last age index]
// Writes <outdir>/<seed>/<n>-<age>.json.gz and <outdir>/<seed>/index.json. Takes ten minutes or so at full size.
import { gzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { Simulation } from '../src/sim/simulation';
import { saveSimulation, loadSimulation, packSave } from '../src/sim/snapshot';
import { encodeSave, decodeSave } from '../src/sim/portable';
import { ERAS } from '../src/sim/history/eras';

const [seed = 'amber-reef-101', out = 'public/worlds', gridArg, lastArg] = process.argv.slice(2);
const gridN = gridArg ? Number(gridArg) : undefined, lastAge = lastArg ? Number(lastArg) : ERAS.length - 1;
/** Field by field (a comparison of the two as bytes is thrown by how each happens to share its parts). */
function sameData(x: unknown, y: unknown): boolean {
  // (a number is compared as a number: written out as bytes, a whole number kept one way inside the engine and the
  // same number kept another are different, and that stopped the first published run at its first world)
  if (x === null || typeof x !== 'object') return Object.is(x, y);
  if (ArrayBuffer.isView(x)) return ArrayBuffer.isView(y) && x.constructor === y.constructor && Buffer.from(x.buffer, x.byteOffset, x.byteLength).equals(Buffer.from(y.buffer, y.byteOffset, y.byteLength));
  if (y === null || typeof y !== 'object') return false;
  const a = x as Record<string, unknown>, b = y as Record<string, unknown>;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!sameData(a[k], b[k])) return false;
  return true;
}
const dir = `${out}/${seed}`;
mkdirSync(dir, { recursive: true });
const sim = new Simulation(seed, gridN);
const t0 = Date.now();
const index: { key: string; name: string; year: number; file: string; bytes: number; towns: number; species: number }[] = [];
const keep = (key: string, name: string): void => {
  const save = packSave(saveSimulation(sim, name));
  const text = encodeSave(save);
  // what is written must load back as the same world
  // (as the same save loads without being written out: a world just loaded is not, field for field, the world it was
  // saved from, because some things are worked out afresh on loading)
  const back = new Simulation(seed, gridN), direct = new Simulation(seed, gridN);
  loadSimulation(back, decodeSave(text));
  loadSimulation(direct, save);
  const same = sameData(saveSimulation(back, name).data, saveSimulation(direct, name).data);
  if (!same) { console.log(`${name}: the file does not read back as it was written`); process.exit(1); }
  const gz = gzipSync(Buffer.from(text), { level: 9 });
  const file = `${index.length}-${key}.json.gz`;
  writeFileSync(`${dir}/${file}`, gz);
  index.push({ key, name, year: sim.simYear, file, bytes: gz.length, towns: sim.civ.settlements.filter((s) => s.ruined < 0).length, species: sim.creatures.species.filter((s) => s.extinctYear < 0).length });
  console.log(`${name}: year ${(sim.simYear / 1e6).toFixed(3)} My, ${(text.length / 1e6).toFixed(1)} MB as text, ${(gz.length / 1e6).toFixed(2)} MB packed, loads back ${same ? 'the same' : 'DIFFERENT'}; ${Math.round((Date.now() - t0) / 1000)} s`);
};
// before history: the first animals, and the eve of history
// (the year of each is told apart only from history on, so before it an age is kept at what first makes it one)
const before: [key: string, name: string, when: () => boolean][] = [
  ['life', 'First life', () => sim.stage === 'microbes'],
  ['seas', 'Green seas', () => sim.stage === 'algae'],
  ['animals', 'A world of animals', () => sim.stage === 'animals' && sim.creatures.species.filter((s) => s.extinctYear < 0).length >= 12],
  ['land', 'Green on the land', () => sim.milestones.has('first-land-plant')],
  ['giants', 'A world of giants', () => sim.milestones.has('first-giant')],
  ['fires', 'The first fires', () => sim.milestones.has('first-fire')],
];
while (sim.simYear < 600e6 && !sim.civ.historyActive) {
  sim.step(15000 - (sim.simYear % 15000) || 15000);
  for (const b of [...before]) if (!sim.civ.historyActive && b[2]()) { before.splice(before.indexOf(b), 1); keep(b[0], b[1]); }
}
if (!sim.civ.historyActive) { console.log('no history in this world'); process.exit(1); }
// history: on through the ages, a year or so at a time, as a skip to an age goes
const slug = (e: number): string => ERAS[e]!.name.toLowerCase().replace(/^age (of )?/, '').replace(/\s+/g, '-');
let era = sim.civ.h.topEra, years = 0;
keep(slug(era), ERAS[era]!.name);
// (180,000 years, three times what it was: the far future runs three times slower since bdae9b6, and the last five ages
// were no longer reached, so the site had 15 of its 20)
while (era < lastAge && years < 180000 && sim.civ.historyLive) {
  sim.step(25); years += 25;
  if (sim.civ.h.topEra > era) { era = sim.civ.h.topEra; keep(slug(era), ERAS[era]!.name); }
}
writeFileSync(`${dir}/index.json`, JSON.stringify({ seed, gridN: sim.grid.n, made: new Date().toISOString().slice(0, 10), ages: index }, null, 1));
console.log(`reached ${ERAS[era]!.name} after ${years} years of history; total ${(index.reduce((a, x) => a + x.bytes, 0) / 1e6).toFixed(1)} MB in ${index.length} files`);
