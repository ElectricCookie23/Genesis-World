// Plays a world from nothing into its far future and checks, all the way, what must always be true of it: numbers that are
// numbers, towns that stand on land and belong to someone, rulers who are alive, records that read as sentences.
// Usage: npx vite-node scripts/hunt.ts <gridN> <years of history> <seed> [seed ...]     (prints each kind of fault once, with how often it was seen)
import { Simulation } from '../src/sim/simulation';

const [n = '17', years = '9000', ...seeds] = process.argv.slice(2);
for (const seed of seeds.length ? seeds : ['hunt-1']) {
  const faults = new Map<string, { n: number; first: string }>();
  const fault = (kind: string, what: string): void => { const f = faults.get(kind); if (f) f.n++; else faults.set(kind, { n: 1, first: what }); };
  const sim = new Simulation(seed, Number(n));
  let read = 0;
  const check = (): void => {
    const w = sim.world, civ = sim.civ, h = civ.h, cr = sim.creatures, ev = sim.events.events, when = `${(sim.simYear / 1e6).toFixed(2)} My`;
    for (const [name, a] of Object.entries({ elevation: w.elevation, temperature: w.temperature, moisture: w.moisture, vegetation: w.vegetation, snow: w.snow })) for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i]!)) { fault(`${name} is not a number`, when); break; }
    for (const s of cr.species) if (s.extinctYear < 0 && !(s.pop >= 0 && Number.isFinite(s.pop))) fault('a species has no proper count', `${s.name} ${when}`);
    for (const t of civ.settlements) {
      if (t.ruined >= 0) continue;
      if (!(t.pop > 0 && Number.isFinite(t.pop))) fault('a living town has no people', `${t.name} ${t.pop} founded ${Math.round(sim.simYear - t.founded)} y ago, country ${t.nation}, history ${civ.historyActive}, peace ${h.peace ?? -1}, ${when}`);
      if (!(t.tech >= 0 && Number.isFinite(t.tech))) fault('a town has no proper knowledge', `${t.name} ${t.tech} ${when}`);
      if (w.elevation[t.cell]! <= w.seaLevel) fault('a living town is under the sea', `${t.name} ${when}`);
      if (t.nation >= 0 && h.nations[t.nation]!.ended >= 0) fault('a living town belongs to a country that has ended', `${t.name} of ${h.nations[t.nation]!.name} ${when}`);
      if (cr.species[t.species]!.extinctYear >= 0) fault('a living town of an extinct people', `${t.name} ${when}`);
    }
    for (const c of h.nations) {
      if (c.ended >= 0) continue;
      const cap = civ.settlements[c.capital], ruler = h.people[c.ruler];
      if (!cap) fault('a country has no capital', `${c.name} ${when}`);
      else if (cap.ruined >= 0 || cap.nation !== c.id) fault('a country\'s capital is a ruin or another\'s (until its next turn)', `${c.name} ${when}`);
      if (!ruler) fault('a country has no ruler', `${c.name} ${when}`); else if (ruler.died >= 0 && (h.peace ?? -1) < 0) fault('a dead ruler still rules', `${ruler.name} (${ruler.role}, ${ruler.fate}, dead ${Math.round(sim.simYear - ruler.died)} y) of ${c.name}, peace ${h.peace ?? -1}, one world ${h.oneNation === c.id}, ${when}`);
      if (!Number.isFinite(c.tech) || !Number.isFinite(c.pop) || !Number.isFinite(c.stability)) fault('a country has numbers that are not', `${c.name} ${when}`);
    }
    for (const war of h.wars ?? []) if (war.a === war.b) fault('a country at war with itself', `${when}`);
    for (; read < ev.length; read++) {
      const e = ev[read]!, text = `${e.title} || ${e.description}`;
      for (const c of e.causes) if (!(c >= 0 && c < e.id)) fault('an event caused by something later or missing', `${e.type}: ${text.slice(0, 140)}`);
      if (/undefined|NaN|\[object|\bnull\b|Infinity/.test(text)) fault('a record with broken words in it', `${e.type}: ${text.slice(0, 260)}`);
      if (/  |\s[.,;:]|\.\.(?!\.)|,,|\b(the the|a a|an an|of of|and and|to to|in in)\b/i.test(text.replace(' || ', '. '))) fault(`a record that does not read well (${e.type})`, text.slice(0, 320));
      if (/(?<![\d.,])1 (years|towns|countries|people are|kinds|cities|thousand years ago|million years ago)\b/.test(text)) fault(`one of many (${e.type})`, text.slice(0, 260));
      if (/\ba [aeiou](?!ne\b|ni|s[ei]|u[rs]o)\w+/i.test(e.description.replace(/\b[Aa] (one|uni|use|eu|ewe|once)\w*/g, '')) && /\ba (age|animal|army|art|ash|eruption|empire|engine|era|idea|ice|island|ocean|old|open|early|earth|eclipse|illness|alliance|armed|angry|empty|end|enemy|election|impact|unhappy|uneasy|unknown|unrest|uprising|orchard|order|other)\w*/i.test(e.description)) fault(`"a" before a vowel (${e.type})`, e.description.slice(0, 260));
      if (e.description && !/[.!?"'”’)]$/.test(e.description.trim())) fault(`a record with no end (${e.type})`, text.slice(-160));
      if (/(^|[.!?] )[a-z]/.test(e.description.replace(/\b(e\.g|i\.e|c)\. /g, ''))) fault(`a sentence with a small first letter (${e.type})`, e.description.slice(0, 260));
      if (!e.title.trim()) fault(`a record with no title (${e.type})`, e.description.slice(0, 160));
    }
  };
  try {
    while (sim.simYear < 260e6 && !sim.civ.historyActive) { sim.step(15000); if (Math.floor(sim.simYear / 15000) % 60 === 0) check(); }
    check();
    if (sim.civ.historyActive) for (let y = 0; y < Number(years); y++) { sim.step(1); if (y % 50 === 0) check(); }
    check();
  } catch (err) { fault('IT CRASHED', `${(sim.simYear / 1e6).toFixed(3)} My: ${(err as Error).stack?.split('\n').slice(0, 5).join(' | ')}`); }
  console.log(`== ${seed}: ${(sim.simYear / 1e6).toFixed(1)} My, ${sim.civ.historyActive ? 'history' : 'no history'}, ${sim.civ.h.nations.length} countries ever, ${sim.events.events.length} records, ${faults.size} kinds of fault`);
  for (const [k, f] of [...faults].sort((a, b) => b[1].n - a[1].n)) console.log(`${String(f.n).padStart(6)}  ${k}\n          ${f.first}`);
}
