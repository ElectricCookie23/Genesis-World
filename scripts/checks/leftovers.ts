// What a history leaves lying about. A country that ends should take its open records with it: found on
// 2026-12-07 in the latest ready-made age of the published world were 510 rulers still reigning "to the present"
// over countries that were no more, each with a house still open (decision 302), arms races going on between two
// countries that were both gone and colonies held by mother countries that had ended (decision 303); and the
// archive's articles of those rulers were facts with nothing told. Here a
// ready-made age (a file of the Ages panel, as published under worlds/<seed>/) is loaded, lived on for some years
// if asked, and its record read for such leftovers. Counted as faults: what can only be a slip of the engine.
// Said and not counted: what stands for a year or runs out by itself (a treaty or alliance with a country that
// has just ended; one of note whose country ended and who lives out their days).
// Also read: lives and reigns in their order, a parent a fifth of a life old at the least when a child is born
// (decision 304: six of 34,573 children of the published world were born to parents of seven to eleven), a
// marriage held by both, two reigns of one house never at once, and every cause of an event an earlier event on record.
// Usage: npx tsx scripts/checks/leftovers.ts <file.json.gz> [years to live on]
//   (a file: curl -o age.json.gz https://electriccookie23.github.io/Genesis-World/worlds/amber-reef-101/14-beyond.json.gz)
//   (any seed, any age, grown here in node: OUT=world.json.gz npx tsx scripts/checks/worldprint.ts coral-dune-303 9)
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decodeSave } from '../../src/sim/portable';
import { Simulation } from '../../src/sim/simulation';
import { loadSimulation } from '../../src/sim/snapshot';
import { archiveIndex, article } from '../../src/sim/memory';
const save = decodeSave(gunzipSync(readFileSync(process.argv[2]!)).toString());
const sim = new Simulation(save.seed, save.gridN);
loadSimulation(sim, save);
const more = Number(process.argv[3] || 0);
for (let y = 0; y < more; y += 25) sim.step(25);
const h = sim.civ.h, st = sim.civ.settlements, year = sim.simYear;
const faults = new Map<string, { n: number; first: string }>(), notes = new Map<string, { n: number; first: string }>();
const put = (to: typeof faults, what: string, first: string): void => { const x = to.get(what); if (x) x.n++; else to.set(what, { n: 1, first }); };
const fault = (what: string, first: string): void => put(faults, what, first), note = (what: string, first: string): void => put(notes, what, first);
const live = (id: number): boolean => !!h.nations[id] && h.nations[id]!.ended < 0;
const name = (id: number): string => h.nations[id]?.name ?? '?';
for (const w of h.wars ?? []) if (w.ended < 0 && (!live(w.a) || !live(w.b))) fault('a war going on, one side no more', `${name(w.a)} and ${name(w.b)}, since ${Math.round(w.year)}`);
for (const g of h.great ?? []) if (g.ended < 0) for (const side of g.sides) if (!side.some(live)) fault('a war of alliances going on, one side all gone', g.name);
for (const r of h.races ?? []) if (r.ended < 0 && !live(r.a) && !live(r.b)) fault('an arms race going on between two countries that are no more', `${name(r.a)} and ${name(r.b)}`);
for (const c of h.colonies ?? []) if (c.gone < 0 && c.freed < 0 && c.crushed < 0 && c.child < 0 && !live(c.mother)) fault('a colony held by a country that is no more', `${st[c.seat]?.name ?? '?'} of ${name(c.mother)}`);
for (const t of h.treaties ?? []) if (t.until > year && !t.broken && (!live(t.a) || !live(t.b))) note('a treaty in force, one side no more', `${t.kind}, ${name(t.a)} and ${name(t.b)}`);
const peace = (h.peace ?? -1) >= 0;
const held = new Map<number, number>();
for (const s of st) { if (s.ruined >= 0 || s.nation < 0) continue; held.set(s.nation, (held.get(s.nation) ?? 0) + 1); if (!live(s.nation)) fault('a town of a country that is no more', `${s.name} of ${name(s.nation)}`); }
for (const n of h.nations) {
  if (n.ended >= 0) { if (n.towns > 0) fault('a country that is no more still counts towns', n.name); continue; }
  if (!held.get(n.id)) fault('a standing country without a town', n.name);
  const cap = st[n.capital];
  if (!cap || cap.ruined >= 0) fault('a standing country whose capital is in ruins', n.name); else if (cap.nation !== n.id) fault('a standing country whose capital is another\'s', `${n.name}: ${cap.name}`);
  const r = h.people[n.ruler];
  // (in the long peace the records of rulers are closed on purpose: "the last ruler whose name was kept")
  if (!r) fault('a standing country without a ruler', n.name); else { if (r.died >= 0 && !peace) fault('a standing country whose ruler is dead', `${n.name}: ${r.name}`); if (r.nation !== n.id) fault('a standing country ruled by another\'s', n.name); }
  const d = h.dynasties[n.dynasty];
  if (d && d.ended >= 0 && !peace) fault('a standing country whose house is over', n.name);
  if (peace && r && r.died < 0) fault('one who reigns on in the long peace, where no ruler\'s name is kept', `${n.name}: ${r.name}`);
  if (d && d.nation !== n.id) fault('a standing country under another\'s house', n.name);
  for (const a of n.allies ?? []) if (a.until > year && !live(a.nation)) note('an alliance in force with a country that is no more', `${n.name} with ${name(a.nation)}`);
}
for (const p of h.people) {
  if (p.died >= 0) continue;
  const n = h.nations[p.nation];
  if (p.role === 'ruler' && (!n || n.ended >= 0 || n.ruler !== p.id)) fault('one who reigns over no standing country', `${p.name} of ${name(p.nation)}`);
  else if (!live(p.nation)) note(`a living ${p.role} of a country that is no more`, `${p.name} of ${name(p.nation)}`);
  if (year - p.born > 200) fault('one alive and over two hundred years old', `${p.name}, ${p.role}`);
}
// ---- lives and reigns in their order; a parent a fifth of a life old, at the least, at a birth (decision 304)
for (const p of h.people) {
  if (p.died >= 0 && p.died < p.born) fault('one who died before being born', p.name);
  if (p.reignFrom >= 0 && p.reignFrom < p.born) fault('one who reigned before being born', p.name);
  if (p.reignTo >= 0 && p.reignTo < p.reignFrom) fault('a reign that ends before it begins', p.name);
  if (p.died >= 0 && !p.fate) fault('one dead of whom no end is told', `${p.name}, ${p.role}`);
  if (p.died < 0 && p.fate) fault('one living whose end is told', `${p.name}, ${p.role}: ${p.fate}`);
  const q = h.people[p.parent], n = h.nations[p.nation];
  if (p.parent >= 0 && !q) fault('a child of nobody on record', p.name);
  if (q && n && p.born - q.born < 0.2 * sim.civ.lifespan(sim, n.species) - 1e-6) fault('a child born to a parent under a fifth of a life old', `${p.name} (born ${Math.round(p.born)}), child of ${q.name} (born ${Math.round(q.born)})`);
  if (q && q.died >= 0 && p.born > q.died + 1) fault('a child born more than a year after the parent died', `${p.name}, child of ${q.name}`);
  const w = (p.spouse ?? -1) >= 0 ? h.people[p.spouse!] : undefined;
  if ((p.spouse ?? -1) >= 0 && (!w || w.spouse !== p.id)) fault('a marriage held by one side only', p.name);
}
for (const d of h.dynasties) for (let i = 1; i < d.rulers.length; i++) { const a = h.people[d.rulers[i - 1]!], b = h.people[d.rulers[i]!]; if (a && b && a.reignTo >= 0 && b.reignFrom < a.reignTo - 1e-6) fault('two reigns of one house at once', `${d.name}: ${a.name} and ${b.name}`); }
// ---- the chain of causes: every cause is an event on record, and not a later one
{
  const ev = sim.events.events;
  for (const e of ev) {
    if (!e) continue;
    if (e.simYear > year + 1e-6) fault('an event dated after this year', e.title);
    for (const c of e.causes ?? []) { const x = ev[c]; if (c < 0 || !x) fault('an event with a cause that is not on record', e.title); else if (x.simYear > e.simYear + 1e-6) fault('an event caused by a later one', `${e.title} by ${x.title}`); }
  }
}
// ---- the dates of what is told (decision 305): what a country does is dated while it stands, its end in the
// year its own record gives, a town's founding in the town's year; and a history walked in strides of twenty-five
// years does not date what happened within a stride to the stride's end
{
  const ev = sim.events.events;
  const ACTS = new Set(['conquest', 'festival', 'ruler-death', 'trade-route', 'dynasty', 'building-law', 'marriage', 'treaty', 'colony']);
  const ENDS = new Set(['nation-collapse', 'nation-fall', 'union', 'union-of-countries']);
  let told = 0, onMark = 0;
  for (const e of ev) {
    if (!e || !(e.simYear > h.began)) continue;
    told++; if (e.simYear % 25 === 0) onMark++;
    const n = typeof e.data?.nation === 'number' ? h.nations[e.data.nation] : undefined;
    if (n && ACTS.has(e.type) && n.ended >= 0 && e.simYear > n.ended + 1e-6) fault('something a country did, dated after its end', `${e.title} (${Math.round(e.simYear)}), ${n.name} ended ${Math.round(n.ended)}`);
    const gone = ENDS.has(e.type) ? h.nations[Number(e.type.startsWith('union') ? e.data?.other : e.data?.nation)] : undefined;
    if (gone && gone.ended >= 0 && Math.abs(gone.ended - e.simYear) > 1e-6) fault('the end of a country, told in another year than its record gives', `${e.title} (${Math.round(e.simYear)}), ${gone.name} ended ${Math.round(gone.ended)}`);
  }
  for (const t of st) { const e = ev[t.eventId]; if (e && Math.abs(e.simYear - t.founded) > 1e-6) fault('a town whose founding is told in another year than the town\'s', `${t.name}: founded ${Math.round(t.founded)}, told ${Math.round(e.simYear)}`); }
  if (told > 400 && onMark / told > 0.12) fault('a history that dates what it tells to the quarter-centuries', `${onMark} of ${told} events of history`);
  console.log(`events of history: ${told}; on a quarter-century: ${onMark} (${told ? (100 * onMark / told).toFixed(1) : '0'} in a hundred; four would be chance)`);
}
for (const id of h.notables) { const p = h.people[id]; if (!p) fault('one of note who is nobody', String(id)); else if (p.died >= 0) fault('one of note who is dead', `${p.name}, ${p.role}`); }
for (const d of h.dynasties) if (d.ended < 0 && !live(d.nation)) fault('an open house of a country that is no more', d.name);
// ---- the kinds of living things: a kind is born of a kind that was alive then (or brought back from one long
// gone, which its event says), lives while any of it lives, and counts the children it has on record
{
  // (and the plants: a living kind of plant covers some ground, and what the record says it covers is what its ground
  // holds; a difference is said, not counted, since what a fire took is taken from the record at the plants' next step)
  {
    const pl = sim.plants, held = new Float64Array(pl.species.length);
    // (and the numbers the world keeps of its living kinds are the numbers of kinds alive on its records)
    const alive = pl.species.filter((k: { extinctYear: number }) => k.extinctYear < 0), wet = alive.filter((k: { aquatic: boolean }) => k.aquatic).length;
    if (pl.living !== alive.length) fault('the world counts other living kinds of plant than its record holds', `${pl.living} for ${alive.length}`);
    if (pl.livingAquatic !== wet) fault('the world counts other living kinds of water plant than its record holds', `${pl.livingAquatic} for ${wet}`);
    const beasts = sim.creatures.species.filter((k: { extinctYear: number }) => k.extinctYear < 0).length;
    if (sim.creatures.livingSpecies !== beasts) fault('the world counts other living kinds of animal than its record holds', `${sim.creatures.livingSpecies} for ${beasts}`);
    for (let i = 0; i < pl.slotSp.length; i++) if (pl.slotSp[i]! >= 0) held[pl.slotSp[i]!] += pl.slotCover[i]!;
    for (const k of pl.species) {
      if (k.extinctYear >= 0) { if (held[k.id]! > 0) fault('a plant on record as died out that covers ground', `${k.name || 'a plant never named'} (${Math.round(k.bornYear)} to ${Math.round(k.extinctYear)}): its ground holds ${held[k.id]!.toFixed(2)}`); continue; }
      if (!(k.cover > 0) && held[k.id]! > 0) fault('a living plant on the ground and counted as covering nothing', `${k.name} (since ${Math.round(k.bornYear)}): its ground holds ${held[k.id]!.toFixed(2)}`);
      else if (!(k.cover > 0)) fault('a living plant that covers nothing', k.name);
      else if (Math.abs(k.cover - held[k.id]!) > 0.02 * Math.max(0.5, held[k.id]!)) note('a plant counted otherwise than its ground holds', `${k.name || 'a plant never named'}: counted ${k.cover.toFixed(2)}, its ground holds ${held[k.id]!.toFixed(2)}`);
    }
  }
  const sp = sim.creatures.species, ev = sim.events.events, kids = new Map<number, number>();
  // (every living kind's count is its herds' at the end of a step, whatever struck the herds in it: decision 310)
  const cr = sim.creatures, herds = new Float64Array(sp.length), number = new Int32Array(sp.length);
  for (let c = 0; c < cr.high; c++) if (cr.alive[c]) { herds[cr.sp[c]!] += cr.count[c]!; number[cr.sp[c]!]++; }
  for (const k of sp) {
    if (k.extinctYear < 0 && (Math.abs(k.pop - herds[k.id]!) > 1e-6 * Math.max(1, herds[k.id]!) || k.cohorts !== number[k.id])) fault('a living kind counted otherwise than its herds', `${k.name}: counted ${Math.round(k.pop)} in ${k.cohorts}, its ${number[k.id]} herds hold ${Math.round(herds[k.id]!)}`);
    if (k.extinctYear >= 0 && number[k.id]! > 0) fault('a kind that died out and has herds in the world', k.name);
    if (k.extinctYear >= 0 && k.extinctYear < k.bornYear) fault('a kind that died out before it arose', k.name);
    if (k.extinctYear < 0 && !(k.pop > 0)) fault('a living kind with none alive', k.name);
    if (k.extinctYear >= 0 && k.pop > 0) fault('a kind that died out and has some alive', k.name);
    const parent = sp[k.parent];
    if (k.parent >= 0) kids.set(k.parent, (kids.get(k.parent) ?? 0) + 1);
    if (k.parent >= 0 && !parent) fault('a kind born of no kind on record', k.name);
    if (parent && parent.bornYear > k.bornYear + 1e-6) fault('a kind older than the kind it came from', k.name);
    if (parent && parent.extinctYear >= 0 && parent.extinctYear < k.bornYear - 1e-6 && ev[k.eventId]?.type !== 'de-extinction') fault('a kind born of a kind that had died out', `${k.name} of ${parent.name}`);
  }
  for (const k of sp) if ((kids.get(k.id) ?? 0) !== k.children) fault('a kind that counts other children than it has on record', k.name);
  for (const t of st) if (t.ruined < 0 && (!sp[t.species] || sp[t.species]!.extinctYear >= 0)) fault('a standing town of a kind that has died out', t.name);
}
// ---- the archive: every entry of its index has an article with a title, facts and something told (of people, for
// their number, the newest three thousand). One still living may have facts and nothing told yet: no event is kept
// for an ordinary succession, and the wedding or the quarrel of a lesser country in a crowded world is not kept
// either; the dead have at least their end. Said, not counted.
let read = 0;
for (const g of archiveIndex(sim)) {
  for (const e of g.kind === 'person' ? g.entries.slice(-3000) : g.entries) {
    const a = article(sim, { kind: g.kind, id: e.id });
    read++;
    if (!a) { fault(`an entry of the archive's ${g.label} without an article`, e.name); continue; }
    if (!a.title || a.box.length === 0) fault(`an article of the archive's ${g.label} without a title or facts`, e.name);
    if (a.body.length > 0) continue;
    if (g.kind === 'person' && !a.box.some((r) => r.key === 'Died')) note(`an article of a living ${a.label.replace(/^an? /, '')} with facts and nothing told yet`, a.title);
    else fault(`an article of the archive's ${g.label} with nothing told`, `${a.title}, ${a.label}`);
  }
}
const lines = [`${save.seed} at year ${Math.round(year).toLocaleString('en-US')}: ${h.nations.filter((n) => n.ended < 0).length} of ${h.nations.length} countries standing, ${st.filter((s) => s.ruined < 0).length} towns, ${h.people.length} people on record; ${read} articles of the archive read${peace ? `; the long peace since year ${Math.round(h.peace!).toLocaleString('en-US')}` : ''}`];
for (const [k, v] of notes) lines.push(`   (${v.n} x ${k}; the first: ${v.first})`);
for (const [k, v] of faults) lines.push(`   ${v.n} x ${k.toUpperCase()}; the first: ${v.first}`);
lines.push(faults.size === 0 ? 'A HISTORY LEAVES NOTHING LYING ABOUT' : `LEFTOVERS OF ${faults.size} ${faults.size === 1 ? 'KIND' : 'KINDS'}`);
process.stdout.write(lines.join('\n') + '\n', () => process.exit(faults.size === 0 ? 0 : 1));
