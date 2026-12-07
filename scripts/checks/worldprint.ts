// The world node grows from a seed, as the page's own worker grows it: the worker is run here without a browser,
// told to skip to a mark (the first fire, by default; or, given a number, to that age of history), and the world it then holds is saved and fingerprinted
// (printfn.cjs). nodepage.cjs asks a browser for the same and compares.
// Usage: npx tsx scripts/checks/worldprint.ts [seed] [mark] [parts to open, with commas]     (prints one line of JSON)
import { createRequire } from 'node:module';
const print = createRequire(import.meta.url)('./printfn.cjs') as (save: unknown, detail?: string[]) => unknown;
const seed = process.argv[2] || 'amber-reef-101', mark = process.argv[3] || 'first-fire', detail = (process.argv[4] || '').split(',').filter(Boolean);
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
    if (m.type === 'saved' && m.slot === 'print') { done = true; process.stdout.write(JSON.stringify({ ...(print(m.save, detail) as object), seconds: Math.round((Date.now() - t0) / 1000) }) + '\n', () => process.exit(0)); }
  },
};
await import('../../src/sim/worker');
const send = (m: unknown): void => (globalThis as unknown as { self: { onmessage: (e: { data: unknown }) => void } }).self.onmessage({ data: m });
send({ type: 'init', seed });
// (a number for a mark is an age of history: the skip runs on until some country reaches it)
send(/^\d+$/.test(mark) ? { type: 'warp', years: 200e6, untilEra: Number(mark) } : { type: 'warp', years: 200e6, untilMark: mark });
while (!done && Date.now() - t0 < 40 * 60000) await new Promise((r) => setTimeout(r, 300));
if (!done) process.exit(1);
