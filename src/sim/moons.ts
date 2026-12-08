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
      ring: "Its pieces pass so close that the planet's tides keep tearing them apart. They will never gather. They are spreading along the moon's old path, and will close into a ring.",
      ringmoon: 'Most of its pieces swing close to the planet and are kept apart by the tides there. Those are spreading into a ring. Further out, where the pull is gentler, some are starting to clump.',
      rubble: heavy ? "The pieces cross the planet's path. Rock will fall out of the night sky, hard and often, until what is left has gathered into a moon again." : 'The pieces drift along the old path in a cloud. Some will come down. Most will pull each other together, in time, into a moon.',
      scatter: 'It was hit hard enough to throw most of the pieces clear. They are leaving, and they will not be back.',
    };
    const ev = sim.emit({
      type: 'moon-broken', title: 'The moon is broken',
      description: `It cracks, glows along its seams and comes apart, in silence, in front of everyone. ${words[outcome]}`,
      importance: 3, data: { outcome, peri: Math.round(peri * 10) / 10, ...(byHand ? { byHand: 1 } : {}) },
    });
    this.breakup = { moon, outcome, start: year, eventId: ev.id, peri, rain, rainUntil: year + rainFor, gatherAt, stage: 0 };
    if (outcome === 'ring' || outcome === 'ringmoon') { this.ringLife = outcome === 'ring' ? 150e6 : 60e6; this.ringNoted = false; }
    this.tidesChanged(sim, r, tideBefore, ev.id);
    // (machines in orbit, a base on it, and what a people knew by way of the sky are struck too: `Industry.moonShattered`)
    const severity = outcome === 'ring' || heavy ? 1 : outcome === 'ringmoon' ? 0.8 : outcome === 'rubble' ? 0.6 : 0.35;
    sim.industry.moonShattered(sim, ev.id, severity, r);
    return ev;
  }

  /** The tides fell (or rose) a long way: the life of the shores feels it at once. */
  private tidesChanged(sim: Simulation, r: RNG, before: number, cause: number): void {
    const after = this.tide;
    if (after < before * 0.65) {
      const ev = sim.emit({
        type: 'tides-fall', title: 'The tides fall slack',
        description: `With ${this.list.length ? 'one moon fewer' : 'no moon left'} the sea hardly bothers: the tides are ${Math.round((after / before) * 100)}% of what they were. The wide shore that was drowned and bared twice a day has dried out or gone under, along with everything that lived by it. The nights are darker${this.list.length ? '' : ': there are only the stars'}. Animals that bred or hunted by the moon have lost their clock.`,
        causes: [cause], importance: 2,
      });
      const hit = this.shoreRegions(sim, r, 8);
      if (hit.length) sim.creatures.disaster({ regions: hit, kill: hit.map(() => 0.14 * Math.min(1, 1 - after / before + 0.3)), eventId: ev.id });
    } else if (after > before * 1.5) {
      sim.emit({
        type: 'tides-rise', title: 'The tides return',
        description: `The sea is keeping time again, with tides ${(after / before).toFixed(1)} times what they were. The shore is drowned and bared twice a day. Anything that can stand both is welcome to it.`,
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
        if (b.outcome === 'scatter') sim.emit({ type: 'moon-pieces', title: 'The pieces are lost', description: 'The last of the moon has gone out past where the eye can follow. For a while there are a few bright points, smaller each night.', causes: [b.eventId], importance: 1 });
        else sim.emit({ type: 'moon-pieces', title: 'A river of rock in the sky', description: b.outcome === 'rubble' ? 'Where the moon was, there is a long glittering cloud. It is a little longer every night, and every night some of it falls.' : "The pieces have spread along the whole of the moon's old path. A thin bright band is drawn right across the night, and it is getting wider.", causes: [b.eventId], importance: 1 });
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
          const ev = sim.emit({ type: 'moon-gathers', title: 'A moon is born from the ring', description: `At the outer edge of the ring the planet's pull is too weak to keep things apart, and the pieces have made a moon of themselves: ${m.size < 0.4 ? 'a fraction' : 'about half'} the size of the old one and much closer in. The ring is thinner for it.`, causes: [b.eventId], importance: 3 });
          this.ring *= 0.6;
          this.tidesChanged(sim, r, before, ev.id);
        } else {
          const two = r.chance(0.3);
          const m = this.add(b.moon.size * (two ? r.range(0.55, 0.7) : r.range(0.75, 0.92)), b.moon.dist * r.range(0.8, 1.1));
          if (two) this.add(b.moon.size * r.range(0.3, 0.42), b.moon.dist * r.range(1.2, 1.6));
          const ev = sim.emit({ type: 'moon-gathers', title: two ? 'Two moons from one' : 'A moon again', description: two ? 'The cloud has pulled itself together into two moons: a large close one and a small one beyond it. Both are rough, and still glow a little where they have been hitting each other.' : `The pieces have pulled each other together into a moon again, ${m.size > b.moon.size * 0.85 ? 'nearly' : 'not quite'} as large as the old one. It is dark and lumpy, and everyone is very glad to see it.`, causes: [b.eventId], importance: 3 });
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
        sim.emit({ type: 'ring-formed', title: 'A ring round the world', description: 'The band of pieces has closed into a ring. By night it is a bright arch over the equator. By day it throws a band of shadow across the tropics, and it is cold in there.', causes: [b.eventId], importance: 2 });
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
        if (was >= 0.04 && this.ringNoted) sim.emit({ type: 'ring-gone', title: 'The ring is gone', description: "The last of the ring has spread thin and rained down. Under the equator's sky it is warm again.", causes: b ? [b.eventId] : [], importance: 2 });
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
