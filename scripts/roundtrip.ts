// Is everything a late history holds in its save? A small world is grown to history and on for some thousands of
// years, saved, and the save loaded into a new world. The two are then compared field by field, everything they
// hold (every record, map and array: not only the digest), at once and again after both have gone on for some
// centuries the same way. Whatever one has and the other has not, or holds differently, is printed by where it is.
// A thing the save leaves out shows here as a difference at once or as a history that parts ways afterwards.
// Usage: npx vite-node scripts/roundtrip.ts <seed> [years of history before saving, default 4000] [years after, default 300] [gridN, default 17]
//    or: npx vite-node scripts/roundtrip.ts <seed> pre:<million years> <million years after> [gridN]   (before any history)
import { Simulation } from '../src/sim/simulation';
import { loadSimulation, packSave, saveSimulation } from '../src/sim/snapshot';
const [seed = 'amber-reef-101', before = '4000', after = '300', n = '17'] = process.argv.slice(2);
const a = new Simulation(seed, Number(n));
// ("pre:60" saves sixty million years in, long before any history, and goes on in the steps the fast speeds take)
const pre = before.startsWith('pre:') ? Number(before.slice(4)) * 1e6 : 0;
if (pre) { for (let t = 0; t < pre; t += 15000) a.step(15000); }
else { for (let t = 0; t < 900e6 && !a.civ.historyLive; t += 15000) a.step(15000); for (let y = 0; y < Number(before); y += 25) a.step(25); }
const on = (x: Simulation, y: Simulation): void => { if (pre) for (let t = 0; t < Number(after) * 1e6; t += 15000) { x.step(15000); y.step(15000); } else for (let k = 0; k < Number(after); k++) { x.step(1); y.step(1); } };
const diff = (x: unknown, y: unknown): Map<string, { count: number; eg: string }> => {
  const out = new Map<string, { count: number; eg: string }>();
  const note = (path: string, eg: string): void => { const key = path.replace(/\.[0-9]+(?=\.|$)/g, '[]').replace(/\.#[^.]+/g, '.#key'); const f = out.get(key); if (f) f.count++; else out.set(key, { count: 1, eg: `${path}: ${eg}` }); };
  const seen = new Set<unknown>();
  const go = (p: unknown, q: unknown, path: string, depth: number): void => {
    if (typeof p === 'function' || typeof q === 'function') return;
    if (p === q) return;
    if (typeof p !== typeof q || p === null || q === null || typeof p !== 'object') { if (!(typeof p === 'number' && typeof q === 'number' && Number.isNaN(p) && Number.isNaN(q))) note(path, `${String(p).slice(0, 40)} against ${String(q).slice(0, 40)}`); return; }
    if (depth > 12 || seen.has(p)) return;
    seen.add(p);
    if (ArrayBuffer.isView(p) || ArrayBuffer.isView(q)) {
      const u = p as unknown as ArrayLike<number>, v = q as unknown as ArrayLike<number>;
      if (!ArrayBuffer.isView(p) || !ArrayBuffer.isView(q) || u.length !== v.length) { note(path, `arrays of ${u.length} and ${v.length}`); return; }
      let bad = 0, at = -1; for (let i = 0; i < u.length; i++) if (u[i] !== v[i] && !(Number.isNaN(u[i]!) && Number.isNaN(v[i]!))) { bad++; if (at < 0) at = i; }
      if (bad) note(path, `${bad} of ${u.length} differ, first at ${at}: ${u[at]} against ${v[at]}`);
      return;
    }
    if (p instanceof Map || q instanceof Map) {
      if (!(p instanceof Map) || !(q instanceof Map)) { note(path, 'a map against something else'); return; }
      for (const [k, v] of p) { if (!q.has(k)) note(`${path}.#${String(k)}`, 'only in the first'); else go(v, q.get(k), `${path}.#${String(k)}`, depth + 1); }
      for (const k of q.keys()) if (!p.has(k)) note(`${path}.#${String(k)}`, 'only in the loaded one');
      return;
    }
    if (p instanceof Set || q instanceof Set) { const u = [...(p as Set<unknown>)], v = [...(q as Set<unknown>)]; if (u.length !== v.length || u.some((e, i) => e !== v[i])) note(path, `sets of ${u.length} and ${v.length}`); return; }
    if (Array.isArray(p) || Array.isArray(q)) {
      if (!Array.isArray(p) || !Array.isArray(q)) { note(path, 'a list against something else'); return; }
      if (p.length !== q.length) note(path, `lists of ${p.length} and ${q.length}`);
      for (let i = 0; i < Math.min(p.length, q.length); i++) go(p[i], q[i], `${path}.${i}`, depth + 1);
      return;
    }
    const po = p as Record<string, unknown>, qo = q as Record<string, unknown>;
    for (const k of new Set([...Object.keys(po), ...Object.keys(qo)])) {
      // (working space, timers and the lists rebuilt at every step are not state)
      if (k === 'scratch' || k === 'prof' || k === 'regionStart' || k === 'regionList' || k === 'regionFill') continue;
      if (typeof po[k] === 'function' || typeof qo[k] === 'function') continue;
      // (a field that is there and undefined is the same as one that is not there)
      if (po[k] === undefined && qo[k] === undefined) continue;
      go(po[k], qo[k], `${path}.${k}`, depth + 1);
    }
  };
  go(x, y, 'sim', 0);
  return out;
};
const show = (label: string, d: Map<string, { count: number; eg: string }>): void => { console.log(`${label}: ${d.size} places differ`); for (const [path, f] of [...d].sort((p, q) => q[1].count - p[1].count).slice(0, 30)) console.log(`  ${String(f.count).padStart(6)}  ${path}   e.g. ${f.eg.slice(0, 150)}`); };
// (the kept copy first: the comparison after it moves the original on)
for (const [kind, save] of [['a kept copy', packSave(saveSimulation(a, 'kept'))], ['a save', saveSimulation(a, 'whole')]] as const) {
  const b = new Simulation(seed, Number(n));
  loadSimulation(b, save);
  console.log(`\n${seed}, ${pre ? `${pre / 1e6} million years old` : `${before} years into its history`} (age ${a.civ.h.topEra}, ${a.civ.h.nations.length} countries, ${a.events.events.length} events), loaded from ${kind}`);
  show('at once', diff(a, b));
  if (kind === 'a kept copy') continue;
  const c = new Simulation(seed, Number(n));
  loadSimulation(c, saveSimulation(a, 'again'));
  on(b, c);
  show(`two loaded copies, ${after}${pre ? " million" : ""} years on`, diff(b, c));
  // the world that was never saved goes on beside one that was loaded: last, because it moves the original
  const d = new Simulation(seed, Number(n));
  loadSimulation(d, saveSimulation(a, 'last'));
  on(a, d);
  show(`the original and a loaded copy, ${after}${pre ? " million" : ""} years on`, diff(a, d));
  console.log('digests', a.digest() === d.digest() ? 'agree' : 'DIFFER', '| events', a.events.events.length, 'and', d.events.events.length);
}
