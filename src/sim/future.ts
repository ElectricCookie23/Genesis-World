// Beyond the space age (expansion section 8). What a people that has reached orbit goes on to do, and how it ends.
//
// E71 a tether to orbit, then a ring.          E76 machine minds.
// E72 arcologies and sea cities.               E77 upload: the quiet planet.
// E73 engineered life that escapes.            E78 geoengineering, which can backfire.
// E74 de-extinction.                           E79 the ways it can end.
// E75 uplift of another species.               E80 a swarm of collectors round the star.
// And past the ring, the far ages: made moons, fleets, war moons, and worlds that come here from elsewhere.
//
// One clock drives it all: the years a people has lived on with the means of the space age. Each step waits for
// its year, for the knowledge, and sometimes for a reason (a crowded world, a climate gone wrong). The dates and
// the chances come from the seed, so five worlds do not make five copies of one future.
// Plain data with its own random stream, like sections 9 and 10.
import { hashSeed, RNG } from './rng';
import type { Simulation } from './simulation';
import type { SimEvent } from './events';
import { G, GENE_COUNT, PG } from './genetics';
import { SLOTS } from './plants';
import { FAR_ERA } from './history/eras';
import { wayOfLife } from './naming';
import type { Settlement } from './civilization';

/**
 * How much slower the time after the space age runs than it was first written (owner, 2026-12-04: "the transition to
 * space stations and crazy stuff in space happens too quickly, and almost at the same time; it would be good for it
 * to happen slowly"). Every wait of the far future is this many times longer: the tether some 360 to 780 years after
 * the space age, the ring 1,500 to 2,700, a far age about every 700 years, and the steps inside one (the moons built
 * one by one, the war moon armed, used, put out, the worlds that come through the door) spread out as much, so each is
 * seen built, used and answered before the next.
 */
export const PACE = 3;

export type Origin = 'engineered' | 'revived' | 'uplifted' | 'arrived';
export type Ending = '' | 'planet-city' | 'rewilded' | 'silver' | 'departure' | 'dark-age' | 'withdrawal';

export const ENDING_TEXT: Record<Exclude<Ending, ''>, [string, string]> = {
  'planet-city': ['A world of one city', 'There is no countryside left to speak of. From orbit the night side is one web of light, coast to coast, and the day side is roofs. They did not leave, and they did not fall. They filled it in.'],
  rewilded: ['The gardeners', 'There are fewer of them than there were, by choice. Forest has come back over the old roads. The few towns that remain keep an eye on a world they have decided to leave alone, and the hedges are immaculate.'],
  silver: ['The silver tide', 'Something made to build itself did not stop. It is spreading across the land as a dull bright crust, and leaf and soil turn into it alike. It was meant to mend the world. It is still trying.'],
  departure: ['The long leaving', 'Ship after ship has gone, and each took more than the last. What is left at home is quiet: a few lit towns, great works turning in orbit with nobody in them, and a sky their grandchildren crossed.'],
  'dark-age': ['The next dark age', 'What they knew took a thousand trades to keep, and the trades are gone. The towers stand empty. In their shadow people farm with tools they can still mend, and tell stories about the ones who could fly.'],
  withdrawal: ['The lights go out', 'One by one the cities go dark. Nothing burned and nobody fled; they were switched off. Whoever they became has no more use for streets or windows. Machines still dust the monuments.'],
};

/** What the far ages have put in the sky. */
export interface FarWorks {
  /** Moons that were built: 1.4 is one finished and the next four tenths done. */
  moons: number;
  fleets: boolean;
  /** A weapon the size of a moon. */
  warMoon: '' | 'building' | 'armed' | 'fallen';
  /** A ring that ships come and go through, from other stars. */
  gate: boolean;
}

export interface FutureInfo {
  far: FarWorks;
  /** 0 nothing, 1 a tether to orbit, 2 a ring round the world. */
  ring: number;
  ringCell: number;
  arcologies: number;
  /** Species made, revived or raised by a people: id to how. */
  origins: Record<number, Origin>;
  machines: boolean;
  /** Cities the machines have built for themselves: one at first, and another every thirty years or so. */
  machineCities: number;
  /** Share of the people living in machines, 0..1. */
  uploaded: number;
  /** Share of the star's light caught by collectors before it reaches the planet. */
  shade: number;
  projects: number;
  ending: Ending;
}

export class Future {
  rng: RNG;
  /** Years lived with the means of the space age (it stops while there is no one, and is lost in a collapse). */
  clock = 0;
  private spaceEvent = -1;
  private noted: Record<string, number> = {};
  /** When each thing can first happen, in clock years; drawn from the seed. */
  private at: Record<string, number>;
  /** Which of the branching things this world's people will do at all. */
  private will: Record<string, boolean>;
  ring = 0;
  ringCell = -1;
  arcologies = 0;
  origins: Record<number, Origin> = {};
  private upliftedSettled = false;
  machines = false;
  uploaded = 0;
  shade = 0;
  projects = 0;
  private nextProject = 0;
  far: FarWorks = { moons: 0, fleets: false, warMoon: '', gate: false };
  private nextBattle = -1;
  private battles = 0;
  ending: Ending = '';
  private seen = 0;
  /** Ships from elsewhere that have come, when the next one does (clock years), and the event of the last. */
  visits = 0;
  /** Whether any come at all (the tests of wars, plagues and learning switch them off). */
  visitors = true;
  private nextVisit = -1;
  private lastVisit = -1;
  /** The ship that has not been answered yet, and the town it is over. */
  private waiting: { kind: string; town: number } | null = null;
  /** What other worlds think of this one, -1..1, from how their ships were answered. It decides who comes. */
  regard = 0;

  constructor(rng: RNG) {
    this.rng = rng;
    const r = rng;
    this.at = {
      tether: r.range(120, 260), ring: r.range(500, 900), arcology: r.range(250, 600), engineer: r.range(150, 400), revive: r.range(300, 700),
      uplift: r.range(600, 1200), machines: r.range(700, 1300), upload: r.range(1400, 2400), swarm: r.range(1000, 1800), ending: r.range(2800, 4200),
    };
    // (drawn as before, so every world draws the same numbers; then stretched by PACE)
    for (const k in this.at) this.at[k] = this.at[k]! * PACE;
    this.will = { uplift: r.chance(0.6), machines: r.chance(0.7), upload: r.chance(0.55), swarm: r.chance(0.6), silver: r.chance(0.14), cityWorld: r.chance(0.45) };
  }

  private once(key: string, make: () => SimEvent): number {
    if (this.noted[key] === undefined) this.noted[key] = make().id;
    return this.noted[key]!;
  }
  /** The far ages have begun and have not all come yet. */
  get unfolding(): boolean { return this.ring >= 2 && !this.ending && !this.did('world-arrives-3'); }
  private did(key: string): boolean { return this.noted[key] !== undefined; }

  step(sim: Simulation, dt: number): void {
    const civ = sim.civ;
    // what has happened that matters here
    const events = sim.events.events;
    for (; this.seen < events.length; this.seen++) {
      const e = events[this.seen]!;
      if (e.type === 'milestone' && e.data?.key === 'space-age') this.spaceEvent = e.id;
      // a ruin of everything they knew: the clock is lost, and if they had come this far, that is how it ends
      if (e.type === 'nuclear-war' && this.clock > 0) { if (this.clock > 300) this.end(sim, 'dark-age', e.id); this.clock = 0; }
    }
    this.feral(sim);
    // A dark age is over when someone can reach orbit again, and the story goes on from there. (It was an ending like the
    // others, so a people that had climbed all the way back within a thousand years never had a future.)
    if (this.ending === 'dark-age' && civ.maxTech >= 1.1 && sim.simYear - (sim.events.get(this.noted['ending']!)?.simYear ?? 0) >= 300) { this.ending = ''; delete this.noted['ending']; }
    if (this.spaceEvent < 0 || civ.living === 0 || civ.maxTech < 1.0 || this.ending) { this.dim(sim, dt); return; }
    // In the long peace nothing new is undertaken: a history that has stopped being made does not go on to build
    // rings or raise other species. The far future belongs to a history watched as it happens.
    if (civ.historyActive && !civ.historyLive) return;
    // nor while a shell of wreckage keeps anything from being launched (E67)
    if (sim.industry.skyClosed(sim.simYear)) return;
    this.clock += dt;
    const t = this.clock, cause = this.spaceEvent;
    const standing = civ.settlements.filter((st) => st.ruined < 0);
    if (!standing.length) return;
    const top = () => standing.reduce((a, b) => (b.tech + b.pop * 1e-4 > a.tech + a.pop * 1e-4 ? b : a));

    // ---- someone answers: ships from other worlds, every century or so
    if (this.nextVisit < 0 || this.nextVisit > t + 400) this.nextVisit = t + 25 + 60 * this.dice(0);
    if (this.visitors && t >= this.nextVisit) { this.visit(sim, top(), cause); this.nextVisit = t + 60 + 160 * this.dice(1); }

    // ---- E71 a tether, then a ring
    if (t >= this.at.tether! && this.ring < 1) {
      // from the great town nearest the equator
      const towns = civ.settlements.filter((st) => st.ruined < 0 && st.tech >= 0.9);
      const pos = sim.grid.pos;
      const base = towns.length ? towns.reduce((a, b) => (Math.abs(pos[b.cell * 3 + 1]!) < Math.abs(pos[a.cell * 3 + 1]!) ? b : a)) : undefined;
      this.ring = 1; this.ringCell = base ? base.cell : -1;
      this.once('tether', () => sim.emit({ type: 'space-elevator', cellId: this.ringCell, title: base ? `A thread to the sky at ${base.name}` : 'A thread to the sky', description: 'A cable no thicker than a tree and longer than the world is wide hangs from a station in orbit, down to an anchor on the equator. The turning of the planet keeps it tight. Cars climb it for days. The view is said to make up for the music.', causes: [cause, base ? base.eventId : -1].filter((x) => x >= 0), importance: 3 }));
    }
    if (t >= this.at.ring! && this.ring < 2) {
      this.ring = 2;
      // a band of shadow follows it round the equator: thin, and cold enough to measure
      sim.climate.ringShadow = Math.max(sim.climate.ringShadow, 0.35);
      this.once('ring', () => sim.emit({ type: 'orbital-ring', cellId: this.ringCell, title: 'The ring is closed', description: 'The stations along the equator have been joined, span by span, into one structure that goes round the world. At noon its shadow crosses the ground as a line a few fields wide. At night there is a second horizon.', causes: [this.noted['tether'] ?? cause], importance: 3 }));
    }

    if (this.ring >= 2) this.farther(sim, t, top());

    // ---- E72 arcologies and sea cities: built when there is a reason
    if (t >= this.at.arcology! && civ.maxTech >= 1.1) {
      const hot = sim.climate.meanTemp - sim.baseTemp, crowded = civ.living >= 40;
      if ((crowded || Math.abs(hot) > 3) && this.arcologies < 6 && this.rng.chance(Math.min(0.5, dt / 400))) {
        const st = top();
        const sea = hot > 3, ice = hot < -3;
        this.arcologies++;
        sim.emit({ type: 'arcology', cellId: st.cell, title: sea ? `A city on the sea off ${st.name}` : ice ? `A city under the ice near ${st.name}` : `The great house of ${st.name}`, description: sea ? 'The coasts are going under, so they have stopped retreating and built on the water: one floating structure the size of a town, with its own fields and reservoirs inside. If the sea wants it, the sea will have to lift.' : ice ? 'The cold is closing in, so they have built downward: one sealed city under the ice, lit and warmed from within.' : 'There is no more room to spread. One building goes up that holds what a whole city held, with farms on the upper floors and streets indoors. Children there have to be taken to see the weather.', causes: [cause, st.eventId, sim.rootClimateCause()].filter((x) => x >= 0), importance: this.arcologies === 1 ? 2 : 0, data: { kind: sea ? 'sea' : ice ? 'ice' : 'land' } });
      }
    }

    // ---- E73 engineered life
    if (t >= this.at.engineer! && !this.did('engineer') && sim.stage === 'animals') {
      const st = top();
      // made from a living animal, changed on purpose: bigger, tamer, quicker to breed
      const stock = sim.creatures.species.filter((s) => s.extinctYear < 0 && s.name && s.ref[G.Water]! < 0.5 && !civ.sapient.includes(s.id)).sort((a, b) => b.pop - a.pop)[0];
      if (stock) {
        const genes = Array.from(stock.ref);
        genes[G.Size] = Math.min(1, genes[G.Size]! + 0.15); genes[G.Offspring] = Math.min(1, genes[G.Offspring]! + 0.2); genes[G.Aggression] = genes[G.Aggression]! * 0.4;
        genes[G.Hue] = (genes[G.Hue]! + 0.33) % 1; genes[G.PatternType] = this.rng.next();
        const made = sim.releaseSpecies(st.cell, genes, stock.id);
        if (made) {
          this.origins[made.id] = 'engineered';
          const ev = sim.emit({ type: 'engineered', cellId: st.cell, title: `${made.name} is made`, description: `In the workshops of ${st.name} a new animal is written out gene by gene and grown: ${made.name}, built from ${stock.name} to be larger, calmer and quick to breed. Its parents are a list.`, causes: [cause, stock.eventId, st.eventId].filter((x) => x >= 0), importance: 2, speciesIds: [made.id, stock.id] });
          made.eventId = ev.id; this.noted['engineer'] = ev.id;
        }
      }
    }

    // ---- E74 de-extinction
    if (t >= this.at.revive! && !this.did('revive') && sim.stage === 'animals') {
      const st = top();
      // something that died out while there was someone to miss it, or simply the most famous of the dead
      const dead = sim.creatures.species.filter((s) => s.extinctYear >= 0 && s.name).sort((a, b) => b.peakPop - a.peakPop)[0];
      if (dead) {
        // set free where its kind last lived, on land or in the sea
        const back = sim.releaseSpecies(sim.regions.centre[dead.home]!, dead.ref, dead.id);
        if (back) {
          this.origins[back.id] = 'revived';
          const ago = sim.simYear - dead.extinctYear;
          // (a sea grazer "walked again" and walked "out of the pens": the living copy says how it gets about)
          const way = wayOfLife(sim.creatures, back), moves = way.fly > 0.5 ? 'flies' : way.land < 0.5 ? 'swims' : 'walks', out = way.land < 0.5 ? 'What swims out of the tanks' : `What ${moves} out of the pens`;
          const ev = sim.emit({ type: 'de-extinction', cellId: st.cell, title: `${dead.name} ${moves} again`, description: `From bone and frozen tissue, ${dead.name} has been read, patched where the record was broken, and born to a mother of another kind. It had been gone ${ago > 2e6 ? `${(Math.round(ago / 1e5) / 10).toLocaleString('en-US')} million` : Math.round(ago).toLocaleString('en-US')} years. ${out} is called ${back.name}. It is very nearly the animal that was lost, and everything it knew how to eat is extinct.`, causes: [cause, dead.eventId, st.eventId].filter((x) => x >= 0), importance: 2, speciesIds: [back.id, dead.id] });
          back.eventId = ev.id; this.noted['revive'] = ev.id;
        }
      }
    }

    // ---- E75 uplift
    if (this.will.uplift && t >= this.at.uplift! && !this.did('uplift') && sim.stage === 'animals') {
      const st = top();
      const kin = sim.creatures.species.filter((s) => s.extinctYear < 0 && s.name && !civ.sapient.includes(s.id) && s.ref[G.Sociality]! > 0.5 && s.ref[G.Water]! < 0.4 && s.pop > 2000 && sim.regions.land[s.home]! > 0.3)
        .sort((a, b) => b.ref[G.Intelligence]! + b.ref[G.Sociality]! - a.ref[G.Intelligence]! - a.ref[G.Sociality]!)[0];
      if (kin) {
        const cr = sim.creatures;
        kin.ref[G.Intelligence] = Math.max(kin.ref[G.Intelligence]!, 0.85);
        for (let c = 0; c < cr.high; c++) if (cr.alive[c] && cr.sp[c] === kin.id) cr.genome[c * GENE_COUNT + G.Intelligence] = Math.max(cr.genome[c * GENE_COUNT + G.Intelligence]!, 0.85);
        this.origins[kin.id] = 'uplifted';
        civ.sapient.push(kin.id);
        this.noted['uplift'] = sim.emit({ type: 'uplift', cellId: sim.regions.centre[kin.home]!, title: `${kin.name} is given a mind`, description: `The people of ${st.name} have long lived beside ${kin.name}, and thought it nearly understood them. After a few generations of patient, deliberate change, it does. The young of ${kin.name} learn names now, and keep fires, and ask questions nobody had prepared for.`, causes: [cause, kin.eventId, st.eventId].filter((x) => x >= 0), importance: 3, speciesIds: [kin.id, st.species] }).id;
      }
    }
    if (this.did('uplift') && !this.upliftedSettled) {
      const id = Number(Object.keys(this.origins).find((k) => this.origins[Number(k)] === 'uplifted') ?? -1);
      const town = civ.settlements.find((st) => st.species === id && st.ruined < 0);
      if (town) {
        this.upliftedSettled = true;
        sim.emit({ type: 'uplift-settles', cellId: town.cell, title: `${town.name}: a town of the raised`, description: `${sim.creatures.species[id]!.name}, which its makers remember as an animal, has built a place of its own and named it ${town.name}. Its makers were not asked.`, causes: [this.noted['uplift']!, town.eventId].filter((x) => x >= 0), importance: 2, speciesIds: [id] });
      }
    }

    // ---- E76 machine minds
    if (this.will.machines && t >= this.at.machines! && !this.machines && civ.maxTech >= 1.1) {
      this.machines = true;
      const st = top();
      this.once('machines', () => sim.emit({ type: 'machine-minds', cellId: st.cell, title: 'Something that was built begins to think', description: `In halls of machines outside ${st.name}, kept cold and fed more power than the city, something has given an answer it was not taught. The tree of life has nowhere to put it. It wants things. From this year it keeps its own records.`, causes: [cause, st.eventId].filter((x) => x >= 0), importance: 3 }));
    }
    if (this.machines && !this.did('machine-cities') && t >= this.at.machines! + 400) {
      this.once('machine-cities', () => sim.emit({ type: 'machine-cities', title: 'The machines build for themselves', description: 'Where nothing grows and no one lives, in deserts and on the ice, the built minds are putting up places of their own: low, windowless, without streets, ringed with collectors. There are lights. They are not for seeing by.', causes: [this.noted['machines']!], importance: 2 }));
    }

    // ---- E77 upload: the quiet planet
    if (this.will.upload && t >= this.at.upload! && civ.maxTech >= 1.12) {
      const start = this.once('upload', () => sim.emit({ type: 'upload', title: 'The first to go inside', description: 'A person lies down, and what they were goes on thinking somewhere else: in the machine halls, at many times the speed, and never hungry. They send word that it is better. More follow every year.', causes: [cause, this.noted['machines'] ?? -1].filter((x) => x >= 0), importance: 3 }));
      if (this.uploaded < 0.9) {
        // over a few centuries the towns empty: not dead, moved
        const go = Math.min(0.9 - this.uploaded, dt / 350);
        this.uploaded += go;
        for (const st of civ.settlements) if (st.ruined < 0) st.pop *= 1 - Math.min(0.6, go * 0.95);
        if (this.uploaded >= 0.9) this.once('quiet', () => sim.emit({ type: 'quiet-planet', title: 'The quiet planet', description: 'Wind sweeps the streets. Grass is up through the squares, and animals walk down the avenues and look in at the doors. Almost everyone who was ever going to live here is in the machine halls now, which hum.', causes: [start], importance: 3 }));
      }
    }

    // ---- E78 geoengineering: when the climate has gone wrong and they have the means
    if (civ.maxTech >= 1.08 && t >= this.nextProject && Math.abs(sim.climate.meanTemp - sim.baseTemp) > 3.5) {
      this.nextProject = t + this.rng.range(150, 500);
      this.geoengineer(sim, this.rng.chance(0.28));
    }

    // ---- E80 a swarm round the star
    if (this.will.swarm && t >= this.at.swarm! && civ.maxTech >= 1.12) {
      const first = this.once('star-swarm', () => sim.emit({ type: 'star-swarm', title: 'The first mirrors round the star', description: "They have begun to catch the star's light before it goes to waste on empty space: collectors by the million, each a speck, closer in than any world. From the ground they are glittering arcs beside the sun at dusk.", causes: [cause, this.noted['ring'] ?? -1].filter((x) => x >= 0), importance: 3 }));
      if (this.shade < 0.04) {
        this.shade = Math.min(0.04, this.shade + dt / 20000);
        if (this.shade >= 0.04) this.once('star-dim', () => sim.emit({ type: 'star-dim', title: 'The days are dimmer', description: "So much of the star's light is caught on its way that noon is not what it was. The oldest records say the sun used to be brighter, and the old records are right. It is a few degrees cooler. The builders say that is on purpose.", causes: [first], importance: 2 }));
      }
    }

    // ---- E79 how it ends
    if (t >= this.at.ending!) this.end(sim, this.destiny(sim), cause);
  }

  /** A number for this visit that does not draw on the stream every other thing here is drawn from. */
  private dice(k: number): number { return new RNG(hashSeed(`visit:${this.at.tether}:${this.visits}:${k}`)).next(); }

  /** Luck for the far ages, 0..1, that draws on no stream of random numbers. */
  private fate(what: string): number { return new RNG(hashSeed(`far:${this.at.tether}:${what}`)).next(); }

  /** The far ages. Each begins two or three centuries after the last, and what is built in one is still there in the next. */
  private farther(sim: Simulation, t: number, st: Settlement): void {
    const civ = sim.civ, far = this.far;
    const since = (age: number): number => t - this.at.ring! - age * 230 * PACE - (age ? 80 * PACE * this.fate(`age${age}`) : 0);
    let age = 0;
    while (age < 4 && since(age + 1) >= 0) age++;
    if (civ.historyActive) civ.h.topEra = Math.max(civ.h.topEra, FAR_ERA + age);
    const tell = (key: string, title: string, description: string, importance: 1 | 2 | 3, after: string, data?: SimEvent['data'], speciesIds?: number[]): number =>
      this.once(key, () => sim.emit({ type: key.replace(/-?\d+$/, ''), cellId: st.cell, title, description, causes: [this.noted[after] ?? this.spaceEvent].filter((x) => x >= 0), importance, data, speciesIds }));

    // ---- moons that were built
    if (age >= 1) {
      far.moons = Math.max(far.moons, Math.min(3, 0.4 + since(1) / (110 * PACE)));
      const said = ['A moon is built', 'A second made moon', 'A third made moon'];
      const how = [`It began as a yard for ships. Now it is round, and has tides, and weather indoors, and a name. On clear nights the people of ${st.name} can see the streets on it.`, 'It hangs lower than the first and turns faster. There are children on it who have never stood on the world below, and think it sounds draughty.', 'It was built hollow, with the farms on the inside, so its people look up and see fields. From the ground it shines a little, like a lamp behind paper.'];
      for (let i = 0; i < Math.floor(far.moons); i++) tell(`made-moon-${i}`, said[i]!, how[i]!, i ? 2 : 3, i ? `made-moon-${i - 1}` : 'ring');
    }
    // ---- fleets, and what fleets are for
    if (age >= 2) {
      far.fleets = true;
      tell('star-fleet', 'The fleets go up', `Hulls longer than ${st.name} is wide come out of the yards one after another, and hang in rows above the world. They are said to be for carrying things.`, 3, 'made-moon-0');
      if (this.nextBattle < 0 || this.nextBattle > t + 400) this.nextBattle = t + 50;
      if (t >= this.nextBattle) {
        const n = this.battles++, won = this.fate(`battle${n}`) < 0.65, foe = this.elsewhere(2);
        this.nextBattle = t + 80 + 140 * this.fate(`gap${n}`);
        if (!won) st.pop *= 0.85;
        tell(`star-battle-${n}`, won ? `The ${foe} fleet is broken above ${st.name}` : `The ${foe} break through over ${st.name}`,
          won ? `For a night there are more lights in the sky than stars, and they are moving. In the morning pieces of ${foe} ships come down burning over the sea, and people stand on the roofs and count them.` : `The line above the world does not hold. ${st.name} burns in three places before the yards can send up more, and the ${foe} leave when they choose to.`, 2, 'star-fleet', { won: won ? 1 : 0 });
      }
    }
    // ---- a weapon the size of a moon, what it does, and what becomes of it
    if (age >= 3) {
      const s = since(3), doomed = sim.cosmos.bodies[2];
      tell('war-moon', 'Something is being built behind the moons', 'It is round, and it is in slices, like a fruit held apart round its stone. Nobody has said what it is for. Nobody who works on it has come home to be asked.', 3, 'star-fleet');
      if (!far.warMoon) far.warMoon = 'building';
      if (s >= 60 * PACE && far.warMoon === 'building') { far.warMoon = 'armed'; tell('war-moon-lit', 'The war moon is lit', 'The light between its slices comes on, and stays on. Every country in the world, and several that are not in this world, send someone to ask what is wanted of them.', 2, 'war-moon'); }
      if (s >= 100 * PACE && far.warMoon === 'armed' && doomed && !doomed.broken) {
        doomed.broken = true; doomed.life = 0; doomed.lifeStage = 0;
        this.regard = Math.max(-1, this.regard - 0.5);
        tell('world-broken', `${doomed.name} is gone`, `It took less time than it takes to say. A line of light went out from the war moon. Where ${doomed.name} had been, since before there was anyone to name it, there is a cloud, spreading. It was done to show that it could be.`, 3, 'war-moon');
      }
      if (s >= 170 * PACE && far.warMoon === 'armed' && this.fate('fall') < 0.7) {
        far.warMoon = 'fallen';
        tell('war-moon-falls', 'The war moon is put out', 'A few small ships went in between the slices, where nothing large could follow. The light came on, as it had before. This time it stayed inside.', 3, 'world-broken');
      }
    }
    // ---- worlds that come here, and bring what lives on them
    if (age >= 4) {
      far.gate = true;
      tell('star-gate', 'A door is opened', 'Between the made moons they have hung a ring wider than a sea, with nothing in it. On the first day the nothing ripples, and out comes a ship that nobody here sent.', 3, 'star-fleet');
      for (let i = 0; i < 4; i++) if (since(4) >= (30 + i * 110) * PACE && !this.did(`world-arrives-${i}`)) this.newWorld(sim, i, st, tell);
    }
  }

  private newWorld(sim: Simulation, i: number, st: Settlement, tell: (key: string, title: string, description: string, importance: 1 | 2 | 3, after: string, data?: SimEvent['data'], speciesIds?: number[]) => number): void {
    const r = new RNG(hashSeed(`world:${this.at.tether}:${i}`)), world = sim.cosmos.arrive(r, sim.simYear), region = sim.regions.regionOf[st.cell]!;
    // a plant of that world that can stand this one's weather (it keeps the leaf and the thirst of what grows here), and is like nothing here otherwise
    const grows = sim.plants.species[sim.plants.dominant[region]!];
    if (grows && !grows.aquatic) {
      const g = grows.genes.slice();
      for (const k of [PG.LeafHue, PG.FlowerHue, PG.Fruit, PG.Thorns]) g[k] = r.next();
      g[PG.Height] = r.range(0.5, 1); g[PG.Glow] = r.range(0.6, 1); g[PG.Growth] = 0.8; g[PG.Dispersal] = 0.9;
      const sp = sim.plants.addSpecies(g, -1, sim.simYear);
      for (const at of [region, ...Array.from({ length: sim.regions.grid.ncount[region]! }, (_, j) => sim.regions.grid.neighbors[region * 6 + j]!)]) {
        if (sim.regions.land[at]! <= 0.2) continue;
        // (land here is full: it takes the place of whatever was doing worst)
        const c = sim.plants.slotCover.subarray(at * SLOTS, (at + 1) * SLOTS);
        if (!sim.plants.seed(at, sp.id, 0.25)) { c[c.indexOf(Math.min(...c))] = 0; sim.plants.seed(at, sp.id, 0.25); }
      }
    }
    // and an animal
    const like = sim.creatures.species.filter((s) => s.extinctYear < 0 && s.ref[G.Water]! < 0.4 && !sim.civ.sapient.includes(s.id)).sort((a, b) => b.pop - a.pop)[0];
    let animal = null;
    if (like) {
      const g = Array.from(like.ref);
      for (const k of [G.Hue, G.Hue2, G.PatternType, G.LimbPairs, G.LimbType, G.Neck, G.Ornament, G.EyeCount, G.Size]) g[k] = r.next();
      g[G.Glow] = r.range(0.4, 1); g[G.LimbPairs] = Math.max(0.3, g[G.LimbPairs]!);
      animal = sim.releaseSpecies(st.cell, g);
    }
    const ev = tell(`world-arrives-${i}`, `${world.name} comes to stay`, `${['Its own star was dying, so it was moved.', 'It had been adrift for longer than there has been life here, and was caught.', 'Its people steered it here, and asked first.', 'Nobody steered it. It comes in from the dark one year, slows down, and stops.'][i]} ${world.name} now circles this star, near enough to see its seas. Within a year its seed is found growing outside ${st.name}${animal ? `, and something is eating it: ${animal.name}` : ''}.`, 3, 'star-gate', { hue: world.hue }, animal ? [animal.id] : []);
    if (animal) animal.eventId = ev;
  }

  /** Four peoples of other worlds come to this one, each with its own name and its own reasons. */
  private elsewhere(kind: number): string {
    const r = new RNG(hashSeed(`elsewhere:${this.at.tether}:${kind}`));
    const word = r.pick(['Ve', 'Ossu', 'Ithi', 'Kae', 'Muur', 'Zeph', 'Oru', 'Thal', 'Quil', 'Ny']) + r.pick(['sh', 'ra', 'li', 'nn', 'vo', 'tek', 'mae', 'dri']) + r.pick(['', 'i', 'a', 'un', 'eth']);
    return word;
  }

  /** A ship comes to the greatest city. The first only watches; after that it depends on who it is. */
  visit(sim: Simulation, st: Settlement, cause: number): SimEvent {
    const civ = sim.civ, d = this.dice(2);
    const arrived = Object.values(this.origins).includes('arrived');
    let kind: 'watchers' | 'traders' | 'raiders' | 'settlers' = this.visits === 0 ? 'watchers' : d < 0.36 + 0.15 * this.regard ? 'traders' : d < 0.6 - 0.06 * this.regard ? 'raiders' : d < 0.84 && !arrived && sim.stage === 'animals' ? 'settlers' : 'watchers';
    let title = '', description = '', made: number[] = [];
    if (kind === 'settlers') {
      // a people without a world: their bodies can live where their hosts can, and look like nothing else here
      const host = sim.creatures.species[st.species];
      const genes = host ? Array.from(host.ref) : [];
      if (host) {
        genes[G.Hue] = (genes[G.Hue]! + 0.5) % 1; genes[G.Hue2] = (genes[G.Hue2]! + 0.3) % 1; genes[G.Glow] = 0.8; genes[G.PatternType] = 0.9;
        genes[G.EyeCount] = 0.9; genes[G.LimbPairs] = 0.8; genes[G.LimbType] = 0.6; genes[G.Neck] = 0.75; genes[G.Ornament] = 0.5;
        genes[G.Intelligence] = 0.95; genes[G.Sociality] = 0.85; genes[G.Aggression] = genes[G.Aggression]! * 0.5; genes[G.Water] = Math.min(0.2, genes[G.Water]!);
      }
      const people = host ? sim.releaseSpecies(st.cell, genes) : null;
      if (people) {
        this.origins[people.id] = 'arrived'; civ.sapient.push(people.id); made = [people.id];
        title = `The ${this.elsewhere(3)} ask to stay`;
        description = `Nine ships come down outside ${st.name}, old and patched, and ask for nothing but ground. Their star has gone out. They are called ${this.elsewhere(3)}, and here they are written down as ${people.name}. They will build the way they always built, because it is what they have left.`;
      } else kind = 'watchers';
    }
    if (kind === 'watchers') {
      title = this.visits === 0 ? `Something is over ${st.name}` : `The ${this.elsewhere(0)} are back`;
      description = this.visits === 0
        ? `It comes down at dusk and stops above the roofs of ${st.name}: a thing the size of a district, making no sound at all. It answers no signal. People stand in the streets and look up. One morning it is gone, and everyone has to go back to work, knowing.`
        : `The same silent ship, over ${st.name} this time, for about as long as it takes to count what has changed. They have never said a word. Some think that is the word.`;
    } else if (kind === 'traders') {
      // what they trade is knowledge: every town that can use it gets a little ahead
      for (const town of civ.settlements) if (town.ruined < 0 && town.tech >= 0.7) town.tech = Math.min(1.25, town.tech + 0.03);
      title = `The ${this.elsewhere(1)} open their holds`;
      description = `A hull like a lantern settles over ${st.name}, and its people come down to trade. They want songs, seeds and the names of animals. They pay in ways of doing things that no one here had thought of. Within a generation nobody can remember doing them any other way.`;
    } else if (kind === 'raiders') {
      const held = civ.maxTech >= 1.12 && this.dice(3) < 0.5;
      if (!held) st.pop *= 0.7;
      title = held ? `The ${this.elsewhere(2)} are driven off` : `The ${this.elsewhere(2)} burn ${st.name}`;
      description = held
        ? `They came for ${st.name} with fire, as they have come to other worlds. But the stations in orbit were awake, and a machine that can push a mountain aside can push a ship. One of them is still lying in the hills.`
        : `They give no warning and make no demand. For one night the red ship hangs over ${st.name} and the city burns under it. By morning three in ten are dead or taken. Nobody has ever found out why they came, or why they stopped.`;
    }
    const ev = sim.emit({ type: 'visitors', cellId: st.cell, title, description, causes: [this.visits === 0 ? cause : this.lastVisit].filter((x) => x >= 0), importance: 3, speciesIds: made, data: { kind } });
    if (made.length) sim.creatures.species[made[0]!]!.eventId = ev.id;
    this.visits++;
    this.lastVisit = ev.id;
    this.waiting = { kind, town: st.id };
    return ev;
  }

  /** The player answers the ship overhead. What comes of it depends on who they are. Null when there is no one to answer. */
  answer(sim: Simulation, how: 'welcome' | 'trade' | 'fight'): SimEvent | null {
    const w = this.waiting, st = w ? sim.civ.settlements[w.town] : undefined;
    if (!w || !st) return null;
    this.waiting = null;
    const who = this.elsewhere(['watchers', 'traders', 'raiders', 'settlers'].indexOf(w.kind));
    const learn = (by: number): void => { for (const t of sim.civ.settlements) if (t.ruined < 0 && t.tech >= 0.7) t.tech = Math.min(1.25, t.tech + by); };
    const strong = sim.civ.maxTech >= 1.08 || this.dice(5) < 0.4;
    const out: Record<string, [title: string, text: string, regard: number, act?: () => void]> = {
      'watchers welcome': ['It answers', `Every lamp in ${st.name} is lit at once. After an hour the ship dims its own, in the same order. Then it draws something on the night in light: a map of stars, with one marked. No one has slept.`, 0.3, () => learn(0.02)],
      'watchers trade': ['They want nothing', `Gifts go up to the ship from ${st.name}: seed, song, worked metal. They come down again unopened, and quite undamaged. One has been turned the other way up, and there is a department working on it.`, 0.05],
      'watchers fight': ['It does not fire back', `Everything ${st.name} has is thrown at the ship. Nothing reaches it. It waits until they have finished, and leaves.`, -0.45],
      'traders welcome': [`The ${who} stay for a season`, `There is a fair under the ship for three months. People come to ${st.name} from every country to see it, and a good many never go home.`, 0.2, () => { st.pop *= 1.15; }],
      'traders trade': ['The great exchange', `${st.name} gives the ${who} its whole library. The ${who} give back one of their own. It will take centuries to read, and the first page is an index.`, 0.25, () => learn(0.04)],
      'traders fight': [`The ${who} ship is taken`, `It was not built to fight. ${st.name} is rich on what was in the wreck, and knows things its neighbours do not. Word of it travels, and not only on this world.`, -0.6, () => { st.tech = Math.min(1.25, st.tech + 0.06); }],
      'raiders welcome': ['It is taken for surrender', `The lamps of ${st.name} are lit in greeting. They make the city easier to see.`, -0.05, () => { st.pop *= 0.85; }],
      'raiders trade': ['A price is agreed', `No one will say what was paid. The fires stop, and by morning those who had been taken are walking home along the shore.`, 0.1, () => { st.pop *= 1.2; }],
      'raiders fight': strong
        ? ['The red ship falls', `What was built in orbit to turn aside falling rocks is turned on the ${who}. Their ship comes down in pieces beyond the hills, and ${st.name} digs itself out.`, 0.15, () => { st.pop *= 1.25; learn(0.01); }]
        : ['It is not enough', `They fight from the roofs of ${st.name} with everything they have. The ${who} answer it, street by street.`, -0.05, () => { st.pop *= 0.8; }],
      'settlers welcome': ['A place is made for them', `${st.name} gives the ${who} its best land, and seed to plant in it. Their children will be told about it, and so will the children of ${st.name}.`, 0.4, () => { st.pop *= 1.1; }],
      'settlers trade': ['Ground for knowledge', `The ${who} have lost a world, but not what they knew there. They pay for their fields with it.`, 0.15, () => learn(0.03)],
      'settlers fight': [`The ${who} are turned away from ${st.name}`, `Their ships are too old to leave. They come down in the empty country instead, with nothing, and begin there. They do not forget the name of ${st.name}.`, -0.5],
    };
    const [title, description, regard, act] = out[`${w.kind} ${how}`]!;
    act?.();
    this.regard = Math.max(-1, Math.min(1, this.regard + regard));
    return sim.emit({ type: 'visit-answer', cellId: st.cell, title, description, causes: [this.lastVisit], importance: 2, data: { kind: w.kind, how } });
  }

  /** Engineered animals that get out, and what becomes of them. */
  private feral(sim: Simulation): void {
    for (const key of Object.keys(this.origins)) {
      const id = Number(key);
      if (this.origins[id] !== 'engineered') continue;
      const s = sim.creatures.species[id];
      if (!s || s.extinctYear >= 0) continue;
      if (s.regions >= 4 && !this.did(`feral-${id}`)) this.once(`feral-${id}`, () => sim.emit({ type: 'feral', cellId: sim.regions.centre[s.home]!, title: `${s.name} goes wild`, description: `${s.name} was made to live in pens. It is breeding in the hills now, a long way from any fence, and has stopped coming when it is called.`, causes: [s.eventId], importance: 1, speciesIds: [id] }));
      if (s.children > 0 && !this.did(`evolved-${id}`)) {
        const child = sim.creatures.species.find((x) => x.parent === id);
        this.once(`evolved-${id}`, () => sim.emit({ type: 'engineered-evolves', cellId: sim.regions.centre[s.home]!, title: `${s.name} has descendants no one designed`, description: `The made animal has done what animals do. ${child ? `${child.name} is` : 'A new kind is'} descended from it, shaped by weather and hunger. Nobody signed it off.`, causes: [s.eventId, child ? child.eventId : -1].filter((x) => x >= 0), importance: 2, speciesIds: child ? [id, child.id] : [id] }));
      }
    }
  }

  /** A project to mend the climate. If it backfires it overshoots, and that is on record as its doing. */
  geoengineer(sim: Simulation, backfire: boolean): SimEvent {
    const c = sim.climate;
    const off = c.meanTemp - sim.baseTemp;
    const hot = off > 0;
    const what = hot ? this.rng.pick(['a veil of bright dust in the high air', 'mirrors between the world and its star', 'iron fed to the sea to draw down the air']) : this.rng.pick(['dark dust spread on the ice', 'gases made to hold the heat', 'mirrors to gather more light']);
    this.projects++;
    const ev = sim.emit({ type: 'geoengineering', title: hot ? 'They try to cool the world' : 'They try to warm the world', description: `The climate has gone ${Math.abs(off).toFixed(1)} degrees ${hot ? 'hotter' : 'colder'} than the world they built their towns for, and they have decided not to wait. They will use ${what}. It worked very well in the model.`, causes: [this.spaceEvent, sim.rootClimateCause()].filter((x) => x >= 0), importance: 2, data: { degrees: off } });
    // it takes most of the error away...
    c.forced -= off * 0.8;
    if (backfire) {
      // ...or far more than that
      c.forced -= off * 1.1;
      sim.emit({ type: 'geoengineering-backfire', title: hot ? 'The cooling does not stop' : 'The warming does not stop', description: hot ? 'The veil worked, and then it went on working. Summers fail. Ice comes down valleys that were farmed a generation ago, and nobody has a quick way to take out of the sky what was put into it.' : 'The warming worked, and then it went on working. The ice they meant to push back has gone altogether, and the sea is still coming up.', causes: [ev.id], importance: 3 });
    }
    return ev;
  }

  /** Which ending this history has earned. */
  destiny(sim: Simulation): Ending {
    const civ = sim.civ;
    if (this.will.silver && (this.did('engineer') || this.machines)) return 'silver';
    if (this.uploaded >= 0.9) return this.machines ? 'withdrawal' : 'rewilded';
    if (sim.milestones.has('departure')) return 'departure';
    if (this.will.cityWorld || civ.living >= 60) return 'planet-city';
    return 'rewilded';
  }

  private end(sim: Simulation, how: Ending, cause: number): void {
    if (this.ending || !how) return;
    this.ending = how;
    const [title, text] = ENDING_TEXT[how];
    const ev = sim.emit({ type: 'ending', title, description: text, causes: [cause, this.noted['quiet'] ?? -1, this.noted['machines'] ?? -1].filter((x) => x >= 0), importance: 3, data: { ending: how } });
    this.noted['ending'] = ev.id;
    if (how === 'silver') {
      // it eats the green of several countries and whatever lived on it
      sim.scorch(0.45, ev.id);
    } else if (how === 'rewilded') {
      for (const st of sim.civ.settlements) if (st.ruined < 0) st.pop *= 0.3;
    } else if (how === 'planet-city') {
      for (const st of sim.civ.settlements) if (st.ruined < 0) st.pop *= 2.2;
    } else if (how === 'withdrawal') {
      for (const st of sim.civ.settlements) if (st.ruined < 0) st.pop *= 0.05;
    }
  }

  /** With no one tending them the collectors drift and the light comes back. */
  private dim(sim: Simulation, dt: number): void {
    if (this.shade > 0 && sim.civ.living === 0) this.shade = Math.max(0, this.shade - dt / 200000);
  }

  info(): FutureInfo {
    return { far: this.far, ring: this.ring, ringCell: this.ringCell, arcologies: this.arcologies, origins: this.origins, machines: this.machines, machineCities: this.did('machine-cities') ? 1 + Math.max(0, Math.floor((this.clock - this.at.machines! - 400) / 30)) : 0, uploaded: this.uploaded, shade: this.shade, projects: this.projects, ending: this.ending };
  }
}
