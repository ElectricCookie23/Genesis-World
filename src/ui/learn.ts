// What the game teaches, in one place (docs/STYLE_GUIDE.md §3–4): for each experiment the science behind it, a case
// from Earth, and the one question to predict before it is made; for each stage of a world what is happening, what
// to watch for and what to try; and for each figure what it measures and why it matters.
import type { Reading } from './store';
import { FAR_ERA } from '../sim/history/eras';

export type FigureKey = keyof Omit<Reading, 'year'>;

export interface Science {
  /** Why it happens: cause, mechanism, result, in two or three plain sentences. */
  why: string;
  /** A real case from Earth (or the solar system). */
  earth: string;
  /** The figure to predict, and which way it truly goes at first (1 rises, -1 falls, 0 stays about the same). */
  predict: FigureKey;
  answer: 1 | -1 | 0;
}

export const SCIENCE: Record<string, Science> = {
  dying: { why: 'A mass extinction needs a change too fast, and too wide, for living things to adapt or move away. The few that come through then spread into the empty places and branch into new kinds.', earth: 'The worst, about 252 million years ago, came with huge floods of lava in Siberia. Around nine in ten kinds of sea life died out.', predict: 'species', answer: -1 },
  meteor: { why: 'The impact throws dust and soot high into the air. It blocks sunlight for years, so plants starve and the cold spreads up the food chain. Small, warm-blooded animals that can shelter tend to come through best.', earth: 'About 66 million years ago a rock some 10 km across struck what is now Chicxulub, Mexico. About three quarters of all species died out, the large dinosaurs among them.', predict: 'species', answer: -1 },
  comet: { why: 'A comet is ice and dust. Passing close, it can shed water and carbon compounds; seen from the ground it is a sign that peoples remember and record.', earth: 'Halley\'s comet returns every 75 to 76 years, and records of it go back over two thousand years. Comets may have brought some of Earth\'s early water.', predict: 'species', answer: 0 },
  shatter: { why: 'A moon\'s gravity raises the tides and steadies the tilt of the axis. Broken up, its pieces may form a ring or fall as meteors, the tides weaken, and over long times the seasons can grow less steady.', earth: 'Earth\'s Moon itself probably formed from debris after a Mars-sized body struck the young Earth. Saturn\'s rings may be the remains of a moon torn apart.', predict: 'tide', answer: -1 },
  rogue: { why: 'A passing planet\'s gravity tugs on the orbit and the axis. A more oval orbit means seasons of distance as well as of tilt, and loosened comets can fall inward.', earth: 'Free-floating "rogue" planets have been found by microlensing surveys. A close stellar pass may have shaped the outer solar system.', predict: 'temp', answer: 0 },
  burst: { why: 'A gamma-ray burst strips the ozone layer on the side facing it. Ultraviolet light then reaches the ground and the shallow sea, harming plankton and land life.', earth: 'One hypothesis links the Late Ordovician mass extinction, about 445 million years ago, to a nearby gamma-ray burst.', predict: 'species', answer: -1 },
  tilt: { why: 'The tilt of the axis makes the seasons. More tilt means hotter summers and colder winters; less tilt means mild seasons, and ice can build up at the poles.', earth: 'Earth\'s tilt swings between about 22.1° and 24.5° every 41,000 years, one of the Milankovitch cycles that pace the ice ages.', predict: 'ice', answer: 0 },
  flare: { why: 'Flares and storms from the star bombard the surface with charged particles and hard light. Open land is scorched and mutation rates rise; water and burrows shield what lives in them.', earth: 'The Carrington Event of 1859 set telegraph lines sparking. Planets around red dwarf stars, which flare often, face this all the time.', predict: 'species', answer: -1 },
  orbit: { why: 'On an oval orbit the world is nearer its star at one end and farther at the other. The amount of sunlight swings, and climates swing with it over the long cycle.', earth: 'Earth\'s orbit varies from nearly round to slightly oval every 100,000 years or so, another of the Milankovitch cycles.', predict: 'temp', answer: 0 },
  moon: { why: 'A large moon raises tides and steadies the axis, so the seasons stay regular for millions of years. Tidal shores are rich places for life.', earth: 'Without the Moon, Earth\'s tilt could wander chaotically, as Mars\'s tilt has.', predict: 'tide', answer: 1 },
  core: { why: 'A molten, turning core makes a magnetic field, which deflects the star\'s wind. Without it the wind strips the upper air away over millions of years.', earth: 'Mars lost its magnetic field about four billion years ago and with it most of its air and water.', predict: 'oxygen', answer: -1 },
  companion: { why: 'A second star adds its light and warmth, and a second shadow. More energy at the surface warms the climate and melts ice.', earth: 'Many stars are in pairs. Kepler-16b orbits two stars at once.', predict: 'temp', answer: 1 },
  mountain: { why: 'Mountains push winds upward, where they cool and drop their rain. The windward side grows wet and green; the far side lies in a rain shadow.', earth: 'The Himalayas rose as India pushed into Asia. They feed the monsoon on one side and leave the Tibetan Plateau dry on the other.', predict: 'land', answer: 0 },
  flip: { why: 'The magnetic field weakens while it reverses. More charged particles reach the air for a while, auroras appear far from the poles, and animals that steer by the field lose their bearings.', earth: 'Earth\'s field has reversed hundreds of times. The last full reversal, the Brunhes–Matuyama, was about 780,000 years ago.', predict: 'species', answer: 0 },
  volcano: { why: 'An eruption throws sulphur gas high into the air, where it forms droplets that reflect sunlight. The world cools for a year or two. Lava meeting the sea makes new land.', earth: 'Mount Tambora erupted in 1815. The next year was the "Year Without a Summer" in Europe and North America.', predict: 'temp', answer: -1 },
  quake: { why: 'Rock under strain along a fault slips all at once. Under the sea the sudden lift of the floor pushes up the water above into a tsunami.', earth: 'The 2004 Indian Ocean earthquake raised a tsunami that crossed the whole ocean.', predict: 'pop', answer: -1 },
  sink: { why: 'Lowering the ground below sea level lets the sea flood in. Land plants and land animals lose their home; shallow-sea life gains one.', earth: 'Doggerland, between Britain and Europe, was dry land until rising seas drowned it about 8,000 years ago.', predict: 'land', answer: -1 },
  iceage: { why: 'Colder air lets snow last through summer. White ice reflects sunlight, which cools the world further: a feedback. Water locked in ice lowers the sea.', earth: 'At the peak of the last ice age, 20,000 years ago, ice sheets covered much of North America and Europe and the sea was about 120 m lower.', predict: 'ice', answer: 1 },
  heat: { why: 'Warmer air melts ice; darker land and sea underneath absorb more sunlight, which warms the world further. Meltwater and warmer, expanding water raise the sea.', earth: 'About 56 million years ago, in the Palaeocene–Eocene Thermal Maximum, Earth warmed by 5–8 °C and the poles were free of ice.', predict: 'ice', answer: -1 },
  flood: { why: 'A higher sea drowns lowland coasts. Life there must move inland or perish; new shallow seas open for marine life.', earth: 'Sea level has risen about 20 cm since 1900, and is now rising faster, about 4 mm a year.', predict: 'land', answer: -1 },
  drain: { why: 'A lower sea exposes the shallow shelves as land. Islands join to mainlands, and land animals can walk across where they once swam.', earth: 'During ice ages, the Bering land bridge joined Asia and North America, and animals crossed it both ways.', predict: 'land', answer: 1 },
  carbon: { why: 'Carbon dioxide lets sunlight in but holds back the heat the ground sends out: the greenhouse effect. More carbon means a warmer world, and a warmer world brings more heatwaves, droughts and floods.', earth: 'Burning coal, oil and gas has raised CO₂ from about 280 to over 420 parts per million since 1750. Earth has warmed about 1.2 °C, and extremes are already more frequent (IPCC, 2021).', predict: 'temp', answer: 1 },
  scrub: { why: 'Less carbon in the air means less of the ground\'s heat is held back. The world cools slowly, ice spreads, and the sea falls.', earth: 'Over millions of years rock weathering draws CO₂ out of the air. Today\'s carbon capture tries to do the same in decades.', predict: 'temp', answer: -1 },
  veil: { why: 'Fine particles high in the air reflect some sunlight back to space. The world cools while they last, but they fall out within years and the warmth returns, because the carbon is still there.', earth: 'After Mount Pinatubo erupted in 1991, global temperature fell about 0.5 °C for two years. Some propose doing this on purpose ("solar geoengineering").', predict: 'temp', answer: -1 },
  current: { why: 'Ocean currents carry warm water toward the poles. If they stall, places warmed by the sea grow much colder, even while the world as a whole changes little.', earth: 'The Atlantic overturning circulation keeps north-west Europe mild. It weakened sharply during the Younger Dryas, 12,900 years ago, and the North Atlantic cooled quickly.', predict: 'temp', answer: -1 },
  lightning: { why: 'Fire clears old growth and returns nutrients to the soil. Grasses and fast-growing plants come back first; forests take longer.', earth: 'Some pines, like the lodgepole, need fire to open their cones. Yellowstone regrew after the great fires of 1988.', predict: 'land', answer: -1 },
  shield: { why: 'A control region is kept free of disasters. Comparing it with the rest of the world shows which changes come from disasters and which would happen anyway.', earth: 'Scientists compare treated and untreated plots in field experiments, such as the Rothamsted experiments running since 1843.', predict: 'species', answer: 0 },
  plague: { why: 'Disease spreads fastest where animals are crowded. It thins the commonest species most, which can give rarer ones room to grow.', earth: 'Chytrid fungus has driven hundreds of frog species to decline or extinction since the 1970s.', predict: 'pop', answer: -1 },
  life: { why: 'Life needs liquid water, energy and the right chemistry. Seeded onto a world where conditions allow it, it spreads and begins to change the air itself.', earth: 'Life on Earth appeared at least 3.5 billion years ago, soon after the oceans formed.', predict: 'species', answer: 1 },
  bloom: { why: 'More rain means more plants, and more plants mean more food. The plant-eaters multiply first, then those that eat them.', earth: 'After good rains, the Australian outback blooms and bird and insect numbers can grow many times over in a season.', predict: 'pop', answer: 1 },
  drought: { why: 'Without rain plants wither. Animals that eat them must move or starve, and those that eat animals follow.', earth: 'The Dust Bowl of the 1930s turned the American Great Plains to dust, and thousands of farms were abandoned.', predict: 'land', answer: -1 },
};

/** For each figure: what it measures, and why it matters. */
export const FIGURE_HELP: Record<FigureKey, string> = {
  temp: 'The average air temperature over the whole surface. Earth\'s is about 15 °C. A few degrees either way decides where ice, forest and desert are.',
  ice: 'How much of the surface is under ice. Ice reflects sunlight, so more ice cools the world further.',
  oxygen: 'The share of oxygen in the air, made by plants and algae. Large, active animals need plenty of it; Earth\'s air is 21%.',
  land: 'How much of the land is green. Plants are the base of every food chain on land.',
  species: 'How many kinds of animal are alive. More kinds means a richer, more resilient living world.',
  pop: 'How many animals are alive, of all kinds together.',
  tide: 'How strongly the moons raise tides, where Earth\'s tides are 1. Tidal shores are rich places for life.',
  extremes: 'Heatwaves, droughts, floods, storm surges, fires and famines in the last hundred years. They grow more frequent as the world warms.',
  moons: 'How many moons the world has.',
  towns: 'How many settlements the thinking species has built.',
};

/** What the visitor is looking at, by stage: what is happening, what to watch for, and what to try. */
export interface StageNote { name: string; now: string; watch: string; try: string }

/** The far ages (index from the first of them), each named for what this world's people have built. */
const FAR_NOTE: StageNote[] = [
  { name: 'The Age of Rings', now: 'The stations along the equator have been joined into a ring round the world. Ships come and go from it, not from the ground.', watch: 'The ring\'s line of lights at night, and the sky panel: click anything up there to see what it is and who built it.', try: 'Click the ring or a station to read whose it is.' },
  { name: 'The Age of Made Moons', now: 'Moons are being built, not found: hollow worlds with farms inside, lived on by people who have never stood on the ground below.', watch: 'New moons in the sky, and the tides they raise on the shores.', try: 'Click a made moon to see who built it and when.' },
  { name: 'The Age of Fleets', now: 'Fleets of ships hang above the world. Countries that once fought over rivers now fight over the space around the planet.', watch: 'Battles above the world in the event feed, and wreckage in orbit.', try: 'Follow a battle in the chronicle (C) back to what started it.' },
  { name: 'The Age of War Moons', now: 'A weapon the size of a moon is built in orbit. What it can do to a whole world is the question every country now lives with.', watch: 'The worlds of this system in the sky panel: whether all of them are still there.', try: 'Open the chronicle (C) and read why it was built.' },
  { name: 'The Age of Many Worlds', now: 'A gate has been opened, and worlds from elsewhere arrive in this system bringing their own plants and animals.', watch: 'New worlds in the sky, and strange plants and animals spreading near the gate.', try: 'Click an arriving world to read its name and what lives on it.' },
];

export function stageNote(stage: string, settlements: number, era: number, industry: boolean, ending = ''): StageNote {
  if (settlements > 0) {
    if (era >= FAR_ERA) return FAR_NOTE[Math.min(FAR_NOTE.length - 1, era - FAR_ERA)]!;
    // a people that once had engines and lost them: not an industrial world any more, and not one starting fresh
    if (ending === 'dark-age' || (industry && era < 6)) return { name: 'A dark age', now: 'The machines and great cities of an earlier time have fallen silent. Survivors farm among the ruins with the tools they can still mend.', watch: 'Ruins on the ground, and whether any country climbs back towards engines and orbit.', try: 'Open the chronicle (C) and trace the fall back to what caused it.' };
    if (era >= 8) return { name: 'The space age', now: 'The thinking species launches machines into orbit and beyond. Its carbon warms the air while its satellites watch it happen.', watch: 'The climate tracker: warming, sea level and bad years. The sky: satellites, stations and crashes.', try: 'Experiments › Climate: pour in carbon or draw it out, and compare the bad years a century.' };
    if (industry || era >= 6) return { name: 'An industrial world', now: 'The thinking species burns coal and oil to drive machines. Factories and railways spread, and its carbon begins to warm the air.', watch: 'The climate tracker: warming, sea level and bad years.', try: 'Experiments › Climate: pour in carbon or draw it out, and compare the bad years a century.' };
    if (era >= 4) return { name: 'Nations and trade', now: 'Settlements have grown into countries with borders, trade routes and wars. Ideas and inventions spread along the routes.', watch: 'Country names on the map, the event feed for wars and treaties, and the Peoples panel.', try: 'Open a country from the map to read its story, or press C for the chronicle.' };
    if (era >= 2) return { name: 'Kilns and walls', now: 'Villages have become towns with kilns, metal tools and walls. Some keep records, and trade begins between them.', watch: 'Towns growing on the map, and the first wars in the event feed.', try: 'Read › Peoples: see each settlement and what it knows.' };
    return { name: 'The first settlements', now: 'A thinking species has learnt to make fire and stay in one place. Its villages grow where food and water are easy.', watch: 'Lights on the night side, and the settlements figure at top right.', try: 'Read › Peoples: see each settlement and what it knows.' };
  }
  switch (stage) {
    case 'barren': return { name: 'A lifeless world', now: 'Only rock, water and air. Volcanoes, rain and the slow drift of continents shape the surface, and the chemistry of the sea is getting ready.', watch: 'The colour of the sea and the ice at the poles.', try: 'Speed up time, or Experiments › Ecosystems: stir the vent chemistry and see where the first cells take hold.' };
    case 'microbes': return { name: 'Microbial life', now: 'Single cells live in the sea. Some have begun to use sunlight to make food, and give off oxygen as waste.', watch: 'The oxygen figure: it climbs very slowly at first, over hundreds of millions of years.', try: 'Speed up time to see when oxygen builds up and the sea changes colour.' };
    case 'algae': return { name: 'Algae seas', now: 'Green algae fill the shallow seas. They are filling the air with oxygen, which will let larger animals breathe.', watch: 'Oxygen rising, and green spreading from the coasts onto the land.', try: 'Experiments › Climate: warm or cool the world and see what happens to the algae.' };
    default: return { name: 'A living world', now: 'Animals have evolved. Each species competes, migrates and adapts. When conditions change, some branch into new species and others die out.', watch: 'The number of species, the tree of life (T), and extinctions in the feed.', try: 'Click an animal to follow it, or Experiments › Sky: send a meteor and watch who survives.' };
  }
}

/** Why a great event matters, in one or two sentences, with Earth's own case: by milestone key or by event type. */
const EVENT_SCIENCE: Record<string, string> = {
  'first-life': 'Life began on Earth at least 3.5 billion years ago, probably at warm vents or in shallow pools, where chemistry could copy itself.',
  'first-land-plant': 'Plants moved onto land on Earth about 470 million years ago. Their roots broke rock into soil and made room for land animals.',
  'first-forest': 'Earth\'s first forests, about 385 million years ago, drew so much carbon from the air that the climate cooled.',
  'first-steps': 'On Earth, fish with sturdy fins crawled ashore about 375 million years ago (Tiktaalik is one). Every land animal descends from them.',
  'first-flight': 'Flight evolved separately four times on Earth: insects, pterosaurs, birds and bats. The same need, the same answer: convergent evolution.',
  'first-eye': 'Eyes evolved many times on Earth, from simple light-sensitive spots. Once some animals could see, hunting and hiding changed for all of them.',
  'first-warm': 'Warm-blooded animals burn more food but stay active in the cold. On Earth, mammals and birds both found this answer.',
  'first-hunter': 'Predators keep plant-eaters in check, and an arms race begins: speed, armour and senses on both sides.',
  'first-armor': 'Shells and armour appear when hunters do. On Earth, hard shells spread quickly in the Cambrian, about 540 million years ago.',
  'first-giant': 'Giants need plenty of food and oxygen. On Earth, the largest land animals, sauropods, lived when oxygen and plant growth allowed it.',
  'first-mind': 'Large brains are costly; they pay off for social animals that must remember, plan and cooperate.',
  'first-fire': 'Controlling fire let early humans cook food, which releases more energy from it, and keep predators away. It began at least a million years ago.',
  'first-village': 'Settling in one place followed farming on Earth, about 10,000 years ago in several regions at once.',
  'first-farm': 'Farming produces more food per area than gathering, so populations grow and can stay in one place.',
  'first-city': 'Cities need a surplus of food. With it, some people can specialise: in crafts, trade, writing and government.',
  'space-age': 'Reaching orbit takes about 9.4 km/s of speed. Earth\'s first satellite, Sputnik 1, went up in 1957.',
  'return-sea': 'Some land animals returned to the sea. On Earth, whales descend from land mammals that went back to the water about 50 million years ago.',
  'mass-extinction': 'Earth has had five great mass extinctions. Each was followed by a burst of new species filling the empty roles.',
  'oxygen': 'On Earth the Great Oxidation Event, about 2.4 billion years ago, was caused by algae. Oxygen poisoned much older life but made complex animals possible.',
  'snowball': 'Earth froze over almost completely at least twice, about 700 and 650 million years ago. Volcanic carbon dioxide slowly warmed it again.',
  'supercontinent': 'Continents drift a few centimetres a year. Earth\'s last supercontinent, Pangaea, formed about 335 million years ago and broke up from about 200 million.',
  'volcanic-winter': 'Large eruptions put sulphur into the high air and cool the world for a few years, as Tambora did in 1815.',
  'impact-winter': 'An impact throws dust and soot around the world and blocks the sunlight, as at the end of the age of dinosaurs.',
  'speciation': 'When populations are cut off from each other, they drift and adapt apart until they can no longer interbreed: new species.',
  'sun-brightens': 'Stars like the Sun grow brighter as they age, about 10% every billion years. In time this ends liquid water on their planets.',
  'supernova': 'A nearby exploding star can strip the ozone layer with radiation. One may have struck Earth about 2.6 million years ago.',
  'ice-age-end': 'Ice ages end when orbital cycles bring stronger summer sunlight to the poles, and the melting feeds on itself.',
  'warming': 'More greenhouse gas holds in more heat. Earth has warmed about 1.2 °C since 1850, mostly from burning fossil fuels.',
  'sea-rise': 'Seas rise as ice on land melts and as warming water expands.',
  'nuclear-war': 'A nuclear war would burn cities and loft soot that could cool the world for years: a "nuclear winter".',
  'plague': 'Diseases spread fastest where hosts are crowded and well connected, along trade routes and in cities.',
  'last-border': 'International unions, from federations to the European Union, show countries can join by treaty rather than by force.',
  'climate-heat': 'Heatwaves are now several times more likely on Earth than in 1900, because of warming.',
  'climate-drought': 'A warmer atmosphere draws more water from soil and plants, so droughts grow harsher.',
  'climate-flood': 'Warm air holds about 7% more water for each degree, so heavy rain grows heavier.',
  'climate-surge': 'Higher seas and stronger storms push storm surges farther inland.',
  'climate-fire': 'Heat and drought dry the land out, so fire seasons grow longer and fires larger.',
  'climate-famine': 'When harvests fail in many places at once, food runs short. Warming makes such years more likely.',
};

export function eventScience(type: string, key?: string | number): string | undefined {
  return (typeof key === 'string' ? EVENT_SCIENCE[key] : undefined) ?? EVENT_SCIENCE[type];
}

/** When the same thing happened on Earth: one line for where this world has got to, so every stage is set beside the
 *  one real history we know. */
export function earthNow(stage: string, settlements: number, era: number, industry = false, ending = ''): string {
  if (settlements > 0) {
    if (era >= FAR_ERA) return 'nothing yet: no people on Earth has gone this far. This is one possible future, not a forecast.';
    if (ending === 'dark-age' || (industry && era < 6)) return 'nothing quite like it: Earth has never lost an industrial civilisation. The nearest are the Bronze Age collapse, around 1177 BCE, and the fall of the Western Roman Empire in 476 CE.';
    return [
      'the Old Stone Age: hunters and gatherers, before about 12,000 years ago.',
      'the first farms and villages, about 10,000 years ago.',
      'pottery kilns and the first metals, about 7,000 years ago.',
      'walled cities and the first writing, about 5,000 years ago.',
      'ships, sea trade and empires, from about 3,000 years ago.',
      'the printing press, from the 1450s, when knowledge began to spread fast.',
      'steam engines and factories, from the 1770s.',
      'the telegraph, electricity and radio, from the 1840s.',
      'the space age: the first satellite, Sputnik 1, in 1957.',
      'nothing yet: no people on Earth has gone this far.',
    ][Math.max(0, Math.min(9, era))]!;
  }
  switch (stage) {
    case 'barren': return 'more than 3.5 billion years ago: the oceans had formed, but nothing lived yet.';
    case 'microbes': return '3.5 to 2.4 billion years ago, when only microbes lived, in the sea.';
    case 'algae': return 'about 2.4 billion years ago, when algae first filled the air with oxygen.';
    default: return 'from about 540 million years ago, when animals spread through the seas and then onto land.';
  }
}

/** Every idea the notebook can hold: the science of each great event, and of each experiment. */
export function allIdeas(): number { return Object.keys(EVENT_SCIENCE).length + Object.keys(SCIENCE).length; }
