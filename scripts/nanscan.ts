// A finished history's whole state walked for numbers that are not numbers: NaN or an infinity in any field of any
// record, or anywhere in any array of the world, the climate, the animals, the plants and the history. Such a value
// can sit unnoticed until something reads it. A small world is grown to history and walked 25 years at a time until
// its people reach the last age or settle; the state is walked at four moments on the way and at the end, and each
// place a bad number is found is printed once with how many there are.
// Usage: npx vite-node scripts/nanscan.ts <seed> [gridN, default 17] [years of history at most, default 12000] [stride in years, default 25]
import { Simulation } from '../src/sim/simulation';
const [seed = 'amber-reef-101', n = '17', most = '12000', stride = '25'] = process.argv.slice(2);
// (the stride history is walked in: 25 years as a skip to an age takes it, or 1 as at the pace of history, where more is told)
const STRIDE = Math.max(1, Number(stride));
const sim = new Simulation(seed, Number(n));
const found = new Map<string, { count: number; first: string }>();
const note = (path: string, count: number, when: string): void => { const key = path.replace(/\.[0-9]+(?=\.|$)/g, '[]'); const f = found.get(key); if (f) f.count += count; else found.set(key, { count, first: when }); };
let looked = 0;
const walk = (when: string): void => {
  const seen = new Set<unknown>();
  const go = (x: unknown, path: string, depth: number): void => {
    if (typeof x === 'number') { looked++; if (!Number.isFinite(x)) note(`${path} = ${x}`, 1, when); return; }
    if (!x || typeof x !== 'object' || depth > 9 || seen.has(x)) return;
    seen.add(x);
    if (ArrayBuffer.isView(x)) {
      if (x instanceof Float32Array || x instanceof Float64Array) { let bad = 0; for (let i = 0; i < x.length; i++) if (!Number.isFinite(x[i]!)) bad++; looked += x.length; if (bad) note(`${path} (an array of ${x.length})`, bad, when); }
      return;
    }
    if (x instanceof Map) { for (const [k, v] of x) { if (typeof k === 'number' && !Number.isFinite(k)) note(`${path} (a key)`, 1, when); go(v, `${path}.${typeof k === 'number' ? 0 : String(k)}`, depth + 1); } return; }
    if (x instanceof Set) { for (const v of x) go(v, `${path}.0`, depth + 1); return; }
    if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) go(x[i], `${path}.${i}`, depth + 1); return; }
    for (const [k, v] of Object.entries(x)) { if (typeof v === 'function') continue; go(v, `${path}.${k}`, depth + 1); }
  };
  go(sim, 'sim', 0);
};
for (let t = 0; t < 900e6 && !sim.civ.historyLive; t += 15000) sim.step(15000);
walk('at the dawn of history');
let y = 0;
for (; y < Number(most) && sim.civ.historyLive && sim.civ.h.topEra < 9; y += STRIDE) { sim.step(STRIDE); if (y > 0 && y % 2000 === 0) walk(`${y} years in`); }
for (let k = 0; k < 600 && sim.civ.historyActive; k += 25) sim.step(25);
walk('at the end');
console.log(`${seed}: ${y} years of history, age reached ${sim.civ.h.topEra}; ${looked.toLocaleString('en-US')} numbers looked at; ${found.size} places with a bad one`);
for (const [path, f] of [...found].sort((a, b) => b[1].count - a[1].count).slice(0, 40)) console.log(`  ${String(f.count).padStart(7)}  ${path}   (first ${f.first})`);
