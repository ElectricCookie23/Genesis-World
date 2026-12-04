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
  { id: 'spark', title: 'The first spark', brief: 'This world has water, warmth from its star and the chemistry of rock and sea. On Earth, life began within a few hundred million years of the oceans forming, probably at hot vents on the sea floor.', objective: 'Life appears in the sea.', helps: 'Wait and watch, or spend Insight on Seed life (Life tab) to start it at once.', unlocks: ['Ecological'] },
  { id: 'breath', title: 'A breath of oxygen', brief: 'Some microbes learn to make food from sunlight, and give off oxygen as waste. On Earth this filled the air over hundreds of millions of years: the Great Oxidation Event, 2.4 billion years ago.', objective: 'Algae fill the seas, or oxygen reaches 5% of the air.', helps: 'Speed up time. Warmer, wetter worlds grow algae faster.', unlocks: ['Environmental'] },
  { id: 'green', title: 'Green land', brief: 'With oxygen comes an ozone layer that blocks harsh ultraviolet light, and plants can live on dry land. Their roots break rock into soil.', objective: 'An eighth of the land is green.', helps: 'Make it bloom where land is dry; avoid freezing the world.', unlocks: ['Geological'] },
  { id: 'ashore', title: 'Out of the water', brief: 'Animals follow the plants ashore. On Earth, fish with sturdy fins crawled onto land about 375 million years ago, and every land animal descends from them.', objective: 'An animal spends most of its life on land.', helps: 'Lower the sea to give shallow-water animals more shore; plants on land feed the first land animals.', unlocks: [] },
  { id: 'crowd', title: 'A crowded world', brief: 'Species split when populations are cut off from one another by seas, mountains or climate. Many separate habitats make many species.', objective: `${CROWD} kinds of animal alive at once.`, helps: 'Raise mountains or sink land to split habitats. Disasters set evolution back, but survivors fill the gaps.', unlocks: ['Astronomical'] },
  { id: 'fires', title: 'Minds and fire', brief: 'Large brains cost a lot of energy and pay off for social animals that must remember, plan and cooperate. One such species learns to keep a fire and stay in one place.', objective: 'A thinking species founds its first settlement.', helps: 'Keep the world stable: crises wipe out the large, slow-breeding animals that minds evolve in.', unlocks: [] },
  { id: 'city', title: 'A city', brief: 'Farming makes more food than gathering, so some can stop farming and become builders, traders and record-keepers. Villages become towns, and towns become cities.', objective: 'One settlement grows into a city.', helps: 'Good harvests help: Make it bloom near the settlements. Droughts and plagues hold them back.', unlocks: ['Cosmic'] },
  { id: 'nations', title: 'A world of nations', brief: 'Towns join into countries, with borders, rulers, trade and war. Ideas and inventions travel along trade routes.', objective: '10 nations at once.', helps: 'Time and room: a people spread over many coasts and valleys forms many countries.', unlocks: [] },
  { id: 'stars', title: 'Leave home', brief: 'Reaching orbit takes about 9.4 km/s of speed, and a long chain of knowledge: metal, engines, electricity, computing. Some peoples get there; some lose what they knew.', objective: 'A people leaves the planet for the stars.', helps: 'Peace and trade spread knowledge; wars and plagues destroy it. Watch the climate tracker in the industrial age.', unlocks: [] },
];

/** What each nudge costs, in Insight. The small, local changes are cheap; the ones that change the whole world are dear. */
export const NUDGE_COST: Record<string, number> = {
  life: 20, bloom: 15, drought: 15, plague: 25, lightning: 10,
  heat: 30, iceage: 30, flood: 25, drain: 25, carbon: 30, scrub: 35, veil: 20, current: 45, shield: 40,
  mountain: 20, sink: 20, volcano: 25, quake: 15, flip: 30,
  meteor: 35, comet: 20, shatter: 60, rogue: 60, burst: 50, tilt: 45,
  flare: 50, orbit: 60, moon: 50, core: 60, companion: 60,
};

/** Ways Insight is earned (shown in the panel, so a player knows what is worth doing). */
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

export interface CrisisOption { label: string; tool?: string; cost: number; gain: number; says: string }
export interface Crisis { key: string; eventId: number; title: string; text: string; options: CrisisOption[] }

const OBSERVE = (gain: number, says: string): CrisisOption => ({ label: 'Watch and learn', cost: 0, gain, says });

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
    OBSERVE(6, 'Diseases spread fastest where hosts are crowded and well connected. Survivors may carry resistance to the next outbreak.'),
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
}

export function newCampaign(seed: string): CampaignRecord {
  return { v: 1, seed, chapter: 0, insight: EARN.start, earned: EARN.start, spent: 0, stars: [], minHealth: 1, studiedHere: 0, nudges: 0, lastEvent: -1, studied: [], rewarded: [], crisesSeen: [], lifeEver: false, briefed: -1, failed: false, startedAt: Date.now() };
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
  if (ch.id === 'crowd') {
    const n = stats.livingSpecies ?? 0;
    return { progress: Math.min(1, n / CROWD), done: n >= CROWD, note: `${n} of ${CROWD} kinds alive now` };
  }
  const g = goals.get(ch.id);
  return g ?? { progress: 0, done: false, note: '' };
}

/** Insight for what has happened since the last look: new kinds, great events, milestones. */
export function insightFromEvents(events: (SimEvent | undefined)[], from: number): { gain: number; last: number; why: string } {
  let gain = 0, why = '', last = from;
  for (let i = Math.max(0, from + 1); i < events.length; i++) {
    const e = events[i];
    last = i;
    if (!e) continue;
    if (e.type === 'milestone') { gain += EARN.milestone; why = e.title; }
    else if (e.type === 'speciation') { gain += EARN.species; if (!why) why = 'a new species'; }
    else if (e.importance >= 2) { gain += EARN.great; if (!why) why = e.title; }
  }
  return { gain: Math.min(gain, 40), last, why };
}

/** A crisis to put to the player, from events since `from`, if one is due (`not`: kinds that are not to be put now; `since`: nothing older than this year). */
export function crisisFrom(events: (SimEvent | undefined)[], from: number, seen: number[], not: ReadonlySet<string> = new Set(), since = -Infinity): Crisis | null {
  for (let i = events.length - 1; i > from && i >= events.length - 400; i--) {
    const e = events[i];
    if (!e || e.simYear < since || not.has(e.type) || seen.includes(e.id) || e.data?.byHand === 1) continue;
    const c = CRISES[e.type];
    if (c) return { key: e.type, eventId: e.id, ...c };
  }
  return null;
}
