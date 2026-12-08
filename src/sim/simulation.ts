// The whole deterministic simulation. Runs in the worker and in headless tests.
import { Math } from '../shared/dmath';
import { RNG, hashSeed } from './rng';
import { BIOME_NAMES, buildGrid, createWorld, GRID_N, nearestCell, type Grid, type World } from './world';
import { driftPlatesMoving } from './tectonics';
import { dustFall, shapeLandforms } from './landforms';
import { carveFjords, computeConvergence, computeDrainage, countContinents, erode, erupt, uplift, generateTerrain, impact, type GeologyState, type VolcanoSite } from './geology';
import { classifyBiomes, createClimate, updateMoisture, updateSnow, updateTemperature, type ClimateState, computeCurrents } from './climate';
import { EventLog, inSentence, one, upperFirst, type SimEvent } from './events';
import { buildRegions, updateRegions, type Regions } from './regions';
import { Plants, type PlantSpecies, eatsMeat } from './plants';
import { Creatures, type Species } from './creatures';
import { G, GENE_COUNT, HUNTER_DIET, P, PG, PLANT_GENES, geneDistance, sizeMetres } from './genetics';
import { cellsWithin } from './geology';
import { nameSpecies, plantName } from './naming';
import { placeName } from './names';
import { Civilization } from './civilization';
import { CellLog, Log } from './history/celllog';
import { Cosmos, MAP_H, MAP_W } from './cosmos';
import { Legacy } from './legacy';
import { exchange } from './link';
import { Strange } from './strange';
import { Future } from './future';
import { Forecasts } from './forecast';
import { Industry } from './industry';
import { moonSystem, worldRecipe, type WorldRecipe } from '../shared/recipe';
import { Moons } from './moons';
import { ClimateWoes } from './climatewoes';

/** Sim years covered by one full ecological step (one tick at Epoch speed). */
export const ECO_YEARS = 15000;

type EraKind = 'none' | 'ice' | 'warm' | 'winter';

/**
 * Events that a record keeps the number of (a country's founding, a school of painters, a story told about old bones,
 * a revolution's new flag, a treaty and the trade it follows): in a crowded world these are kept, at importance 0,
 * where a lesser country's other ordinary events are not, so that no record points at an event that was never written.
 */
/** Seasons, and fires that spread day by day, are only run while a step is shorter than this (in years: under four days,
 *  which is 1x). At 10x a step is eighteen days: the year went round in a second, and every storm lit four fires in it. */
const DAYS_SHOWN = 0.01;
const KEPT_WHEN_CROWDED = new Set(['nation', 'war', 'revolution', 'ideology', 'treaty', 'secret-treaty', 'trade-route', 'art-movement', 'legend', 'bones-named', 'union', 'union-of-countries', 'era']);

export class Simulation {
  readonly seed: string;
  readonly grid: Grid;
  readonly world: World;
  readonly rng: RNG;
  readonly geology: GeologyState;
  readonly climate: ClimateState;
  readonly regions: Regions;
  readonly plants: Plants;
  readonly creatures: Creatures;
  readonly events = new EventLog();
  readonly civ = new Civilization();
  /** What changed at every cell and when: built in the constructor, once the grid is known. */
  cellLog!: CellLog;
  private loggedBiome!: Uint8Array;
  civRng: RNG;
  simYear = 0;
  moonAngle = 0;
  terrainDirty = true;
  /** Highest importance of any event created in the last step (the worker slows down for big ones). */
  bigEvent = 0;
  private drainageTimer = 0;
  private ecoAcc = 0;
  baseTemp: number;
  private baseIce: number;
  era: { kind: EraKind; eventId: number } = { kind: 'none', eventId: -1 };
  private smoothAnomaly = 0;
  private eraChanged = -1e12;
  private seaState = 0;
  private seaEvent = -1;

  /** The event behind the present stand of the seas, if they stand high or low (else -1). */
  get seaCause(): number { return this.seaState !== 0 ? this.seaEvent : -1; }
  private lifeYear: number;
  private algaeDelay: number;
  private animalDelay: number;
  private algaeYear = -1;
  /** In a world that has lost every plant and kept some animal: the year green films form again, or -1. */
  private greenYear = -1;
  /** How many times the world has lost everything that lived on it. */
  private emptyings = 0;
  private lifeEvent = -1;
  private algaeEvent = -1;
  private animalEvent = -1;
  private oxygenEvent = -1;
  stage: 'barren' | 'microbes' | 'algae' | 'animals' = 'barren';
  readonly milestones = new Map<string, number>();
  private taken = new Set<string>();
  private lastTemplate = new Map<string, number>();
  private recentExtinctions: { year: number; causes: number[] }[] = [];
  private lastMassExtinction = -1e12;
  private massEvent = -1;
  private radiationCount = 0;
  private radiationDeclared = true;
  /** Last disaster event to touch each region. */
  regionEvent: Int32Array;
  private lifeRng: RNG;
  private geoRng: RNG;
  private nameRng: RNG;
  private milestoneTimer = 0;
  /** Events caused by the user's tools. */
  interventions: number[] = [];
  /** Extra sea level from the flood tool, km. Drains away slowly. */
  private seaBias = 0;
  /** The cosmic experiments (owner, 2026-12-03: "think about it, this is a completely alien world; anything is
   *  possible"). How stretched the orbit is (0 round, up to 0.6): the world then swings through hot and cold ages on a
   *  400,000-year cycle. Until when the star is in a flaring fit. Whether the core has stopped (no field: the air thins
   *  and radiation reaches the ground). A second sun lit by hand. And, with no moon to steady it, how the axis wanders. */
  eccentricity = 0;
  flareUntil = -1;
  coreDead = false;
  litCompanion = false;
  axisLying = false;
  private cometPeriod = 0;
  cometNext = 0;
  /** The rest of the star system, and what reaches the planet from outside it (expansion section 10). */
  cosmos: Cosmos;
  /** Messages peoples send to the stars, and the archives they leave behind (expansion E99, E100). */
  legacy: Legacy;
  /** A second world from another seed, running beside this one (expansion E98), and what this world has learned of it (event ids by kind). */
  neighbor?: Simulation;
  /** Strata, pole flips, microbes, the hive mind, blooms, pollution, mimics, the swarm, scars and the pulse (expansion section 9). */
  strange: Strange;
  /** What a people does beyond the space age, and how it ends (expansion section 8). */
  future: Future;
  /** What scholars have said will happen, and whether it did (expansion E60). */
  forecast: Forecasts;
  /** Fuel laid down over deep time and what an industrial people does with it, up to the edge of space (expansion section 7). */
  industry: Industry;
  linkNoted: Record<string, number> = {};
  private cometLast = -1;
  private cometName = '';
  private convergentNoted = new Set<string>();
  /** Extinction event of each species, for memorials and constellations. */
  extinctEventOf = new Map<number, number>();
  private lastRanges = new Map<number, number>();
  private keystone = { year: -1e12, eventId: -1, name: '', followers: 0, declared: true };
  /** Regions under a shield dome until the given year. */
  private shields = new Map<number, number>();
  /** Regions marked for a test of wits (the marker stone stands there). */
  monoliths: number[] = [];
  private sunNoted = false;
  private driftAcc = 0;
  private continentTimer = 0;
  private superContinent = false;
  /** Moons in the sky (0 after the moon is shattered into a ring). */
  moons = 1;
  ring = false;
  /** The moons themselves, their tides, the ring and any breakup under way (src/sim/moons.ts). */
  sky!: Moons;
  /** The weather's extremes and what warming does to them (src/sim/climatewoes.ts). */
  readonly woes = new ClimateWoes();
  private woeRng!: RNG;
  private skyRng!: RNG;
  /** This world circles two suns. */
  binary = false;
  /** What the seed decides about this world's star and sky, from the science library (src/shared/recipe.ts). */
  readonly recipe: WorldRecipe;
  /** How many moons the world was born with (from its seed). */
  bornMoons = 1;
  /** Whether the wandering rock has already come (not saved: after a load it may come once more). */
  private strayed = false;
  private bleachNoted = false;
  private notedOnce = new Set<string>();
  /** Fine cell of the oldest living forest, or -1. */
  oldestTreeCell = -1;
  private snowballNoted = false;
  private richAirNoted = false;
  /** Storm cells: dense rain cloud with lightning, drifting with the wind. */
  private canyonWork = 0;
  private deltaLand = 0;
  private dustCells?: Float32Array;
  storms: { cell: number; strength: number; years: number; ticks: number; eternal?: boolean; hurricane?: boolean }[] = [];
  /** The year the last landfall was told. Not saved: after a load the next landfall is told at once. */
  private landfallTold = -Infinity;
  private eternalHome = 0;
  /** Cells on fire right now (low time speeds only), with days left to burn. */
  private burning = new Map<number, number>();
  private weatherRng: RNG;
  /** Milliseconds spent in each part, for tuning. */
  readonly prof = { climate: 0, plants: 0, creatures: 0, paint: 0, regions: 0 };

  constructor(seed: string, gridN: number = GRID_N, grid?: Grid) {
    this.seed = seed;
    this.rng = new RNG(hashSeed(seed));
    this.grid = grid ?? buildGrid(gridN);
    this.cellLog = new CellLog(this.grid.count, Math.max(60_000, this.grid.count * 30));
    this.loggedBiome = new Uint8Array(this.grid.count).fill(255);
    this.world = createWorld(this.grid);
    this.geology = generateTerrain(this.world, this.rng.fork('geology'));
    this.climate = createClimate(this.world, this.rng);
    this.recipe = worldRecipe(seed);
    // the axis: the same roll as ever, spread over the range this kind of star allows
    {
      const [lo, hi] = this.recipe.tiltRange, deg = (this.climate.tilt * 180) / Math.PI;
      this.climate.tilt = ((lo + ((deg - 14) / 16) * (hi - lo)) * Math.PI) / 180;
    }
    updateTemperature(this.world, this.climate, 0, -1, this.recipe.starClass.iceCools);
    updateMoisture(this.world, this.climate, 60);
    updateSnow(this.world, this.climate, 1000);
    updateTemperature(this.world, this.climate, 0, -1, this.recipe.starClass.iceCools);
    classifyBiomes(this.world, this.climate);
    computeDrainage(this.world);
    this.baseTemp = this.climate.meanTemp - this.longCycle();
    this.baseIce = this.iceVolume();
    this.regions = buildRegions(this.grid);
    updateRegions(this.regions, this.world, this.climate);
    this.plants = new Plants(this.regions);
    this.creatures = new Creatures(this.regions, this.plants);
    this.regionEvent = new Int32Array(this.regions.count).fill(-1);
    this.lifeRng = this.rng.fork('life');
    this.geoRng = this.rng.fork('events');
    this.nameRng = this.rng.fork('names');
    this.weatherRng = this.rng.fork('weather');
    this.eternalHome = this.weatherRng.int(this.grid.count);
    this.binary = this.rng.fork('suns').chance(this.recipe.binaryChance);
    // moons: around a small star the planet is close in, its hold on a moon is weak and stellar tides pull moons away
    const moonRoll = this.rng.fork('moons').next();
    this.sky = new Moons(moonSystem(seed, this.recipe.star, moonRoll));
    this.skyRng = this.rng.fork('sky');
    this.woeRng = this.rng.fork('woes');
    this.moons = this.bornMoons = this.sky.list.length;
    // hydrothermal vents: undersea volcanic sites
    for (const v of this.geology.volcanoes) if (this.world.elevation[v.cell]! < -0.5) this.plants.vents.add(this.regions.regionOf[v.cell]!);
    // every world has some: where no volcano stands deep enough (most worlds had none at all), the deep sea floor
    // itself is cracked in a few places, chosen from the seed
    {
      const deep: number[] = [];
      for (let i = 0; i < this.grid.count; i++) if (this.world.elevation[i]! < -1.6) deep.push(i);
      const vr = this.rng.fork('vents');
      for (let k = 0; k < 40 && this.plants.vents.size < 4 && deep.length; k++) this.plants.vents.add(this.regions.regionOf[deep[vr.int(deep.length)]!]!);
    }
    this.civRng = this.rng.fork('civilization');
    this.cometPeriod = this.lifeRng.range(18e6, 34e6);
    this.cometNext = this.cometPeriod * this.lifeRng.range(0.4, 1);
    this.cometName = placeName(this.nameRng);
    this.cosmos = new Cosmos(this.rng.fork('cosmos'), this.cometPeriod, this.recipe.lifeScale);
    this.legacy = new Legacy(this.rng.fork('legacy'));
    this.strange = new Strange(this.rng.fork('strange'), this.regions.count);
    this.future = new Future(this.rng.fork('future'));
    this.industry = new Industry(this.rng.fork('industry'), this.regions.count);
    this.forecast = new Forecasts(this.rng.fork('forecast'));
    this.lifeYear = this.lifeRng.range(0.35e6, 0.9e6);
    this.algaeDelay = this.lifeRng.range(1.2e6, 3e6);
    this.animalDelay = this.lifeRng.range(5e6, 10e6);
    this.events.add(0, {
      type: 'world-formed',
      title: 'The world forms',
      description: 'It is quiet. The water is warm. There is nobody here, and there will not be for a very long time.',
      importance: 1,
    });
  }

  get yearFrac(): number {
    return this.simYear - Math.floor(this.simYear);
  }

  private longCycle(): number {
    let o = 0;
    for (const c of this.climate.cycles) o += c.amp * Math.sin((this.simYear / c.period) * Math.PI * 2 + c.phase);
    return o;
  }

  private iceVolume(): number {
    const { snow, elevation, seaLevel } = this.world;
    let v = 0;
    for (let i = 0; i < this.grid.count; i++) if (elevation[i]! > seaLevel) v += snow[i]!;
    return v / this.grid.count;
  }

  /** Pick a sentence template, never the same one twice in a row for a given kind. */
  /** One of the ways of telling a thing, not the one used last. `bare` tells it on a world with no forests or animals yet (as many ways, in the same order). */
  private say(kind: string, options: string[], bare: string[] = options): string {
    if (this.stage !== 'animals') options = bare;
    let i = this.nameRng.int(options.length);
    if (options.length > 1 && i === this.lastTemplate.get(kind)) i = (i + 1) % options.length;
    this.lastTemplate.set(kind, i);
    return options[i]!;
  }

  /** Set while history is being fast-forwarded: minor events are then not recorded at all. */
  quietEvents = false;
  /**
   * While the history engine works through one year of a longer step, that year. What is told without a year of its
   * own is dated to it, not to the end of the step: a skip through history takes twenty-five years at a stride, and
   * every founding, war, battle, peace and plague of a town was dated to the stride's last year, up to twenty-four
   * years late (a third of all events of a skipped history stood on a quarter-century), so that a country's fall
   * could be told eight years after the year its own record gives for its end. Decision 305. Not saved: it is set
   * and cleared within one call.
   */
  tickYear: number | undefined = undefined;

  emit(e: Parameters<EventLog['add']>[1]): SimEvent {
    // In a world of many countries, what happens in the lesser ones is on record and in the cause graph, but is not
    // for the chronicle: an ordinary event (importance 1) of a country that is not one of the notable ones of its day
    // is kept at importance 0. (Turning points, importance 2 and up, are told wherever they happen.) And where the
    // world is crowded, a lesser country's ordinary events are not kept at all, as in a fast-forwarded history.
    let quiet = this.quietEvents;
    if ((e.importance ?? 1) < 2 && !quiet && this.civ && this.civ.historyActive) {
      const who = typeof e.data?.nation === 'number' ? e.data.nation : this.civ.nationAt(this, e.cellId ?? -1);
      if (who >= 0 && !this.civ.isNotable(who)) {
        if (this.civ.crowded && !KEPT_WHEN_CROWDED.has(e.type)) quiet = true;
        else if ((e.importance ?? 1) === 1) e = { ...e, importance: 0 };
      }
    }
    // (a fast-forwarded history keeps only its turning points: firsts of an era and milestones)
    const now = this.tickYear ?? this.simYear;
    // (the weather, the ground and the sky are worked once for a whole stride, before history, and date what they
    // tell to the stride's end: to a year of history earlier in the stride that is still to come, and is no cause
    // of what happens in it. Left in, it carried the event forward to its own year: a country's fall was told
    // thirteen years after the country's record ends. Decision 306)
    if (this.tickYear !== undefined && e.causes?.length) {
      const at = e.year ?? now, all = this.events.events, keep = e.causes.map((c) => !(all[c] && all[c]!.simYear >= at + 1));
      if (keep.includes(false)) e = { ...e, causes: e.causes.filter((_, i) => keep[i]), ...(e.causeWeights ? { causeWeights: e.causeWeights.filter((_, i) => keep[i]) } : {}) };
    }
    if (quiet && (e.importance ?? 1) < 2) return { id: -1, type: e.type, simYear: e.year ?? now, cellId: e.cellId ?? -1, title: one(upperFirst(e.title)), description: one(upperFirst(e.description)), causes: [], causeWeights: [], effects: [], importance: 0 };
    const ev = this.events.add(now, e);
    if (ev.importance > this.bigEvent) this.bigEvent = ev.importance;
    // what happens at a place becomes part of that place's record
    if (ev.cellId >= 0 && ev.importance >= 2) this.cellLog.note(ev.cellId, ev.simYear, Log.Event, ev.id);
    return ev;
  }

  milestone(key: string, title: string, description: string, cell: number, causes: number[], speciesIds?: number[]): void {
    if (this.milestones.has(key)) return;
    const ev = this.emit({ type: 'milestone', title, description, cellId: cell, causes, importance: 3, speciesIds, data: { key } });
    this.milestones.set(key, ev.id);
  }

  /** Rebuild what is derived from the saved state rather than saved itself. Call after loading. */
  refreshDerived(): void {
    this.civ.mend();
    // a world saved under the old names of the experiment tools is read with the names of today
    const old = this as unknown as { godEvents?: number[] };
    if (old.godEvents) { if (!this.interventions.length) this.interventions = old.godEvents; delete old.godEvents; }
    for (const e of this.events.events) if (e.type.startsWith('god-')) e.type = `tool-${e.type.slice(4)}`;
    this.legacy.mend(this);
    updateRegions(this.regions, this.world, this.climate);
  }

  /** Advance the simulation by dt years (fixed timestep chosen by the caller). */
  step(dt: number): void {
    if (dt <= 0) return;
    this.bigEvent = 0;
    this.simYear += dt;
    this.moonAngle = (this.simYear * 13.37 * Math.PI * 2) % (Math.PI * 2);
    const seasonal = dt < DAYS_SHOWN;
    const c = this.climate;
    const w = this.world;
    const tc = performance.now();
    // the star as the planet feels it: its age, and how far the planet now is from it
    // (less whatever a swarm of collectors round the star is catching on the way, E80)
    c.solar = this.cosmos.solar(this.simYear) * (1 - this.future.shade);
    if (this.eccentricity > 0) c.solar *= 1 + this.eccentricity * 0.14 * Math.sin((this.simYear / 400_000) * Math.PI * 2);
    if (this.litCompanion) c.solar *= 1.1;
    c.aerosol *= Math.exp(-dt / 6);
    c.forced *= Math.exp(-dt / 30000);
    c.greenhouse += (2.5 - c.greenhouse) * (1 - Math.exp(-dt / 2.5e6));
    updateTemperature(w, c, this.simYear, seasonal ? this.yearFrac : -1, this.recipe.starClass.iceCools);
    updateMoisture(w, c, 1);
    updateSnow(w, c, dt);
    // ice sheets lock up water: sea level falls in cold eras and rises in warm ones
    this.seaBias *= Math.exp(-dt / 60000);
    // (The swing was a twentieth of a kilometre at most, measured over whole histories, and the events for falling
    // and rising seas wait for 0.08: no land bridge ever opened. Ice now takes more water, and warm water itself
    // stands higher, so an ice age drops the sea by a tenth to a fifth of a kilometre and a hot age lifts it.)
    const warmth = Math.max(-8, Math.min(10, c.meanTemp - this.baseTemp));
    const target = Math.max(-0.3, Math.min(0.2, -(this.iceVolume() - this.baseIce) * 0.08 + warmth * 0.011)) + this.seaBias - this.cosmos.seaLoss;
    w.seaLevel += (target - w.seaLevel) * 0.15;
    classifyBiomes(w, c);
    // visual fields fade by sim time, but stay visible for about a second at high speed
    const ashK = Math.max(Math.exp(-dt / 60), 0.93);
    const lavaK = Math.max(Math.exp(-dt / 4), 0.9);
    for (let i = 0; i < this.grid.count; i++) {
      if (w.ash[i]! > 0) w.ash[i] = w.ash[i]! < 0.004 ? 0 : w.ash[i]! * ashK;
      if (w.lava[i]! > 0) w.lava[i] = w.lava[i]! < 0.004 ? 0 : w.lava[i]! * lavaK;
    }
    this.prof.climate += performance.now() - tc;
    this.weather(dt);
    this.updateEras(dt);
    this.geologyEvents(dt);
    this.cosmos.step(this, dt);
    this.cosmicStep(dt);
    this.legacy.step(this);
    this.strange.step(this, dt);
    this.industry.step(this, dt);
    this.woes.step(this, dt, this.woeRng);
    if (this.dyingDue(dt)) this.greatDying(false);
    this.future.step(this, dt);
    this.sky.step(this, dt, this.skyRng);
    this.forecast.step(this, dt);
    // the linked world keeps the same years, then the two may notice each other
    if (this.neighbor) { this.neighbor.step(dt); exchange(this, this.neighbor); }
    // continents drift: slow enough that it only shows at high time speeds
    this.driftAcc += dt;
    if (this.driftAcc >= 2e6) {
      // the plates themselves move: their outlines shift, they collide and pull apart, and the stress along their edges is worked out afresh
      const drift = driftPlatesMoving(w, this.driftAcc * 0.6);
      if (drift.moved > 0) { computeConvergence(w, this.geology.convergence); computeCurrents(w, this.climate); }
      this.driftAcc = 0;
      this.terrainDirty = true;
      computeDrainage(w);
      if (++this.continentTimer % 4 === 0) {
        const land = countContinents(w);
        if (!this.superContinent && land.largestShare > 0.78) {
          this.superContinent = true;
          this.emit({ type: 'supercontinent', title: 'A supercontinent forms', description: 'The drifting lands have run into each other and stuck. The middle of it is now so far from any sea that the rain gives up on the way.', importance: 2 });
        } else if (this.superContinent && land.largestShare < 0.55) {
          this.superContinent = false;
          this.emit({ type: 'supercontinent', title: 'The supercontinent breaks apart', description: 'It lasted longer than anything that lived on it. Now rifts are opening across the great land, the sea is coming in, and each piece drifts off with its own cargo of animals.', causes: this.events.last('supercontinent') ? [this.events.last('supercontinent')!.id] : [], importance: 2 });
        }
      }
    }
    // history runs on its own, human clock, every step
    if (this.stage === 'animals') this.civ.advance(this, this.civRng, dt);
    this.ecoAcc += dt / ECO_YEARS;
    if (this.ecoAcc >= 0.02) {
      const tau = Math.min(1, this.ecoAcc);
      this.ecoAcc = 0;
      this.ecology(tau);
    }
    this.drainageTimer += 1;
    if (this.drainageTimer >= 40) {
      this.drainageTimer = 0;
      computeDrainage(w);
    }
    this.countHerds();
  }

  /**
   * Where the herds were struck, or added to, outside the living world's own step, all kinds are counted before the
   * step is over, and what died out is told of in the year it died out (decision 310).
   */
  private countHerds(): void {
    if (!this.creatures.touched || this.stage !== 'animals') return;
    this.creatures.countNow(this.simYear);
    this.creatureEvents();
  }

  // ---------------------------------------------------------------- climate eras

  rootClimateCause(): number {
    // a recent great eruption or impact explains a climate swing; otherwise the orbit does
    const recent = this.events.recent('impact', this.simYear, 400_000) ?? this.events.recent('super-eruption', this.simYear, 600_000);
    if (recent) return recent.id;
    const orbit = this.events.recent('orbital-shift', this.simYear, 2e6);
    if (orbit) return orbit.id;
    return this.emit({
      type: 'orbital-shift',
      title: 'The orbit shifts',
      description: this.say('orbit', [
        'The orbit stretches a little and the axis nods. It is a tiny change, and the ice will notice.',
        'The axis wobbles, like a top that is not finished. Sunlight falls in slightly different places now.',
        'Over thousands of years the path around the sun has changed shape. The summers will feel it first.',
      ]),
      importance: 0,
    }).id;
  }

  private updateEras(dt: number): void {
    // judge eras on a smoothed temperature so short wobbles do not start and end ages
    const k = 1 - Math.exp(-dt / 400_000);
    this.smoothAnomaly += (this.climate.meanTemp - this.baseTemp - this.smoothAnomaly) * k;
    const anomaly = this.smoothAnomaly;
    const era = this.era;
    const settled = this.simYear - this.eraChanged > 1.2e6;
    const before = era.eventId;
    if (era.kind === 'none' && settled) {
      if (anomaly < -2.4) {
        const ev = this.emit({
          type: 'ice-age', title: 'An ice age begins',
          description: this.say('ice', [
            'One summer the snow did not melt. Ice creeps down from the poles, and the sea draws back to pay for it.',
            'Winters stop ending. The glaciers are on the move, and the coast has walked out to sea.',
            'The ice sheets are growing year after year. Under that weight, the ground itself begins to sink.',
          ]),
          causes: [this.rootClimateCause()], importance: 2,
        });
        this.era = { kind: 'ice', eventId: ev.id };
      } else if (anomaly > 2.4) {
        const ev = this.emit({
          type: 'greenhouse', title: 'A warm era begins',
          description: this.say('warm', [
            'The air thickens and warms. The ice retreats, and the water has to go somewhere.',
            'Heat builds across the planet. Forest is growing at latitudes where it has no business.',
            'A long warm age begins. The poles are having a thaw, and will have one for some time.',
          ], [
            'The air thickens and warms. The ice retreats, and the water has to go somewhere.',
            'Heat builds across the planet. There is bare rock where there was always snow.',
            'A long warm age begins. The polar caps draw back year by year.',
          ]),
          causes: [this.rootClimateCause()], importance: 2,
        });
        this.era = { kind: 'warm', eventId: ev.id };
      }
    } else if (era.kind === 'ice' && settled && anomaly > -1.0) {
      this.emit({
        type: 'ice-age-end', title: 'The ice retreats',
        description: this.say('ice-end', ['The glaciers pull back, leaving lakes, gravel, and boulders a long way from home.', 'The ice sheets break up far faster than they were built. The sea is coming back for its land.']),
        causes: [era.eventId], importance: 1,
      });
      // thawing ground gives up gas it held for ages, and the warming feeds itself
      this.climate.greenhouse += 0.7;
      this.emit({ type: 'permafrost', title: 'The frozen ground thaws', description: 'Ground that has been frozen for ages goes soft, and everything buried in it starts to rot. The gas comes up, and the warming speeds up.', causes: [era.eventId], importance: 0 });
      this.era = { kind: 'none', eventId: -1 };
    } else if (era.kind === 'warm' && settled && anomaly < 1.0) {
      this.emit({
        type: 'greenhouse-end', title: 'The warm era ends',
        description: this.say('warm-end', ['The long heat fades, and the poles whiten again.', 'The first frost in ages touches the high ground. Nothing alive there has ever seen one.']),
        causes: [era.eventId], importance: 1,
      });
      this.era = { kind: 'none', eventId: -1 };
    } else if (era.kind === 'winter' && this.climate.forced > -1.5) {
      this.emit({
        type: 'winter-end', title: 'The sky clears',
        description: this.say('winter-end', ['The dust settles at last, and there is a sun behind it.', 'It gets light.']),
        causes: [era.eventId], importance: 1,
      });
      this.era = { kind: 'none', eventId: -1 };
    }
    if (this.era.eventId !== before) this.eraChanged = this.simYear;
    const c = this.climate;
    // a snowball world: ice from pole to pole
    if (!this.snowballNoted && c.iceFraction > 0.55) {
      this.snowballNoted = true;
      this.emit({ type: 'snowball', title: 'Snowball world', description: 'The ice sheets have met at the equator. From space the planet is a white marble. Whatever is still alive is under the ice, near something warm.', causes: this.era.eventId >= 0 ? [this.era.eventId] : [], importance: 3 });
    } else if (this.snowballNoted && c.iceFraction < 0.3) this.snowballNoted = false;
    // far future: the sun slowly brightens
    if (this.simYear > this.cosmos.brightAt) {
      if (!this.sunNoted) {
        this.sunNoted = true;
        this.emit({ type: 'sun-brightens', title: 'The sun grows brighter', description: 'The star this world circles is getting on. Each age it burns a little hotter, as stars do, and that will never go the other way.', importance: 2 });
      }
    }
    // sea level swings open and close land bridges
    const s = this.world.seaLevel;
    if (this.seaState === 0 && s < -0.08) {
      this.seaState = -1;
      this.seaEvent = this.emit({
        type: 'sea-fall', title: 'The seas fall',
        description: this.say('sea-fall', ['So much water is locked up in ice that the straits have dried out. Things are walking across them, in both directions.', 'The sea drops, and there is new land between the continents, still smelling of fish.']),
        causes: this.era.eventId >= 0 ? [this.era.eventId] : [this.rootClimateCause()], importance: 1,
      }).id;
    } else if (this.seaState === 0 && s > 0.08) {
      this.seaState = 1;
      this.seaEvent = this.emit({
        type: 'sea-rise', title: 'The seas rise',
        description: this.say('sea-rise', ['Meltwater lifts the sea. Lowlands drown, and peninsulas find that they are islands.', 'The coasts flood, and the land bridges go under. Whoever was visiting lives there now.']),
        causes: this.era.eventId >= 0 ? [this.era.eventId] : [this.rootClimateCause()], importance: 1,
      }).id;
    } else if (this.seaState !== 0 && Math.abs(s) < 0.03) {
      this.seaState = 0;
    }
  }

  // ---------------------------------------------------------------- weather

  /** Storm cells drift downwind, rain, and throw lightning; at low speeds fire spreads cell by cell. */
  private weather(dt: number): void {
    const w = this.world, g = this.grid, r = this.weatherRng;
    const storms = this.storms;
    // keep about a dozen storms alive, born over warm humid places
    for (let tries = 0; tries < 3 && storms.length < 14; tries++) {
      const c = r.int(g.count);
      if (this.climate.humidity[c]! > 0.42 && this.climate.meanT[c]! > 6 && r.chance(0.5)) {
        storms.push({ cell: c, strength: r.range(0.8, 1), years: r.range(0.02, 0.06), ticks: 80 + r.int(120) });
      }
    }
    // one storm on this world never ends: it circles its home latitude forever
    if (!storms.some((x) => x.eternal)) storms.push({ cell: this.eternalHome, strength: 1, years: Infinity, ticks: Infinity, eternal: true });
    const moveP = Math.min(0.25, dt / 0.0015);
    for (let k = storms.length - 1; k >= 0; k--) {
      const s = storms[k]!;
      s.years -= dt;
      s.ticks--;
      if (s.years <= 0 && s.ticks <= 0) { storms.splice(k, 1); continue; }
      if (r.chance(moveP)) {
        // step to the neighbour most directly downwind
        const c = s.cell;
        const x = g.pos[c * 3]!, y = g.pos[c * 3 + 1]!, z = g.pos[c * 3 + 2]!;
        let ex = -z, ez = x;
        const el = Math.hypot(ex, ez) || 1;
        ex /= el; ez /= el;
        const u = w.windE[c]!, v = w.windN[c]!;
        const wx = u * ex + v * (-y * ez), wy = v * (ez * x - ex * z), wz = u * ez + v * (y * ex);
        let best = c, bd = 0;
        for (let j = 0; j < g.ncount[c]!; j++) {
          const nb = g.neighbors[c * 6 + j]!;
          const d = (g.pos[nb * 3]! - x) * wx + (g.pos[nb * 3 + 1]! - y) * wy + (g.pos[nb * 3 + 2]! - z) * wz;
          if (d > bd) { bd = d; best = nb; }
        }
        s.cell = best;
      }
      // thick cloud over the cell and its neighbours
      // over warm open sea a strong storm winds itself into a hurricane with a clear eye
      const overSea = w.elevation[s.cell]! <= w.seaLevel;
      if (!s.hurricane && !s.eternal && overSea && s.strength > 0.93 && this.climate.meanT[s.cell]! > 23) { s.hurricane = true; s.years += 0.04; s.ticks += 160; }
      if (s.hurricane) {
        w.cloud[s.cell] = 0.05;
        for (let j = 0; j < g.ncount[s.cell]!; j++) {
          const nb = g.neighbors[s.cell * 6 + j]!;
          w.cloud[nb] = 1;
          for (let k = 0; k < g.ncount[nb]!; k++) { const n2 = g.neighbors[nb * 6 + k]!; if (n2 !== s.cell) w.cloud[n2] = Math.max(w.cloud[n2]!, 0.95); }
        }
        if (!overSea) {
          // landfall: the storm tears at the coast, then dies without warm water under it
          // (told at most once in about forty seconds of steps, twenty a second: one came ashore every three seconds at 1x and 10x)
          if (dt < 1 && this.simYear - this.landfallTold > Math.max(0.08, 800 * dt)) {
            this.landfallTold = this.simYear;
            const ev = this.emit({ type: 'hurricane', cellId: s.cell, title: 'A hurricane makes landfall', description: this.say('hurricane', ['A wheel of cloud the size of a country comes ashore, and the forest lies down in front of it.', 'A hurricane crosses the coast, pushing the sea ahead of it. Over land it begins to starve.'], ['A wheel of cloud the size of a country comes ashore, and the rain takes the slopes down to rock.', 'A hurricane crosses the coast, pushing the sea ahead of it. Over land it begins to starve.']), importance: 0 });
            this.civ.witness(this, ev.id, [this.regions.regionOf[s.cell]!], [0.15]);
          }
          w.vegetation[s.cell] = w.vegetation[s.cell]! * 0.6;
          s.hurricane = false;
          s.years = Math.min(s.years, 0.01);
          s.ticks = Math.min(s.ticks, 30);
        }
      } else {
        w.cloud[s.cell] = Math.max(w.cloud[s.cell]!, s.strength);
        for (let j = 0; j < g.ncount[s.cell]!; j++) {
          const nb = g.neighbors[s.cell * 6 + j]!;
          w.cloud[nb] = Math.max(w.cloud[nb]!, s.strength * 0.85);
        }
      }
      // lightning: at low speeds a strike on dry growth starts a real fire
      if (dt < DAYS_SHOWN && r.chance(Math.min(0.2, dt * 12))) {
        const hit = g.neighbors[s.cell * 6 + r.int(g.ncount[s.cell]!)]!;
        if (w.elevation[hit]! > w.seaLevel && w.vegetation[hit]! > 0.3 && w.moisture[hit]! < 0.55 && w.ash[hit]! < 0.2 && !this.burning.has(hit)) {
          this.burning.set(hit, 6 + r.range(0, 8));
          const storm = this.emit({ type: 'storm', cellId: s.cell, title: 'A dry storm', description: 'Thunderheads pile up over dry country. There is plenty of lightning. The rain dries up on its way down.', importance: 0 });
          this.emit({
            type: 'wildfire', cellId: hit, title: 'Lightning starts a fire',
            description: this.say('strike', [
              'A bolt goes down a dead tree hot enough to boil the sap. The dry growth around it catches.',
              'Lightning touches the ground. There is a thread of smoke, and then there is not only smoke.',
              'One strike was enough.',
            ]),
            causes: [storm.id], importance: 1,
          });
        }
      }
    }
    if (dt >= DAYS_SHOWN) {
      // at high speed fires are handled statistically per region
      if (this.burning.size) this.burning.clear();
      return;
    }
    if (!this.burning.size) return;
    const days = dt * 365;
    const raining = new Set<number>();
    for (const s of storms) { raining.add(s.cell); for (let j = 0; j < g.ncount[s.cell]!; j++) raining.add(g.neighbors[s.cell * 6 + j]!); }
    for (const [c, left] of [...this.burning]) {
      w.lava[c] = Math.max(w.lava[c]!, 0.55);
      w.ash[c] = Math.max(w.ash[c]!, 0.35);
      for (let j = 0; j < g.ncount[c]!; j++) {
        const nb = g.neighbors[c * 6 + j]!;
        if (this.burning.has(nb) || raining.has(nb)) continue;
        if (w.elevation[nb]! <= w.seaLevel || w.vegetation[nb]! < 0.25 || w.ash[nb]! > 0.3) continue;
        const dry = Math.max(0.05, 0.8 - w.moisture[nb]!);
        if (r.chance(Math.min(0.5, days * 0.35 * dry * w.vegetation[nb]!))) this.burning.set(nb, 5 + r.range(0, 8));
      }
      const remain = left - days;
      if (remain <= 0 || raining.has(c)) {
        this.burning.delete(c);
        w.ash[c] = 0.85;
        w.vegetation[c] = w.vegetation[c]! * 0.15;
        w.canopy[c] = 0;
        const reg = this.regions.regionOf[c]!;
        this.plants.burn(reg, 1 / Math.max(1, this.regions.cellStart[reg + 1]! - this.regions.cellStart[reg]!));
      } else this.burning.set(c, remain);
    }
  }

  // ---------------------------------------------------------------- geology events

  private geologyEvents(dt: number): void {
    const r = this.geoRng;
    const vol = this.geology.volcanoes;
    if (vol.length) {
      if (r.chance(Math.min(0.9, dt / 40_000))) this.eruption(vol[r.int(vol.length)]!, r.range(0.05, 0.3));
      if (r.chance(Math.min(0.5, dt / 3.5e6))) this.eruption(vol[r.int(vol.length)]!, r.range(0.4, 0.75));
      if (r.chance(Math.min(0.3, dt / 70e6))) this.eruption(vol[r.int(vol.length)]!, 1);
    }
    // earthquakes where plates grind; under or beside the sea they raise tsunamis
    if (r.chance(Math.min(0.5, dt / 900_000))) {
      const conv = this.geology.convergence;
      let cell = -1;
      for (let tries = 0; tries < 30 && cell < 0; tries++) { const c = r.int(this.grid.count); if (Math.abs(conv[c]!) > 0.4) cell = c; }
      if (cell >= 0) this.earthquake(cell, r.range(0.3, 1));
    }
    // hotspots stay where they are in the deep rock while the plates slide over them, so their eruptions leave chains of islands
    // meteors fall on their own now and then
    if (r.chance(Math.min(0.3, dt / 90e6))) this.meteor(r.int(this.grid.count), r.range(0.55, 1), false);
  }

  private regionsOf(cells: number[], strength: (k: number) => number): { regions: number[]; kill: number[] } {
    const map = new Map<number, number>();
    for (let k = 0; k < cells.length; k++) {
      const reg = this.regions.regionOf[cells[k]!]!;
      const s = strength(k);
      if (s > (map.get(reg) ?? 0)) map.set(reg, s);
    }
    // a shield dome keeps disasters out of its region
    for (const [reg, until] of this.shields) { if (until < this.simYear) this.shields.delete(reg); else map.delete(reg); }
    return { regions: [...map.keys()], kill: [...map.values()] };
  }

  eruption(site: VolcanoSite, magnitude: number): void {
    const w = this.world;
    const big = magnitude > 0.38, huge = magnitude >= 0.95;
    const cells = erupt(w, site, magnitude);
    this.terrainDirty = true;
    const c = this.climate;
    c.aerosol += 1 + 5 * magnitude;
    if (big) c.forced -= huge ? 7 : 1.5 * magnitude;
    c.greenhouse += huge ? 2.2 : 0.25 * magnitude;
    const island = w.elevation[site.cell]! - w.seaLevel < 0.3 && w.elevation[site.cell]! > w.seaLevel;
    const ev = this.emit({
      type: huge ? 'super-eruption' : 'eruption',
      cellId: site.cell,
      title: huge ? `${site.name} tears open` : `${site.name} erupts`,
      description: huge
        ? `The ground splits at ${site.name}. Ash puts out the daylight, and what comes after the ash is moving faster than anything can run.`
        : this.say('eruption', [
          `${site.name} wakes up. Lava runs down its flanks, slowly, and ash falls for days. The soil here will be superb, eventually.`,
          `A column of ash is standing over ${site.name}, with its own lightning in it.`,
          `${site.name} breaks open, and buries the land around it in ash.`,
          island ? `Fire meets the sea at ${site.name}. When the steam clears there is slightly more planet than there was.` : `${site.name} throws rock into the sky, and it comes down as bombs the size of boulders.`,
        ]),
      importance: huge ? 3 : big ? 1 : 0,
      data: { magnitude },
    });
    const radius = Math.round(2 + 9 * magnitude);
    const hit = this.regionsOf(cells, () => 0.25 + 0.5 * magnitude);
    void radius;
    for (const reg of hit.regions) this.regionEvent[reg] = ev.id;
    this.creatures.disaster({ regions: hit.regions, kill: hit.kill, eventId: ev.id });
    if (big) {
      this.civ.witness(this, ev.id, hit.regions, hit.kill);
      // sulphur from the plume falls as acid rain and burns the leaves downwind
      for (const reg of hit.regions) this.plants.burn(reg, 0.18);
      this.emit({ type: 'acid-rain', cellId: site.cell, title: 'Acid rain', description: this.say('acid', ['For seasons after the eruption the rain stings, and the leaves come down at the wrong time of year.', 'Sour rain falls downwind of the mountain. The forest there is thinning from the top.'], ['For seasons after the eruption the rain stings, and eats slowly into the rock.', 'Sour rain falls downwind of the mountain. There is nothing there yet to mind.']), causes: [ev.id], importance: 0 });
    }
    if (huge) {
      const winter = this.emit({
        type: 'volcanic-winter', title: 'A volcanic winter',
        description: 'A bright haze of sulphur has closed over the sky. There is a summer on the calendar and none outside.',
        causes: [ev.id], importance: 2,
      });
      this.era = { kind: 'winter', eventId: winter.id };
      this.globalDieback(0.35, winter.id);
    }
  }

  earthquake(cell: number, magnitude: number): void {
    const w = this.world, g = this.grid;
    const name = placeName(this.nameRng);
    const quake = this.emit({
      type: 'earthquake', cellId: cell, title: `The ${name} earthquake`,
      description: this.say('quake', ['Two plates had been leaning on each other for an age. Something gave.', 'The ground lurches. Cliffs fall, and a river wakes up in a different valley.', 'A fault slips. It is over in under a minute, and the hills on one side of it are somewhere else.']),
      importance: magnitude > 0.8 ? 1 : 0,
    });
    const { cells } = cellsWithin(g, cell, Math.round(2 + 4 * magnitude));
    let wet = 0;
    for (const c of cells) if (w.elevation[c]! <= w.seaLevel) wet++;
    const hit = this.regionsOf(cells, () => 0.05 + 0.1 * magnitude);
    this.creatures.disaster({ regions: hit.regions, kill: hit.kill, eventId: quake.id });
    if (wet > cells.length * 0.3 && magnitude > 0.55) {
      // the sea floor moved: a wave runs out and breaks on every coast nearby
      const far = cellsWithin(g, cell, Math.round(8 + 10 * magnitude));
      const coast = far.cells.filter((c) => w.elevation[c]! > w.seaLevel && w.elevation[c]! - w.seaLevel < 0.25);
      const wave = this.emit({
        type: 'tsunami', cellId: cell, title: 'A tsunami',
        description: this.say('tsunami', ['The sea goes out, much too far, and the bottom lies there shining. Then it comes back.', 'A wave taller than the trees crosses the shallows, and keeps going inland.'], ['The sea goes out, much too far, and the bottom lies there shining. Then it comes back.', 'A wall of water crosses the shallows and keeps going inland, over bare rock.']),
        causes: [quake.id], importance: 1,
      });
      for (const c of coast) { w.vegetation[c] = w.vegetation[c]! * 0.4; w.ash[c] = Math.max(w.ash[c]!, 0.3); }
      const drowned = this.regionsOf(coast, () => 0.3);
      for (const reg of drowned.regions) this.regionEvent[reg] = wave.id;
      this.creatures.disaster({ regions: drowned.regions, kill: drowned.kill, eventId: wave.id });
      this.civ.witness(this, wave.id, drowned.regions, drowned.kill);
    }
  }

  /** A sickness sweeps the most crowded, sociable animals of a region. */
  plague(region: number, byHand: boolean): SimEvent | null {
    const cr = this.creatures;
    let victim = -1, dense = 0;
    for (let c = 0; c < cr.high; c++) {
      if (!cr.alive[c] || cr.region[c] !== region) continue;
      const d = cr.count[c]! * (0.3 + cr.genome[c * GENE_COUNT + G.Sociality]!);
      if (d > dense && cr.species[cr.sp[c]!]!.name) { dense = d; victim = cr.sp[c]!; }
    }
    if (victim < 0) return null;
    const sp = cr.species[victim]!;
    const ev = this.emit({
      type: 'plague', cellId: this.regions.centre[region]!, title: `Sickness among ${sp.name}`,
      description: this.say('plague', [`A sickness is running through the herds of ${sp.name}. Where they crowd closest, it kills fastest.`, `${sp.name} is dying of something too small to see and too quick to leave behind.`]),
      // every sickness comes from somewhere: the strain bred in this country's water (the microbe layer, E83)
      causes: [sp.eventId, byHand ? -1 : this.strange.strainFor(this, region)].filter((x) => x >= 0), importance: 1, speciesIds: [victim], data: { byHand: byHand ? 1 : 0 },
    });
    // it spreads with the herds through neighbouring regions
    const regs = [region];
    for (let j = 0; j < this.regions.grid.ncount[region]!; j++) regs.push(this.regions.grid.neighbors[region * 6 + j]!);
    for (const r of regs) for (let c = 0; c < cr.high; c++) {
      if (!cr.alive[c] || cr.region[c] !== r || cr.sp[c] !== victim) continue;
      const lost = cr.count[c]! * (0.35 + 0.4 * cr.genome[c * GENE_COUNT + G.Sociality]!);
      cr.count[c] = cr.count[c]! - lost;
      sp.lossDisaster += lost;
      sp.disasterEvent = ev.id;
      cr.touched = true;
    }
    return ev;
  }

  /** The experiment tools: one change made to the world by hand. Every use is an event with consequences, and peoples who see it remember it. */
  /** A region with land in it, chosen at random (for what falls on the land side of the world). */
  private landRegion(rng: RNG): number {
    const reg = this.regions, w = this.world;
    for (let tries = 0; tries < 40; tries++) {
      const r = rng.int(reg.count);
      const i = reg.cellList[reg.cellStart[r]!]!;
      if (w.elevation[i]! > w.seaLevel) return r;
    }
    return rng.int(reg.count);
  }

  /** One flare from the star: the lit face of the world is scorched by light that the air cannot stop. */
  private flare(byHand: boolean): SimEvent {
    const r = this.geoRng;
    const hit: number[] = [];
    for (let k = 0; k < 6; k++) hit.push(this.landRegion(r));
    // (the lights of the towns go out only on a world that has a town: seven to ninety flares in a world's time
    // before its people spoke of towns "where there are towns"; scan of 2026-12-05, decision 262)
    const ev = this.emit({
      type: 'flare', title: byHand ? 'The star flares' : 'Another flare',
      description: byHand
        ? `${this.cosmos.starName} throws off a storm of light. For a day the sky is white. On the side that faces it the leaves blacken, and whatever was out in the open is burned. Under the sea, it is a Tuesday.`
        : this.say('flare', [`${this.cosmos.starName} flares again. Animals caught in the open die where they stand. Anything with a burrow was right about burrows.`, 'The sky goes white at noon. Next season the young are stranger than their parents.', `A wave of hard light crosses the land.${this.civ.settlements.some((st) => st.ruined < 0) ? ' In the towns the lights go out.' : ''}`], [`${this.cosmos.starName} flares again. There is nothing on the land yet for it to burn.`, 'The sky goes white at noon, over rock that nobody has ever seen.', 'A wave of hard light crosses the empty land.']),
      importance: byHand ? 2 : 1, data: byHand ? { byHand: 1 } : undefined,
    });
    this.creatures.disaster({ regions: hit, kill: hit.map(() => 0.18), eventId: ev.id });
    for (const reg of hit.slice(0, 3)) { this.creatures.irradiate(reg, this.lifeRng, 2); this.plants.burn(reg, 0.15); }
    this.civ.witness(this, ev.id, hit, hit.map(() => 0.04));
    return ev;
  }

  /** What the cosmic experiments go on doing after the moment they are made. */
  private cosmicStep(dt: number): void {
    const r = this.geoRng, c = this.climate;
    // a star in a fit flares again and again until it quiets
    if (this.flareUntil > this.simYear) {
      // (about one every 25,000 years, however long a step is: a long step at high speed has several)
      const due = dt / 25_000;
      const n = Math.min(4, Math.floor(due) + (r.chance(due - Math.floor(due)) ? 1 : 0));
      for (let k = 0; k < n; k++) this.flare(false);
    }
    // a young small star flares by nature, and less as it spins down (Davenport et al. 2019, 10.3847/1538-4357/aafb76)
    const fr = this.recipe.flareRate * Math.pow(3, -this.simYear / this.recipe.flareFade);
    if (fr > 0 && r.chance(Math.min(0.5, dt * fr))) this.flare(false);
    // with no core turning, no field: the star's wind takes the air a little at a time, and hard light reaches the ground
    if (this.coreDead) {
      c.greenhouse = Math.max(0.6, c.greenhouse - dt * 2e-7);
      if (r.chance(Math.min(0.5, dt / 60_000))) this.creatures.irradiate(this.landRegion(r), this.lifeRng, 1.5);
    }
    // with no moon to hold it the axis wanders: nothing keeps it from lying over on its side
    // (unless the star's own tides hold it upright, as they do a planet close to a red dwarf)
    if (this.moons === 0 && !this.recipe.starClass.tideLocked) {
      c.tilt = Math.max(0.02, Math.min(1.45, c.tilt + r.range(-1, 1) * 0.04 * Math.sqrt(Math.min(dt, 2e5) / 1e5)));
      if (!this.axisLying && c.tilt > 0.95) {
        this.axisLying = true;
        this.emit({ type: 'axis', title: 'The world lies over', description: 'With no moon to hold it steady, the axis has wandered until the poles face the sun in turn. Summer is half a year of day. Winter is half a year of night. Nothing here evolved for that.', importance: 2 });
      } else if (this.axisLying && c.tilt < 0.6) {
        this.axisLying = false;
        this.emit({ type: 'axis', title: 'The world rights itself', description: 'The axis has wandered back toward upright. The seasons calm down, and the ice goes home to the poles.', importance: 1 });
      }
    }
  }

  intervene(tool: string, cell: number, power = 0.8): void {
    const w = this.world, c = this.climate;
    const region = this.regions.regionOf[cell]!;
    let ev: SimEvent | null = null;
    const note = (title: string, description: string) => this.emit({ type: `tool-${tool}`, cellId: cell, title, description, importance: 2, data: { byHand: 1 } });
    if (tool === 'meteor') ev = this.meteor(cell, power, true);
    else if (tool === 'iceage') { c.forced -= 9; ev = note('The world is cooled', 'Nine degrees of warmth are taken out of the air at a stroke. The ice will spread, and the sea will fall to feed it.'); }
    else if (tool === 'heat') { c.forced += 9; ev = note('The world is warmed', 'Nine degrees of warmth are put into the air at a stroke. Ice that stood for ages begins to run, and the sea will come up behind it.'); }
    else if (tool === 'mountain') {
      const { cells, dist } = cellsWithin(this.grid, cell, 4);
      for (let k = 0; k < cells.length; k++) w.elevation[cells[k]!] = w.elevation[cells[k]!]! + 2.6 * Math.pow(1 - dist[k]! / 5, 1.5);
      this.terrainDirty = true;
      ev = note('The land is raised', 'A block of crust is pushed up from below. Where there was plain there are peaks, and every wind and river for a long way round has to make other plans.');
      // (no town stands through that: it used to ride two and a half heights up without a stone moved)
      this.civ.witness(this, ev.id, [region], [0.95]);
    } else if (tool === 'flood') { this.seaBias += 0.16; ev = note('The sea is raised', 'The sea is lifted over its shores, without a storm or a tide to excuse it. The lowlands go under, and what lived there moves or drowns.'); }
    else if (tool === 'plague') ev = this.plague(region, true);
    else if (tool === 'dying') ev = this.greatDying(true);
    else if (tool === 'lightning') {
      if (w.elevation[cell]! > w.seaLevel) {
        this.burning.set(cell, 10);
        w.lava[cell] = 1;
        const reg = this.regions;
        for (let k = reg.cellStart[region]!; k < reg.cellStart[region + 1]!; k++) { const i = reg.cellList[k]!; if (w.vegetation[i]! > 0.2) { w.ash[i] = Math.max(w.ash[i]!, 0.6); w.lava[i] = Math.max(w.lava[i]!, 0.4); } }
        this.plants.burn(region, 0.7);
      }
      ev = note('A fire is started', 'One bolt is put down on dry ground. What grows back will not be what stood there.');
      // (and a town on that land burns with it: its fields did already, so that it went hungry, but not a roof of it was touched)
      if (w.elevation[cell]! > w.seaLevel) this.civ.witness(this, ev.id, [region], [0.55]);
    }
    else if (tool === 'shatter') {
      ev = this.sky.shatter(this, this.rng.fork(`shatter:${Math.floor(this.simYear)}`), true) ?? null;
      this.moons = this.sky.list.length;
    }
    else if (tool === 'generay') { this.creatures.irradiate(region, this.lifeRng, 4); ev = note('A dose of radiation', 'Hard radiation is turned on one region. Everything born there afterwards has more copying mistakes in it. Most do harm, many do nothing, and once in a while one is the start of something.'); /* (a town in that region is not spared it: a tenth of its people sicken and die) */ this.civ.witness(this, ev.id, [region], [0.1]); }
    else if (tool === 'rogue') ev = this.cosmos.flyby(this, true);
    else if (tool === 'flip') { if (this.strange.flipEnd < 0) ev = this.strange.flip(this); }
    else if (tool === 'burst') { const p = this.grid.pos; ev = this.cosmos.burst(this, [p[cell * 3]!, p[cell * 3 + 1]!, p[cell * 3 + 2]!], true); }
    else if (tool === 'comet') { this.cometNext = this.simYear; ev = note('A comet is sent in', 'A lump of ice is nudged out of the far dark, and onto a path past the world. Its tail will be in the sky within the year.'); }
    else if (tool === 'tilt') { c.tilt = c.tilt > 0.6 ? 0.12 : c.tilt + 0.17; ev = note('The axis is tipped', 'The world is leaned over to a new angle. Every animal that keeps a calendar will be wrong this year.'); }
    else if (tool === 'shield') { this.shields.set(region, this.simYear + 3e6); ev = note('A sheltered region', 'One region is set apart as the control. For three million years fire, ash and wave are kept out, so that there is something to compare the rest with.'); }
    else if (tool === 'monolith') { if (!this.monoliths.includes(region)) this.monoliths.push(region); ev = note('A test of wits', 'In one region food is made awkward: shut in shells, hidden, set behind puzzles. Those that work it out eat, and leave more young. A dark marker stone shows the place.'); }
    else if (tool === 'life') {
      if (this.stage === 'barren') this.lifeYear = this.simYear;
      else if (this.stage === 'microbes') this.algaeYear = this.simYear;
      else if (this.plants.living === 0) this.greenYear = this.simYear;
      else for (const sp of this.plants.species) { if (sp.extinctYear < 0 && sp.cover > 1) for (let k = 0; k < 12; k++) this.plants.seed(this.lifeRng.int(this.regions.count), sp.id, 0.03); }
      ev = note('Life is seeded', 'Spores and seeds are scattered on every shore and plain. Most will find nowhere to grow. It only takes some.');
    }
    // (six more, added at the owner's word of 2026-12-03, "add more features in experiments": each is made of what
    // the world already does by itself, an eruption, a quake, the sea's level, the land's height, what grows)
    else if (tool === 'volcano') {
      const vol = this.geology.volcanoes;
      if (vol.length) {
        const p = this.grid.pos;
        let best = vol[0]!, bd = Infinity;
        for (const v of vol) { const d = Math.pow(p[v.cell * 3]! - p[cell * 3]!, 2) + Math.pow(p[v.cell * 3 + 1]! - p[cell * 3 + 1]!, 2) + Math.pow(p[v.cell * 3 + 2]! - p[cell * 3 + 2]!, 2); if (d < bd) { bd = d; best = v; } }
        const n = this.events.events.length;
        this.eruption(best, 0.62);
        ev = this.events.events[n] ?? null;
      }
    } else if (tool === 'quake') {
      const n = this.events.events.length;
      this.earthquake(cell, 0.95);
      ev = this.events.events[n] ?? null;
      if (ev) this.civ.witness(this, ev.id, [region], [0.5]);
    } else if (tool === 'sink') {
      const { cells, dist } = cellsWithin(this.grid, cell, 4);
      for (let k = 0; k < cells.length; k++) w.elevation[cells[k]!] = w.elevation[cells[k]!]! - 1.8 * Math.pow(1 - dist[k]! / 5, 1.5);
      this.terrainDirty = true;
      ev = note('The land is lowered', 'A block of crust sinks as if somebody had pulled something out from under it. Hills become a basin. Where it drops below the sea, the sea comes in.');
      this.civ.witness(this, ev.id, [region], [0.9]);
    } else if (tool === 'drain') { this.seaBias -= 0.16; ev = note('The sea is lowered', 'The sea draws back from every shore at once. Islands are joined to the mainland, and some very surprised animals are about to meet.'); }
    else if (tool === 'bloom') {
      const reg = this.regions;
      for (let k = reg.cellStart[region]!; k < reg.cellStart[region + 1]!; k++) { const i = reg.cellList[k]!; if (w.elevation[i]! > w.seaLevel) { w.vegetation[i] = Math.max(w.vegetation[i]!, 0.85); w.ash[i] = 0; } }
      for (const sp of this.plants.species) if (sp.extinctYear < 0 && sp.cover > 1) this.plants.seed(region, sp.id, 0.05);
      ev = note('The land blooms', 'Kind rain falls on one region, season after season, and everything that can grow there does. Food is easy. Let us see who makes the most of it.');
    } else if (tool === 'carbon') {
      c.greenhouse = Math.min(12, c.greenhouse + 4);
      ev = note('Carbon is poured into the air', 'As much carbon as a burning age would put up in a thousand years goes into the air at once. It will take centuries to feel it all, and the rock will need a few hundred thousand years to take it back. Watch the bad years: the heatwaves, droughts and floods come more often as the air warms.');
    } else if (tool === 'scrub') {
      c.greenhouse = Math.max(0.5, c.greenhouse - 4);
      ev = note('Carbon is drawn out of the air', 'Most of the carbon is taken out of the air. Rock does this too, over an age; this took an afternoon. The world will cool, the ice will grow, and the sea will fall.');
    } else if (tool === 'veil') {
      this.woes.veil(this, 40);
      ev = note('A veil over the sky', 'A haze of fine dust is spread through the high air, and kept there for forty years. It turns back part of the sunlight, so the world cools, the sunsets go red and the rains move. Let it go, and all the heat it was hiding arrives within a few years.');
    } else if (tool === 'current') {
      this.woes.stall(this, 3000);
      ev = note('The ocean currents stall', 'The great currents that carry warm water toward the poles slow, and stop. Coasts the sea kept mild turn cold and stormy. The tropics keep the heat, and do not want it. It will take about three thousand years to start again.');
    } else if (tool === 'drought') {
      const reg = this.regions;
      for (let k = reg.cellStart[region]!; k < reg.cellStart[region + 1]!; k++) { const i = reg.cellList[k]!; if (w.elevation[i]! > w.seaLevel) w.vegetation[i] = w.vegetation[i]! * 0.25; }
      ev = note('A drought', 'The rains stop coming to one region. Rivers shrink to pools, the green goes brown, and dinner is further away every day.');
      this.creatures.disaster({ regions: [region], kill: [0.2], eventId: ev.id });
      this.civ.witness(this, ev.id, [region], [0.25]);
    }
    // the cosmos, made alien: the star, the orbit, the moons, the core and a second sun
    else if (tool === 'flare') { this.flareUntil = this.simYear + 400_000; ev = this.flare(true); }
    else if (tool === 'orbit') {
      this.eccentricity = Math.min(0.6, this.eccentricity + 0.3);
      ev = note('The orbit is stretched', 'The world is pulled onto a long oval round its star. It will swing between ages of fierce light and ages of gloom, every four hundred thousand years, and whatever lives here can keep up or not.');
    } else if (tool === 'moon') {
      if (this.moons < 4) {
        const r = this.rng.fork(`moon:${Math.floor(this.simYear)}`);
        const m = this.sky.add(this.moons ? r.range(0.25, 0.7) : r.range(0.6, 1.2), 12 * Math.pow(60 / 12, r.next()));
        this.moons = this.sky.list.length;
        ev = note('A moon is caught', `A wandering body is caught and held${m.size < 0.5 ? ', a small one' : ''}. The world has ${['no moon', 'a moon', 'two moons', 'three moons', 'four moons'][this.moons]} now. There are new tides on the coasts and new light on the nights, and the axis has something to hold on to.`);
      }
    } else if (tool === 'core') {
      if (!this.coreDead) {
        this.coreDead = true;
        ev = note('The core is stilled', "The molten heart of the world stops turning, and the magnetic field goes out with it. The star's wind can reach the air now. It is in no hurry.");
      } else {
        this.coreDead = false;
        ev = note('The core turns again', 'The heart of the world turns again, and the field comes back. What air is left can stay.');
      }
    } else if (tool === 'companion') {
      if (!this.binary) {
        this.binary = true; this.litCompanion = true;
        ev = note('A second sun is lit', 'A dim companion of the star flares into life. There are two suns in the sky, two shadows on the ground, and a lot of confused flowers.');
      }
    }
    if (ev) {
      this.interventions.push(ev.id);
      this.civ.sighting(this, ev.id, this.civRng);
    }
    // (what an Experiment took from the herds is counted at once: with time stopped there is no step to wait for)
    this.countHerds();
  }

  /** Slow geology between events: collisions raise mountains, glaciers cut fjords, weather wears peaks down. */
  private shapeLand(tau: number): boolean {
    uplift(this.world, this.geology.convergence, Math.min(0.2, 0.012 * 16 * tau));
    if (this.climate.iceFraction > 0.12) carveFjords(this.world, Math.min(0.1, 0.006 * 16 * tau));
    erode(this.world, Math.min(0.5, 0.06 * 16 * tau));
    // rivers cut canyons and build deltas, dead volcanic islands sink, and reefs grow up to stay in the light
    const lf = shapeLandforms(this.world, Math.min(1.6, 16 * tau));
    this.canyonWork += lf.canyon;
    const once = (key: string) => { if (this.notedOnce.has(key)) return false; this.notedOnce.add(key); return true; };
    if (this.canyonWork > 4000 && once('first-canyon')) {
      let cell = 0, best = 0;
      for (let i = 0; i < this.grid.count; i++) { const d = this.world.downhill[i]!; if (d >= 0 && this.world.elevation[i]! > this.world.seaLevel + 0.3 && this.world.flow[i]! > best) { best = this.world.flow[i]!; cell = i; } }
      this.emit({ type: 'canyon', cellId: cell, title: 'A river cuts a canyon', description: 'A river has been sawing at the same rock for longer than most kinds of animal last. Its walls now stand far above the water that cut them.', importance: 1 });
    }
    this.deltaLand += lf.newLand;
    if (this.deltaLand >= 6 && this.simYear > 15e6 && once('first-delta')) {
      let cell = 0, best = 0;
      for (let i = 0; i < this.grid.count; i++) { const d = this.world.downhill[i]!; if (d >= 0 && this.world.elevation[d]! <= this.world.seaLevel + 0.02 && this.world.elevation[i]! > this.world.seaLevel && this.world.flow[i]! > best) { best = this.world.flow[i]!; cell = i; } }
      this.emit({ type: 'delta', cellId: cell, title: 'A delta grows', description: 'Where a great river meets the sea it drops everything it has carried from the mountains. New land is coming up out of the water: flat, rich, and shaped like an open fan.', importance: 1 });
    }
    if (lf.atollRim >= 3 && once('first-atoll')) {
      let cell = 0;
      for (let i = 0; i < this.grid.count; i++) if (this.world.reef[i]! > 0.25 && this.world.seaLevel - this.world.elevation[i]! < 0.06 && this.world.seaLevel - this.world.elevation[i]! > 0) { cell = i; break; }
      this.emit({ type: 'atoll', cellId: cell, title: 'An atoll', description: 'A volcano that stood above the waves has sunk back into the sea. The coral round its shore grew up as fast as the mountain went down. Now there is a ring of reef round a quiet lagoon, and no mountain.', importance: 1 });
    }
    return true;
  }

  /** Put a new kind of animal into the world around a cell, whole, with a name. Says nothing about where it came from. */
  releaseSpecies(cell: number, genes: ArrayLike<number>, parent = -1): Species | null {
    if (this.stage !== 'animals') return null;
    const g = Float32Array.from({ length: GENE_COUNT }, (_, i) => Math.max(0, Math.min(1, genes[i] ?? 0.3)));
    const region = this.regions.regionOf[cell]!;
    const sp = this.creatures.addSpecies(g, 0, parent, this.simYear, '', '', g.slice());
    sp.home = region;
    const regs = [region];
    for (let j = 0; j < this.regions.grid.ncount[region]!; j++) regs.push(this.regions.grid.neighbors[region * 6 + j]!);
    for (const reg of regs) this.creatures.spawn(sp.id, reg, 4000, g, 0);
    this.creatures.recount([sp.id]);
    nameSpecies(this.creatures, sp, 'isolation', this.world.biome[cell]!, this.nameRng, this.taken);
    return sp;
  }

  designSpecies(cell: number, genes: number[]): void {
    const sp = this.releaseSpecies(cell, genes);
    if (!sp) return;
    const ev = this.emit({ type: 'tool-species', cellId: cell, title: `${sp.name} is released`, description: `A designed animal is released into the wild: ${sp.name}, ${this.describeSpecies(sp)}. It has no ancestors here and no experience at all.`, importance: 2, speciesIds: [sp.id], data: { byHand: 1 } });
    sp.eventId = ev.id;
    this.interventions.push(ev.id);
  }

  /** Smaller wonders: plagues, eclipses, comets, look-alike species, living fossils, an age of giants. */
  private extras(tau: number): void {
    const r = this.lifeRng, cr = this.creatures;
    if (cr.livingSpecies > 3 && r.chance(Math.min(0.2, 0.006 * tau))) {
      const list = cr.species.filter((s) => s.extinctYear < 0 && s.ref[G.Sociality]! > 0.45 && s.pop > 5000);
      if (list.length) this.plague(r.pick(list).home, false);
    }
    // (a world with no moon has nothing to cross its sun: the chronicle used to record eclipses there all the same.
    // The chance is still drawn, so that everything after it falls as it did.)
    if (r.chance(Math.min(0.2, 0.0025 * tau)) && this.moons > 0) {
      const ev = this.emit({
        type: 'eclipse', title: 'A total eclipse',
        description: this.say('eclipse', [`${this.moons > 1 ? 'One of the moons' : 'The moon'} slides across the sun. For a few minutes it is night at noon. The day animals fall silent, and the night animals get up, and are made to look foolish.`, 'A black disc eats the sun at noon. The stars come out, and the calling stops.'], [`${this.moons > 1 ? 'One of the moons' : 'The moon'} slides across the sun. For a few minutes the day goes dark, and there is nobody to notice.`, 'A black disc eats the sun at noon. The stars come out over an empty shore.']),
        importance: this.civ.living > 0 ? 1 : 0,
      });
      this.civ.sighting(this, ev.id, this.civRng);
    }
    if (this.simYear >= this.cometNext) {
      // the comets keep the gas giant's time: one full turn of its slow cycle between returns
      this.cometNext += this.cosmos.cycle;
      const ev = this.emit({
        type: 'comet', title: `Comet ${this.cometName} returns`,
        description: this.cometLast < 0 ? 'A long-tailed comet crosses the night sky. It has been coming round for ages, but until now there was nobody to see it.' : 'The comet is back, on time, hanging in the evening sky like a pale feather.',
        causes: this.cometLast >= 0 ? [this.cometLast] : [], importance: this.civ.living > 0 ? 1 : 0,
      });
      this.cometLast = ev.id;
      this.civ.sighting(this, ev.id, this.civRng);
    }
    cr.mutationBoost = 1 + (cr.mutationBoost - 1) * Math.exp(-0.05 * tau);
    if (r.chance(Math.min(0.2, 0.002 * tau))) {
      cr.mutationBoost = Math.max(cr.mutationBoost, 3);
      this.emit({ type: 'meteor-shower', title: 'A meteor shower', description: this.say('shower', ['For many nights the sky is full of fire that never reaches the ground. The young born after it are a little odd.', 'A storm of shooting stars. Something in the dust changes the young of that season.']), importance: this.civ.living > 0 ? 1 : 0 });
    }
    if (r.chance(Math.min(0.1, 0.00012 * tau))) {
      cr.mutationBoost = 4;
      this.plants.ozoneHole = 0.75;
      const ev = this.emit({ type: 'supernova', title: 'A new star blazes', description: 'A nearby star has blown itself apart, and for a season it can be seen by day. Its unseen rays strip away the ozone. Until that heals, plain sunlight burns.', importance: 3 });
      const all: number[] = [], kill: number[] = [];
      for (let k = 0; k < this.regions.count; k++) if (this.regions.land[k]! > 0.3) { all.push(k); kill.push(0.14); }
      cr.disaster({ regions: all, kill, eventId: ev.id });
      this.civ.sighting(this, ev.id, this.civRng);
    }
    for (const raft of cr.rafted.splice(0)) {
      const sp = cr.species[raft.species]!;
      if (sp.name && r.chance(0.3)) this.emit({ type: 'rafting', cellId: this.regions.centre[raft.region]!, title: `${sp.name} crosses the sea`, description: this.say('raft', [`A storm tears a mat of trees from the shore, with passengers. Weeks later it grounds on a far coast, and a few ${sp.name} get off, unsteadily.`, `Clinging to driftwood, a handful of ${sp.name} reach a shore none of their kind has ever seen. They did not plan this.`]), causes: sp.eventId >= 0 ? [sp.eventId] : [], importance: 0, speciesIds: [sp.id] });
    }
    // invaders: when the seas fall, land animals pour across the new bridges
    if (this.milestoneTimer % 24 === 0) {
      for (const sp of cr.species) {
        if (sp.extinctYear >= 0 || !sp.name) continue;
        const before = this.lastRanges.get(sp.id) ?? sp.regions;
        if (this.seaState < 0 && before >= 6 && sp.regions > before * 1.7 && cr.speciesMean(sp.id, P.LandUse, true) > 0.5) {
          this.emit({ type: 'invasion', cellId: this.regions.centre[sp.home]!, title: `${sp.name} invades`, description: `The sea has fallen and left a bridge, and ${sp.name} is pouring over it into country where nothing knows to be afraid of it.`, causes: [this.seaEvent, sp.eventId].filter((x) => x >= 0), importance: 1, speciesIds: [sp.id] });
        }
        this.lastRanges.set(sp.id, sp.regions);
      }
    }
    const once = (key: string) => { if (this.notedOnce.has(key)) return false; this.notedOnce.add(key); return true; };
    // a wandering body is captured as a second moon
    // Once in a world's life a wandering rock strays close. A world with one moon keeps it as a second; a world with
    // none keeps it as its first; a world born with two watches it pass. (Every world rolls for it and tells its
    // peoples, so that the histories of worlds run as they did when all were born with one moon.)
    if (!this.strayed && (this.moons === this.bornMoons || this.bornMoons === 2) && r.chance(Math.min(0.05, 0.00018 * tau))) {
      this.strayed = true;
      const ev = this.moons === 1
        ? this.emit({ type: 'second-moon', title: 'A second moon', description: 'A lump of rock strayed too close and cannot leave. Two moons cross the night now, and the tide tables have become difficult.', importance: 3 })
        : this.moons === 0
          ? this.emit({ type: 'second-moon', title: 'A moon at last', description: 'A lump of rock strayed too close and cannot leave. This world never had a moon before. It has tides now.', importance: 3 })
          : this.emit({ type: 'second-moon', title: 'A wanderer passes', description: 'A lump of rock comes in between the moons, is pulled about by all of them, and is thrown back into the dark.', importance: 3 });
      if (this.moons < 2) { this.sky.add(r.range(0.2, 0.5), r.range(25, 60)); this.moons = this.sky.list.length; }
      this.civ.sighting(this, ev.id, this.civRng);
    }
    // coral bleaches when the water gets too hot
    if (this.milestoneTimer % 16 === 0) {
      let bleached = 0, alive = 0;
      const reef = this.world.reef;
      for (let i = 0; i < reef.length; i += 3) { if (reef[i]! < -0.2) bleached++; else if (reef[i]! > 0.2) alive++; }
      if (alive > 20 && once('reefs')) this.emit({ type: 'reef', title: 'The first reefs', description: 'In warm clear shallows, small soft animals are building in stone, with plants living in their skins to pay for it. Reefs ring the tropical coasts. One day you will be able to see them from orbit.', causes: this.algaeEvent >= 0 ? [this.algaeEvent] : [], importance: 2 });
      if (!this.bleachNoted && bleached > 30 && bleached > alive * 0.5) {
        this.bleachNoted = true;
        this.emit({ type: 'bleaching', title: 'The reefs turn white', description: 'The sea is too warm. The corals have thrown out the algae that feed them, and stand bone-white under the water. They are alive, and starving.', causes: this.era.eventId >= 0 ? [this.era.eventId] : [], importance: 1 });
      } else if (this.bleachNoted && bleached < 5) this.bleachNoted = false;
      // the oldest forest on the planet
      const old = this.plants.oldestForest;
      this.oldestTreeCell = old >= 0 ? this.regions.centre[old]! : -1;
      if (old >= 0 && once('oldest-tree')) this.emit({ type: 'old-tree', cellId: this.oldestTreeCell, title: 'The oldest tree', description: 'There is one valley where the forest has never burned and never frozen. Somewhere in it is the oldest living thing on the planet. It looks like a tree.', importance: 1 });
    }
    if (this.milestoneTimer % 32 === 0) {
      // where each kind lives, the coldest country it lives in, and the best flower country it shares with other flower feeders
      const where = new Map<number, Set<number>>();
      const coldest = new Map<number, number>();
      const flowers = new Map<number, number>();
      for (let c = 0; c < cr.high; c++) {
        if (!cr.alive[c]) continue;
        const id = cr.sp[c]!, rg = cr.region[c]!;
        let set = where.get(id); if (!set) { set = new Set(); where.set(id, set); } set.add(rg);
        if (this.regions.land[rg]! > 0.5) {
          const t = this.regions.landTemp[rg]!;
          if (t < (coldest.get(id) ?? 99)) coldest.set(id, t);
          if (this.plants.fruit[rg]! > 0.1 && this.plants.pollinators[rg]! > 0.15) { const was = flowers.get(id); if (was === undefined || this.plants.fruit[rg]! > this.plants.fruit[was]!) flowers.set(id, rg); }
        }
      }
      for (const sp of cr.species) {
        if (sp.extinctYear >= 0 || !sp.name || sp.pop < 2000) continue;
        const g = sp.ref, cell = this.regions.centre[sp.home]!, c0 = sp.eventId >= 0 ? [sp.eventId] : [];
        // cave dwellers: burrowers of the dark that have given up their eyes and colour
        // (the three conditions were each so strict that no species in any measured history met them together)
        if (g[G.Burrow]! > 0.6 && g[G.Nocturnal]! > 0.58 && (g[G.EyeCount]! < 0.2 || g[G.EyeSize]! < 0.2 || g[G.Sight]! < 0.2) && once(`cave-${sp.id}`)) {
          this.emit({ type: 'cave', cellId: cell, title: `${sp.name} goes under`, description: `${sp.name} lives its whole life in caves now. Eyes cost food, so it has stopped making them.`, causes: c0, importance: 1, speciesIds: [sp.id] });
        }
        // vent life: deep-sea animals living off the planet's own heat
        // (anywhere in its range, not only where it began: a species has one home region out of hundreds)
        if (g[G.Water]! > 0.8 && [...this.plants.vents].some((v) => where.get(sp.id)?.has(v)) && once(`vent-${sp.id}`) && once('vent-first')) {
          this.emit({ type: 'vent', cellId: cell, title: 'Life at the vents', description: `Far below the last of the daylight, ${sp.name} crowds round cracks where hot black water comes out of the sea floor. If the sun went out, it would not hear about it for some time.`, causes: c0, importance: 1, speciesIds: [sp.id] });
        }
        // hibernation: slow-living burrowers of cold country sleep the winter away
        if (g[G.Burrow]! > 0.18 && g[G.Metabolism]! < 0.5 && g[G.Water]! < 0.5 && (coldest.get(sp.id) ?? 99) < 6 && !this.notedOnce.has('hib-first')) {
          this.notedOnce.add('hib-first');
          this.emit({ type: 'hibernation', cellId: cell, title: `${sp.name} sleeps through the winter`, description: `When the cold comes, ${sp.name} goes underground, turns its heart down almost to nothing, and waits. It wakes up thin, and in spring.`, causes: c0, importance: 1, speciesIds: [sp.id] });
        }
        // pollination: small animals that feed at flowers and carry their dust from plant to plant
        if (g[G.Size]! < 0.3 && g[G.Diet]! < 0.45 && g[G.Water]! < 0.5 && (flowers.get(sp.id) ?? -1) >= 0 && !this.notedOnce.has('pollination-first')) {
          this.notedOnce.add('pollination-first');
          const at = flowers.get(sp.id)!;
          const flower = this.plants.species[this.plants.dominant[at]!];
          this.emit({ type: 'pollination', cellId: this.regions.centre[at]!, title: 'Flowers find a partner', description: `${sp.name} drinks at the flowers${flower && flower.name ? ` of ${flower.name}` : ''}, and leaves each one dusted with the last. The plants that feed it best set the most seed, and the animals that visit most are best fed. They are breeding each other.`, causes: c0, importance: 2, speciesIds: [sp.id] });
        }
        // mass hatchings: glowing sea animals that breed all at once
        // (glow above 0.4 with broods that large was never reached; the sea lights up for less)
        if (g[G.Water]! > 0.7 && g[G.Offspring]! > 0.55 && g[G.Glow]! > 0.3 && once(`hatch-${sp.id}`)) {
          this.emit({ type: 'hatching', cellId: cell, title: `The ${sp.name.split(' ')[0]} hatching`, description: `On one night of the year every egg of ${sp.name} hatches at once. Everything that eats them eats until it cannot move. There are still millions left, which is the idea.`, causes: c0, importance: 1, speciesIds: [sp.id] });
        }
      }
      // symbiosis: a big animal and a small one that are always found together
      const big = cr.species.filter((x) => x.extinctYear < 0 && x.name && x.ref[G.Size]! > 0.55 && x.pop > 2000 && !cr.symbiont.has(x.id));
      const small = cr.species.filter((x) => x.extinctYear < 0 && x.name && x.ref[G.Size]! < 0.3 && x.pop > 2000 && !cr.symbiont.has(x.id));
      // a pair forms between kinds that share ground, and a world has room for only a few such pairs
      if (big.length && small.length && cr.symbiont.size < 6) {
        pairing: for (const a of big) for (const b of small) {
          if (Math.abs(a.ref[G.Water]! - b.ref[G.Water]!) > 0.3) continue;
          const ra = where.get(a.id), rb = where.get(b.id);
          if (!ra || !rb) continue;
          let shared = -1, both = 0;
          for (const r of ra) if (rb.has(r)) { both++; if (shared < 0) shared = r; }
          if (both < 2 || !once(`sym-${a.id}-${b.id}`)) continue;
          const cleaner = b.ref[G.Diet]! > 0.15;
          const sea = a.ref[G.Water]! > 0.5;
          const how = cleaner
            ? `${b.name} spends its days picking pests off the ${sea ? 'skin' : 'hide'} of ${a.name}. One gets lunch and the other gets clean.`
            : sea
              ? `${b.name} keeps close under ${a.name} and grazes the growth off its skin. The big one is rid of its passengers. The small one has the best bodyguard in the sea.`
              : `${b.name} feeds at the feet of ${a.name}, on whatever the big animal turns up. It is the first to see a hunter coming. When it runs, ${a.name} runs too, and asks questions later.`;
          this.emit({ type: 'symbiosis', cellId: this.regions.centre[shared]!, title: 'An unlikely pair', description: how, causes: [a.eventId, b.eventId].filter((x) => x >= 0), importance: 1, speciesIds: [a.id, b.id] });
          // from now on each does a little better wherever the other lives too
          cr.symbiont.set(a.id, b.id); cr.symbiont.set(b.id, a.id);
          break pairing;
        }
      }
      // meat-eating plants where the soil gives them nothing
      for (const pl of this.plants.species) {
        if (pl.extinctYear >= 0 || !pl.established || pl.aquatic) continue;
        // (The rule used to ask for a plant that was very thorny, toxic and slow all at once, and never looked at the
        // soil: in whole histories no plant met it. Now it is the ground that decides: see `eatsMeat`.)
        if (this.notedOnce.has(`carn-${pl.id}`) || !eatsMeat(pl.genes, this.plants.soilUnder(pl.id, this.regions.fertility))) continue;
        this.notedOnce.add(`carn-${pl.id}`);
        const how = pl.genes[PG.Thorns]! >= pl.genes[PG.Toxicity]! ? 'its spines into traps' : 'its poisons into a sweet, slow glue';
        this.emit({ type: 'carnivorous-plant', title: `${pl.name} learns to eat`, description: `The soil here is too poor to live on, so ${pl.name} has turned ${how}. Whatever crawls in is fertiliser.`, causes: pl.eventId >= 0 ? [pl.eventId] : [], importance: 1 });
      }
    }
    // (the line was 30 percent, which no measured world reached: they level off at 24 to 25)
    if (!this.richAirNoted && this.plants.oxygen > 0.23) {
      this.richAirNoted = true;
      this.emit({ type: 'oxygen', title: 'An age of giants', description: 'There is so much oxygen in the air now that bodies can grow huge on it. Small things have become large. Large things have become a problem.', causes: this.oxygenEvent >= 0 ? [this.oxygenEvent] : [], importance: 2 });
    }
    if (this.milestoneTimer % 48 !== 0) return;
    const living = cr.species.filter((s) => s.extinctYear < 0 && s.name && s.pop > 1000);
    // living fossils: old species that have barely changed
    for (const s of living) {
      if (!s.fossilNoted && this.simYear - s.bornYear > 60e6 && geneDistance(s.ref, 0, s.origin, 0) < 0.28) {
        s.fossilNoted = true;
        this.emit({ type: 'living-fossil', cellId: this.regions.centre[s.home]!, title: `${s.name}, a living fossil`, description: `${s.name} has hardly changed in ${Math.round((this.simYear - s.bornYear) / 1e6)} million years. Whatever it is doing, it still works.`, causes: s.eventId >= 0 ? [s.eventId] : [], importance: 1, speciesIds: [s.id] });
      }
    }
    // convergent evolution: unrelated lines that have arrived at the same body
    const shape = [G.Size, G.LimbType, G.LimbPairs, G.Armor, G.Diet, G.Water, G.Neck, G.Horn];
    const ancestors = (s: Species) => { const a = new Set<number>(); for (let p = s.parent, k = 0; p >= 0 && k < 4; p = cr.species[p]!.parent, k++) a.add(p); return a; };
    for (let i = 0; i < living.length; i++) for (let j = i + 1; j < living.length; j++) {
      const a = living[i]!, b = living[j]!;
      const key = `${a.id}:${b.id}`;
      if (this.convergentNoted.has(key) || a.genus === b.genus) continue;
      let d = 0;
      for (const gi of shape) d += Math.pow(a.ref[gi]! - b.ref[gi]!, 2);
      if (d > 0.012) continue;
      const aa = ancestors(a), ab = ancestors(b);
      if (aa.has(b.id) || ab.has(a.id) || [...aa].some((x) => ab.has(x))) continue;
      this.convergentNoted.add(key);
      const form = a.ref[G.Armor]! > 0.5 ? 'armoured, crab-like' : a.ref[G.LimbType]! >= 0.75 ? 'winged' : a.ref[G.Water]! > 0.6 ? 'fish-like' : a.ref[G.Neck]! > 0.6 ? 'long-necked' : 'near-identical';
      this.emit({ type: 'convergence', cellId: this.regions.centre[a.home]!, title: 'Two lines, one shape', description: `Two lines that are no relation, ${a.name} and ${b.name}, have both come out as ${form} forms. They had the same problem, and there was one good answer.`, causes: [a.eventId, b.eventId].filter((x) => x >= 0), importance: 1, speciesIds: [a.id, b.id] });
      return;
    }
  }

  /**
   * Whether a mass extinction comes by itself now: about one in seventy million years, as on Earth (five great ones in
   * 540 million), and in recorded history about one in fifty thousand, so that a people may live to see one. It has its
   * own dice, one throw for each window of time, so that worlds without one run as they did.
   */
  private dyingDue(dt: number): boolean {
    const peopled = this.civ.settlements.some((st) => st.ruined < 0);
    const window = peopled ? 1000 : 4e6, n = Math.floor(this.simYear / window);
    if (n === Math.floor((this.simYear - dt) / window) || this.creatures.livingSpecies < 6) return false;
    if (this.simYear - this.lastMassExtinction < (peopled ? 8000 : 20e6)) return false;
    return new RNG(hashSeed(`dying:${this.seed}:${window}:${n}`)).chance(peopled ? 1 / 50 : 4 / 70);
  }

  /** A mass extinction. Its cause is one of three that emptied the Earth's seas and land, drawn at random. Some regions come through. */
  greatDying(byHand: boolean): SimEvent {
    const r = new RNG(hashSeed(`dying-how:${this.seed}:${Math.floor(this.simYear)}`)), c = this.climate, reg = this.regions;
    // (a sea that is gone cannot stop turning over, and ice does not come down from the poles under a red giant:
    // in a world's last ages those two were told all the same. There it is the lava.)
    const drawn = r.int(3), name = placeName(r);
    const how = (drawn === 1 && this.cosmos.seaLoss > 5.5) || (drawn === 2 && this.cosmos.starPhase >= 2) ? 0 : drawn;
    const [title, description, land, sea] = [
      [`The ${name} lava floods`, 'The ground opens along a crack a thousand kilometres long, and lava comes out of it for thousands of years. The lava is only where it falls. The gas is everywhere: it sours the rain, heats the air and turns the sea acid.', 0.82, 0.85],
      [`The ${name} dead sea`, 'The sea has stopped turning over, and its deep water has run out of oxygen. What lives down there now breathes sulphur, and makes poison. When it reaches the surface, it drifts ashore.', 0.62, 0.95],
      [`The ${name} great cold`, 'The ice comes down from the poles faster than anything can move out of its way. The sea falls. The warm shallows, where most things live, are left dry.', 0.75, 0.75],
    ][how] as [string, string, number, number];
    if (how === 0) { c.greenhouse = Math.min(12, c.greenhouse + 2.5); c.aerosol += 6; } else if (how === 1) c.forced += 4; else c.forced -= 9;
    const hit = this.regionsOf(reg.centre as unknown as number[], (k) => Math.min(0.97, (reg.land[k]! > 0.3 ? land : sea) * r.range(0.6, 1.2)));
    const ev = this.emit({ type: 'mass-extinction', cellId: reg.centre[r.int(reg.count)]!, title, description, importance: 3, data: { byHand: byHand ? 1 : 0, before: this.creatures.livingSpecies } });
    for (const k of hit.regions) { this.regionEvent[k] = ev.id; if (reg.land[k]! > 0.3) this.plants.burn(k, 0.4); }
    this.creatures.disaster({ regions: hit.regions, kill: hit.kill, eventId: ev.id });
    this.civ.witness(this, ev.id, hit.regions, hit.kill);
    this.lastMassExtinction = this.simYear; this.massEvent = ev.id; this.radiationCount = 0; this.radiationDeclared = false;
    return ev;
  }

  /** A meteor strike. size 0..1. Used by the meteor tool and by rare natural impacts. */
  meteor(cell: number, size: number, byHand: boolean, cause = -1): SimEvent {
    // a people that watches the sky may turn it aside (E70)
    const turned = this.industry.intercept(this, cell, size);
    if (turned) return turned;
    const w = this.world;
    const name = placeName(this.nameRng);
    const hitInfo = impact(w, cell, size);
    this.terrainDirty = true;
    const c = this.climate;
    c.aerosol += 6 + 10 * size;
    c.forced -= 4 + 9 * size;
    const sea = w.elevation[cell]! <= w.seaLevel;
    const ev = this.emit({
      type: 'impact', cellId: cell,
      title: `The ${name} impact`,
      description: sea
        ? 'A mountain falls out of the sky and into the sea. Waves race outward, and the steam goes up to the edge of space.'
        : 'A mountain falls out of the sky. The flash is seen across half the world. Then the ground rings like a bell.',
      causes: cause >= 0 ? [cause] : [], importance: 3,
      data: { size, byHand: byHand ? 1 : 0 },
    });
    const hit = this.regionsOf(hitInfo.cells, (k) => Math.max(0, 1 - hitInfo.dist[k]! / (hitInfo.radius * 2.5)));
    for (const reg of hit.regions) this.regionEvent[reg] = ev.id;
    this.creatures.disaster({ regions: hit.regions, kill: hit.kill, eventId: ev.id });
    this.civ.witness(this, ev.id, hit.regions, hit.kill.map((k) => Math.max(0.3, k)));
    const winter = this.emit({
      type: 'impact-winter', title: 'Impact winter',
      description: 'Dust and soot have gone all the way round. It is dark at noon. The plants have stopped growing, and everything else is living on what there was.',
      causes: [ev.id], importance: 2,
    });
    this.era = { kind: 'winter', eventId: winter.id };
    this.globalDieback(0.3 + 0.5 * size, winter.id);
    return ev;
  }

  /**
   * Link a second world by its seed. It is built small and brought to this world's age (in long steps, so its early
   * history is coarser than this world's).
   */
  link(seed: string): void {
    if (seed === this.seed) return;
    const other = new Simulation(seed, 15);
    while (other.simYear < this.simYear) other.step(Math.min(50000, this.simYear - other.simYear));
    this.neighbor = other;
  }

  /** The sea climbs its shores for a while (a passing planet's pull). */
  surge(km: number): void { this.seaBias += km; }

  /** Heat from a swollen star: plants and animals die back everywhere. */
  scorch(fraction: number, eventId: number): void { if (fraction > 0) this.globalDieback(fraction, eventId); }

  /** After the last sea (called by the cosmos): this share of every plant and every animal dies, everywhere. */
  wither(share: number, eventId: number): void {
    // (a world that has only its microbes loses them when all else would be gone: bare rock, as any world ends)
    if (share >= 1 && this.stage === 'microbes') { this.bare(); return; }
    if (share <= 0 || (this.plants.living === 0 && this.creatures.livingSpecies === 0)) return;
    const p = this.plants;
    for (let i = 0; i < p.slotCover.length; i++) if (p.slotSp[i]! >= 0) p.slotCover[i] = p.slotCover[i]! * (1 - share);
    this.regionEvent.fill(eventId);
    const all: number[] = [], kill: number[] = [];
    for (let r = 0; r < this.regions.count; r++) { all.push(r); kill.push(share); }
    this.creatures.disaster({ regions: all, kill, eventId });
  }

  /**
   * A first look at another world: the planet a different seed makes, as a ship arriving there would see it. A real
   * world, built small, so the seed code in a report opens the same planet.
   */
  survey(seed: string): { land: number; ice: number; temp: number; map: number[] } {
    const other = new Simulation(seed, 15);
    const w = other.world, g = other.grid;
    let land = 0;
    for (let i = 0; i < g.count; i++) if (w.elevation[i]! > w.seaLevel) land++;
    const map: number[] = [];
    let cell = 0;
    for (let j = 0; j < MAP_H; j++) {
      const lat = (0.5 - (j + 0.5) / MAP_H) * Math.PI;
      for (let i = 0; i < MAP_W; i++) {
        const lon = ((i + 0.5) / MAP_W) * Math.PI * 2 - Math.PI;
        cell = nearestCell(g, Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon), cell);
        const sea = w.elevation[cell]! <= w.seaLevel;
        map.push(sea ? (w.temperature[cell]! < -6 ? 2 : 0) : w.snow[cell]! > 0.5 ? 2 : w.elevation[cell]! > w.seaLevel + 2.2 ? 3 : 1);
      }
    }
    return { land: land / g.count, ice: other.climate.iceFraction, temp: other.climate.meanTemp, map };
  }

  /** Darkness and cold kill plants everywhere; animals starve afterwards on their own. */
  private globalDieback(fraction: number, eventId: number): void {
    const p = this.plants;
    for (let i = 0; i < p.slotCover.length; i++) {
      if (p.slotSp[i]! >= 0) p.slotCover[i] = p.slotCover[i]! * (1 - fraction * (0.6 + 0.4 * this.geoRng.next()));
    }
    this.regionEvent.fill(eventId);
    const all: number[] = [], kill: number[] = [];
    for (let r = 0; r < this.regions.count; r++) { all.push(r); kill.push(fraction * 0.5); }
    this.creatures.disaster({ regions: all, kill, eventId });
  }

  // ---------------------------------------------------------------- life

  private ecology(tau: number): void {
    const reg = this.regions;
    const tr = performance.now();
    updateRegions(reg, this.world, this.climate);
    this.prof.regions += performance.now() - tr;
    this.originOfLife();
    if (this.stage === 'barren' || this.stage === 'microbes') {
      this.milestoneTimer++;
      if (this.milestoneTimer % 16 === 0 && this.shapeLand(tau)) this.terrainDirty = true;
      return;
    }
    const p = this.plants;
    if (!this.creatures.onTrek) this.creatures.onTrek = (from, to, mass) => this.wearTrail(from, to, mass);
    const t0 = performance.now();
    // every few steps: dust blown off the deserts falls on the sea downwind and feeds it
    if (this.milestoneTimer % 4 === 0) {
      const dust = (this.dustCells ??= new Float32Array(this.grid.count));
      const fed = dustFall(this.world, dust);
      p.dust.fill(0);
      const seen = new Uint16Array(reg.count);
      for (let i = 0; i < this.grid.count; i++) if (dust[i]! > 0) { const r = reg.regionOf[i]!; p.dust[r] = p.dust[r]! + dust[i]!; seen[r] = seen[r]! + 1; }
      // spread over a good part of the region, so a thin fall of dust on one corner counts for little
      for (let r = 0; r < reg.count; r++) if (seen[r]!) p.dust[r] = Math.min(1, p.dust[r]! / Math.max(3, 0.4 * (reg.cellStart[r + 1]! - reg.cellStart[r]!)));
      if (fed > this.grid.count * 0.004 && p.living > 0 && this.simYear > 5e6 && !this.notedOnce.has('dust-bloom')) {
        this.notedOnce.add('dust-bloom');
        let cell = 0, best = 0;
        for (let i = 0; i < this.grid.count; i++) if (dust[i]! > best) { best = dust[i]!; cell = i; }
        this.emit({ type: 'dust', cellId: cell, title: 'Dust feeds the sea', description: 'Wind lifts the red dust of a desert and carries it out over the open ocean. Where it comes down the water turns green. There is iron in it, and the sea was starving for iron.', importance: 1 });
      }
    }
    // a current that carries warmth or cold far from where it belongs is worth a line in the chronicle
    if (this.climate.currentAnomaly > 5.5 && this.climate.currentCell >= 0 && !this.notedOnce.has('first-current')) {
      this.notedOnce.add('first-current');
      const c = this.climate.currentCell;
      const warm = this.world.temperature[c]! > 27.5 - 49 * this.grid.pos[c * 3 + 1]! * this.grid.pos[c * 3 + 1]! + this.climate.globalOffset;
      this.emit({ type: 'current', cellId: c, title: warm ? 'A warm current' : 'A cold current', description: warm ? 'A river in the sea is carrying the warmth of the tropics toward the pole. The coast it washes is far milder than it deserves.' : 'Cold water from near the pole is running along this coast toward the tropics. Cold air holds little water, so the land beside all that sea is dry.', importance: 1 });
    }
    // old trails fade unless herds keep walking them
    const fade = Math.exp(-0.08 * tau);
    if (this.milestoneTimer % 4 === 0 && this.stage === 'animals') this.creatures.seasonalTreks();
    const trail = this.world.trail;
    for (let i = 0; i < trail.length; i++) if (trail[i]! > 0) trail[i] = trail[i]! < 0.01 ? 0 : trail[i]! * fade;
    p.step(this.world, this.climate, this.lifeRng, this.simYear, tau);
    const t1 = performance.now();
    if (this.stage === 'animals') this.creatures.step(this.lifeRng, this.simYear, tau, p.oxygen);
    const t2 = performance.now();
    this.fires();
    if (this.stage === 'animals') this.civ.step(this, this.civRng, tau);
    if (this.milestoneTimer % 32 === 0) {
      const b = this.world.biome, was = this.loggedBiome;
      for (let i = 0; i < b.length; i++) if (b[i] !== was[i]) { was[i] = b[i]!; this.cellLog.note(i, this.simYear, Log.Biome, b[i]!); }
    }
    p.paint(this.world, this.climate);
    const t3 = performance.now();
    this.prof.plants += t1 - t0; this.prof.creatures += t2 - t1; this.prof.paint += t3 - t2;
    this.plantEvents();
    this.creatureEvents();
    this.milestoneTimer++;
    if (this.milestoneTimer % 8 === 0) this.checkMilestones();
    this.extras(tau);
    if (this.milestoneTimer % 16 === 0 && this.shapeLand(tau)) this.terrainDirty = true;
  }

  /** Nudge every random stream, so that a copy of this world takes a different road from here on. */
  diverge(): void {
    for (let i = 0; i < 7; i++) { this.rng.next(); this.lifeRng.next(); this.civRng.next(); this.nameRng.next(); this.cosmos.rng.next(); this.legacy.rng.next(); this.strange.rng.next(); this.future.rng.next(); this.industry.rng.next(); }
  }

  /** A per-cell layer for the overlays: how many kinds of animal live here, or how much oxygen is being made here. 0..1. */
  layer(kind: 'diversity' | 'oxygen'): Float32Array {
    const out = new Float32Array(this.grid.count);
    const reg = this.regions, w = this.world;
    if (kind === 'diversity') {
      const cr = this.creatures;
      const seen = new Set<number>();
      const perRegion = new Float32Array(reg.count);
      for (let c = 0; c < cr.high; c++) {
        if (!cr.alive[c]) continue;
        const key = cr.region[c]! * 4096 + cr.sp[c]!;
        if (!seen.has(key)) { seen.add(key); perRegion[cr.region[c]!] = perRegion[cr.region[c]!]! + 1; }
      }
      for (let i = 0; i < out.length; i++) out[i] = Math.min(1, perRegion[reg.regionOf[i]!]! / 4);
    } else {
      for (let i = 0; i < out.length; i++) {
        const r = reg.regionOf[i]!;
        out[i] = w.elevation[i]! > w.seaLevel ? Math.min(1, w.vegetation[i]! * 1.1) : Math.min(1, w.bloom[i]! * 0.7 + this.plants.seaCover[r]! * 0.6);
      }
    }
    return out;
  }

  /** A migrating herd has walked from one region to the next: the ground between is worn a little more. */
  private wearTrail(from: number, to: number, mass: number): void {
    const g = this.grid, w = this.world;
    let cur = this.regions.centre[from]!;
    const target = this.regions.centre[to]!;
    const tx = g.pos[target * 3]!, ty = g.pos[target * 3 + 1]!, tz = g.pos[target * 3 + 2]!;
    const add = Math.min(0.2, 0.03 + 0.03 * Math.log10(1 + Math.max(0, mass)));
    for (let step = 0; step < 24 && cur !== target; step++) {
      if (w.elevation[cur]! > w.seaLevel) w.trail[cur] = Math.min(1, w.trail[cur]! + add * (1 - 0.85 * w.trail[cur]!));
      let best = cur, bd = g.pos[cur * 3]! * tx + g.pos[cur * 3 + 1]! * ty + g.pos[cur * 3 + 2]! * tz;
      for (let k = 0; k < g.ncount[cur]!; k++) {
        const nb = g.neighbors[cur * 6 + k]!;
        const d = g.pos[nb * 3]! * tx + g.pos[nb * 3 + 1]! * ty + g.pos[nb * 3 + 2]! * tz;
        // herds go round the sea and the steepest ground rather than through it
        if (d > bd && w.elevation[nb]! > w.seaLevel) { bd = d; best = nb; }
      }
      if (best === cur) break;
      cur = best;
    }
    if (!this.notedOnce.has('first-trail')) {
      let worn = 0;
      for (let i = 0; i < w.trail.length; i += 7) if (w.trail[i]! > 0.5) worn++;
      if (worn > 6) {
        this.notedOnce.add('first-trail');
        this.emit({ type: 'trail', cellId: target, title: 'A trail is worn', description: 'The herds take the same way every year: over the low pass, along the river, down to the plain. So many feet have used it that nothing grows there. From high above it is a pale thread across the land, and it is older than any road.', importance: 1 });
      }
    }
  }

  private bestSeaRegion(): number {
    const reg = this.regions;
    let best = 0, score = -1;
    for (let r = 0; r < reg.count; r++) {
      const s = reg.shallow[r]! * (1 - Math.abs(reg.temp[r]! - 22) / 30) + (1 - reg.land[r]!) * 0.1;
      if (s > score) { score = s; best = r; }
    }
    return best;
  }

  /** Green films in the richest shallows: the first plant of a world, or the first after every plant was lost. */
  private sowAlgae(): void {
    const reg = this.regions;
    const genes = new Float32Array(PLANT_GENES);
    genes[PG.Height] = 0.03; genes[PG.Leaf] = 0.55; genes[PG.LeafHue] = 0.36; genes[PG.FlowerHue] = 0.5; genes[PG.Fruit] = 0.05;
    genes[PG.Thorns] = 0; genes[PG.Toxicity] = 0.05; genes[PG.Growth] = 0.8; genes[PG.Dispersal] = 0.1; genes[PG.WaterNeed] = 1;
    genes[PG.Glow] = 0.05; genes[PG.FireResist] = 0;
    const sp = this.plants.addSpecies(genes, -1, this.simYear);
    const r0 = this.bestSeaRegion();
    this.plants.seed(r0, sp.id, 0.05);
    for (let k = 0; k < reg.grid.ncount[r0]!; k++) this.plants.seed(reg.grid.neighbors[r0 * 6 + k]!, sp.id, 0.03);
    sp.name = plantName(genes, true, this.nameRng, this.taken);
    sp.established = true;
    const ev = this.emit({
      type: 'milestone', title: 'Sunlight eaters', cellId: reg.centre[r0]!,
      description: `Green films spread across the shallows. ${sp.name} eats light. It splits water to do it, and what it throws away is oxygen.`,
      causes: [this.lifeEvent], importance: 3, data: { key: 'first-algae' },
    });
    sp.eventId = ev.id;
    this.algaeEvent = ev.id;
    this.milestones.set('first-algae', ev.id);
  }

  /**
   * A world emptied of life begins again. Nothing here used to look back: a world that had reached its animals was
   * a world of animals for ever, and when a player threw twenty meteors at it in one moment (ten are enough to end
   * every plant) it stayed dead to the end of time, "Seed life" scattered the seeds of plants that no longer were,
   * and the mission's "every living thing is gone" could never come. Now: with no plant and no animal left (and no
   * town standing) the world is bare rock again and life begins anew after as long as it took the first time;
   * with animals left and no plant, green films form in the shallows again; with plants left and no animal, the
   * world is a world of plants until animals arise from it a second time.
   */
  /**
   * Whether life could begin in this world again. Asked only of a second beginning: under a red giant, or with
   * the seas gone, a world that has died stays dead (it used not to matter, as nothing began twice; without this
   * the star's old age could be told as a round of beginnings and endings). Only what lasts is asked: the winter
   * after the blows that emptied the world passes, and seeds sown into it by hand take.
   */
  private bearable(): boolean {
    return this.cosmos.starPhase < 2 && this.cosmos.seaLoss < 5.5;
  }

  private emptied(): void {
    if (this.stage !== 'algae' && this.stage !== 'animals') return;
    if (this.civ.settlements.some((st) => st.ruined < 0)) return;
    const animals = this.stage === 'animals' && this.creatures.livingSpecies > 0;
    if (this.plants.living > 0) {
      this.greenYear = -1;
      if (this.stage === 'animals' && !animals) { this.stage = 'algae'; this.algaeYear = this.simYear; }
      return;
    }
    if (animals) {
      if (this.greenYear < 0) this.greenYear = this.simYear + this.algaeDelay;
      else if (this.simYear >= this.greenYear && this.bearable()) { this.greenYear = -1; this.sowAlgae(); }
      return;
    }
    this.bare();
  }

  /** Nothing lives: the world is bare rock again, and says so. */
  private bare(): void {
    // what did it, as far as the record shows: the blows of the last half million years
    const causes: number[] = [], all = this.events.events;
    for (let i = all.length - 1; i >= 0 && causes.length < 4; i--) {
      const e = all[i];
      if (!e) continue;
      if (e.simYear < this.simYear - 5e5) break;
      if (e.importance >= 2 && (e.type === 'impact' || e.type === 'mass-extinction' || e.type === 'seas-boil' || e.type.startsWith('tool-'))) causes.push(e.id);
    }
    // (and under a red giant, the star: the boiling of the seas if it has begun, whenever that was)
    if (this.cosmos.starPhase >= 2) {
      for (let i = all.length - 1, found = -1; i >= 0 && found < 0; i--) {
        const e = all[i];
        if (e && (e.type === 'seas-boil' || e.type === 'red-giant')) { found = e.id; if (!causes.includes(found)) causes.push(found); }
      }
    }
    this.stage = 'barren';
    this.greenYear = -1;
    // (each time it takes twice as long: a world that kills what begins on it does not fill its record with beginnings)
    this.lifeYear = this.simYear + this.lifeRng.range(0.35e6, 0.9e6) * Math.pow(2, Math.min(12, this.emptyings));
    this.emptyings++;
    // (the words are the mission's own, from its card for this: no new wording while the texts are being rewritten)
    this.emit({ type: 'mass-extinction', title: 'Every living thing is gone', description: 'Life on this world has died out.', causes, importance: 3, data: { before: 0, all: 1 } });
  }

  private originOfLife(): void {
    const reg = this.regions;
    this.emptied();
    // (a first beginning asks nothing of the world, as before; a second one asks that it can bear life)
    const may = this.emptyings === 0 || this.bearable();
    if (this.stage === 'barren' && this.simYear >= this.lifeYear && may) {
      this.stage = 'microbes';
      // (in a world that was emptied and begins again, this is told a second time, in the same words for now)
      this.milestones.delete('first-life');
      const r = this.bestSeaRegion();
      this.milestone('first-life', 'First life',
        'In a warm, shallow sea something very small has made a copy of itself. The copy is not quite right. That is the part that matters.', reg.centre[r]!, [0]);
      this.lifeEvent = this.milestones.get('first-life')!;
      this.algaeYear = this.simYear + this.algaeDelay;
    } else if (this.stage === 'microbes' && this.simYear >= this.algaeYear && may) {
      this.stage = 'algae';
      this.sowAlgae();
    } else if (this.stage === 'algae' && this.simYear >= this.algaeYear + this.animalDelay && this.plants.totalSeaCover > this.regions.count * 0.04) {
      this.stage = 'animals';
      const g = new Float32Array(GENE_COUNT).fill(0.2);
      const r = this.lifeRng;
      for (let i = 0; i < GENE_COUNT; i++) g[i] = 0.12 + r.next() * 0.16;
      g[G.Size] = 0.08; g[G.LimbType] = 0.3; g[G.LimbPairs] = 0.2; g[G.LimbLength] = 0.2; g[G.Tail] = 0.5; g[G.Head] = 0.45;
      g[G.Diet] = 0.03; g[G.Water] = 1; g[G.WarmBlood] = 0.05; g[G.Metabolism] = 0.3; g[G.EyeCount] = 0.06; g[G.EyeSize] = 0.1; g[G.Sight] = 0.1;
      g[G.Offspring] = 0.85; g[G.Care] = 0.02; g[G.Lifespan] = 0.2; g[G.Maturity] = 0.1; g[G.HeatTol] = 0.5; g[G.ColdTol] = 0.5;
      g[G.Intelligence] = 0.02; g[G.Armor] = 0.02; g[G.Horn] = 0; g[G.Glow] = 0.03; g[G.Echo] = 0.05; g[G.Electric] = 0.05; g[G.Venom] = 0.02;
      g[G.Toxicity] = 0.03; g[G.Insulation] = 0; g[G.Aggression] = 0.1; g[G.Hue] = r.next(); g[G.Hue2] = r.next();
      const sp = this.creatures.addSpecies(g, 0, -1, this.simYear, '', '', g.slice());
      // seed in the richest algae waters
      const order = [...Array(reg.count).keys()].sort((a, b) => this.plants.seaFood[b]! - this.plants.seaFood[a]!).slice(0, 8);
      for (const reg0 of order) this.creatures.spawn(sp.id, reg0, 5000, g, 0);
      this.creatures.recount([sp.id]);
      nameSpecies(this.creatures, sp, 'sea', this.world.biome[reg.centre[order[0]!]!]!, this.nameRng, this.taken);
      const ev = this.emit({
        type: 'milestone', title: 'First animals', cellId: reg.centre[order[0]!]!,
        description: `Something moves on purpose. ${sp.name}, a soft thing the length of a finger, is grazing the green films of the shallows. Nothing has ever been eaten before. It is not popular.`,
        causes: [this.algaeEvent], importance: 3, speciesIds: [sp.id], data: { key: 'first-animal' },
      });
      sp.eventId = ev.id;
      this.animalEvent = ev.id;
      this.milestones.set('first-animal', ev.id);
    }
    if (this.oxygenEvent < 0 && this.plants.oxygen > 0.06) {
      this.oxygenEvent = this.emit({
        type: 'oxygen', title: 'The air changes',
        description: 'Ages of green water have filled the air with oxygen, and poisoned most of those who lived without it. High up, some of it has turned into ozone. Daylight on the land no longer burns.',
        causes: this.algaeEvent >= 0 ? [this.algaeEvent] : [], importance: 2,
      }).id;
    }
  }

  private fires(): void {
    const burned = this.plants.burned;
    if (!burned.length) return;
    const reg = this.regions, w = this.world;
    for (const r of burned) {
      for (let k = reg.cellStart[r]!; k < reg.cellStart[r + 1]!; k++) {
        const i = reg.cellList[k]!;
        if (w.elevation[i]! > w.seaLevel && w.vegetation[i]! > 0.1) {
          w.ash[i] = Math.max(w.ash[i]!, 0.6);
          if (((i * 2654435761) >>> 0) % 5 === 0) w.lava[i] = Math.max(w.lava[i]!, 0.3);
        }
      }
    }
    if (burned.length >= 4 || this.lifeRng.chance(0.03)) {
      const r = burned[0]!;
      const big = burned.length >= 8;
      const ev = this.emit({
        type: 'wildfire', cellId: reg.centre[r]!,
        title: big ? 'Great fires' : 'Wildfire',
        description: this.say('fire', [
          'Lightning finds dry wood. The fire makes its own wind, and runs with it until the rain comes.',
          'A dry-season storm sets the land alight. Grass will be back first, then shrubs, then, in their own time, trees.',
          'Smoke stains the sky for weeks. Under the ash, some seeds have been waiting years for this.',
        ]),
        causes: this.era.kind === 'warm' ? [this.era.eventId] : [], importance: big ? 1 : 0,
      });
      for (const b of burned) this.regionEvent[b] = ev.id;
      this.creatures.disaster({ regions: burned.slice(), kill: burned.map(() => 0.15), eventId: ev.id });
    }
  }

  private plantEvents(): void {
    const p = this.plants;
    for (const sp of p.established.splice(0)) {
      sp.name = plantName(sp.genes, sp.aquatic, this.nameRng, this.taken);
      const parent = sp.parent >= 0 ? p.species[sp.parent] : undefined;
      const causes: number[] = [];
      if (parent && parent.eventId >= 0) causes.push(parent.eventId);
      const h = sp.genes[PG.Height]!;
      const kind = sp.aquatic ? 'water plant' : h > 0.6 ? 'tree' : h > 0.3 ? 'shrub' : 'low plant';
      const ev = this.emit({
        type: 'plant-species', title: `${sp.name} spreads`,
        description: `A new ${kind}, ${sp.name}, has taken hold${parent?.name ? `, descended from ${parent.name}` : ''}.`,
        causes, importance: 0, data: { plant: sp.id },
      });
      sp.eventId = ev.id;
      if (!sp.aquatic) {
        this.milestone('first-land-plant', 'Green reaches the land',
          `${sp.name} creeps out past the tide line onto bare rock. It is flat, damp and about as tall as a thumbnail. Everything green on the land will come from it.`,
          -1, [ev.id, ...(this.oxygenEvent >= 0 ? [this.oxygenEvent] : [])]);
        if (h > 0.6) this.milestone('first-forest', 'The first forests', `${sp.name} has found out that the tallest plant gets the light. The others have found out too. Underneath there is a new thing, called shade.`, -1, [ev.id]);
        if (sp.genes[PG.Fruit]! > 0.6) this.milestone('first-fruit', 'The first fruit', `${sp.name} wraps its seeds in something sweet. It is a bribe: eat this, walk away, and be careful where you leave the seeds. (Nobody is careful. It works anyway.)`, -1, [ev.id]);
        if (sp.genes[PG.Glow]! > 0.55) this.milestone('first-glow-plant', 'Light in the leaves', `At night, ${sp.name} glows softly, for the benefit of something with wings.`, -1, [ev.id]);
      }
    }
    for (const sp of p.extinct.splice(0)) {
      if (sp.peakCover < this.regions.count * 0.02) continue;
      this.emit({
        type: 'plant-extinct', title: `${sp.name} is gone`,
        description: `${sp.name} has died out.`,
        causes: [sp.eventId, ...(this.era.eventId >= 0 ? [this.era.eventId] : [])].filter((x) => x >= 0), importance: 0, data: { plant: sp.id },
      });
    }
  }

  describeSpecies(s: Species): string {
    const cr = this.creatures;
    const land = cr.speciesMean(s.id, P.LandUse, true), fly = cr.speciesMean(s.id, P.Fly, true);
    const m = sizeMetres(s.ref[G.Size]!);
    const size = m < 0.15 ? 'tiny' : m < 0.6 ? 'small' : m < 2 ? 'mid-sized' : m < 4.5 ? 'large' : 'giant';
    const diet = s.ref[G.Diet]! > HUNTER_DIET ? 'hunter' : s.ref[G.Diet]! < 0.3 ? 'grazer' : 'forager';
    const where = fly > 0.45 ? 'flying' : land > 0.6 ? 'land' : land > 0.25 ? 'shore' : 'sea';
    return `a ${size} ${where} ${diet}`;
  }

  private creatureEvents(): void {
    const cr = this.creatures;
    const reg = this.regions;
    for (const born of cr.newSpecies.splice(0)) {
      const s = born.species;
      const parent = cr.species[s.parent]!;
      nameSpecies(cr, s, born.reason, this.world.biome[reg.centre[s.home]!]!, this.nameRng, this.taken);
      const causes: number[] = [];
      const weights: number[] = [];
      if (parent.eventId >= 0) { causes.push(parent.eventId); weights.push(1); }
      const afterMass = this.simYear - this.lastMassExtinction < 12e6 && this.massEvent >= 0;
      if (afterMass) { causes.push(this.massEvent); weights.push(0.8); this.radiationCount++; }
      if (born.isolated && this.seaEvent >= 0 && this.seaState !== 0) { causes.push(this.seaEvent); weights.push(0.7); }
      if (this.era.eventId >= 0) { causes.push(this.era.eventId); weights.push(0.4); }
      if (!causes.length) { causes.push(this.rootClimateCause()); weights.push(0.2); }
      const what = this.describeSpecies(s);
      const reasonText: Record<string, string[]> = {
        land: [`A branch of ${parent.name} spends more and more time out of the water. It is now ${s.name}, ${what}.`, `${s.name} leaves the sea behind. It is ${what}, descended from ${parent.name}.`],
        sea: [`Some of ${parent.name} go back into the water for good, and become ${s.name}, ${what}.`],
        air: [`A line of ${parent.name} takes to the air. Call it ${s.name}, ${what}.`],
        meat: [`Some of ${parent.name} stop grazing and look at the neighbours differently. They are now ${s.name}, ${what}.`],
        plants: [`A branch of ${parent.name} gives up the hunt for an easier meal, and becomes ${s.name}, ${what}.`],
        night: [`Part of ${parent.name} starts keeping later hours, and becomes ${s.name}, ${what}.`],
        size: [`${parent.name} splits by size. The new form, ${s.name}, is ${what}.`],
        isolation: [
          `Cut off from the rest, some of ${parent.name} have drifted until they are something else: ${s.name}, ${what}.`,
          `${s.name}, ${what}, has parted ways with ${parent.name}. They could no longer have young together if they met.`,
          `A long way from the rest of ${parent.name}, a new form settles in: ${s.name}, ${what}.`,
        ],
      };
      const notable = born.reason !== 'isolation' || s.genus !== parent.genus;
      const ev = this.emit({
        type: 'speciation', cellId: reg.centre[s.home]!, title: `${s.name} appears`,
        description: this.say(`sp-${born.reason}`, reasonText[born.reason] ?? reasonText.isolation!),
        causes, causeWeights: weights, importance: notable ? 1 : 0, speciesIds: [s.id, parent.id], data: { reason: born.reason },
      });
      s.eventId = ev.id;
      // special stories: wings given up, a return to the sea, island dwarfs and giants
      const lost = parent.ref[G.LimbType]! >= 0.75 && s.ref[G.LimbType]! < 0.73;
      if (lost) {
        // (the chronicle used to say "with nothing here to flee from" of every line that gave up its wings, hunted or
        // not, cut off or not: it says so now only where it is so)
        const hunter = s.topPredator >= 0 ? cr.species[s.topPredator] : parent.topPredator >= 0 ? cr.species[parent.topPredator] : undefined;
        const hunted = !!hunter && hunter.extinctYear < 0;
        const apart = born.reason === 'isolation' || born.reason === 'sea';
        const why = !hunted
          ? `With nothing ${apart ? 'on this shore' : 'here'} to run away from, ${s.name} has stopped spending its food on wings. Its descendants will walk.`
          : `${s.name} is still hunted, by ${hunter!.name}, and gives up its wings all the same. There is more to eat on the ground than flight can pay for. Its descendants will walk, and then they will run.`;
        this.emit({ type: 'flightless', cellId: reg.centre[s.home]!, title: `${s.name} gives up flight`, description: why, causes: [ev.id, hunted ? hunter!.eventId : -1].filter((x) => x >= 0), importance: 1, speciesIds: [s.id], data: { hunted: hunted ? 1 : 0, apart: apart ? 1 : 0 } });
      }
      if (born.reason === 'sea' && cr.speciesMean(parent.id, P.LandUse, true) > 0.5) {
        this.milestone('return-sea', 'Back to the sea', `${s.name}, whose ancestors went to a great deal of trouble to leave the water, has gone back in. It keeps its lungs, and grows.`, reg.centre[s.home]!, [ev.id], [s.id]);
      }
      const dSize = s.ref[G.Size]! - parent.ref[G.Size]!;
      if (born.isolated && Math.abs(dSize) > 0.09 && s.cohorts <= 8 && this.regions.land[s.home]! < 0.7) {
        this.emit({
          type: 'island-form', cellId: reg.centre[s.home]!, title: dSize < 0 ? `${s.name}, an island dwarf` : `${s.name}, an island giant`,
          description: dSize < 0 ? `On a small island with little to eat, ${s.name} has shrunk to a fraction of its ancestors' size. The small ones were the ones that did not starve.` : `On an island with no hunters, ${s.name} has grown far larger than its cousins on the mainland. Nobody stopped it.`,
          causes: [ev.id], importance: 1, speciesIds: [s.id],
        });
      }
    }
    for (const s of cr.extinctions.splice(0)) {
      const total = s.lossStarve + s.lossThermal + s.lossPredation + s.lossHabitat + s.lossDisaster + 1e-9;
      const parts: { w: number; cause: number; text: string }[] = [];
      const era = this.era.eventId;
      const regionEv = this.regionEvent[s.home]!;
      if (s.lossDisaster / total > 0.08 && s.disasterEvent >= 0) parts.push({ w: s.lossDisaster / total, cause: s.disasterEvent, text: `it never recovered from ${inSentence(this.events.get(s.disasterEvent)!.title)}` });
      if (s.lossThermal / total > 0.08) parts.push({ w: s.lossThermal / total, cause: era >= 0 ? era : this.rootClimateCause(), text: this.era.kind === 'warm' ? 'the heat was more than it could bear' : 'the cold was more than it could bear' });
      if (s.lossStarve / total > 0.08) parts.push({ w: s.lossStarve / total, cause: regionEv >= 0 ? regionEv : era, text: 'there was no longer enough to eat' });
      if (s.lossPredation / total > 0.08 && s.topPredator >= 0) {
        const pred = cr.species[s.topPredator]!;
        parts.push({ w: s.lossPredation / total, cause: pred.eventId, text: `${pred.name} hunted it faster than it could breed` });
      }
      if (s.lossHabitat / total > 0.08) parts.push({ w: s.lossHabitat / total, cause: this.seaEvent >= 0 ? this.seaEvent : era, text: 'its home changed under it' });
      parts.sort((a, b) => b.w - a.w);
      const valid = parts.filter((p) => p.cause >= 0);
      const lived = this.simYear - s.bornYear;
      const span = lived > 1e6 ? `${(lived / 1e6).toFixed(1)} million years` : `${Math.max(1, Math.round(lived / 1000))} thousand years`;
      const why = parts.length ? parts.slice(0, 2).map((p) => p.text).join(', and ') : 'its numbers dwindled, with no one cause to blame';
      const importance = s.peakRegions >= 30 || lived > 25e6 ? 2 : s.peakRegions >= 8 ? 1 : 0;
      const causes = [...valid.map((p) => p.cause)];
      const weights = [...valid.map((p) => p.w)];
      if (s.eventId >= 0) { causes.push(s.eventId); weights.push(0.05); }
      // (one that only dwindled, and whose own beginning was never told, still has a past)
      if (!causes.length) { const line = s.parent >= 0 ? cr.species[s.parent]!.eventId : -1; causes.push(line >= 0 ? line : this.rootClimateCause()); weights.push(0.05); }
      const ev = this.emit({
        type: 'extinction', cellId: reg.centre[s.home]!, title: `${s.name} goes extinct`,
        description: this.say('extinct', [
          `After ${span}, the last ${s.name} dies: ${why}.`,
          `${s.name} is gone. It lasted ${span}; in the end, ${why}.`,
          `No more ${s.name}. For ${span} it held on, until ${why}.`,
        ]),
        causes, causeWeights: weights, importance, speciesIds: [s.id],
      });
      this.recentExtinctions.push({ year: this.simYear, causes: valid.map((p) => p.cause) });
      this.extinctEventOf.set(s.id, ev.id);
      // keystone species: when a widespread one goes, watch whether others follow it down
      const k = this.keystone;
      if (this.simYear - k.year < 1.5e6 && !k.declared) {
        k.followers++;
        if (k.followers >= 3) {
          k.declared = true;
          this.emit({ type: 'collapse', cellId: reg.centre[s.home]!, title: 'An ecosystem unravels', description: `${k.name} was holding more up than anyone could have guessed. Since it went, the species that leaned on it have been falling, one after another.`, causes: [k.eventId], importance: 2 });
        }
      } else if (s.peakRegions >= 25) this.keystone = { year: this.simYear, eventId: ev.id, name: s.name, followers: 0, declared: false };
    }
    // mass extinction: many species lost in a short window
    const window = 3e6;
    while (this.recentExtinctions.length && this.simYear - this.recentExtinctions[0]!.year > window) this.recentExtinctions.shift();
    const lost = this.recentExtinctions.length;
    if (lost >= Math.max(6, (cr.livingSpecies + lost) * 0.36) && this.simYear - this.lastMassExtinction > 8e6) {
      const tallies = new Map<number, number>();
      for (const e of this.recentExtinctions) for (const c of e.causes) tallies.set(c, (tallies.get(c) ?? 0) + 1);
      const top = [...tallies.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
      const pct = Math.round((lost / (cr.livingSpecies + lost)) * 100);
      const ev = this.emit({
        type: 'mass-extinction', title: `The ${placeName(this.nameRng)} extinction`,
        description: `${lost} species, about ${pct}% of all animal kinds, have gone in a short span. There is room now. It is very quiet.`,
        causes: top.map((t) => t[0]), causeWeights: top.map((t) => t[1] / lost), importance: 3,
        // (the counts the sentence was made from, for whoever shows them: this dying is declared once the kinds are gone,
        // so the number alive "now" is no guide to how many there were when it began)
        data: { lost, before: cr.livingSpecies + lost, after: cr.livingSpecies },
      });
      this.lastMassExtinction = this.simYear;
      this.massEvent = ev.id;
      this.radiationCount = 0;
      this.radiationDeclared = false;
    }
    if (!this.radiationDeclared && this.radiationCount >= 6) {
      this.radiationDeclared = true;
      this.emit({
        type: 'radiation', title: 'Life rebounds',
        description: 'The survivors are spreading into the empty places and changing as they go. There have never been so many new kinds at once. None of them knows why there was so much space.',
        causes: [this.massEvent], importance: 2,
      });
    }
  }

  private checkMilestones(): void {
    const cr = this.creatures;
    const reg = this.regions;
    for (const s of cr.species) {
      if (s.extinctYear >= 0 || s.pop < 500 || !s.name) continue;
      const cell = reg.centre[s.home]!;
      const g = s.ref;
      const c = s.eventId >= 0 ? [s.eventId] : [];
      const ids = [s.id];
      if (g[G.EyeCount]! > 0.12 && g[G.EyeSize]! + g[G.Sight]! > 0.5) this.milestone('first-eye', 'First eye', `${s.name} can see. It began as a patch of skin that knew light from dark, and every small improvement was worth having. Until now nobody had seen this planet at all.`, cell, c, ids);
      if (g[G.Diet]! > HUNTER_DIET) this.milestone('first-hunter', 'First hunter', `${s.name} eats other animals. They had been eating plants, mostly in peace. From now on everybody looks behind them.`, cell, c, ids);
      if (g[G.Glow]! > 0.55) this.milestone('first-glow', 'Living light', `${s.name} makes its own light in the dark, for a date or for dinner, depending on who answers.`, cell, c, ids);
      if (g[G.WarmBlood]! > 0.5) this.milestone('first-warm', 'Warm blood', `${s.name} burns food to stay warm. It can hunt at night and in the cold. It is also hungry all the time.`, cell, c, ids);
      if (g[G.Size]! > 0.82) this.milestone('first-giant', 'The first giants', `${s.name} is more than ${Math.round(sizeMetres(g[G.Size]!))} metres long. Nothing has ever been this big, and nothing is going to argue with it.`, cell, c, ids);
      if (g[G.Armor]! > 0.6) this.milestone('first-armor', 'Armour', `${s.name} has grown a shell thick enough to break teeth on. Somewhere, something is growing better teeth.`, cell, c, ids);
      if (g[G.Venom]! > 0.6) this.milestone('first-venom', 'Venom', `${s.name} carries venom, and has stopped needing to be large.`, cell, c, ids);
      if (g[G.Sociality]! > 0.65 && g[G.Diet]! > HUNTER_DIET) this.milestone('first-pack', 'The first packs', `${s.name} hunts together. A big animal can shake off one hunter. There are six.`, cell, c, ids);
      if (g[G.Care]! > 0.6) this.milestone('first-care', 'Parents', `${s.name} guards and feeds its young. There are fewer of them, and each is worth staying up for.`, cell, c, ids);
      const land = cr.speciesMean(s.id, P.LandUse, true);
      if (land > 0.55) {
        const lp = this.milestones.get('first-land-plant');
        this.milestone('first-steps', 'First steps on land', `${s.name} hauls itself out of the water and stays. It is not elegant. There is food up here, and nobody to share it with.`, cell, lp !== undefined ? [...c, lp] : c, ids);
      }
      const fly = cr.speciesMean(s.id, P.Fly, true);
      if (fly > 0.12 && fly <= 0.45) this.milestone('first-glide', 'First glide', `${s.name} jumps, and does not quite fall. A flap of skin between its limbs carries it from tree to tree.`, cell, c, ids);
      if (fly > 0.45) {
        const gl = this.milestones.get('first-glide');
        this.milestone('first-flight', 'First flight', `${s.name} flies. Falling slowly does not count, and others have managed that. This one goes up.`, cell, gl !== undefined ? [...c, gl] : c, ids);
      }
      if (g[G.Intelligence]! > 0.55) this.milestone('first-mind', 'A thinking animal', `${s.name} is solving problems it has never met before. Nothing on this planet has ever had an idea until now.`, cell, c, ids);
    }
  }

  /** Events from the civilization layer, each tied to what caused it. */
  civEvent(kind: string, speciesId: number, cell: number, settlementId: number, cause = -1): void {
    const sp = this.creatures.species[speciesId]!;
    const st = settlementId >= 0 ? this.civ.settlements[settlementId]! : undefined;
    const spCause = sp.eventId >= 0 ? [sp.eventId] : [];
    const mind = this.milestones.get('threshold');
    if (kind === 'threshold') {
      this.milestone('threshold', 'A mind awakens',
        `${sp.name} has begun to teach its young things no instinct ever knew. What one of them works out, the rest get to keep.`, cell, spCause, [speciesId]);
    } else if (kind === 'camp') {
      const ev = this.emit({ type: 'settlement', cellId: cell, title: `Camp at ${st!.name}`, description: `A band of ${sp.name} stops wandering and makes a camp at ${st!.name}. It was only going to be for a few nights.`, causes: mind !== undefined ? [mind] : spCause, importance: 1, speciesIds: [speciesId] });
      st!.eventId = ev.id;
      this.milestone('first-fire', 'First fire', `There is a new light on the night side of the world. At ${st!.name}, ${sp.name} has found out how to keep a fire, and that everyone comes to sit by it.`, cell, [ev.id], [speciesId]);
    } else if (kind === 'daughter') {
      const ev = this.emit({ type: 'settlement', cellId: cell, title: `${st!.name} is founded`, description: this.say('daughter', [`Families leave a crowded home and settle at ${st!.name}, where they can hear themselves think.`, `A new fire is lit at ${st!.name}.`, `Travellers stop at ${st!.name}, and then do not leave.`]), causes: mind !== undefined ? [mind] : spCause, importance: 0, speciesIds: [speciesId] });
      st!.eventId = ev.id;
    } else if (kind === 'village') {
      const ev = this.emit({ type: 'settlement', cellId: cell, title: `${st!.name} becomes a village`, description: `${st!.name} has stores of food, walls against the wind, and children who have never had to carry the house.`, causes: [st!.eventId], importance: 1, speciesIds: [speciesId] });
      this.milestone('first-village', 'First village', `${st!.name} is no longer a camp. People are born there, grow old there, and are buried there.`, cell, [ev.id], [speciesId]);
    } else if (kind === 'city') {
      const ev = this.emit({ type: 'settlement', cellId: cell, title: `${st!.name} becomes a city`, description: `There are more people in ${st!.name} than anyone there can know by name. They have had to invent manners.`, causes: [st!.eventId], importance: 2, speciesIds: [speciesId] });
      this.milestone('first-city', 'First city', `There is a new light on the night side, and it does not flicker like a fire. It is ${st!.name}, the first city. Nobody in it grew what they had for dinner.`, cell, [ev.id], [speciesId]);
    } else if (kind === 'music') {
      this.emit({ type: 'music', cellId: cell, title: `Music at ${st!.name}`, description: `At ${st!.name}, ${sp.name} has begun to make sounds for no reason except that it is good to, and to make them together, in time.`, causes: [st!.eventId], importance: 2, speciesIds: [speciesId] });
    } else if (kind === 'trade') {
      this.emit({ type: 'trade', cellId: cell, title: 'The first ships', description: `Boats put out from ${st!.name} with more in them than fish. Across the water, another city is waiting for what they bring.`, causes: [st!.eventId], importance: 2, speciesIds: [speciesId] });
    } else if (kind === 'constellation') {
      const gone = this.creatures.species[cause]!;
      const why = this.extinctEventOf.get(gone.id);
      this.emit({ type: 'constellation', cellId: cell, title: `The ${gone.name.split(' ')[0]} constellation`, description: `The people of ${st!.name} dig strange bones out of a hillside. They cannot know that it was ${gone.name}, but they know it was something, and they give its shape to a ring of stars.`, causes: [st!.eventId, why ?? -1].filter((x) => x >= 0), importance: 1, speciesIds: [speciesId, gone.id] });
    } else if (kind === 'war') {
      const other = this.civ.settlements[cause]!;
      const apart = st!.lore >= 0 && other.lore >= 0 && st!.lore !== other.lore;
      this.emit({
        type: 'war', cellId: cell, title: `War between ${st!.name} and ${other.name}`,
        description: apart ? `${st!.name} and ${other.name} each tell the story of the old days, and in each telling it was the other one's fault. This year it comes to war.` : `${st!.name} and ${other.name} are not the same kind of people, and the land between them is not enough for both. They fight.`,
        causes: [st!.lore, other.lore, st!.eventId].filter((x) => x >= 0), importance: st!.tech > 0.6 ? 1 : 0, speciesIds: [speciesId],
        // the two sides, as they stood that year: the record a nation keeps of the war depends on which it was (E54)
        data: { town: st!.id, other: other.id, nation: st!.nation, foe: other.nation },
      });
    } else if (kind === 'city-plague') {
      this.emit({ type: 'plague', cellId: cell, title: `Plague in ${st!.name}`, description: this.say('cityplague', [`Sickness comes into ${st!.name} with the traders, and leaves by every road.`, `Half of ${st!.name} is dead, of a fever that came along the trade road.`]), causes: [st!.eventId], importance: st!.tech > 0.7 ? 1 : 0, speciesIds: [speciesId] });
    } else if (kind === 'industry') {
      this.emit({ type: 'industry', title: 'The age of smoke', description: `${sp.name} has learned to burn the black remains of old swamps. Their cities grow faster than ever. The air begins, very slowly, to warm. Nobody has put those two things together.`, causes: mind !== undefined ? [mind] : spCause, importance: 2, speciesIds: [speciesId] });
    } else if (kind === 'space') {
      this.milestone('space-age', 'The space age', `New stars are crossing the night sky in straight lines: ${sp.name} has put machines in orbit. A faint, steady whisper of radio is leaving the planet, and it will not be coming back.`, -1, mind !== undefined ? [mind] : spCause, [speciesId]);
    } else if (kind === 'nuclear') {
      const ev = this.emit({ type: 'nuclear-war', cellId: cell, title: 'The last war', description: 'In a single day the cities burn brighter than they ever did by night. Then the smoke closes over the world.', causes: [st!.eventId, this.milestones.get('space-age') ?? -1].filter((x) => x >= 0), importance: 3, speciesIds: [speciesId] });
      this.climate.forced -= 9;
      this.climate.aerosol += 12;
      this.era = { kind: 'winter', eventId: ev.id };
      this.civ.devastate();
      this.globalDieback(0.35, ev.id);
    } else if (kind === 'departure') {
      this.milestone('departure', 'Departure', `A light rises from the night side and does not come down. ${sp.name} has left for other suns. The lights of home stay on for a while.`, -1, [this.milestones.get('space-age') ?? -1].filter((x) => x >= 0), [speciesId]);
    } else if (kind === 'rediscover') {
      const ruin = this.civ.settlements[cause]!;
      const elder = this.creatures.species[ruin.species]!;
      this.emit({ type: 'rediscovery', cellId: cell, title: `The ruins under ${st!.name}`, description: `Digging foundations at ${st!.name}, ${sp.name} break into walls that none of their kind ever built. ${elder.name} lived here once, ${Math.round((this.simYear - ruin.ruined) / 1e6 * 10) / 10} million years ago. They thought it was theirs too.`, causes: [st!.eventId, ruin.eventId].filter((x) => x >= 0), importance: this.notedOnce.has('rediscovery') ? 0 : 2, speciesIds: [speciesId, elder.id] });
      this.notedOnce.add('rediscovery');
    } else if (kind === 'painting') {
      const prey = this.creatures.species[cause]!;
      this.emit({ type: 'painting', cellId: cell, title: `Paintings at ${st!.name}`, description: `On a cave wall near ${st!.name}, in ochre and soot, someone has painted ${prey.name}. The animals are running. It is very good.`, causes: [st!.eventId, prey.eventId].filter((x) => x >= 0), importance: this.notedOnce.has('painting') ? 0 : 1, speciesIds: [speciesId, prey.id] });
      this.notedOnce.add('painting');
    } else if (kind === 'farms') {
      const ev = this.emit({ type: 'settlement', cellId: cell, title: `Fields at ${st!.name}`, description: `The people of ${st!.name} used to gather seeds and eat them. Now they bury some, and wait, which takes nerve.`, causes: [st!.eventId], importance: 0, speciesIds: [speciesId] });
      this.milestone('first-farm', 'First farms', `Around ${st!.name} the wild growth gives way to rows. One species is deciding what will grow. It will get carried away.`, cell, [ev.id], [speciesId]);
    } else if (kind === 'tamed') {
      const tame = this.creatures.species[cause]!;
      const ev = this.emit({ type: 'tamed', cellId: cell, title: `${tame.name} is tamed`, description: `The people of ${st!.name} keep ${tame.name} close, feed it, and choose which of its young will breed. In a few hundred generations its own ancestors would not know it.`, causes: [st!.eventId, tame.eventId].filter((x) => x >= 0), importance: 1, speciesIds: [speciesId, tame.id] });
      this.milestone('first-tame', 'First tamed animal', `${tame.name} now lives beside ${sp.name}, by choice or by fence.`, cell, [ev.id], [tame.id]);
    } else if (kind === 'story') {
      const src = this.events.get(cause);
      if (!src) return;
      this.emit({
        type: 'story', cellId: cell, title: `A story takes root at ${st!.name}`,
        description: this.say('story', [
          `The people of ${st!.name} saw ${inSentence(src.title)}. They tell it to their children. In time, it is who they are.`,
          `At ${st!.name} they have made ${inSentence(src.title)} into a song. It will outlast everyone who was there.`,
          `After ${inSentence(src.title)}, the people of ${st!.name} began marking the day each year. They still do, and have added food.`,
        ]),
        causes: [cause, st!.eventId].filter((x) => x >= 0), importance: 1, speciesIds: [speciesId],
      });
    } else if (kind === 'ruin') {
      const last = st!.scars?.at(-1), struck = last && last.share >= 0.85 && this.simYear - last.year < 60 ? last : undefined;
      this.emit({
        type: 'ruin', cellId: cell, title: struck ? `${st!.name} is destroyed` : `${st!.name} falls silent`,
        description: struck ? `Nobody in ${st!.name} came through. What still stands there is dark and empty.` : this.say('ruin', [`The fires of ${st!.name} go out. In time the forest will take the walls.`, `No one is left at ${st!.name}.`, `${st!.name} is left to the weather.`]),
        causes: [...(struck ? [struck.eventId] : []), st!.eventId, ...(this.era.eventId >= 0 ? [this.era.eventId] : [])].filter((x) => x >= 0), importance: st!.tech > 0.3 ? 1 : 0, speciesIds: [speciesId],
      });
    }
  }

  biomeName(cell: number): string {
    return BIOME_NAMES[this.world.biome[cell]!] ?? 'unknown';
  }

  /** Small digest of world state, used by determinism tests. */
  digest(): number {
    const w = this.world;
    let h = 2166136261 >>> 0;
    const mix = (v: number) => {
      h ^= v | 0;
      h = Math.imul(h, 16777619) >>> 0;
    };
    for (let i = 0; i < this.grid.count; i += 7) {
      mix(Math.round(w.elevation[i]! * 1000));
      mix(Math.round(w.temperature[i]! * 100));
      mix(Math.round(w.moisture[i]! * 1000));
      mix(w.biome[i]!);
      mix(Math.round(w.vegetation[i]! * 1000));
    }
    mix(this.events.events.length);
    mix(this.creatures.species.length);
    mix(this.plants.species.length);
    mix(Math.round(this.creatures.totalPop / 1000));
    mix(Math.round(this.simYear));
    return h;
  }
}

export type { PlantSpecies, Species };
