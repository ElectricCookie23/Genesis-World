// Fieldwork: what the player has to do in each chapter of Game mode, besides waiting for the world. Owner: "if I just
// put on 100x or epoch mode, I automatically win ... get the user more involved ... if you have objectives like open
// graph or track a cause, at least show the user before how to do those things, and raise the stakes: why do you need
// to know this, how will it help you."
//
// From other simulation games: Kerbal Space Program's career opens its tools a few at a time and pays for set tasks,
// so a new player learns one part at a time. Terra Nil gives each map a short ordered list of steps. Frostpunk keeps
// a clear goal in sight and a reason to care about it. So each chapter has three tasks, in order. Each says how to do
// it, has a "Show me" that points at the place on screen, and says why it matters for what comes next. Fast time and
// skipping ahead stay locked until the three are done, so a chapter cannot be won by the clock alone.

/** What the player is looking at now (read once a second). */
export interface Seen {
  panel: string;
  /** The figure whose card is open ('' for none). */
  figure: string;
  /** The type of the event whose causes are being traced ('' for none). */
  whyType: string;
  /** Experiments made in this chapter: their tools, and whether each was predicted first. */
  tried: { tool: string; predicted: boolean }[];
  species: boolean;
  creature: boolean;
  sky: string;
  overlay: string;
}

/** What there is in the world to do a task with (read with `Seen`). */
export interface World {
  /** Animals live, and so are drawn on the planet. */
  animals: boolean;
  /** Kinds of animal the tree of life has, living or not. */
  kinds: number;
  towns: number;
  /** Countries standing now. */
  nations: number;
  /** The kinds of event the chronicle has an entry of. */
  told: ReadonlySet<string>;
}

export interface FieldTask {
  id: string;
  title: string;
  /** How to do it, in one line. */
  how: string;
  /** Why it matters for the mission. */
  why: string;
  /** Where "Show me" points: a CSS selector on the page, and a word to put beside it. */
  point: string;
  pointSay: string;
  check: (s: Seen) => boolean;
  /** What the task needs to be in the world: without it the task cannot be done, and stands aside (decision 275). */
  needs?: (w: World) => boolean;
}

const fig = (k: string) => `[data-fig="${k}"]`;
const rail = (p: string) => `[data-rail="${p}"]`;
const traced = (...types: string[]) => (s: Seen) => !!s.whyType && (types.length === 0 || types.includes(s.whyType));
const told = (...types: string[]) => (w: World) => types.some((x) => w.told.has(x));
const towns = (w: World) => w.towns > 0;
const triedAny = (tools: string[], predicted = false) => (s: Seen) => s.tried.some((t) => (tools.length === 0 || tools.includes(t.tool)) && (!predicted || t.predicted));

/** Three tasks for each chapter, by chapter id (CHAPTERS in campaign.ts). */
export const FIELDWORK: Record<string, FieldTask[]> = {
  spark: [
    { id: 'spark-temp', title: 'Take the temperature', how: 'Click Temperature in the strip along the top.', why: 'Life needs liquid water, between 0 and 100 °C. Too cold and the seas freeze; too hot and they boil.', point: fig('temp'), pointSay: 'click here', check: (s) => s.figure === 'temp' },
    { id: 'spark-oxygen', title: 'Find the oxygen reading', how: 'Click Oxygen in the strip along the top.', why: 'Next chapter is won or lost on this number. Learn where it is now, while it is near zero.', point: fig('oxygen'), pointSay: 'click here', check: (s) => s.figure === 'oxygen' },
    { id: 'spark-chronicle', title: 'Open the chronicle', how: 'Click Chronicle on the right, or press C.', why: 'Every event is written down here with what caused it. When something goes wrong, this is where you find out why.', point: rail('chronicle'), pointSay: 'open it', check: (s) => s.panel === 'chronicle' },
  ],
  breath: [
    { id: 'breath-predict', title: 'Predict, then experiment', how: 'Open Lab, choose any change, answer "what will happen?", then click the planet.', why: 'A right prediction pays Insight, and Insight buys the nudges that save a chapter when a crisis comes.', point: rail('tools'), pointSay: 'open the lab', check: triedAny([], true) },
    { id: 'breath-graphs', title: 'Read the oxygen graph', how: 'Click Graphs on the right and find "Oxygen in the air".', why: 'The graph shows whether oxygen is rising fast enough. A flat line means the algae are struggling.', point: rail('graphs'), pointSay: 'open graphs', check: (s) => s.panel === 'graphs' },
    { id: 'breath-trace', title: 'Trace a cause', how: 'In the chronicle (C), click any event, then "why it happened".', why: 'Each event is linked to what caused it. Following the links is how you learn what this world responds to.', point: rail('chronicle'), pointSay: 'start here', check: traced() },
  ],
  green: [
    { id: 'green-map', title: 'See the land on the map', how: 'Open More › Map: the whole world, flat.', why: 'Plants spread from coasts and wet lowlands. The map shows where land is and where it can turn green first.', point: rail('more'), pointSay: 'More › Map', check: (s) => s.panel === 'map' },
    { id: 'green-bloom', title: 'Make land bloom', how: 'Lab › Ecosystems › Make it bloom, then click land.', why: 'Land plants need soil and rain. Helping one region green gives the rest a source of seed.', point: rail('tools'), pointSay: 'open the lab', check: triedAny(['bloom', 'life']) },
    { id: 'green-notebook', title: 'Check your field notebook', how: 'Click Notebook on the right, or press L.', why: 'Everything you discover is kept there, and its quiz tests what you have learnt. Correct answers pay Insight.', point: rail('notebook'), pointSay: 'open it', check: (s) => s.panel === 'notebook' },
  ],
  ashore: [
    { id: 'ashore-follow', title: 'Follow an animal', how: 'Click any animal on the planet (zoom in close first).', why: 'Seeing one animal live shows what it eats, what hunts it and why it might leave the water.', point: 'canvas', pointSay: 'zoom in, click an animal', check: (s) => s.creature, needs: (w) => w.animals },
    { id: 'ashore-tree', title: 'Open the tree of life', how: 'Click Tree on the right, or press T.', why: 'Every land animal will descend from one branch here. The tree shows which branch is closest to the shore.', point: rail('tree'), pointSay: 'open it', check: (s) => s.panel === 'tree' },
    { id: 'ashore-species', title: 'Read a species card', how: 'In the tree, click any species.', why: 'The card shows whether it lives in water or on land, and how close it is to making the move.', point: rail('tree'), pointSay: 'in the tree', check: (s) => s.species, needs: (w) => w.kinds > 0 },
  ],
  crowd: [
    { id: 'crowd-split', title: 'Split a habitat', how: 'Lab › Rock › Raise mountains (or Sink the land), then click where animals live.', why: 'A mountain range or a new sea divides one population into two. Kept apart long enough, they become two species.', point: rail('tools'), pointSay: 'open the lab', check: triedAny(['mountain', 'sink', 'flood']) },
    { id: 'crowd-species', title: 'Watch the species count', how: 'Click Species in the strip along the top.', why: 'This is the number you need to raise. Its card shows whether it is rising or falling.', point: fig('species'), pointSay: 'click here', check: (s) => s.figure === 'species' },
    { id: 'crowd-trace', title: 'Trace a new species', how: 'In the chronicle (C), find "a new species" and click "why it happened".', why: 'It shows what split the old species, so you know which change to repeat.', point: rail('chronicle'), pointSay: 'start here', check: traced('speciation', 'extinction'), needs: told('speciation', 'extinction') },
  ],
  fires: [
    { id: 'fires-animals', title: 'Count the animals', how: 'Click Animals in the strip along the top.', why: 'Minds evolve in large, long-lived animals. They are the first to die in a crisis, so a crash here can end this chapter.', point: fig('pop'), pointSay: 'click here', check: (s) => s.figure === 'pop' },
    { id: 'fires-ages', title: 'Look ahead with the Ages panel', how: 'Click Ages on the right.', why: 'It shows the ages still to come and what begins each one. The first is the Age of Camps.', point: rail('ages'), pointSay: 'open it', check: (s) => s.panel === 'ages' },
    { id: 'fires-loss', title: 'Trace an extinction', how: 'In the chronicle (C), find an extinction and click "why it happened".', why: 'Knowing what wipes out the large animals tells you what to keep away from them.', point: rail('chronicle'), pointSay: 'start here', check: traced('extinction', 'mass-extinction'), needs: told('extinction', 'mass-extinction') },
  ],
  city: [
    { id: 'city-peoples', title: 'Meet the peoples', how: 'Open More › Peoples: every settlement and what it knows.', why: 'The biggest town with the best harvests is the one most likely to become a city.', point: rail('more'), pointSay: 'More › Peoples', check: (s) => s.panel === 'peoples', needs: towns },
    { id: 'city-towns', title: 'Check the settlements count', how: 'Click Settlements in the strip along the top.', why: 'More villages mean more trade and more food to spare, and that is what feeds a city.', point: fig('towns'), pointSay: 'click here', check: (s) => s.figure === 'towns', needs: towns },
    { id: 'city-harvest', title: 'Bring a good harvest', how: 'Lab › Ecosystems › Make it bloom, near the settlements.', why: 'A surplus of food is what lets people stop farming and become builders and traders.', point: rail('tools'), pointSay: 'open the lab', check: triedAny(['bloom']) },
  ],
  nations: [
    { id: 'nations-map', title: 'See the borders', how: 'Open More › Map and look at the countries.', why: 'Countries form where land is divided by seas and mountains. The map shows where new ones can still appear.', point: rail('more'), pointSay: 'More › Map', check: (s) => s.panel === 'map' || s.overlay === 'nations' },
    { id: 'nations-war', title: 'Trace a war', how: 'In the chronicle (C), find a war and click "why it happened".', why: 'Wars can split a country in two or wipe one out. Seeing the cause shows what to avoid.', point: rail('chronicle'), pointSay: 'start here', check: traced('war', 'world-war', 'civil-war'), needs: told('war', 'world-war', 'civil-war') },
    { id: 'nations-one', title: 'Open a country', how: 'Click a country name on the map or the planet.', why: 'Each country card shows its rulers, its knowledge and its troubles: which are close to breaking up.', point: rail('more'), pointSay: 'More › Map', check: (s) => s.panel === 'nation', needs: (w) => w.nations > 0 },
  ],
  stars: [
    { id: 'stars-warming', title: 'Watch the warming', how: 'Click Warming in the strip along the top, once the engines start.', why: 'An industrial people can cook its own world before it reaches orbit. If the bad years pile up, knowledge is lost.', point: fig('warming'), pointSay: 'click here', check: (s) => s.figure === 'warming' },
    { id: 'stars-graphs', title: 'Read the climate tracker', how: 'Click Graphs on the right: the climate figures are at the top.', why: 'Sea level and bad years a century tell you whether the world is heading for collapse.', point: rail('graphs'), pointSay: 'open graphs', check: (s) => s.panel === 'graphs' },
    { id: 'stars-sky', title: 'Look up', how: 'Click anything in the sky: a moon, a planet, a satellite.', why: 'What is in orbit shows how close they are to leaving, and whether wreckage could close the sky.', point: 'canvas', pointSay: 'click something in the sky', check: (s) => !!s.sky },
  ],
};

/**
 * The tasks of a chapter not yet done, in order. With a world: those of them that can be done in it as it is. A
 * task whose subject is not in the world stands aside until it is: "Open a country" where the last country has
 * fallen, "Check the settlements count" where no town is left. Fast time is locked by the tasks that can be done,
 * and a chapter closes without those that cannot. Before, such a task kept fast time locked for good: the whole
 * mission replayed on a phone stopped at "Open a country" in a world whose people had gone from 958 towns to 2 in
 * under six thousand years (2026-12-06).
 */
export function tasksLeft(chapterId: string, done: readonly string[], world?: World): FieldTask[] {
  return (FIELDWORK[chapterId] ?? []).filter((t) => !done.includes(t.id) && (!world || !t.needs || t.needs(world)));
}

/** Insight paid for each task done. */
export const TASK_REWARD = 12;
