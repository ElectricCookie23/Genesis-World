// Does anything in a finished history point at something that is not there? Every field of the history and the
// towns that names a country, a town, a person, a house, an event, a kind of animal, a language, a region or a
// place by its number is checked against how many of those there are (-1 means none and is allowed). A small world
// is grown to history and walked until its people reach the last age or settle, with a check every two thousand
// years and at the end. Prints each field that points nowhere, how often, and an example.
// Usage: npx vite-node scripts/refscan.ts <seed> [gridN, default 17] [years of history at most, default 12000] [stride in years, default 25]
import { Simulation } from '../src/sim/simulation';
const [seed = 'amber-reef-101', n = '17', most = '12000', stride = '25'] = process.argv.slice(2);
// (the stride history is walked in: 25 years as a skip to an age takes it, or 1 as at the pace of history, where more is told)
const STRIDE = Math.max(1, Number(stride));
const sim = new Simulation(seed, Number(n));
const h = () => sim.civ.h as unknown as Record<string, unknown[]>;
const size: Record<string, () => number> = {
  nation: () => sim.civ.h.nations.length, town: () => sim.civ.settlements.length, person: () => sim.civ.h.people.length, house: () => sim.civ.h.dynasties.length,
  event: () => sim.events.events.length, species: () => sim.creatures.species.length, language: () => sim.civ.h.languages.length, culture: () => sim.civ.h.cultures.length,
  region: () => sim.regions.count, cell: () => sim.grid.count, movement: () => (h().movements ?? []).length, colony: () => (h().colonies ?? []).length,
  plague: () => (h().plagues ?? []).length, war: () => (h().wars ?? []).length, calendar: () => (h().calendars ?? []).length,
};
// what a field points at, by its name; a name that means different things in different records is given by where it is
const BY_NAME: Record<string, string> = {
  nation: 'nation', dynasty: 'house', culture: 'culture', language: 'language', tongue: 'language', settlement: 'town', capital: 'town', seat: 'town',
  eventId: 'event', endEvent: 'event', knownEvent: 'event', warEvent: 'event', peaceEvent: 'event', lore: 'event', species: 'species', region: 'region', cell: 'cell',
  movement: 'movement', ruler: 'person', founder: 'person', spouse: 'person', patron: 'person', contacts: 'nation', met: 'nation', rulers: 'person', notables: 'person', events: 'event', sides: 'nation',
};
const BY_PLACE: [RegExp, string][] = [
  [/people\[\]\.(parent|child|rival|mother)$/, 'person'], [/nations\[\]\.rival$/, 'nation'], [/languages\[\]\.parent$/, 'language'], [/movements\[\]\.(parent|against)$/, 'movement'],
  [/cultures\[\]\.parent$/, 'culture'], [/dynasties\[\]\.(founder|members)$/, 'person'], [/colonies\[\]\.(of|mother|nation)$/, 'nation'], [/(wars|treaties|races)\[\]\.(a|b)$/, 'nation'],
];
const found = new Map<string, { count: number; eg: string }>();
let looked = 0;
const check = (when: string): void => {
  const seen = new Set<unknown>();
  const test = (v: unknown, key: string, path: string): void => {
    if (typeof v !== 'number' || !Number.isInteger(v)) return;
    const place = path.replace(/\.[0-9]+(?=\.|$)/g, '[]');
    const what = BY_PLACE.find(([re]) => re.test(place))?.[1] ?? BY_NAME[key];
    if (!what) return;
    looked++;
    const len = size[what]!();
    if (v < -1 || v >= len) { const f = found.get(place); if (f) f.count++; else found.set(place, { count: 1, eg: `${path} = ${v}, of ${len} ${what}s (${when})` }); }
  };
  const go = (x: unknown, key: string, path: string, depth: number): void => {
    if (typeof x === 'number') { test(x, key, path); return; }
    if (!x || typeof x !== 'object' || depth > 9 || seen.has(x) || ArrayBuffer.isView(x)) return;
    seen.add(x);
    if (x instanceof Map) { for (const [k, v] of x) go(v, key, `${path}.${typeof k === 'number' ? 0 : String(k)}`, depth + 1); return; }
    if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) { if (typeof x[i] === 'number') test(x[i], key, path); else go(x[i], key, `${path}.${i}`, depth + 1); } return; }
    for (const [k, v] of Object.entries(x)) go(v, k, `${path}.${k}`, depth + 1);
  };
  go(sim.civ.h, 'history', 'history', 0);
  go(sim.civ.settlements, 'towns', 'towns', 0);
  // and what every event names in its causes and its data
  const ev = sim.events.events;
  for (const e of ev) {
    // (a cause must be on record and must not be dated after what it caused. It may have a later number: the strain a
    // plague came from is written down when the plague is, a moment after it, in the same year.)
    for (const c of e.causes) { looked++; const cause = ev[c]; if (c < 0 || !cause || cause.simYear > e.simYear || c === e.id) { const f = found.get('events[].causes'); if (f) f.count++; else found.set('events[].causes', { count: 1, eg: `event ${e.id} (${e.type}, year ${e.simYear}) names cause ${c}${cause ? ` (${cause.type}, year ${cause.simYear})` : ', which is not there'} (${when})` }); } }
    for (const x of e.effects ?? []) { looked++; const effect = ev[x]; if (!effect || !effect.causes.includes(e.id)) { const f = found.get('events[].effects'); if (f) f.count++; else found.set('events[].effects', { count: 1, eg: `event ${e.id} (${e.type}) lists effect ${x}${effect ? ` (${effect.type}), which does not name it as a cause` : ', which is not there'} (${when})` }); } }
    looked++; if (e.cellId < -1 || e.cellId >= sim.grid.count) found.set('events[].cellId', { count: (found.get('events[].cellId')?.count ?? 0) + 1, eg: `event ${e.id} (${e.type}) at ${e.cellId}` });
    for (const sp of e.speciesIds ?? []) { looked++; if (sp < 0 || sp >= sim.creatures.species.length) found.set('events[].speciesIds', { count: (found.get('events[].speciesIds')?.count ?? 0) + 1, eg: `event ${e.id} (${e.type}) names kind ${sp}` }); }
    // (in the notice of a war "other" is the town marched on, not a country; wars are known by a number of their own, not by their
    // place in the list, and only the last eighty are kept, so a number may outlive its record: it must only not be one never given)
    const wars = (h().wars ?? []) as { id: number }[];
    for (const [k, v] of Object.entries(e.data ?? {})) { const what = ({ nation: 'nation', other: /^(war|battle|siege)/.test(e.type) ? 'town' : 'nation', town: 'town', settlement: 'town', person: 'person', species: 'species', region: 'region', movement: 'movement', war: 'war' } as Record<string, string>)[k]; if (!what || typeof v !== 'number' || !Number.isInteger(v)) continue; looked++; if (what === 'war' ? v > Math.max(0, ...wars.map((w) => w.id)) : v < -1 || v >= size[what]!()) { const p = `events[].data.${k} (${e.type})`; const f = found.get(p); if (f) f.count++; else found.set(p, { count: 1, eg: `event ${e.id} "${e.title.slice(0, 50)}": ${k} = ${v}, of ${size[what]!()} ${what}s (${when})` }); } }
  }
};
for (let t = 0; t < 900e6 && !sim.civ.historyLive; t += 15000) sim.step(15000);
let y = 0;
for (; y < Number(most) && sim.civ.historyLive && sim.civ.h.topEra < 9; y += STRIDE) { sim.step(STRIDE); if (y > 0 && y % 2000 === 0) check(`${y} years in`); }
for (let k = 0; k < 600 && sim.civ.historyActive; k += 25) sim.step(25);
check('at the end');
console.log(`${seed}: ${y} years of history, age reached ${sim.civ.h.topEra}; ${looked.toLocaleString('en-US')} references looked at; ${found.size} fields point nowhere`);
for (const [path, f] of [...found].sort((a, b) => b[1].count - a[1].count).slice(0, 40)) console.log(`  ${String(f.count).padStart(6)}  ${path}   e.g. ${f.eg}`);
