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
  { id: 'spark', title: 'The first spark', brief: 'Water, warmth, rock, and nobody home. On Earth it took a few hundred million years for chemistry to start copying itself, probably at hot vents on the sea floor. Nobody has ever seen it happen. You might.', objective: 'Life appears in the sea.', helps: 'Wait for it, or spend Insight on Stir the vent chemistry (Ecosystems tab) and start it yourself.', unlocks: ['Ecological'] },
  { id: 'breath', title: 'A breath of oxygen', brief: 'Some microbes learn to eat sunlight, and throw the oxygen away. It is a corrosive gas and it kills a great many of their neighbours. It is also why you can run.', objective: 'Algae fill the seas, or oxygen reaches 5% of the air.', helps: 'Speed time up. Algae like it warm and wet.', unlocks: ['Environmental'] },
  { id: 'green', title: 'Green land', brief: 'Once there is oxygen there is ozone, and ozone stops the light that burns leaves. Only then is the land worth having. The first plants to try it are about as tall as a thumbnail.', objective: 'The ozone layer forms, then a tenth of the land is green.', helps: 'Run time fast while the algae fill the air. When the ozone layer is up, stir the vent chemistry or make land bloom. Try not to freeze anything.', unlocks: ['Geological'] },
  { id: 'ashore', title: 'Out of the water', brief: 'There is food on the shore, and nothing there that bites. Sooner or later something with strong fins takes an interest. On Earth it was about 375 million years ago, and everything with a backbone on land is its descendant.', objective: 'An animal spends most of its life on land.', helps: 'Lower the sea: more shallows, more shore, more animals caught out by the tide. And they need plants ashore to eat.', unlocks: [] },
  { id: 'crowd', title: 'A crowded world', brief: 'Put a sea or a mountain range through the middle of a species and come back later: there will be two. Split places make many kinds.', objective: `${CROWD} kinds of animal alive at once.`, helps: 'Raise mountains or sink land, to cut habitats apart. A disaster sets you back, then often leaves you with more kinds than before.', unlocks: ['Astronomical'] },
  { id: 'fires', title: 'Minds and fire', brief: 'A big brain eats a fifth of everything its owner does, so most animals are better off without one. It pays for those who have each other to keep track of. One of them is about to look at a fire and not run.', objective: 'A thinking species founds its first settlement.', helps: 'Keep things calm. Minds grow in large, slow-breeding animals, and those are the first to go in any crisis.', unlocks: [] },
  { id: 'city', title: 'A city', brief: 'A field feeds more mouths than a forest, so some people can stop digging and do something else. They build, trade, count and argue. Put enough of them behind one wall and you have a city.', objective: 'One settlement grows into a city.', helps: 'Make it bloom near the settlements. A bad harvest can end a town faster than a war.', unlocks: ['Cosmic'] },
  { id: 'nations', title: 'A world of nations', brief: 'Towns join up, draw a line round themselves, and discover that there is somebody on the other side of it. Trade begins. So does everything else.', objective: '10 nations at once.', helps: 'Time and room. Many coasts and many valleys make many countries.', unlocks: [] },
  { id: 'stars', title: 'Leave home', brief: 'To stay in orbit you have to go sideways at nearly 8 kilometres a second. Getting there takes metal, engines, electricity and arithmetic, each worked out by someone who never saw the rocket. Some peoples manage it. Some forget how halfway.', objective: 'A people leaves the planet for the stars.', helps: 'Peace and trade spread what people know; war and plague lose it. Once they burn coal, watch the climate tracker.', unlocks: [] },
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
  'ice-age': { title: 'The ice is spreading', text: 'Ice is moving toward the equator and the seas are dropping. Anything that needs warmth is running out of places to find it.', options: [
    { label: 'Warm the air', tool: 'heat', cost: 30, gain: 0, says: 'Nine degrees at once. The ice will go, and the sea will come up behind it. Life will not enjoy that either.' },
    { label: 'Release carbon', tool: 'carbon', cost: 30, gain: 0, says: 'Slow warming over the next few centuries. Volcanoes use the same method, and take millions of years about it.' },
    OBSERVE(8, 'Ice ages end by themselves, when the orbit swings back to warm summers. Life waits at the equator. It has done this before.'),
  ] },
  snowball: { title: 'Snowball world', text: 'The ice has come too far. White ice throws back the sunlight that might have melted it, so the cold is now feeding itself.', options: [
    { label: 'Release carbon', tool: 'carbon', cost: 30, gain: 0, says: 'Carbon dioxide holds heat in under the white sky until the edges start to drip.' },
    OBSERVE(10, 'Earth got out of this too. Frozen rock cannot soak up carbon dioxide, so volcanoes slowly filled the air with it until the ice gave way. It took millions of years.'),
  ] },
  'impact-winter': { title: 'The sky goes dark', text: 'The rock was the quick part. Dust and soot have shut out the sun, the plants have stopped growing, and whatever eats them has a few weeks.', options: [
    { label: 'Make a refuge bloom', tool: 'bloom', cost: 15, gain: 0, says: 'Kind rains on one region. Some plant-eaters may hold on there.' },
    OBSERVE(8, 'The dust will fall out within a few years. On Earth, 66 million years ago, the small animals came through: the ones that could hide underground and live on seeds.'),
  ] },
  'volcanic-winter': { title: 'A volcanic winter', text: 'Sulphur from the eruption is hanging in the high air and turning the sunlight away. The next harvests will fail.', options: [
    { label: 'Make a refuge bloom', tool: 'bloom', cost: 15, gain: 0, says: 'One region stays green through the dark years.' },
    OBSERVE(8, 'It falls out in one to three years. After Tambora, in 1815, there was one year without a summer. Then there was a summer.'),
  ] },
  'mass-extinction': { title: 'A mass extinction', text: 'Species are dying out faster than new ones can appear. Whole branches of the tree are ending, and they do not grow back.', options: [
    { label: 'Shelter a region', tool: 'shield', cost: 40, gain: 0, says: 'One region is kept free of disasters. Life can spread again from there.' },
    { label: 'Make it bloom', tool: 'bloom', cost: 15, gain: 0, says: 'More food in one place keeps more animals alive in it.' },
    OBSERVE(10, 'After every mass extinction on Earth the survivors spread into the empty places and became new kinds. It took millions of years. You are here because of the last one.'),
  ] },
  warming: { title: 'The air is warming', text: 'Industry is putting carbon into the air faster than rock and sea can take it out. The heatwaves and floods are its doing. Watch the climate tracker.', options: [
    { label: 'Draw carbon out', tool: 'scrub', cost: 35, gain: 0, says: 'Take most of the extra carbon back out. The warming slows, and over some decades it turns round.' },
    { label: 'Veil the sky', tool: 'veil', cost: 20, gain: 0, says: 'Quick and cheap, and it treats the fever only. For forty years less sunlight gets in. The carbon stays, and so does the bill.' },
    OBSERVE(8, 'This one is happening on Earth now: more than 1.2 °C since the late 1800s. See how many more bad years each degree brings.'),
  ] },
  plague: { title: 'A plague', text: 'A disease is travelling the trade roads, and the towns are full.', options: [
    { label: 'Shelter a region', tool: 'shield', cost: 40, gain: 0, says: 'One region is kept safe from disasters for a long time.' },
    LOOK('plagues', 'Follow it on the map', 10, 'The plague map shows each town it has reached and the road it came in by.'),
    OBSERVE(6, 'In 1377 the port of Ragusa began to make ships wait thirty days before anyone could land. Later it was forty: quaranta giorni. That is where the word quarantine comes from.'),
  ] },
  // (the crises of history: no nudge undoes a war or a crash, so the choice is how closely to look at it)
  'world-war': { title: 'A world war', text: "Two great alliances are at war, and most of the world's countries are in one or the other. Towns are burning on every continent.", options: [
    LOOK('greatwars', 'Open the war map', 10, "An alliance is a promise to join somebody else's quarrel. In 1914 a murder in Sarajevo reached most of Europe that way in under six weeks."),
    CAUSES("Every war has causes, and most are older than the people fighting it. Follow this one's back."),
    OBSERVE(6, 'Afterwards, countries often build something to stop it happening again. On Earth: the League of Nations in 1920. Then, after the next one, the United Nations.'),
  ] },
  revolution: { title: 'A revolution', text: 'A country has thrown out the way it was ruled. The capital has a new idea, and no very clear plan.', options: [
    CAUSES('Hunger and debt load it; a new idea sets it off. A government can survive any two of the three.'),
    OBSERVE(6, "France, 1789: the state was bankrupt, and bread took most of a labourer's pay. The idea that came out of it went on to countries that had never missed a meal."),
  ] },
  'knowledge-lost': { title: 'A dark age', text: 'A country has forgotten what it knew. Crafts that took centuries to learn went with the last people who could do them.', options: [
    CAUSES('A craft lasts as long as someone is teaching it. War, plague and broken trade stop the lessons.'),
    OBSERVE(6, 'About 1200 BCE the palaces of the eastern Mediterranean burned, one after another. In Greece people stopped writing, and did not start again for some four hundred years.'),
  ] },
  panic: { title: 'A market panic', text: 'Everyone was buying because the price was rising, and the price was rising because everyone was buying. It has stopped. Those who borrowed to join in are ruined.', options: [
    LOOK('market', 'Open the markets', 10, 'The market panel has the prices, before and after. The shape of that curve has not changed in four centuries.'),
    OBSERVE(6, 'Holland, 1637: one tulip bulb, priced like a house. New York, 1929: a panic in October, and ten lean years after it.'),
  ] },
  'nation-collapse': { title: 'A country falls', text: 'A country has come apart. Its towns are on their own now, or belong to whoever gets there first.', options: [
    CAUSES('A country is an army, a treasury, some roads and a belief that the others will keep their word. The last goes first.'),
    LOOK('chronicle', 'Read the chronicle', 8, 'Read it from the founding: the wars, the rulers, and the years when it could still have gone another way.'),
  ] },
  'nuclear-war': { title: 'The worst war', text: 'Whole cities have been burned in an afternoon. The smoke is still going up.', options: [
    CAUSES('These weapons were built to frighten, and somebody stopped being frightened. The smoke can dim the sun for years. That is the part that reaches everyone.'),
    OBSERVE(10, 'In 1983 scientists worked out that soot from burning cities could chill the Earth and end its harvests. Their paper was read in Washington and Moscow. Watch the temperature.'),
  ] },
  // (no crisis for the star's flares: a red dwarf flares by nature every few hundred thousand years, and a card each
  // time would be a nag, not a choice)
  supernova: { title: 'A star explodes nearby', text: 'A star nearby has blown itself apart, and its radiation is taking the ozone layer to pieces. Anything in the open will burn in plain daylight.', options: [
    OBSERVE(10, 'Something like it happened near Earth about 2.6 million years ago. Deep water is safe. So is being on the other side.'),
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
      ? `ozone layer ${Math.round(ozone * 100)}% formed: daylight still burns bare leaves`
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
  { id: 'survey', name: 'Orbital survey', cost: 60, chapter: 1, what: 'A satellite that maps the whole world. Half as much Insight again from everything that happens by itself.' },
  { id: 'lab', name: 'Field laboratory', cost: 80, chapter: 2, what: 'Twice the Insight for tracing a cause, and for research requests.' },
  { id: 'kit', name: 'Crisis response kit', cost: 90, chapter: 3, what: 'Nudges made in answer to a crisis cost half.' },
  { id: 'probes', name: 'Efficient probes', cost: 120, chapter: 4, what: 'Every nudge costs a quarter less.' },
  { id: 'forecast', name: 'Climate model', cost: 100, chapter: 5, what: 'A crisis you sit through earns twice as much, and its follow-up report pays a bigger bonus.' },
  { id: 'seedbank', name: 'Seed bank', cost: 160, chapter: 4, what: 'Spores and seeds, kept cold in orbit. If everything dies, the world is seeded again, once.' },
  { id: 'beacon', name: 'Early-warning network', cost: 140, chapter: 6, what: 'You see crises coming. Each pays 5 ◆ for the warning, and its nudges cost a fifth less.' },
];

// ---------------------------------------------------------------- papers: Insight written up for the score

/** The title of the paper written in each chapter: what the mission was learning then. */
export const PAPER_TITLES = [
  'On some unexpected chemistry in a young sea', 'How a waste gas filled the sky', 'Ozone, sunburn and the greening of the land',
  'From fins to feet, with notes on the mud', 'One mountain range, two species: how to split a family', 'They have stopped moving about: the first settlements',
  'Walls, drains and opinions: the growth of a city', 'Lines on a map, and who drew them', 'They have gone: last report from a world with a space age',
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
  { id: 'system', title: 'Survey the star system', how: 'More › Cross-section, or press X: what is under the ground, all the way down.', reward: 8, chapter: 1, check: (l) => l.panel === 'system' },
  { id: 'microscope', title: 'Look through the microscope', how: 'More › Microscope, or press N: most of what lives here is too small to see.', reward: 8, chapter: 1, check: (l) => l.panel === 'microscope' },
  { id: 'predict', title: 'Make a prediction', how: 'In Experiments, choose a nudge and answer "what will happen" before placing it.', reward: 10, chapter: 1, check: (l) => l.predicted },
  { id: 'section', title: 'Cut the world open', how: 'More › Cross-section, or press X: the rock under the surface.', reward: 8, chapter: 2, check: (l) => l.panel === 'section' },
  { id: 'map', title: 'Unroll the map', how: 'More › Flat map, or press M.', reward: 6, chapter: 2, check: (l) => l.panel === 'map' },
  { id: 'tree', title: 'Read the tree of life', how: 'Press T, or Tree on the right. Everyone here is related. See how closely.', reward: 8, chapter: 3, check: (l) => l.panel === 'tree' },
  { id: 'species', title: 'Study a species', how: 'Click a branch of the tree of life, or an animal on the planet.', reward: 10, chapter: 3, check: (l) => l.species },
  { id: 'creature', title: 'Follow an animal', how: 'Fly close to the ground and click an animal.', reward: 12, chapter: 4, check: (l) => l.creature },
  { id: 'extinct', title: 'Investigate an extinction', how: 'Find one in the chronicle and click it. Every death has a cause on file.', reward: 12, chapter: 4, check: (l) => /extinct/.test(l.whyType) },
  { id: 'ground', title: 'Go down to the ground', how: "Ground on the right. Walk about, or borrow an animal's eyes.", reward: 10, chapter: 5, check: (l) => l.panel === 'ground' },
  { id: 'peoples', title: 'Meet the peoples', how: 'Peoples on the right: who lives where, and what they have worked out.', reward: 10, chapter: 6, check: (l) => l.panel === 'peoples' && l.towns > 0 },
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
  { id: 'q-life', chapter: 0, q: 'What does life need before anything else?', options: ['Oxygen in the air', 'Liquid water and a source of energy', 'Land and sunlight'], answer: 1, why: "Earth's first life lived in water, with no oxygen in the air and nothing at all on the land." },
  { id: 'q-oxygen', chapter: 1, q: "Where did all the oxygen in Earth's air come from?", options: ['Volcanoes', 'Microbes and algae making food from sunlight', 'Comets'], answer: 1, why: 'They split water to get at the hydrogen, and throw the oxygen away. They have been at it for at least 2.4 billion years.' },
  { id: 'q-ozone', chapter: 1, q: 'Why did plants have to wait for oxygen before they could live on land?', options: ['Oxygen made an ozone layer that blocks harmful ultraviolet light', 'Plants breathe oxygen to grow', 'Oxygen made the land warmer'], answer: 0, why: 'Ozone is made from oxygen, high in the air, and it soaks up the light that breaks living cells. No oxygen, no shade.' },
  { id: 'q-ice', chapter: 2, q: 'Why does spreading ice make a world colder still?', options: ['Ice gives off cold', 'White ice reflects sunlight back to space', 'Ice stops volcanoes'], answer: 1, why: 'Fresh snow reflects up to 90% of the light that falls on it. Open sea reflects about 6%, and keeps the rest.' },
  { id: 'q-soil', chapter: 2, q: 'What did the first land plants do to bare rock?', options: ['Broke it down into soil', 'Turned it into sand', 'Nothing'], answer: 0, why: 'Roots pry rock apart and their acids dissolve it. What is left, with some dead plants mixed in, is soil. Before plants there was none.' },
  { id: 'q-ashore', chapter: 3, q: 'Which animals were the ancestors of everything with a backbone on land?', options: ['Insects', 'Fish with sturdy, bony fins', 'Birds'], answer: 1, why: 'Such as Tiktaalik, about 375 million years ago. Its fins had an upper arm, a forearm and a wrist. So do you.' },
  { id: 'q-species', chapter: 4, q: 'What most often turns one species into two?', options: ['Populations cut off from each other', 'A very hot year', 'Animals choosing to change'], answer: 0, why: 'Cut off from each other, they drift apart. After long enough, they meet again and can no longer have young together.' },
  { id: 'q-extinct', chapter: 4, q: 'What usually follows a mass extinction?', options: ['Life never recovers', 'Survivors evolve into many new species', 'Only plants survive'], answer: 1, why: "Empty places get filled. Within 20 million years of the dinosaurs' end there were bats, whales and the first horses, all from small furry survivors." },
  { id: 'q-brain', chapter: 5, q: 'Why are big brains rare?', options: ['They use a lot of energy', 'They make animals slow', 'They need cold climates'], answer: 0, why: 'Yours is about 2% of your weight and takes about 20% of your food, even while you sleep.' },
  { id: 'q-farm', chapter: 6, q: 'Why did farming lead to towns?', options: ['It got more food from the same ground', 'It was easier work', 'It needed no water'], answer: 0, why: 'If nine can feed ten, the tenth is free to make pots, keep accounts, or start a government. It was harder work, and they ate worse.' },
  { id: 'q-trade', chapter: 7, q: 'How do inventions usually spread between countries?', options: ['Along trade routes and contacts', 'Each country invents everything itself', 'They do not spread'], answer: 0, why: 'Printing, paper and gunpowder all reached Europe by the trade roads from Asia. The places with the most visitors learned the most.' },
  { id: 'q-greenhouse', chapter: 8, q: 'How does carbon dioxide warm a planet?', options: ['It burns', 'It lets sunlight in but holds back the heat the ground gives off', 'It blocks sunlight'], answer: 1, why: 'Sunlight passes through it, but the heat glowing back off the ground is a different kind of light, and carbon dioxide catches that.' },
  { id: 'q-orbit', chapter: 8, q: 'How fast do you have to go sideways to stay in orbit round Earth?', options: ['About 300 m/s', 'About 7.8 km/s', 'About 300 km/s'], answer: 1, why: 'About 7.8 km every second. Slower, and you come down. Throw a ball that fast, with no air in the way, and it would hit the back of your head in about an hour and a half.' },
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
  spark: { tool: 'life', says: 'Stir the vent chemistry, and life takes hold at once.' },
  breath: { tool: 'life', says: 'Stir the vent chemistry to spread algae across the shallows.' },
  green: { tool: 'life', says: 'Scatter seeds on every shore, and plants start in many places at once instead of creeping along one coast.' },
  ashore: { tool: 'drain', says: 'Lower the sea. Shallows turn into shore, and whatever lived in them has to get used to it.' },
  crowd: { tool: 'mountain', says: 'Raise mountains through the middle of a habitat. Two halves, two species.' },
  fires: { tool: 'bloom', says: 'Big, slow-breeding animals need plenty to eat: make a region bloom.' },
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
