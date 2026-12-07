// The moons of a world, their tides, and what becomes of one that is broken.
//
// A broken moon does not simply turn into a ring. Its pieces are thrown onto stretched orbits round the old one, and
// what follows depends on how near the planet those orbits come. Inside the Roche limit (about 2.9 planet radii for
// rock) the planet's tides keep the pieces from gathering again, and they spread into a ring (tidal disruption and
// narrow rings, MNRAS 2012, 10.1111/j.1365-2966.2012.21328.x). A ring spreads as it ages: its inner edge rains onto the
// planet and its outer edge, past the limit, gathers into small moons (rings and ring-moons together, Canup & Esposito
// 1995, 10.1006/icar.1995.1026; viscous spreading of rings, Salmon et al. 2010, 10.1016/j.icarus.2010.05.030); Mars may
// have made and lost such rings and moons more than once (Hesselbrock & Minton 2017, 10.1038/ngeo2916). Rings do not
// last for ever (the age of Saturn's rings, 10.1007/s11214-025-01189-z). Outside the limit the pieces fall back
// together within an age, and many of them fall on the planet first.
//
// The tides follow every moon's mass over the cube of its distance (src/shared/recipe.ts, `tideOf`): a world that loses
// its moon loses most of its tides, and the life of its shores, which lives by them, is hit (rocky shore ecology,
// 10.3390/jmse12081399). The nights lose their light too; many animals time their lives by it (moon phases and
// breeding, 10.1163/15685381-00002943).
import { Math } from '../shared/dmath';
import type { Simulation } from './simulation';
import type { SimEvent } from './events';
import type { RNG } from './rng';
import { tideOf, type MoonBody } from '../shared/recipe';

export interface Moon extends MoonBody { id: number }
export type BreakOutcome = 'ring' | 'ringmoon' | 'rubble' | 'scatter';
export interface Breakup {
  moon: Moon; outcome: BreakOutcome; start: number; eventId: number;
  /** Nearest approach of the pieces to the planet (planet radii). */
  peri: number;
  /** Pieces still to fall on the planet, and until when they fall. */
  rain: number; rainUntil: number;
  /** When the pieces gather into a moon again (-1: they do not). */
  gatherAt: number;
  stage: number;
}

const ROCHE = 2.9;

export const OUTCOME_WORDS: Record<BreakOutcome, string> = {
  ring: 'a ring round the world',
  ringmoon: 'a ring, and in time a new moon at its edge',
  rubble: 'a rain of rock, then a moon again',
  scatter: 'pieces thrown out into space',
};

export class Moons {
  list: Moon[] = [];
  nextId = 0;
  breakup: Breakup | null = null;
  /** How much ring there is (0 none, 1 a bright full ring), and how fast it thins (years for it to fall to a third). */
  ring = 0;
  ringLife = 0;
  ringNoted = false;
  tide = 0.46;

  constructor(born: MoonBody[]) {
    for (const b of born) this.list.push({ ...b, id: this.nextId++ });
    this.tide = tideOf(this.list);
  }

  add(size: number, dist: number): Moon {
    const m = { size, dist, id: this.nextId++ };
    this.list.push(m);
    this.list.sort((a, b) => b.size - a.size);
    this.tide = tideOf(this.list);
    return m;
  }

  /** Break a moon (the largest): it comes apart now; what it becomes unfolds over the ages that follow. */
  shatter(sim: Simulation, r: RNG, byHand: boolean): SimEvent | undefined {
    const moon = this.list[0];
    if (!moon) return undefined;
    // (one breakup at a time: a second waits until the first has settled)
    if (this.breakup && this.breakup.stage < 3) return undefined;
    this.list.shift();
    const tideBefore = this.tide;
    this.tide = tideOf(this.list);
    // the blow that breaks it throws its pieces onto stretched orbits: the nearest they come to the planet decides the rest
    const e = 0.98 * Math.pow(r.next(), 0.28);
    const peri = moon.dist * (1 - e);
    const outcome: BreakOutcome = peri < ROCHE ? (moon.dist < 26 ? 'ring' : 'ringmoon') : e > 0.86 && r.chance(0.6) ? 'scatter' : 'rubble';
    const year = sim.simYear;
    const heavy = outcome === 'rubble' && peri < 6;
    const rain = outcome === 'scatter' ? 1 + r.int(3) : outcome === 'rubble' ? (heavy ? 7 + r.int(6) : 2 + r.int(3)) : 3 + r.int(4);
    const rainFor = outcome === 'rubble' ? r.range(40e3, 120e3) : outcome === 'scatter' ? 20e3 : r.range(1.5e6, 3e6);
    const gatherAt = outcome === 'rubble' ? year + r.range(30e3, 400e3) : outcome === 'ringmoon' ? year + r.range(0.6e6, 2.5e6) : -1;
    const words: Record<BreakOutcome, string> = {
      ring: 'Its pieces pass so close to the world that its tides pull them apart again and again. They will not gather: they are spreading along the moon\'s old path, and will close into a ring.',
      ringmoon: 'Most of its pieces swing close to the world and are kept apart by its tides; they are spreading into a ring. Further out, where the tides are weaker, some of them are slowly gathering.',
      rubble: heavy ? 'The pieces cross the planet\'s path. For the next ages rock will fall from the night sky, hard and often, until what is left gathers into a moon again.' : 'The pieces drift in a cloud along the old path. Some will fall on the world; most will in time pull each other together into a moon again.',
      scatter: 'The blow was hard enough to throw most of the pieces clear. They scatter outward and are lost; a few fall back.',
    };
    const ev = sim.emit({
      type: 'moon-broken', title: 'The moon is broken',
      description: `The moon cracks, glows along its seams and comes apart. ${words[outcome]}`,
      importance: 3, data: { outcome, peri: Math.round(peri * 10) / 10, ...(byHand ? { byHand: 1 } : {}) },
    });
    this.breakup = { moon, outcome, start: year, eventId: ev.id, peri, rain, rainUntil: year + rainFor, gatherAt, stage: 0 };
    if (outcome === 'ring' || outcome === 'ringmoon') { this.ringLife = outcome === 'ring' ? 150e6 : 60e6; this.ringNoted = false; }
    this.tidesChanged(sim, r, tideBefore, ev.id);
    return ev;
  }

  /** The tides fell (or rose) a long way: the life of the shores feels it at once. */
  private tidesChanged(sim: Simulation, r: RNG, before: number, cause: number): void {
    const after = this.tide;
    if (after < before * 0.65) {
      const ev = sim.emit({
        type: 'tides-fall', title: 'The tides fall slack',
        description: `With ${this.list.length ? 'one moon fewer' : 'no moon left'} the sea hardly rises and falls: the tides are ${Math.round((after / before) * 100)}% of what they were. The wide strips of shore that were drowned and bared twice a day, and all that lived by them, dry out or stay under. And the nights are darker${this.list.length ? '' : ': nothing lights them now but the stars'}; animals that bred or hunted by the moon have lost their clock.`,
        causes: [cause], importance: 2,
      });
      const hit = this.shoreRegions(sim, r, 8);
      if (hit.length) sim.creatures.disaster({ regions: hit, kill: hit.map(() => 0.14 * Math.min(1, 1 - after / before + 0.3)), eventId: ev.id });
    } else if (after > before * 1.5) {
      sim.emit({
        type: 'tides-rise', title: 'The tides return',
        description: `The sea keeps time again: the tides are ${(after / before).toFixed(1)} times what they were. Shores are drowned and bared twice a day, and the strip between is open to whatever can live in it.`,
        causes: [cause], importance: 2,
      });
    }
  }

  /** Regions on the coast: some cells of land and some of sea. */
  private shoreRegions(sim: Simulation, r: RNG, n: number): number[] {
    const reg = sim.regions, w = sim.world;
    const out: number[] = [];
    for (let tries = 0; tries < 80 && out.length < n; tries++) {
      const k = r.int(reg.count);
      let land = 0, sea = 0;
      for (let j = reg.cellStart[k]!; j < reg.cellStart[k + 1]!; j++) { if (w.elevation[reg.cellList[j]!]! > w.seaLevel) land++; else sea++; }
      if (land && sea && !out.includes(k)) out.push(k);
    }
    return out;
  }

  step(sim: Simulation, dt: number, r: RNG): void {
    const b = this.breakup, year = sim.simYear, c = sim.climate;
    if (b && b.stage < 3) {
      const t = year - b.start;
      // the pieces spread along the old path
      if (b.stage === 0 && t > 2000) {
        b.stage = 1;
        if (b.outcome === 'scatter') sim.emit({ type: 'moon-pieces', title: 'The pieces are lost', description: 'What is left of the moon has gone out past the sky\'s reach. A few bright points can still be seen for a while, smaller each night.', causes: [b.eventId], importance: 1 });
        else sim.emit({ type: 'moon-pieces', title: 'A river of rock in the sky', description: b.outcome === 'rubble' ? 'Where the moon was there is a long glittering cloud, brighter at one end. Every night it is a little more spread out, and every night some of it falls.' : 'The pieces have spread out along the whole of the moon\'s old path: a thin bright band is drawn across the night, and it is widening.', causes: [b.eventId], importance: 1 });
      }
      // pieces fall on the world while they last
      if (b.rain > 0 && year < b.rainUntil) {
        const p = Math.min(0.6, (dt * b.rain) / Math.max(1, b.rainUntil - year));
        if (r.chance(p)) { b.rain--; sim.meteor(r.int(sim.grid.count), b.outcome === 'rubble' && b.peri < 6 ? r.range(0.25, 0.5) : r.range(0.12, 0.3), false, b.eventId); }
      }
      // the pieces gather again
      if (b.gatherAt >= 0 && year >= b.gatherAt && b.stage < 2) {
        b.stage = 2;
        const before = this.tide;
        if (b.outcome === 'ringmoon') {
          const m = this.add(b.moon.size * r.range(0.3, 0.5), ROCHE * r.range(1.3, 1.8));
          const ev = sim.emit({ type: 'moon-gathers', title: 'A moon is born from the ring', description: `At the outer edge of the ring, where the world's pull is too weak to keep them apart, the pieces have gathered into a new small moon, ${m.size < 0.4 ? 'a fraction' : 'about half'} the size of the old one and much closer in. The ring is thinner for it.`, causes: [b.eventId], importance: 3 });
          this.ring *= 0.6;
          this.tidesChanged(sim, r, before, ev.id);
        } else {
          const two = r.chance(0.3);
          const m = this.add(b.moon.size * (two ? r.range(0.55, 0.7) : r.range(0.75, 0.92)), b.moon.dist * r.range(0.8, 1.1));
          if (two) this.add(b.moon.size * r.range(0.3, 0.42), b.moon.dist * r.range(1.2, 1.6));
          const ev = sim.emit({ type: 'moon-gathers', title: two ? 'Two moons from one' : 'A moon again', description: two ? 'The cloud of pieces has pulled itself together, not into one moon but two: a larger, closer one and a small one beyond it. They are rough, and glow faintly where they have been newly struck together.' : `The pieces have pulled each other together into a moon again, ${m.size > b.moon.size * 0.85 ? 'nearly' : 'not quite'} as large as the old one: a rough, dark, new face in the sky.`, causes: [b.eventId], importance: 3 });
          this.tidesChanged(sim, r, before, ev.id);
        }
      }
      // settled: no more rain to come and nothing more to gather
      const quiet = year > b.rainUntil && (b.gatherAt < 0 || b.stage >= 2) && t > 30e3;
      if (quiet) b.stage = 3;
    }
    // the ring: it forms over some tens of thousands of years, then thins as it spreads and rains away
    if (b && (b.outcome === 'ring' || b.outcome === 'ringmoon') && year - b.start < 40e3) {
      this.ring = Math.max(this.ring, Math.min(1, (year - b.start) / 30e3));
      if (!this.ringNoted && this.ring >= 0.99) {
        this.ringNoted = true;
        sim.emit({ type: 'ring-formed', title: 'A ring round the world', description: 'The band of pieces has closed into a ring. It stands over the equator as a bright arch by night, and by day it throws a long band of shadow across the tropics, which are colder for it.', causes: [b.eventId], importance: 2 });
      }
    } else if (b && b.outcome === 'rubble' && year - b.start < (b.gatherAt - b.start)) {
      // (the cloud of pieces is a faint, broken band while it lasts)
      this.ring = Math.max(this.ring, 0.25 * Math.min(1, (year - b.start) / 5000));
      if (!this.ringLife) this.ringLife = 1.5e6;
    } else if (this.ring > 0) {
      const was = this.ring;
      this.ring *= Math.pow(1 / 3, dt / Math.max(1, this.ringLife));
      if (this.ring < 0.04) {
        this.ring = 0; this.ringLife = 0;
        if (was >= 0.04 && this.ringNoted) sim.emit({ type: 'ring-gone', title: 'The ring is gone', description: 'The last of the ring has spread thin and rained down. The sky over the equator is open again, and the tropics are warm.', causes: b ? [b.eventId] : [], importance: 2 });
      }
    }
    c.ringShadow = Math.max(sim.future.ring >= 2 ? 0.35 : 0, 5 * this.ring);
    sim.moons = this.list.length;
    sim.ring = this.ring > 0.05;
  }

  /** What the picture needs: the moons, the ring and the breakup under way. */
  info(year: number): { moons: { id: number; size: number; dist: number }[]; ring: number; tide: number; breakup?: { outcome: BreakOutcome; start: number; since: number; stage: number; moon: number } } {
    const b = this.breakup;
    return {
      moons: this.list.map((m) => ({ id: m.id, size: m.size, dist: m.dist })), ring: this.ring, tide: this.tide,
      ...(b ? { breakup: { outcome: b.outcome, start: b.start, since: year - b.start, stage: b.stage, moon: b.moon.id } } : {}),
    };
  }
}
