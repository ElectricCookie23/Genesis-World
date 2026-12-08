// What only code can do to a text. Every event of a world (title and telling), every article of its archive (of
// people, the newest 2,500) and every country's records are read for: a leaked "undefined", "NaN" or "null", a
// number below zero where a year or a count should stand, two spaces, a space before a stop, two stops, a small
// word twice ("of of"), a name that came out empty ("of and"), empty brackets, a sentence that begins small, one
// with a plural ("1 towns"), a long number without its commas. It does not judge wording (that is the Mac's):
// only what no writer wrote. On 2026-12-07, in both seeds' late ages (28,664 events and 6,028 articles in the
// published last age of amber-reef-101): nothing.
// Usage: npx tsx scripts/checks/textsweep.ts <file.json.gz>     (a ready-made age file, as for leftovers.ts)
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decodeSave } from '../../src/sim/portable';
import { Simulation } from '../../src/sim/simulation';
import { loadSimulation } from '../../src/sim/snapshot';
import { article, archiveIndex, records } from '../../src/sim/memory';
const save = decodeSave(gunzipSync(readFileSync(process.argv[2]!)).toString());
const sim = new Simulation(save.seed, save.gridN);
loadSimulation(sim, save);
const out: Record<string, number> = {}; const ex: Record<string, string[]> = {};
const say = (k: string, e: string) => { out[k] = (out[k] ?? 0) + 1; (ex[k] ??= []).length < 3 && ex[k]!.push(String(e).slice(0, 170)); };
const RULES: [string, RegExp][] = [
  ['undefined/NaN/null/object', /undefined|NaN|\bnull\b|\[object|Infinity/],
  ['a number below zero', /(^|[^\w.,])-\d/],
  ['two spaces', / {2,}/], ['space before a stop or comma', / [.,;:!?](\s|$)/], ['two stops', /[^.]\.\.(?!\.)|,,|\.,|,\./],
  ['a word twice', /\b(the|a|an|of|in|to|and|is|its|was|by|for|with|from|at|on) \1\b/i],
  ['empty name between words', /\b(of|and|in|from|to|by|with|at) (and|,|\.|;|:)|""|'' /],
  ['empty brackets', /\(\s*\)|\[\s*\]/], ['a stop then a small letter', /[a-z]\. [a-z]/],
  ['starts small or with a space', /^[a-z\s]/], ['one with a plural: "1 towns"', /\b1 (towns|countries|nations|reigns|years|wars|ships|cities|kinds|people|settlements|languages)\b/],
  ['long number without commas', /(?<![\d,.])\d{5,}(?![\d,])/],
];
const read = (where: string, text: string, skip: string[] = []) => { for (const [k, re] of RULES) { if (skip.includes(k)) continue; const m = re.exec(text); if (m) say(`${where}: ${k}`, '…' + text.slice(Math.max(0, m.index - 60), m.index + 60) + '…'); } };
const ev = sim.events.events; let nEv = 0;
for (const e of ev) { if (!e) continue; nEv++; read('event title', e.title, ['a stop then a small letter']); read('event text', e.description); }
let nArt = 0;
const flat = (ps: any[]) => ps.map((x) => typeof x === 'string' ? x : 'text' in x ? x.text : '1').join('');
for (const g of archiveIndex(sim)) for (const e of g.kind === 'person' ? g.entries.slice(-2500) : g.entries) { const a = article(sim, { kind: g.kind, id: e.id }); if (!a) continue; nArt++;
  read(`article title (${g.label})`, a.title, ['a stop then a small letter']); read(`article label (${g.label})`, a.label, ['starts small or with a space']);
  for (const r of a.box) read(`article fact "${r.key}" (${g.label})`, flat(r.value), ['starts small or with a space', 'long number without commas']);
  for (const p of a.body) read(`article text (${g.label})`, flat(p), ['long number without commas']); }
let nRec = 0;
for (const n of sim.civ.h.nations) { let r; try { r = records(sim, n.id); } catch (err) { say('records() threw', `${n.name}: ${err}`); continue; } if (!r) continue; nRec++; read('records name', r.name + ' ' + r.historian, ['starts small or with a space']); for (const x of r.entries) for (const k of Object.keys(x)) if (typeof (x as any)[k] === 'string') read(`records entry .${k}`, (x as any)[k], ['starts small or with a space']); }
console.log(`${save.seed} year ${Math.round(sim.simYear)}: ${nEv} events, ${nArt} articles, ${nRec} countries' records read`);
const found = Object.keys(out).length;
console.log(found ? Object.entries(out).sort((a, b) => b[1] - a[1]).map(([k, v]) => `  ${v} x ${k}\n      ${ex[k]!.join('\n      ')}`).join('\n') : 'NO TEXT HOLDS WHAT ONLY CODE COULD HAVE PUT THERE');
if (found) console.log(`${found} KINDS OF ODDITY`);
process.exitCode = found ? 1 : 0;