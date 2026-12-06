// Game mode as a campaign (owner, 2026-12-04: "make it step by step ... like an actual game ... something fun that
// keeps you hooked"). The player is a science mission studying this world, not its maker. The loop:
//   - the world moves through chapters, from the first spark of life to a people that leaves for the stars;
//   - each chapter has a briefing (the science), an objective with a progress bar, and up to three stars;
//   - Insight is the mission's currency: it is earned from what happens on the world, and above all from studying it
//     (tracing why something happened, predicting an experiment's result), and it is spent on nudges, which are the
//     experiments, each with a price; more kinds of nudge are unlocked chapter by chapter;
//   - crises (an ice age, a dark sky, a mass extinction, a warming age) come as decision cards: respond with a nudge,
//     or watch and learn how worlds recover by themselves, which also earns Insight;
//   - if every living thing dies the mission has failed.
// Everything here is judged from what the page already knows, as the goals are: the simulation does not know it is
// being played.
import { randomSeedCode } from '../sim/rng';
import type { WorldStats } from '../shared/protocol';
import type { SimEvent } from '../sim/events';
import type { GoalResult } from './goals';

export interface Chapter {
  id: string;
  title: string;
  /** What is going on, the science of it, in two or three sentences. */
  brief: string;
  /** What to bring about. */
  objective: string;
  /** What helps, for a player who wants a pointer. */
  helps: string;
  /** The groups of nudges this chapter opens (names of the experiment groups). */
  unlocks: string[];
}

/** Kinds alive at once for a crowded world: eight worlds left alone all reached 30 and none reached 50 (`scripts/pace.ts`). */
const CROWD = 30;

export const CHAPTERS: Chapter[] = [
  { id: 'spark', title: 'The first spark', brief: 'This world has water, warmth from its star and the chemistry of rock and sea. On Earth, life began within a few hundred million years of the oceans forming, probably at hot vents on the sea floor.', objective: 'Life appears in the sea.', helps: 'Wait and watch, or spend Insight on Stir the vent chemistry (Ecosystems tab) to start it at once.', unlocks: ['Ecological'] },
  { id: 'breath', title: 'A breath of oxygen', brief: 'Some microbes learn to make food from sunlight, and give off oxygen as waste. On Earth this filled the air over hundreds of millions of years: the Great Oxidation Event, 2.4 billion years ago.', objective: 'Algae fill the seas, or oxygen reaches 5% of the air.', helps: 'Speed up time. Warmer, wetter worlds grow algae faster.', unlocks: ['Environmental'] },
  { id: 'green', title: 'Green land', brief: 'With oxygen comes an ozone layer that blocks harsh ultraviolet light, and plants can live on dry land. Their roots break rock into soil.', objective: 'The ozone layer forms, then a tenth of the land is green.', helps: 'Run time fast while the sea\'s algae fill the air with oxygen. Once the ozone layer is up, spread plants with the vent chemistry, or make land bloom; avoid freezing the world.', unlocks: ['Geological'] },
  { id: 'ashore', title: 'Out of the water', brief: 'Animals follow the plants ashore. On Earth, fish with sturdy fins crawled onto land about 375 million years ago, and every land animal descends from them.', objective: 'An animal spends most of its life on land.', helps: 'Lower the sea to give shallow-water animals more shore; plants on land feed the first land animals.', unlocks: [] },
  { id: 'crowd', title: 'A crowded world', brief: 'Species split when populations are cut off from one another by seas, mountains or climate. Many separate habitats make many species.', objective: `${CROWD} kinds of animal alive at once.`, helps: 'Raise mountains or sink land to split habitats. Disasters set evolution back, but survivors fill the gaps.', unlocks: ['Astronomical'] },
  { id: 'fires', title: 'Minds and fire', brief: 'Large brains cost a lot of energy and pay off for social animals that must remember, plan and cooperate. One such species learns to keep a fire and stay in one place.', objective: 'A thinking species founds its first settlement.', helps: 'Keep the world stable: crises wipe out the large, slow-breeding animals that minds evolve in.', unlocks: [] },
  { id: 'city', title: 'A city', brief: 'Farming makes more food than gathering, so some can stop farming and become builders, traders and record-keepers. Villages become towns, and towns become cities.', objective: 'One settlement grows into a city.', helps: 'Good harvests help: Make it bloom near the settlements. Droughts and plagues hold them back.', unlocks: ['Cosmic'] },
  { id: 'nations', title: 'A world of nations', brief: 'Towns join into countries, with borders, rulers, trade and war. Ideas and inventions travel along trade routes.', objective: '10 nations at once.', helps: 'Time and room: a people spread over many coasts and valleys forms many countries.', unlocks: [] },
  { id: 'stars', title: 'Leave home', brief: 'Reaching orbit takes about 9.4 km/s of speed, and a long chain of knowledge: metal, engines, electricity, computing. Some peoples get there; some lose what they knew.', objective: 'A people leaves the planet for the stars.', helps: 'Peace and trade spread knowledge; wars and plagues destroy it. Watch the climate tracker in the industrial age.', unlocks: [] },
];

/** What each nudge costs, in Insight. The small, local changes are cheap; the ones that change the whole world are dear. */
export const NUDGE_COST: Record<string, number> = {
  dying: 70, life: 20, bloom: 15, drought: 15, plague: 25, lightning: 10,
  heat: 30, iceage: 30, flood: 25, drain: 25, carbon: 30, scrub: 35, veil: 20, current: 45, shield: 40,
  mountain: 20, sink: 20, volcano: 25, quake: 15, flip: 30,
  meteor: 35, comet: 20, shatter: 60, rogue: 60, burst: 50, tilt: 45,
  flare: 50, orbit: 60, moon: 50, core: 60, companion: 60,
};

/** Ways Insight is earned (shown in the panel, so a player knows what is worth doing). */
/** Oxygen at which the ozone layer shields the land in full (src/sim/plants.ts), and the share of land that must be green. */
const OZONE = 0.08, GREEN_LAND = 0.1;

export const EARN = {
  start: 40,
  species: 1,
  great: 3,
  milestone: 10,
  tick: 1,
  study: 4,
  right: 12,
  wrong: 4,
  observe: 8,
  chapter: 25,
  star: 10,
};

/** A choice on a crisis card: a nudge (`tool`), a closer look at what is happening (`look`), or watching. */
export interface CrisisOption { label: string; tool?: string; look?: Look; cost: number; gain: number; says: string }
/** Where a closer look goes: the causes of the event, or the map or panel that shows it. */
export type Look = 'why' | 'greatwars' | 'plagues' | 'market' | 'chronicle';
export interface Crisis { key: string; eventId: number; title: string; text: string; options: CrisisOption[] }

const OBSERVE = (gain: number, says: string): CrisisOption => ({ label: 'Watch and learn', cost: 0, gain, says });
const LOOK = (look: Look, label: string, gain: number, says: string): CrisisOption => ({ label, look, cost: 0, gain, says });
const CAUSES = (says: string): CrisisOption => LOOK('why', 'Trace its causes', 10, says);

/** The crises, by the event type that starts them. */
export const CRISES: Record<string, Omit<Crisis, 'key' | 'eventId'>> = {
  'ice-age': { title: 'The ice is spreading', text: 'An ice age has begun. Ice sheets push toward the equator, the seas fall, and cold-blooded animals lose their range.', options: [
    { label: 'Warm the air', tool: 'heat', cost: 30, gain: 0, says: 'Nine degrees at once: the ice retreats fast, and the seas rise behind it. Sudden change is hard on life too.' },
    { label: 'Release carbon', tool: 'carbon', cost: 30, gain: 0, says: 'A slower greenhouse warming over the following centuries, as volcanoes do over millions of years.' },
    OBSERVE(8, 'Ice ages end by themselves: orbital cycles bring stronger summers, and volcanic carbon builds up. Life moves toward the equator and waits.'),
  ] },
  snowball: { title: 'Snowball world', text: 'Ice has spread almost to the equator. White ice reflects sunlight, which cools the world further: a runaway feedback.', options: [
    { label: 'Release carbon', tool: 'carbon', cost: 30, gain: 0, says: 'Greenhouse gas traps heat under the ice-white sky until the edges begin to melt.' },
    OBSERVE(10, 'On Earth, snowball episodes ended after millions of years, when volcanic CO₂ built up in the air because frozen rock could not absorb it.'),
  ] },
  'impact-winter': { title: 'The sky goes dark', text: 'Dust and soot from the impact block the sunlight. Plants stop growing, and the animals that eat them start to starve.', options: [
    { label: 'Make a refuge bloom', tool: 'bloom', cost: 15, gain: 0, says: 'Kind rains on one region: a refuge where some plant-eaters can hold on.' },
    OBSERVE(8, 'The dust falls out within a few years. Small animals that eat seeds, or live in burrows or water, come through best, as they did on Earth 66 million years ago.'),
  ] },
  'volcanic-winter': { title: 'A volcanic winter', text: 'Sulphur from the eruption hangs in the high air and reflects sunlight back to space. Harvests and grazing fail for a year or two.', options: [
    { label: 'Make a refuge bloom', tool: 'bloom', cost: 15, gain: 0, says: 'One region stays green through the cold years.' },
    OBSERVE(8, 'Sulphur droplets fall out in one to three years, and the warmth returns: after Tambora in 1815, the "year without a summer" lasted one year.'),
  ] },
  'mass-extinction': { title: 'A mass extinction', text: 'Species are dying out faster than new ones appear. Whole branches of the tree of life are ending.', options: [
    { label: 'Shelter a region', tool: 'shield', cost: 40, gain: 0, says: 'One region is kept free of disasters: a refuge from which life can spread again.' },
    { label: 'Make it bloom', tool: 'bloom', cost: 15, gain: 0, says: 'More food in one region keeps more animals alive there.' },
    OBSERVE(10, 'Every mass extinction on Earth was followed by an adaptive radiation: survivors evolved into many new species to fill the empty roles. Mammals did after the dinosaurs.'),
  ] },
  warming: { title: 'The air is warming', text: 'Industry is pouring carbon into the air. Heatwaves, droughts and floods are becoming more frequent: watch the climate tracker.', options: [
    { label: 'Draw carbon out', tool: 'scrub', cost: 35, gain: 0, says: 'Most of the extra carbon removed: the warming slows and turns back, over decades.' },
    { label: 'Veil the sky', tool: 'veil', cost: 20, gain: 0, says: 'Cheap and fast, but it only masks the warming for forty years. The carbon is still there.' },
    OBSERVE(8, 'On Earth this is happening now: about 1.2 °C of warming since 1850. Watch how the bad years a century grow with each degree.'),
  ] },
  plague: { title: 'A plague', text: 'A disease is spreading along the trade routes and through the crowded towns.', options: [
    { label: 'Shelter a region', tool: 'shield', cost: 40, gain: 0, says: 'One region is kept free of disasters for a long time.' },
    LOOK('plagues', 'Follow it on the map', 10, 'The plague map shows each town it reached and the road it came by. Trade carries goods and sickness along the same routes.'),
    OBSERVE(6, 'Diseases spread fastest where hosts are crowded and well connected. Survivors may carry resistance to the next outbreak.'),
  ] },
  // (the crises of history: no nudge undoes a war or a crash, so the choice is how closely to look at it)
  'world-war': { title: 'A world war', text: 'Two great alliances have gone to war, and most of the world\'s countries are in it. Towns burn on every continent.', options: [
    LOOK('greatwars', 'Open the war map', 10, 'Alliances turn a quarrel between two countries into a war between many: each ally is pulled in by a promise. On Earth, a murder in Sarajevo in 1914 became a war of thirty countries within weeks.'),
    CAUSES('Every war has a chain of causes: rivalry, a broken treaty, an old grudge. The causes panel shows this one\'s.'),
    OBSERVE(6, 'After a great war, countries often build something to keep the peace: on Earth, the League of Nations in 1920 and the United Nations in 1945.'),
  ] },
  revolution: { title: 'A revolution', text: 'A country has overthrown the way it was ruled. A new idea of government has taken the capital.', options: [
    CAUSES('Revolutions come where how a country is ruled no longer fits how its people live: hunger, debt, and a new idea that promises better.'),
    OBSERVE(6, 'On Earth the French Revolution of 1789 began with a debt crisis and bread prices. Its ideas spread to countries that never had a revolution of their own.'),
  ] },
  'knowledge-lost': { title: 'A dark age', text: 'A country has lost what it knew: crafts and learning that took centuries to gather are gone.', options: [
    CAUSES('Knowledge is kept by people who use it and teach it. War, plague and the fall of trade break that chain.'),
    OBSERVE(6, 'Around 1177 BCE the great kingdoms of the eastern Mediterranean fell within a few decades, and writing was forgotten in Greece for four hundred years.'),
  ] },
  panic: { title: 'A market panic', text: 'The price of a good has collapsed, and traders who borrowed against it are ruined. Hard times are spreading along the trade routes.', options: [
    LOOK('market', 'Open the markets', 10, 'Prices rise while everyone expects them to, then fall all at once when they stop. The market panel shows the prices before and after.'),
    OBSERVE(6, 'In the Dutch tulip mania of 1637 a single bulb was briefly worth a house. The crash of 1929 began a depression that lasted ten years.'),
  ] },
  'nation-collapse': { title: 'A country falls', text: 'A country has come apart. Its towns are left to fend for themselves, or are taken by its neighbours.', options: [
    CAUSES('Countries fall when they lose the means to hold together: an army, a treasury, roads, and the trust of their towns.'),
    LOOK('chronicle', 'Read the chronicle', 8, 'The chronicle records the country from its founding: its wars, its rulers and the years before the end.'),
  ] },
  'nuclear-war': { title: 'The worst war', text: 'A war has been fought with weapons that burn whole cities. Smoke is rising into the high air.', options: [
    CAUSES('Weapons this strong were built to be feared, not used. When they are used, the smoke can cool a world for years: a "nuclear winter".'),
    OBSERVE(10, 'In 1983 scientists showed that the smoke of burning cities could block sunlight and cool the Earth by several degrees, ruining harvests. Watch the temperature.'),
  ] },
  // (no crisis for the star's flares: a red dwarf flares by nature every few hundred thousand years, and a card each
  // time would be a nag, not a choice)
  supernova: { title: 'A star explodes nearby', text: 'Radiation from a supernova is stripping the ozone layer. Ultraviolet light reaches the ground and the shallow sea.', options: [
    OBSERVE(10, 'A supernova about 2.6 million years ago may have raised radiation on Earth. Deep water and the night side protect life.'),
  ] },
};

/** A chapter's stars: reached; reached with the living world never below half its health; and with at least two causes studied in it. */
export function starsFor(minHealth: number, studied: number): number {
  return 1 + (minHealth >= 0.5 ? 1 : 0) + (studied >= 2 ? 1 : 0);
}

export interface CampaignRecord {
  v: 1;
  seed: string;
  chapter: number;
  insight: number;
  earned: number;
  spent: number;
  stars: number[];
  /** This chapter so far: the lowest health seen, causes studied, nudges made. */
  minHealth: number;
  studiedHere: number;
  nudges: number;
  /** The last event looked at for Insight. */
  lastEvent: number;
  studied: number[];
  rewarded: number[];
  crisesSeen: number[];
  lifeEver: boolean;
  /** The latest year seen: a lifeless world earlier than this has been begun again, not killed. */
  year?: number;
  /** The chapter whose briefing has been read (-1 for none). */
  briefed: number;
  failed: boolean;
  startedAt: number;
  /** Chapters whose objective the world met before the mission reached them: done the moment they come. */
  banked?: number[];
  /** Instruments bought (see INSTRUMENTS). */
  instruments?: string[];
  /** Research requests: the ones open now, and how many have been done. */
  requests?: string[];
  requestsDone?: string[];
  /** Field questions already asked. */
  asked?: string[];
  right?: number;
  /** A nudge offered at half price by the field team when a chapter has stalled. */
  discount?: string;
  /** The best score reached on this world. */
  best?: number;
  /** Papers published: the chapter each was written in. */
  papers?: number[];
  /** Fieldwork done (src/game/fieldwork.ts), by task id. */
  tasks?: string[];
  /** The year the chapter in hand began: experiments since then count for its fieldwork. */
  chapterYear?: number;
  /** The seed bank has already brought life back once. */
  seedbankUsed?: boolean;
  /** The year the seed bank was opened: for a moment after it the world is still bare, and that is not a mission failed. */
  seeding?: number;
  /** Bonus discoveries made (see DISCOVERIES). */
  found?: string[];
  /** Seconds of running time spent in the chapter now under way, and in each chapter finished. */
  secs?: number;
  times?: number[];
}

/** Today's world: one seed for everyone on the same day (by the date in UTC), so that scores can be compared. */
export function todaysSeed(now = new Date()): string {
  const day = now.toISOString().slice(0, 10);
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) { h ^= day.charCodeAt(i); h = Math.imul(h, 16777619); }
  return randomSeedCode(h >>> 0);
}

/** A time as minutes and seconds: 2:05. */
export const clock = (secs: number): string => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;

/** Bonus discoveries: goals that are not chapters, each paying once when the world reaches it. */
export const DISCOVERIES: { id: string; title: string; reward: number }[] = [
  { id: 'wings', title: 'Take to the air', reward: 30 },
  { id: 'giant', title: 'Giants', reward: 30 },
  { id: 'comeback', title: 'Back from the brink', reward: 40 },
  { id: 'thaw', title: 'Snowball and thaw', reward: 40 },
];

export function newCampaign(seed: string): CampaignRecord {
  return { v: 1, seed, chapter: 0, insight: EARN.start, earned: EARN.start, spent: 0, stars: [], minHealth: 1, studiedHere: 0, nudges: 0, lastEvent: -1, studied: [], rewarded: [], crisesSeen: [], lifeEver: false, briefed: -1, failed: false, startedAt: Date.now(), banked: [], instruments: [], requests: [], requestsDone: [], asked: [], right: 0, papers: [], found: [] };
}

/** Whether the world has been started again (or gone back in) to before its life, so that the mission starts again too. */
export const begunAgain = (c: CampaignRecord, stats: WorldStats): boolean => c.lifeEver && stats.stage === 'barren' && stats.simYear < (c.year ?? Infinity);

/** The groups of nudges open in this chapter. */
export function unlockedGroups(chapter: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i <= Math.min(chapter, CHAPTERS.length - 1); i++) for (const g of CHAPTERS[i]!.unlocks) out.add(g);
  return out;
}

/** How far the current chapter stands, from the goals the page already judges and the world's figures. */
export function chapterProgress(ch: Chapter, stats: WorldStats, goals: Map<string, GoalResult>): GoalResult {
  if (ch.id === 'spark') {
    const alive = stats.stage !== 'barren';
    return { progress: alive ? 1 : 0, done: alive, note: alive ? 'life has begun' : 'the sea is lifeless' };
  }
  if (ch.id === 'breath') {
    const ox = stats.oxygen ?? 0;
    const done = stats.stage === 'algae' || stats.stage === 'animals' || ox >= 0.05;
    return { progress: done ? 1 : Math.min(0.99, ox / 0.05), done, note: `oxygen ${(ox * 100).toFixed(1)}% of the air` };
  }
  if (ch.id === 'green') {
    // Land plants cannot live until the air holds enough oxygen for an ozone layer (src/sim/plants.ts, capacity):
    // that wait is most of the chapter, so it is counted as the first part of the bar instead of a bar stuck at 0.
    const ox = stats.oxygen ?? 0;
    const ozone = Math.max(0, Math.min(1, (ox - 0.02) / (OZONE - 0.02)));
    const c = Math.max(0, Math.min(1, stats.landCover / Math.max(0.05, 1 - stats.oceanFraction)));
    const done = c >= GREEN_LAND;
    const progress = done ? 1 : Math.min(0.99, 0.6 * ozone + 0.4 * Math.min(1, c / GREEN_LAND));
    const note = ozone < 1 && c < 0.01
      ? `ozone layer ${Math.round(ozone * 100)}% formed: the land is still burned by ultraviolet light`
      : `${Math.round(c * 100)}% of the land is green`;
    return { progress, done, note };
  }
  if (ch.id === 'crowd') {
    const n = stats.livingSpecies ?? 0;
    return { progress: Math.min(1, n / CROWD), done: n >= CROWD, note: `${n} of ${CROWD} kinds alive now` };
  }
  const g = goals.get(ch.id);
  return g ?? { progress: 0, done: false, note: '' };
}

/** Insight for what has happened since the last look: new kinds, great events, milestones. */
export function insightFromEvents(events: (SimEvent | undefined)[], from: number): { gain: number; last: number; why: string } {
  let gain = 0, why = '', last = from, kinds = 0, greats = 0;
  for (let i = Math.max(0, from + 1); i < events.length; i++) {
    const e = events[i];
    last = i;
    if (!e) continue;
    if (e.type === 'milestone') { gain += EARN.milestone; why = e.title; }
    else if (e.type === 'speciation') { if (kinds++ < 2) gain += EARN.species; if (!why) why = 'a new species'; }
    else if (e.importance >= 2) { if (greats++ < 2) gain += EARN.great; if (!why) why = e.title; }
  }
  // (at the pace of ages a world makes dozens of species a minute: what it makes by itself is a trickle, so that
  // Insight is mostly earned by studying it, and is worth spending)
  return { gain: Math.min(gain, 16), last, why };
}

/** A crisis to put to the player, from events since `from`, if one is due (`not`: kinds that are not to be put now; `since`: nothing older than this year). */
export function crisisFrom(events: (SimEvent | undefined)[], from: number, seen: number[], not: ReadonlySet<string> = new Set(), since = -Infinity): Crisis | null {
  for (let i = events.length - 1; i > from && i >= events.length - 400; i--) {
    const e = events[i];
    if (!e || e.simYear < since || not.has(e.type) || seen.includes(e.id) || e.data?.byHand === 1) continue;
    const c = CRISES[e.type];
    // (a plague may be a sickness among wild animals or one in the towns: it is told in the event's own words)
    if (c) return { key: e.type, eventId: e.id, ...c, ...(e.type === 'plague' && e.title ? { title: e.title, text: e.description || c.text } : {}) };
  }
  return null;
}

/** A campaign read back from storage, with whatever a later version added filled in. */
export function upgradeCampaign(c: CampaignRecord): CampaignRecord {
  return { ...newCampaign(c.seed), ...c, banked: c.banked ?? [], instruments: c.instruments ?? [], requests: c.requests ?? [], requestsDone: c.requestsDone ?? [], asked: c.asked ?? [], right: c.right ?? 0, papers: c.papers ?? [], found: c.found ?? [] };
}

// ---------------------------------------------------------------- instruments: what Insight buys for good

export interface Instrument { id: string; name: string; cost: number; what: string; chapter: number }
export const INSTRUMENTS: Instrument[] = [
  { id: 'survey', name: 'Orbital survey', cost: 60, chapter: 1, what: 'A satellite that maps the whole world: half as much Insight again from everything the world does by itself.' },
  { id: 'lab', name: 'Field laboratory', cost: 80, chapter: 2, what: 'Twice the Insight for tracing a cause and for research requests.' },
  { id: 'kit', name: 'Crisis response kit', cost: 90, chapter: 3, what: 'Nudges made in answer to a crisis cost half.' },
  { id: 'probes', name: 'Efficient probes', cost: 120, chapter: 4, what: 'Every nudge costs a quarter less.' },
  { id: 'forecast', name: 'Climate model', cost: 100, chapter: 5, what: 'A watched-through crisis earns twice as much, and its follow-up report pays a larger bonus.' },
  { id: 'seedbank', name: 'Seed bank', cost: 160, chapter: 4, what: 'Spores and seeds kept in orbit. If every living thing dies, the world is seeded again once and the mission goes on.' },
  { id: 'beacon', name: 'Early-warning network', cost: 140, chapter: 6, what: 'Crises are seen coming: each one pays 5 ◆ for the warning, and its nudges cost a fifth less.' },
];

// ---------------------------------------------------------------- papers: Insight written up for the score

/** The title of the paper written in each chapter: what the mission was learning then. */
export const PAPER_TITLES = [
  'On the first life in a young sea', 'How algae changed the air', 'Ozone, ultraviolet light and the greening of the land',
  'From fins to feet: the move onto land', 'Islands, mountains and the making of species', 'The first settlements',
  'The growth of a city', 'How nations form and fall', 'A people leaves its world',
];
/** A paper costs more each time; it is worth 60 points of score. */
export const paperPrice = (c: { papers?: number[] }): number => 100 + 50 * (c.papers?.length ?? 0);
export const PAPER_SCORE = 60;

/** What a nudge costs now, with the instruments owned and any half-price offer. */
export function nudgePrice(c: { instruments?: string[]; discount?: string }, tool: string, inCrisis = false): number {
  let p = NUDGE_COST[tool] ?? 25;
  if (c.instruments?.includes('probes')) p *= 0.75;
  if (inCrisis && c.instruments?.includes('kit')) p *= 0.5;
  if (inCrisis && c.instruments?.includes('beacon')) p *= 0.8;
  if (c.discount === tool) p *= 0.5;
  return Math.max(1, Math.round(p));
}

// ---------------------------------------------------------------- research requests: small tasks that show the world's features

/** What the page shows that a request may look at. */
export interface Looking { panel: string; whyType: string; species: boolean; creature: boolean; predicted: boolean; towns: number; nations: number; overlay: string }
export interface Request { id: string; title: string; how: string; reward: number; chapter: number; check: (l: Looking) => boolean }
export const REQUESTS: Request[] = [
  { id: 'cause', title: 'Trace a cause', how: 'Click "why it happened" on any event card or chronicle line.', reward: 8, chapter: 0, check: (l) => !!l.whyType },
  { id: 'graphs', title: 'Read the graphs', how: 'Click the figures along the top, or Graphs on the right.', reward: 6, chapter: 0, check: (l) => l.panel === 'graphs' },
  { id: 'chronicle', title: 'Read the chronicle', how: 'Press C, or Chronicle on the right.', reward: 6, chapter: 0, check: (l) => l.panel === 'chronicle' },
  { id: 'system', title: 'Survey the star system', how: 'More › Star system, or press S: the star, the planets and the moons.', reward: 8, chapter: 1, check: (l) => l.panel === 'system' },
  { id: 'microscope', title: 'Look through the microscope', how: 'More › Microscope, or press N: the life too small to see.', reward: 8, chapter: 1, check: (l) => l.panel === 'microscope' },
  { id: 'predict', title: 'Make a prediction', how: 'In Experiments, choose a nudge and answer "what will happen" before placing it.', reward: 10, chapter: 1, check: (l) => l.predicted },
  { id: 'section', title: 'Cut the world open', how: 'More › Cross-section, or press X: the rock under the surface.', reward: 8, chapter: 2, check: (l) => l.panel === 'section' },
  { id: 'map', title: 'Unroll the map', how: 'More › Flat map, or press M.', reward: 6, chapter: 2, check: (l) => l.panel === 'map' },
  { id: 'tree', title: 'Read the tree of life', how: 'Press T, or Tree on the right: how every species is related.', reward: 8, chapter: 3, check: (l) => l.panel === 'tree' },
  { id: 'species', title: 'Study a species', how: 'Click a branch of the tree of life, or an animal on the planet.', reward: 10, chapter: 3, check: (l) => l.species },
  { id: 'creature', title: 'Follow an animal', how: 'Fly close to the ground and click an animal.', reward: 12, chapter: 4, check: (l) => l.creature },
  { id: 'extinct', title: 'Investigate an extinction', how: 'Find an extinction in the chronicle and click it to see what killed the species.', reward: 12, chapter: 4, check: (l) => /extinct/.test(l.whyType) },
  { id: 'ground', title: 'Go down to the ground', how: 'Ground on the right: walk, or see through an animal\'s eyes.', reward: 10, chapter: 5, check: (l) => l.panel === 'ground' },
  { id: 'peoples', title: 'Meet the peoples', how: 'Peoples on the right: every settlement and what it knows.', reward: 10, chapter: 6, check: (l) => l.panel === 'peoples' && l.towns > 0 },
  { id: 'nations', title: 'Map the countries', how: 'More › Overlays › Nations, or open a country from the Peoples panel.', reward: 10, chapter: 7, check: (l) => l.overlay === 'nations' || l.panel === 'nation' },
];

/** Keep three requests open, from those this chapter allows and not yet done. */
export function topUpRequests(c: CampaignRecord): void {
  const done = new Set(c.requestsDone ?? []);
  c.requests = (c.requests ?? []).filter((id) => !done.has(id));
  for (const r of REQUESTS) {
    if (c.requests.length >= 3) break;
    if (r.chapter <= c.chapter && !done.has(r.id) && !c.requests.includes(r.id)) c.requests.push(r.id);
  }
}

// ---------------------------------------------------------------- field questions

export interface Question { id: string; chapter: number; q: string; options: string[]; answer: number; why: string }
export const QUESTIONS: Question[] = [
  { id: 'q-life', chapter: 0, q: 'What does life need, above all, to begin?', options: ['Oxygen in the air', 'Liquid water and a source of energy', 'Land and sunlight'], answer: 1, why: 'Earth\'s first life lived in water, probably at hot vents, long before there was oxygen in the air or anything on land.' },
  { id: 'q-oxygen', chapter: 1, q: 'Where did the oxygen in Earth\'s air come from?', options: ['Volcanoes', 'Microbes and algae making food from sunlight', 'Comets'], answer: 1, why: 'Photosynthesis splits water and releases oxygen. Cyanobacteria filled the air with it from about 2.4 billion years ago.' },
  { id: 'q-ozone', chapter: 1, q: 'Why could plants only move onto land after oxygen built up?', options: ['Oxygen made an ozone layer that blocks harmful ultraviolet light', 'Plants breathe oxygen to grow', 'Oxygen made the land warmer'], answer: 0, why: 'Ozone (O₃) forms from oxygen high in the air and absorbs ultraviolet light that would damage cells on open land.' },
  { id: 'q-ice', chapter: 2, q: 'Why does spreading ice make a world colder still?', options: ['Ice gives off cold', 'White ice reflects sunlight back to space', 'Ice stops volcanoes'], answer: 1, why: 'This is the ice-albedo feedback. Bright ice reflects far more sunlight than dark sea or land, so less heat is absorbed.' },
  { id: 'q-soil', chapter: 2, q: 'What did the first land plants do to bare rock?', options: ['Broke it down into soil', 'Turned it into sand', 'Nothing'], answer: 0, why: 'Roots and the acids they release break rock into soil, which holds water and nutrients for later plants.' },
  { id: 'q-ashore', chapter: 3, q: 'What did the first land animals on Earth evolve from?', options: ['Insects', 'Fish with sturdy, bony fins', 'Birds'], answer: 1, why: 'Lobe-finned fish such as Tiktaalik, about 375 million years ago, had fin bones like the bones of a limb.' },
  { id: 'q-species', chapter: 4, q: 'What most often makes one species split into two?', options: ['Populations cut off from each other', 'A very hot year', 'Animals choosing to change'], answer: 0, why: 'Separated populations adapt and drift apart until they can no longer interbreed: this is allopatric speciation.' },
  { id: 'q-extinct', chapter: 4, q: 'What usually follows a mass extinction?', options: ['Life never recovers', 'Survivors evolve into many new species', 'Only plants survive'], answer: 1, why: 'Empty niches are filled by survivors: an adaptive radiation. Mammals spread after the dinosaurs died out.' },
  { id: 'q-brain', chapter: 5, q: 'Why are large brains rare in nature?', options: ['They use a lot of energy', 'They make animals slow', 'They need cold climates'], answer: 0, why: 'The human brain is 2% of body weight but uses about 20% of the body\'s energy. It pays off only for animals that gain from planning and cooperation.' },
  { id: 'q-farm', chapter: 6, q: 'Why did farming let towns and cities grow?', options: ['It made more food per area than gathering', 'It was easier work', 'It needed no water'], answer: 0, why: 'A food surplus lets some people stop producing food and become builders, traders and record-keepers.' },
  { id: 'q-trade', chapter: 7, q: 'How do inventions usually spread between countries?', options: ['Along trade routes and contacts', 'Each country invents everything itself', 'They do not spread'], answer: 0, why: 'Ideas travel with traders, travellers and books. Isolated peoples often fall behind connected ones.' },
  { id: 'q-greenhouse', chapter: 8, q: 'How does carbon dioxide warm a planet?', options: ['It burns', 'It lets sunlight in but holds back the heat the ground gives off', 'It blocks sunlight'], answer: 1, why: 'CO₂ absorbs infrared radiation from the surface: the greenhouse effect. More CO₂, more heat held.' },
  { id: 'q-orbit', chapter: 8, q: 'About how fast must a rocket go to stay in orbit around Earth?', options: ['About 300 m/s', 'About 7.8 km/s', 'About 300 km/s'], answer: 1, why: 'Low Earth orbit needs about 7.8 km/s sideways; with losses to air and gravity, reaching it takes about 9.4 km/s.' },
];

/** A question not yet asked, for this chapter or an earlier one. */
export function nextQuestion(c: CampaignRecord): Question | null {
  const asked = new Set(c.asked ?? []);
  const open = QUESTIONS.filter((q) => q.chapter <= c.chapter && !asked.has(q.id));
  return open.length ? open[open.length - 1]! : null;
}

// ---------------------------------------------------------------- help when a chapter stalls, and the score

/** The nudge the field team suggests when a chapter has not moved for a while. */
export const STUCK_HELP: Record<string, { tool: string; says: string }> = {
  spark: { tool: 'life', says: 'Stir the vent chemistry, and the first cells appear at once.' },
  breath: { tool: 'life', says: 'Stir the vent chemistry to spread algae across the shallows.' },
  green: { tool: 'life', says: 'Scatter seeds on every shore: land plants start in many places at once instead of creeping from one coast.' },
  ashore: { tool: 'drain', says: 'Lower the sea: shallows become shore, and animals at the water\'s edge spend more of their lives on land.' },
  crowd: { tool: 'mountain', says: 'Raise mountains to split a habitat in two: separated populations become separate species.' },
  fires: { tool: 'bloom', says: 'Plenty of food helps large, slow-breeding animals: make a region bloom.' },
  city: { tool: 'bloom', says: 'A good harvest feeds a growing town: make a region with settlements bloom.' },
};

/** The mission's score: stars, Insight earned, requests done and questions answered right. */
export function scoreOf(c: CampaignRecord): number {
  return c.stars.reduce((a, b) => a + (b ?? 0), 0) * 100 + c.earned + (c.requestsDone?.length ?? 0) * 20 + (c.right ?? 0) * 25 + (c.papers?.length ?? 0) * PAPER_SCORE;
}
export const RANKS: [number, string][] = [[0, 'Trainee observer'], [400, 'Field observer'], [900, 'Research scientist'], [1600, 'Senior scientist'], [2500, 'Mission director'], [3600, 'Planetary scientist']];
export function rankOf(score: number): string {
  let r = RANKS[0]![1];
  for (const [at, name] of RANKS) if (score >= at) r = name;
  return r;
}
