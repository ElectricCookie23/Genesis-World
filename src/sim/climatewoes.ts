// The weather's extremes, and what a warming world does to them (owner, 2026-12-04: "more severe climate related
// issues ... so that we can see live and also proper serious effects of climates").
//
// Every world has its bad years: a heatwave, a drought, a flood, a storm that drives the sea over a coast. They come
// about once a century in a steady climate. As the air warms (from engines, from a stroke of the Experiments, from the
// planet's own swings) they come more often and hit harder: the hot tail of a shifted distribution grows much faster
// than its mean (IPCC AR6 WG1 ch. 11: a 1-in-50-year heat extreme becomes ~5x likelier at +1 °C and ~14x at +2 °C), and
// droughts deepen as warm air pulls more water from the ground. Each extreme lands on a region with its own climate:
// heat where it is already warm, drought where it is dry, floods where it is wet or low by the sea. It thins the
// plants, kills animals and people there, and, past about three degrees of warming, can fail the harvests of a whole
// country at once. Most are written quietly in the chronicle and counted on the climate tracker; the first of each
// kind, a record broken, and those that hit a country hard are shown as great events.
import { Math } from '../shared/dmath';
import type { Simulation } from './simulation';
import type { RNG } from './rng';

export type WoeKind = 'heat' | 'drought' | 'flood' | 'surge' | 'famine' | 'fire';

const WORDS: Record<WoeKind, string> = { heat: 'heatwave', drought: 'drought', flood: 'flood', surge: 'storm surge', famine: 'failed harvest', fire: 'fire season' };

export interface ClimateWoesInfo {
  /** Degrees warmer than the climate this world has had over the last few thousand years. */
  warming: number;
  /** How far the sea has risen (+) or fallen (-) over the same span, in metres. */
  seaRise: number;
  /** Extremes in the last hundred years, and in all. */
  recent: number;
  total: number;
  /** How much likelier a bad year is now than in a steady climate. */
  odds: number;
  kinds: Record<WoeKind, number>;
  worst: { title: string; year: number; eventId: number } | null;
  /** Experiments under way: a veil of dust in the high air, the ocean currents stalled (until these years). */
  veilUntil: number;
  stallUntil: number;
}

export class ClimateWoes {
  /** The climate this world is used to: a slow average of the mean temperature and of the sea's level. */
  baseTemp = Number.NaN;
  baseSea = Number.NaN;
  warming = 0;
  total = 0;
  kinds: Record<WoeKind, number> = { heat: 0, drought: 0, flood: 0, surge: 0, famine: 0, fire: 0 };
  /** Years of the extremes of the last few centuries (for the count per century). */
  years: number[] = [];
  worst: { title: string; year: number; eventId: number; toll: number } | null = null;
  /** The worst anomaly of each kind so far, so that a record can be told when it is broken. */
  record: Record<string, number> = {};
  veilUntil = -1;
  stallUntil = -1;
  private first = new Set<string>();

  step(sim: Simulation, dt: number, r: RNG): void {
    const c = sim.climate, w = sim.world, year = sim.simYear;
    if (Number.isNaN(this.baseTemp)) { this.baseTemp = c.meanTemp; this.baseSea = w.seaLevel; }
    // (the base follows the climate over about four thousand years: a change slower than that is the world's own)
    const k = 1 - Math.exp(-dt / 4000);
    this.baseTemp += (c.meanTemp - this.baseTemp) * k;
    this.baseSea += (w.seaLevel - this.baseSea) * k;
    this.warming = Math.max(c.meanTemp - this.baseTemp, sim.industry.warming * 0.8);
    // the experiments that last
    if (year < this.veilUntil) c.aerosol = Math.max(c.aerosol, 5);
    c.stall = year < this.stallUntil ? Math.min(1, (this.stallUntil - year) / 300) : 0;
    while (this.years.length && this.years[0]! < year - 100) this.years.shift();
    // extremes are a matter of years: at the pace of ages there is nothing to tell
    if (dt > 60 || !(sim.creatures.totalPop > 0 || sim.civ.settlements.some((st) => st.ruined < 0))) return;
    const odds = this.odds();
    const p = Math.min(0.5, 0.01 * odds * dt);
    if (!r.chance(p)) return;
    this.extreme(sim, r, year);
  }

  /** How much likelier a bad year is than in a steady climate: fitted to IPCC AR6 for a once-in-50-years heat extreme
   *  (4.8 times at +1 °C, 8.6 at +1.5, 13.9 at +2, 39 at +4). */
  odds(): number {
    const x = Math.max(0, Math.min(8, this.warming));
    return 1 + 2.6 * x + 1.85 * x * x;
  }

  private extreme(sim: Simulation, r: RNG, year: number): void {
    const reg = sim.regions, w = sim.world, civ = sim.civ;
    // somewhere with life on it: a region with a town, or else any land region
    const towns = civ.settlements.filter((st) => st.ruined < 0);
    let region = -1;
    if (towns.length && r.chance(0.8)) region = r.pick(towns).region;
    for (let k = 0; k < 30 && region < 0; k++) { const g = r.int(reg.count); if (reg.land[g]! > 0.4) region = g; }
    if (region < 0) return;
    const temp = reg.landTemp[region]!, wet = reg.moisture[region]!;
    const sea = (w.seaLevel - this.baseSea) * 1000;
    const coastal = reg.land[region]! < 0.9 && reg.land[region]! > 0.2;
    const lowTown = towns.find((st) => st.region === region && w.elevation[st.cell]! - w.seaLevel < 0.03);
    const kind: WoeKind = coastal && lowTown && (sea > 2 || r.chance(0.25)) ? 'surge'
      : temp > 16 && r.chance(0.5) ? 'heat'
        : wet < 0.45 ? (r.chance(0.3) && temp > 8 ? 'fire' : 'drought')
          : wet > 0.6 ? 'flood' : r.pick(['heat', 'drought', 'flood'] as WoeKind[]);
    const x = Math.max(0, this.warming);
    // how hard it hits: a steady climate's bad year, and on top of it what the warming adds
    const sev = Math.min(1, 0.25 + r.next() * 0.3 + x * 0.12);
    // What a bad year does to wild plants and animals is what the warming adds to it: a steady climate's droughts and
    // fires are already part of the climate the land lives with (and the world's own fires and droughts are made
    // elsewhere). Towns feel every bad year; the wild feels the excess, in full from 1.5 degrees of warming.
    const wild = Math.min(1, x / 1.5);
    const hood = [region];
    for (let j = 0; j < reg.grid.ncount[region]! && hood.length < 1 + Math.round(sev * 5); j++) hood.push(reg.grid.neighbors[region * 6 + j]!);
    const place = towns.find((st) => st.region === region);
    const where = place ? `round ${place.name}` : 'in the interior';
    const nation = place && place.nation >= 0 ? civ.h.nations[place.nation] : undefined;
    const peak = kind === 'heat' ? temp + 4 + 6 * sev : 0;
    let title = '', text = '', kill = 0, life = 0, green = 1;
    switch (kind) {
      case 'heat':
        title = `A heatwave ${where}`;
        text = `For ${Math.round(8 + sev * 30)} days the heat does not break: ${Math.round(peak)} degrees by day, and nights too warm to sleep. The old and the very young die first; crops wilt in the field.`;
        kill = 0.02 + 0.08 * sev; life = 0.04 + 0.1 * sev; green = 1 - 0.25 * sev; break;
      case 'drought':
        title = sev > 0.7 ? `A megadrought ${where}` : `A drought ${where}`;
        text = sev > 0.7 ? `The rains fail, and fail again the next year, and the next. Rivers that never ran dry are beds of cracked mud; the wells go deeper and deeper and then there is nothing. Herds are driven off or die where they stand.` : `A season with almost no rain. The grass goes brown, the rivers shrink, and the harvest is thin.`;
        kill = 0.02 + 0.1 * sev; life = 0.05 + 0.15 * sev; green = 1 - 0.5 * sev; break;
      case 'flood':
        title = `Floods ${where}`;
        text = `Rain on rain for weeks, ${x > 1.5 ? 'heavier than the old records allow for, ' : ''}until the rivers leave their beds. Fields and low streets are under brown water, and what was stored for winter rots.`;
        kill = 0.02 + 0.07 * sev; life = 0.03 + 0.06 * sev; green = 1 - 0.1 * sev; break;
      case 'surge':
        title = `The sea comes over ${lowTown ? lowTown.name : 'the coast'}`;
        text = `A storm drives the sea up the shore${sea > 2 ? `, a sea already ${Math.round(sea)} metres higher than it was,` : ''} and over the walls. Streets near the water are drowned, the salt spoils the fields behind them, and some of it will not drain away.`;
        kill = 0.04 + 0.12 * sev; life = 0.02; green = 1 - 0.15 * sev; break;
      case 'fire':
        title = `A fire season ${where}`;
        text = `Heat and drought together: the forests and the dry grass burn for months, faster than anything can be done about it. The smoke darkens the sky as far as the next country.`;
        kill = 0.02 + 0.05 * sev; life = 0.06 + 0.12 * sev; green = 1 - 0.55 * sev; break;
      case 'famine': break;
    }
    // A world with no towns has no one to lose sleep, no crops, no streets, no stores and nothing written down. The
    // same years are told there in the sentences that hold without people: each is the text above with its people's
    // clauses left out, no word added. (Found on a phone's card in a world of animals 44 million years old: "Fields
    // and low streets are under brown water, and what was stored for winter rots." A surge needs a town by the sea
    // and does not come here.)
    const unpeopled = towns.length === 0;
    if (unpeopled) {
      if (kind === 'heat') text = `For ${Math.round(8 + sev * 30)} days the heat does not break: ${Math.round(peak)} degrees by day. The old and the very young die first.`;
      else if (kind === 'drought') text = sev > 0.7 ? 'The rains fail, and fail again the next year, and the next. Rivers that never ran dry are beds of cracked mud. Herds die where they stand.' : 'A season with almost no rain. The grass goes brown, the rivers shrink.';
      else if (kind === 'flood') text = 'Rain on rain for weeks, until the rivers leave their beds.';
      else if (kind === 'fire') text = 'Heat and drought together: the forests and the dry grass burn for months.';
    }
    // a record broken, or the first of its kind, is news; so is one that falls on a whole country
    const recordKey = kind === 'heat' ? 'heat' : kind;
    const score = kind === 'heat' ? peak : sev;
    const isRecord = this.total > 6 && score > (this.record[recordKey] ?? -1e9) + (kind === 'heat' ? 1.5 : 0.05);
    this.record[recordKey] = Math.max(this.record[recordKey] ?? -1e9, score);
    if (isRecord && !unpeopled) text += kind === 'heat' ? ' It is the hottest ever written down.' : ' Nothing like it has been written down before.';
    if (x > 1) text += ` (The air is ${x.toFixed(1)} degrees warmer than this world was used to: a year like this is now about ${Math.round(this.odds())} times as likely as it was.)`;
    const firstOf = !this.first.has(kind) && (towns.length > 0);
    if (firstOf) this.first.add(kind);
    const ev = sim.emit({
      type: `climate-${kind}`, title, description: text, cellId: reg.centre[region]!,
      causes: [x > 1 && sim.industry.warming > 0.5 ? sim.events.last('warming')?.id ?? -1 : -1].filter((v) => v >= 0),
      // (the first of each kind is shown as a great event, records and the worst as notable ones; the rest are counted on the
      // tracker and written quietly, or a warm world's chronicle would be nothing but weather)
      importance: firstOf ? 3 : isRecord || sev > 0.85 ? 2 : place && sev > 0.6 ? 1 : 0, data: { severity: Math.round(sev * 100) / 100, warming: Math.round(x * 10) / 10 },
    });
    // what it does: the plants thin, animals die, and the towns in its path lose people
    for (const g of hood) {
      for (let q = reg.cellStart[g]!; q < reg.cellStart[g + 1]!; q++) { const i = reg.cellList[q]!; if (w.elevation[i]! > w.seaLevel) w.vegetation[i] = w.vegetation[i]! * (1 - (1 - green) * wild); }
    }
    // (and the food it grows: a drought, a fire season or a long heat cuts what the land can feed, which is what sends
    // people on the road when it lasts: the migrations of system E9 take over from there)
    if (wild > 0.01) {
      if (kind === 'drought' || kind === 'fire' || kind === 'heat') for (const g of hood) sim.plants.burn(g, (kind === 'heat' ? 0.15 : 0.35) * sev * wild);
      sim.creatures.disaster({ regions: hood, kill: hood.map((_, i) => life * wild * (i === 0 ? 1 : 0.6)), eventId: ev.id });
    }
    civ.witness(sim, ev.id, hood, hood.map((_, i) => kill * (i === 0 ? 1 : 0.5)));
    this.count(kind, year, ev.id, title, sev);
    // ---- past about three degrees a bad year can fail the harvests of a whole country at once
    if (nation && (kind === 'heat' || kind === 'drought') && x > 2.5 && r.chance(Math.min(0.8, (x - 2.5) * 0.4 + sev * 0.3))) {
      const mine = towns.filter((st) => st.nation === nation.id);
      if (mine.length >= 2) {
        const share = Math.min(0.25, 0.06 + (x - 2.5) * 0.04);
        const f = sim.emit({
          type: 'climate-famine', title: `The harvests fail across ${nation.name}`,
          description: `It is not one region this time. Across ${nation.name}, ${mine.length} towns' fields give a fraction of what they should, and the stores run out before spring. About ${Math.round(share * 100)} in every hundred people die of hunger or the sicknesses that follow it, and many more take to the roads to find somewhere that can feed them.`,
          cellId: this.cellOf(sim, nation.capital), causes: [ev.id], importance: this.kinds.famine === 0 ? 3 : 2, data: { nation: nation.id },
        });
        civ.witness(sim, f.id, mine.map((st) => st.region), mine.map(() => share));
        this.count('famine', year, f.id, f.title, 1);
      }
    }
  }

  private cellOf(sim: Simulation, settlement: number): number { return sim.civ.settlements[settlement]?.cell ?? -1; }

  private count(kind: WoeKind, year: number, eventId: number, title: string, toll: number): void {
    this.total++; this.kinds[kind]++; this.years.push(year);
    if (!this.worst || toll >= this.worst.toll) this.worst = { title, year, eventId, toll };
  }

  /** Begin a veil of dust in the high air, or stall the ocean currents, for some years (the Experiments). */
  veil(sim: Simulation, years: number): void { this.veilUntil = Math.max(this.veilUntil, sim.simYear + years); }
  stall(sim: Simulation, years: number): void { this.stallUntil = Math.max(this.stallUntil, sim.simYear + years); }

  info(sim: Simulation): ClimateWoesInfo {
    return {
      warming: this.warming, seaRise: (sim.world.seaLevel - (Number.isNaN(this.baseSea) ? sim.world.seaLevel : this.baseSea)) * 1000,
      recent: this.years.length, total: this.total, odds: this.odds(), kinds: { ...this.kinds },
      worst: this.worst ? { title: this.worst.title, year: this.worst.year, eventId: this.worst.eventId } : null,
      veilUntil: this.veilUntil, stallUntil: this.stallUntil,
    };
  }
}

export { WORDS as WOE_WORDS };
