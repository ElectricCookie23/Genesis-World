// Every sentence a whole history writes, read for the faults a machine makes: a blank left unfilled, "undefined",
// "NaN", a count that does not agree with its noun ("1 years"), a word written twice, stray punctuation, an empty
// name, a number with a long tail of decimals. A small world is grown to history and walked 25 years at a time until
// its people reach the last age or settle; every event's title and description is scanned, and every name and
// saying the history keeps on its countries, towns and the rest, and what is written on request (the archive's
// articles, citizens' lives, museums, records, battles, eyewitnesses), and each kind of fault is printed with how often it occurs and three examples.
// Usage: npx vite-node scripts/textscan.ts <seed> [gridN, default 17] [years of history at most, default 12000] [stride in years, default 25]
import { Simulation } from '../src/sim/simulation';
import { archiveIndex, article, records, type Piece } from '../src/sim/memory';
import { battle, citizenLife, museum, witness } from '../src/sim/ground';
const [seed = 'amber-reef-101', n = '17', most = '12000', stride = '25'] = process.argv.slice(2);
// (the stride history is walked in: 25 years as a skip to an age takes it, or 1 as at the pace of history, where more is told)
const STRIDE = Math.max(1, Number(stride));
const sim = new Simulation(seed, Number(n));
for (let t = 0; t < 900e6 && !sim.civ.historyLive; t += 15000) sim.step(15000);
for (let y = 0; y < Number(most) && sim.civ.historyLive && sim.civ.h.topEra < 9; y += STRIDE) sim.step(STRIDE);
for (let y = 0; y < 600 && sim.civ.historyActive; y += STRIDE) sim.step(STRIDE);
const CHECKS: [string, RegExp][] = [
  ['a blank left unfilled', /\{[a-zA-Z_]*\}|\$\{|%s|\[object/],
  ['undefined, null or NaN', /\bundefined\b|\bnull\b|\bNaN\b|\bInfinity\b/],
  ['one of something in the plural', /(?<![0-9.,])\b(1|one|a|an) (years|days|towns|settlements|countries|ships|wars|reigns|houses|stories|paintings|times|centuries|generations|moons|nations)\b/i],
  ['none or several in the singular', /\b(0|[2-9]|[1-9][0-9,]+) (year|day|town|settlement|country|ship|war|reign|house|story|painting|century|generation|nation)\b(?! old)/],
  // (in the same case: a town may be called To, and a plague comes "to To")
  ['a word written twice', /\b(the|a|an|of|in|and|to|its|their|is|was|for|by|on|at|with|from|that|had|has) \1\b/],
  ['stray punctuation', / ,| \.(?!\.)|,,|\.\.(?!\.)|\(\)|, \.|:\.|;\.|  |^\s|\s$|\.,| ;| :/],
  ['an empty name', /\bof  |\bof\.|\bof,|, ,|""|''|\bthe  |\bnamed \.|called \./],
  ['a long tail of decimals', /[0-9]\.[0-9]{4,}/],
  ['a sentence that starts small', /[.!?] [a-z]|^[a-z]/],
  ['"a" before a vowel', /\b[Aa] [aeiou][a-z]+\b(?<!became a [a-z]+)/],
  ['a negative count', /(?<![a-zA-Z0-9]) -[0-9]/],
];
const found = new Map<string, string[]>();
let sentences = 0;
for (const e of sim.events.events) {
  for (const [part, text] of [['title', e.title], ['text', e.description]] as const) {
    if (!text) { if (part === 'title') (found.get('no title') ?? found.set('no title', []).get('no title')!).push(`${e.type}`); continue; }
    sentences++;
    for (const [what, re] of CHECKS) { const m = re.exec(text); if (m) (found.get(what) ?? found.set(what, []).get(what)!).push(`[${e.type}] ${text.slice(Math.max(0, m.index - 60), m.index + 70).replace(/\n/g, ' ')}`); }
  }
}
// and everything else a history keeps in words (the names and sayings stored on its countries, towns, houses, schools,
// legends, festivals and the rest), found by walking the whole record; a stored name may begin small, a sentence may not
let stored = 0;
const seenObjects = new Set<unknown>();
const walk = (x: unknown, path: string, depth: number): void => {
  if (typeof x === 'string') {
    // (a word-for-word gloss is spaced out on purpose)
    if (x.length < 4 || !x.includes(' ') || /\.gloss$/.test(path)) return;
    stored++;
    for (const [what, re] of CHECKS) { if (what === 'a sentence that starts small' && !/[.!?] [a-z]/.test(x)) continue; const m = re.exec(x); if (m) (found.get(what) ?? found.set(what, []).get(what)!).push(`[kept: ${path.replace(/\.[0-9]+/g, '[]')}] ${x.slice(Math.max(0, m.index - 60), m.index + 70).replace(/\n/g, ' ')}`); }
    return;
  }
  if (!x || typeof x !== 'object' || depth > 7 || ArrayBuffer.isView(x) || seenObjects.has(x)) return;
  seenObjects.add(x);
  if (x instanceof Map) { for (const [k, v] of x) walk(v, `${path}.${typeof k === 'number' ? 0 : String(k)}`, depth + 1); return; }
  if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) walk(x[i], `${path}.${i}`, depth + 1); return; }
  for (const [k, v] of Object.entries(x)) walk(v, `${path}.${k}`, depth + 1);
};
walk(sim.civ.h, 'history', 0);
walk(sim.civ.settlements, 'towns', 0);
// and what is written on request: every article of the archive (its pieces joined into the sentences they make),
// three citizens of every town, every country's museum and records, every war's battle, and an eyewitness to
// every notable event
let asked = 0;
const read = (text: string, where: string, sentence: boolean): void => {
  const x = text.trim();
  if (x.length < 4 || !x.includes(' ')) return;
  asked++;
  for (const [what, re] of CHECKS) { if (what === 'a sentence that starts small' && !sentence && !/[.!?] [a-z]/.test(x)) continue; const m = re.exec(x); if (m) (found.get(what) ?? found.set(what, []).get(what)!).push(`[${where}] ${x.slice(Math.max(0, m.index - 60), m.index + 70).replace(/\n/g, ' ')}`); }
};
const joined = (pieces: Piece[]): string => pieces.map((p) => (typeof p === 'string' ? p : 'text' in p ? p.text : '1,200 years ago')).join('');
for (const group of archiveIndex(sim)) for (const entry of group.entries.slice(0, 500)) {
  const a = article(sim, { kind: group.kind, id: entry.id });
  if (!a) continue;
  const where = `article: ${group.kind}`;
  read(a.title, where, false); read(a.label, where, false);
  for (const b of a.box) read(`${b.key}: ${joined(b.value)}`, where, false);
  for (const para of a.body) read(joined(para), where, true);
}
// (these come back as records of many fields: every string in them is read, as the kept sayings are)
const loose = (x: unknown, where: string): void => { const before = stored; walk(x, where, 0); asked += stored - before; stored = before; };
for (const st of sim.civ.settlements) if (st.ruined < 0) for (let i = 0; i < 3; i++) loose(citizenLife(sim, st.id, i), 'a citizen');
for (const nat of sim.civ.h.nations) { loose(museum(sim, nat.id), 'a museum'); loose(records(sim, nat.id), 'a country\'s records'); }
for (const e of sim.events.events) { if (e.type === 'war' || e.type === 'civil-war') loose(battle(sim, e.id), 'a battle'); if (e.importance >= 2 && e.cellId >= 0) loose(witness(sim, e.id), 'an eyewitness'); }
console.log(`${seed}: ${sim.events.events.length} events, ${stored} kept sayings and ${asked} texts written on request, ${sentences} texts, age reached ${sim.civ.h.topEra}, ${sim.civ.h.nations.length} countries, ${sim.civ.settlements.length} towns`);
for (const [what, list] of found) { console.log(`\n${what}: ${list.length}`); const types = new Map<string, number>(); for (const l of list) { const t = l.slice(0, l.indexOf(']') + 1); types.set(t, (types.get(t) ?? 0) + 1); } console.log('  by kind:', [...types].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t, c]) => `${t} ${c}`).join(', ')); const shown = new Map<string, number>(); for (const l of list) { const t = l.slice(0, l.indexOf(']') + 1); const k = shown.get(t) ?? 0; if (k < 2 && shown.size <= 5) { shown.set(t, k + 1); console.log('  ', l); } } }
if (!found.size) console.log('nothing found');
