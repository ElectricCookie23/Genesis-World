// The world node grows from a seed, as the page's own worker grows it: the worker is run here without a browser,
// told to skip to a mark (the first fire, by default; or, given a number, to that age of history), and the world it then holds is saved and fingerprinted
// (printfn.cjs). nodepage.cjs asks a browser for the same and compares.
// Usage: npx tsx scripts/checks/worldprint.ts [seed] [mark] [parts to open, with commas] [loaded]     (prints one line of JSON)
//        OUT=world.json.gz writes the world reached as a ready-made age file (any seed, any age: for leftovers.ts)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { encodeSave } from '../../src/sim/portable';
import { Simulation } from '../../src/sim/simulation';
import { loadSimulation, packSave, saveSimulation, type SaveState } from '../../src/sim/snapshot';
const print = createRequire(import.meta.url)('./printfn.cjs') as (save: unknown, detail?: string[]) => unknown;
const seed = process.argv[2] || 'amber-reef-101', mark = process.argv[3] || 'first-fire', detail = (process.argv[4] || '').split(',').filter(Boolean);
// (with a fifth word, 'loaded': the saved world is loaded into a fresh one and that is fingerprinted, as a ready-made age is when the page opens it)
const loaded = process.argv[5] === 'loaded';
let skipping = false, asked = false, done = false;
const t0 = Date.now();
(globalThis as unknown as { self: unknown }).self = {
  postMessage(m: { type: string; stats?: { skipTo?: unknown }; slot?: string; save?: unknown; message?: string }) {
    if (m.type === 'error') { console.error('the worker says: ' + m.message); process.exit(1); }
    if (m.type === 'stats' && m.stats) {
      if (m.stats.skipTo !== undefined) skipping = true;
      else if (skipping && !asked) { asked = true; send({ type: 'save', name: 'print', slot: 'print' }); }
    }
    // (the process ends only when the whole line is written: a long one was cut off)
    if (m.type === 'saved' && m.slot === 'print') { done = true; let save = m.save as SaveState;
      // (with OUT=file the world is also written as a ready-made age is, for leftovers.ts and ageprint.ts to read)
      if (process.env.OUT) writeFileSync(process.env.OUT, gzipSync(Buffer.from(encodeSave(packSave(save)))));
      if (loaded) { const again = new Simulation(save.seed, save.gridN); loadSimulation(again, save); save = saveSimulation(again, 'print'); }
      process.stdout.write(JSON.stringify({ ...(print(save, detail) as object), seconds: Math.round((Date.now() - t0) / 1000) }) + '\n', () => process.exit(0)); }
  },
};
await import('../../src/sim/worker');
const send = (m: unknown): void => (globalThis as unknown as { self: { onmessage: (e: { data: unknown }) => void } }).self.onmessage({ data: m });
send({ type: 'init', seed });
// (a number for a mark is an age of history: the skip runs on until some country reaches it)
send(/^\d+$/.test(mark) ? { type: 'warp', years: 200e6, untilEra: Number(mark) } : { type: 'warp', years: 200e6, untilMark: mark });
while (!done && Date.now() - t0 < 40 * 60000) await new Promise((r) => setTimeout(r, 300));
if (!done) process.exit(1);
