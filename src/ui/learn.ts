// What the game teaches, in one place (docs/STYLE_GUIDE.md §3–4): for each experiment the science behind it, a case
// from Earth, and the one question to predict before it is made; for each stage of a world what is happening, what
// to watch for and what to try; and for each figure what it measures and why it matters.
// The first sentence of every lesson is its whole answer: "Test yourself" in the notebook offers that sentence alone.
import type { Reading } from './store';
import { FAR_ERA } from '../sim/history/eras';

export type FigureKey = keyof Omit<Reading, 'year'>;

export interface Science {
  /** Why it happens: the mechanism first, in one sentence that stands alone, then what makes it worth telling. */
  why: string;
  /** A real case from Earth (or the solar system). */
  earth: string;
  /** The figure to predict, and which way it truly goes at first (1 rises, -1 falls, 0 stays about the same). */
  predict: FigureKey;
  answer: 1 | -1 | 0;
}

export const SCIENCE: Record<string, Science> = {
  dying: { why: "When the world changes faster than living things can adapt and wider than they can flee, the common kinds die along with the rare ones. Whatever scrapes through inherits an empty planet, and spends the next few million years filling it.", earth: "About 252 million years ago lava poured out of Siberia for hundreds of thousands of years, and more than eight in ten species in the sea died out. It is known as the Great Dying.", predict: 'species', answer: -1 },
  meteor: { why: "The rock does its damage in seconds, but the dust and soot it throws up block the sunlight for years. Plants stop growing. The animals that ate the plants go hungry, and then so does everything that was counting on them.", earth: "Sixty-six million years ago a rock about 10 km wide hit what is now Mexico. Three quarters of all species died out, including every dinosaur that had not already become a bird.", predict: 'species', answer: -1 },
  comet: { why: "A comet is a dirty snowball, kilometres wide, that boils when it comes near its star. The tail always points away from the star, so on the way out a comet flies tail first.", earth: "Astronomers in China wrote down Halley's comet in 240 BCE, and it has come back every 75 years or so ever since. Next appointment: 2061.", predict: 'species', answer: 0 },
  shatter: { why: "A moon's pull raises the tides and helps hold the planet's tilt steady, so without it the sea goes slack and the seasons slowly lose their manners. The pieces spread out into a ring. Some of them come home the hard way.", earth: "Saturn's rings may be what is left of a moon that strayed too close. Ours is leaving instead, 3.8 cm further off every year. Mirrors left there by astronauts are how we know.", predict: 'tide', answer: -1 },
  rogue: { why: "A planet that belongs to no star drifts through, and its gravity drags on everything it passes. The orbit stretches, the axis takes a nudge, and comets that had minded their own business for billions of years start to fall inward.", earth: "Astronomers have found planets with no star at all. And in about 1.3 million years a small star, Gliese 710, is due to pass through the Sun's outer cloud of comets.", predict: 'temp', answer: 0 },
  burst: { why: "Gamma rays from a dying star tear up the ozone on the side of the planet that faces it, and for years afterwards plain daylight burns. The flash itself is over in seconds.", earth: "In October 2022 a burst almost two billion light years away disturbed the top of Earth's atmosphere. A much closer one may have helped to cause the extinction 445 million years ago, though that is still a hunch.", predict: 'species', answer: -1 },
  tilt: { why: "Seasons come from a planet's lean: the half tipped toward the star has summer while the other half has winter. Lean further and both get harsher. Stand up straight, and the poles never get a summer to melt their ice.", earth: "Earth rocks between 22.1° and 24.5° every 41,000 years, and the ice ages keep time with it. Uranus lies on its side at 98°. Each of its poles gets 42 years of day, then 42 years of night.", predict: 'ice', answer: 0 },
  flare: { why: "The star throws out charged particles and hard light that scorch open land and scramble genes. Under a few metres of water, hardly anyone notices.", earth: "In September 1859 a storm from the Sun put so much current into the telegraph lines that operators in Boston and Portland unplugged their batteries and went on talking, powered by the aurora.", predict: 'species', answer: -1 },
  orbit: { why: "A stretched orbit carries the planet close to its star and then far out again, so the sunlight swings through the year. Near the star it hurries. Far out it dawdles, which makes the cold part longer.", earth: "Earth is closest to the Sun in early January, in the dead of the northern winter. That is how little distance matters to our seasons, and how much the tilt does.", predict: 'temp', answer: 0 },
  moon: { why: "A moon's gravity pulls the sea into two bulges, and the planet turns underneath them: two high tides a day. All that water dragging about is also a brake, so the days slowly grow longer.", earth: "Corals add a thin line every day. In corals about 385 million years old, John Wells counted some 400 lines to the year. The year was no longer than ours. The days were shorter.", predict: 'tide', answer: 1 },
  core: { why: "Molten iron turning in the core makes a magnetic field, and the field turns the star's wind aside. Let the core go still and that wind begins to peel away the air, from the top down.", earth: "Mars lost its field about four billion years ago. It still loses around 100 grams of air to space every second, and has under 1% as much as Earth left.", predict: 'oxygen', answer: -1 },
  companion: { why: "A second star adds its own heat and light, so the world warms and its ice begins to go. It also adds a second shadow, and takes away a good many nights.", earth: "Kepler-16b, found in 2011, circles two stars. The view of its double sunset would be famous if there were anywhere to stand: it is a ball of gas the size of Saturn.", predict: 'temp', answer: 1 },
  mountain: { why: "Wind pushed up a mountainside cools, and cold air cannot hold its water, so it rains on the way up and arrives on the far side dry. One ridge can give you a forest and a desert, back to back.", earth: "The Andes keep the wet air of the Amazon out of the Atacama Desert. At Arica, on its coast, there was once no rain for more than 14 years.", predict: 'land', answer: 0 },
  flip: { why: "A planet's magnetic field comes from churning liquid iron, and now and then the churning tangles and settles again the other way up. Until it does, the field is weak, auroras wander toward the equator, and animals that steer by compass get lost.", earth: "Earth's field has flipped 183 times in the past 83 million years, most recently about 780,000 years ago. A compass from before then would have pointed south.", predict: 'species', answer: 0 },
  volcano: { why: "Sulphur gas from a great eruption turns into a bright haze high in the air, which bounces sunlight back to space and cools the whole planet for a year or two. The ash gets into all the photographs, but it has fallen out within weeks.", earth: "Tambora erupted in 1815, and in 1816 summer never reached Europe. Some friends on holiday by Lake Geneva stayed indoors and told ghost stories. One of them was Mary Shelley. Hers was Frankenstein.", predict: 'temp', answer: -1 },
  quake: { why: "Two slabs of rock jam against each other for centuries, then slip all at once. If that happens under the sea, the floor jumps and lifts every metre of water above it: a tsunami.", earth: "On 26 December 2004 a fault off Sumatra gave way. The wave crossed the Indian Ocean as fast as an airliner and killed about 230,000 people. There was no warning system there then. There is now.", predict: 'pop', answer: -1 },
  sink: { why: "Lower the ground below the level of the sea and the sea moves in. Everything with roots or lungs loses its home. Everything with gills gets a new one.", earth: "Until about 8,000 years ago you could have walked from England to Denmark. In 1931 a trawler called Colinda hauled up a lump of that drowned country, with an antler spear point still stuck in it.", predict: 'land', answer: -1 },
  iceage: { why: "Snow that lasts through the summer reflects sunlight, so cold makes ice and ice makes cold. The water for all that ice has to come from somewhere, and the sea goes down.", earth: "Twenty thousand years ago the sea stood about 120 m lower and the ice over Canada was some 3 km thick. Sweden is still rising, year by year, from having had it sit on top.", predict: 'ice', answer: 1 },
  heat: { why: "Melting ice uncovers dark land and dark sea, which soak up the sunlight the ice used to throw back, so a little warming buys some more. Meltwater and swelling, warmer water then lift the sea.", earth: "About 56 million years ago Earth warmed by 5 to 8 °C within several thousand years. In the hot age that followed, relatives of the alligator lived inside the Arctic Circle.", predict: 'ice', answer: -1 },
  flood: { why: "A higher sea takes the low ground first, and the low ground is where the rivers, the soil and the towns are. What can move goes inland. What cannot is now a reef.", earth: "The sea has risen about 20 cm since 1900, and now gains more than 4 mm a year. Every storm starts from that much higher up.", predict: 'land', answer: -1 },
  drain: { why: "Lower the sea and its shallow edges become plains, joining islands to continents. Animals that had been separated for ages can simply walk across and be introduced.", earth: "In the ice ages dry land joined Alaska to Siberia. Horses and camels, both of which began in North America, walked out over it. People came in the other way.", predict: 'land', answer: 1 },
  carbon: { why: "Carbon dioxide lets sunlight in and gets in the way of the heat trying to leave, so more of it makes a warmer world. A warmer world has more heatwaves, deeper droughts and heavier rain, all at once and in different places.", earth: "In 1856 Eunice Foote put jars of gas in the sun and found that the one with carbon dioxide grew hottest. The air held about 285 parts per million of it then. It now holds over 420.", predict: 'temp', answer: 1 },
  scrub: { why: "Take carbon dioxide out of the air and more of the planet's heat escapes, so the world slowly cools. Rock does this by itself, by weathering in the rain. It just needs a few hundred thousand years.", earth: "About 49 million years ago mats of a small floating fern covered the Arctic Ocean, sank, and took their carbon with them. It may have helped to end a hothouse. Not bad, for pond weed.", predict: 'temp', answer: -1 },
  veil: { why: "Fine particles high in the air reflect some sunlight, so the world cools for as long as they stay up. They fall out within a few years. The carbon does not, and the heat comes straight back.", earth: "Pinatubo in 1991 did it by accident and cooled Earth by about 0.5 °C for a year or two. Some scientists propose doing it on purpose. Others think that is how you end up unable to stop.", predict: 'temp', answer: -1 },
  current: { why: "Ocean currents carry heat from the tropics toward the poles, and if they stall, the places they were keeping warm go cold. The world as a whole hardly changes. Try telling that to the people on the coast.", earth: "The Atlantic's great current carries over fifty times as much power as all of humanity uses. It faltered about 12,900 years ago, and the lands around the North Atlantic went back into the cold for a thousand years.", predict: 'temp', answer: -1 },
  lightning: { why: "Fire clears the old growth and hands its minerals back to the soil, so the quick and the small come up first in the light. Some plants do more than survive it. They are waiting for it.", earth: "The cones of many lodgepole pines are sealed shut with resin, and it takes the heat of a fire to open them. After Yellowstone burned in 1988, they carpeted the ash with seedlings.", predict: 'land', answer: -1 },
  shield: { why: "A control is the part of an experiment you leave alone, so that you can tell what your meddling did from what would have happened anyway. It is the dullest patch on the planet, and the one that makes the rest mean something.", earth: "At Rothamsted in England one strip of wheat has been given no fertiliser since 1843. The wheat is dreadful. The strip is one of the most useful pieces of ground in science.", predict: 'species', answer: 0 },
  plague: { why: "Disease travels fastest through a crowd, so it hits the commonest species hardest. That can leave room for rarer ones to grow into, which is no comfort to the common ones.", earth: "A single kind of fungus, carried round the world in part by trade, has helped to drive at least 501 kinds of frog and other amphibian into decline. Ninety are believed to be gone.", predict: 'pop', answer: -1 },
  life: { why: "Life needs liquid water, a source of energy and chemistry that can copy itself. Put it somewhere that has all three and the hard part is getting it to stop.", earth: "It was here at least 3.5 billion years ago, when Earth was barely a billion years old. Either it starts easily or we were lucky, and one planet is not enough to say which.", predict: 'species', answer: 1 },
  bloom: { why: "More rain makes more plants, more plants feed more plant-eaters, and some seasons later the hunters notice. The boom climbs the food chain one step at a time, and so does the bust.", earth: "When rain fills Australia's desert lake Kati Thanda, pelicans arrive from the coast in tens of thousands. How they hear about it is still being argued over.", predict: 'pop', answer: 1 },
  drought: { why: "Without rain the plants go first, then the animals that eat them, then the animals that eat those. Bare soil has nothing left to hold it down, and the wind takes it.", earth: "In May 1934 a single storm carried the topsoil of the Great Plains to New York and out over the Atlantic, where it settled on the decks of ships.", predict: 'land', answer: -1 },
};

/** For each figure: what it measures, and why it matters. */
export const FIGURE_HELP: Record<FigureKey, string> = {
  temp: "The average over the whole surface, day and night, pole and equator. Earth's is about 15 °C. In the last ice age it was only about 6 °C lower, so watch the small changes.",
  ice: 'How much of the surface is under ice. Ice throws sunlight back, so it helps to make the cold it needs.',
  oxygen: "The share of oxygen in the air, all of it somebody's waste. Earth has 21%. Much less and nothing large can run; much more and wet wood burns.",
  land: 'How much of the land is green. Everything else that lives there is eating this, or eating something that did.',
  species: 'How many kinds of animal are alive. More kinds means more ways for some of them to get through whatever is coming.',
  pop: 'How many animals are alive, of all kinds together. A falling number with steady species means everyone is going hungry at once.',
  tide: "How strongly the moons pull at the sea, where Earth's tides are 1. The strip between high water and low is one of the richest places to live, and one of the rudest.",
  extremes: 'Heatwaves, droughts, floods, storm surges, fires and famines in the last hundred years. A warmer world has more of them.',
  moons: 'How many moons the world has. They do most of their work at night, on the tides.',
  towns: 'How many places the thinking species has decided to stay.',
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
    if (industry || era >= 6) return { name: 'An industrial world', now: 'They have found out that old sunlight burns. It runs their machines, lifts their rockets and warms their air, in that order of intention.', watch: 'The climate tracker for warming, sea level and bad years.', try: 'Experiments › Climate: pour in carbon or draw it out, then compare the bad years in a century.' };
    if (era >= 4) return { name: 'Nations and trade', now: 'Towns have grown into countries, and countries into neighbours. Goods, ideas, marriages and diseases all travel by the same roads.', watch: 'Country names on the map, and the feed for wars, treaties and the occasional outbreak of sense.', try: 'Open a country from the map for its own story, or press C for the chronicle of everyone.' };
    if (era >= 2) return { name: 'Kilns and walls', now: 'Villages have become towns with kilns, metal tools and walls. Some keep records, and trade begins between them.', watch: 'Towns growing on the map, and the first wars in the event feed.', try: 'Read › Peoples: see each settlement and what it knows.' };
    return { name: 'The first settlements', now: 'Somebody has made fire, found a good place by the water, and decided not to leave. Everything else in history follows from that.', watch: 'Lights on the night side, and the settlements figure at top right.', try: 'Read › Peoples: see who lives where, and what they have worked out so far.' };
  }
  switch (stage) {
    case 'barren': return { name: 'A lifeless world', now: 'Rock, water, air, and nobody to complain about the weather. Volcanoes and rain are stocking the sea with everything life will need.', watch: 'The colour of the sea, and the ice coming and going at the poles.', try: 'Speed time up and wait for it. Or Experiments › Ecosystems: stir the vent chemistry yourself, and see where the first cells take hold.' };
    case 'microbes': return { name: 'Microbial life', now: 'Everyone alive is a single cell, and will be for a very long time. Some have learned to eat sunlight. Their waste is a corrosive gas called oxygen.', watch: 'The oxygen figure. It will sit there doing nothing for ages, because the rocks rust first. Then it goes.', try: 'Speed time up, and catch the moment the sea changes colour.' };
    case 'algae': return { name: 'Algae seas', now: 'The shallows are green, and the green is remaking the sky. Enough oxygen, and something will be able to breathe hard enough to chase something else.', watch: 'Oxygen rising, and green creeping from the coast onto the land.', try: 'Experiments › Climate: warm or cool the world, and see how the algae take it.' };
    default: return { name: 'A living world', now: 'Animals are eating, hiding, courting and moving house. Those that happen to suit the place leave more young. Nobody is in charge, and it works.', watch: 'The species count, the tree of life (T), and the extinctions in the feed.', try: 'Click an animal and follow it for a while. Or Experiments › Sky: send a meteor, and see who was ready.' };
  }
}

/** Why a great event matters, with Earth's own case: by milestone key or by event type. */
export const EVENT_SCIENCE: Record<string, string> = {
  // ---- life
  'first-life': "Life begins when chemistry finds a way to copy itself and to make mistakes doing it. Nobody has seen how. On Earth the main suspects are hot vents on the sea floor and warm little ponds, at least 3.5 billion years ago.",
  'first-algae': "A cell that eats sunlight never has to catch anything. Every green leaf on Earth still runs on the descendants of one such cell, which was swallowed whole more than a billion years ago and never digested.",
  'first-animal': "An animal is a crowd of cells that gave up living alone and took to eating others. Sponges were among Earth's first, and are still going: no brain, no mouth, no complaints.",
  'oxygen': "Microbes that split water for its hydrogen throw the oxygen away, and in time it fills the sky. On Earth, 2.4 billion years ago, it first had to rust all the iron in the sea. We dig that rust up and make cars of it.",
  'vent': "At hot springs on the sea floor, life runs on chemicals from the rock and needs no sunlight at all. When the first were found, in 1977, the expedition had brought no biologists. The creatures came home pickled in vodka.",
  'first-eye': "A patch of skin that can tell light from shadow is already worth having, and every small improvement on it is worth a little more. By one careful estimate it takes under 400,000 generations to get from there to a lens. A scallop has up to 200 of them.",
  'first-hunter': "Meat is food that somebody else has already gathered, so eating the neighbours pays. From then on everyone has to be faster, harder or better hidden than last year, and it never ends.",
  'first-armor': "Shells appear soon after something starts to bite. Some of the oldest on Earth, about 550 million years old, already have neat holes drilled in them by something that was still hungry.",
  'first-venom': "Venom lets a small animal win a fight it should lose, by turning the other animal's own chemistry against it. It has evolved on Earth at least 101 separate times, and the list includes a mammal with a duck's bill.",
  'first-glow': "Living light is made by a chemical reaction that gives off almost no heat. Deep in the sea, where there is no other kind, it serves as lure, disguise, alarm and love letter.",
  'first-care': "Parents trade numbers for odds: fewer young, each with a better chance. A cod lays millions of eggs and never looks back. An orangutan raises one, for seven or eight years.",
  'first-pack': "Animals that hunt together can bring down what none of them could alone. Off Antarctica, orcas line up and swim at an ice floe in step, to make a wave that washes the seal off.",
  'first-steps': "The first animals ashore did not set out to conquer the land; they had fins strong enough to prop themselves up in the shallows, and the shallows ran out. On Earth that was about 375 million years ago. Tiktaalik, one of them, was a fish that could do a press-up.",
  'return-sea': "When the food is in the water, legs are a habit that can be broken. Whales come from four-legged land animals that went back about 50 million years ago. They still have hip bones, with nothing to hang on them.",
  'first-glide': "Falling slowly is the first draft of flying: any flap of skin that softens a landing is an advantage in a tree. There are gliding frogs, gliding lizards and gliding snakes.",
  'first-flight': "Flight has evolved four times on Earth, in insects, pterosaurs, birds and bats, because the air is the same for everyone. Insects had it to themselves for more than 100 million years.",
  'first-warm': "Warm-blooded animals make their own heat, so they can hunt in the dark and the cold. The price is the food bill: a mammal may need ten times what a reptile of the same size does.",
  'first-giant': "Being huge puts you out of reach of nearly everything with teeth, if the plants can keep up. Sauropods managed 70 tonnes, with air in their bones to save weight and a head too small to chew.",
  'first-mind': "Brains are so costly to run that they only pay where there is a lot to outwit, and usually that means your own relatives. Yours is about 2% of your weight. It takes about 20% of your food.",
  'threshold': "An animal that can guess what another is thinking can teach, plan, bargain and lie. Children start to lie at about three, and get better at it as they get better at guessing what you know.",
  'first-land-plant': "The first plants ashore had no roots worth the name, and seem to have leaned on fungi to find them water. Most plants on Earth still have the arrangement, 470 million years later.",
  'first-forest': "Trees turn air into wood, and buried wood is carbon that stays out of the sky. Earth's first forests, about 385 million years ago, helped to cool the climate of the whole planet.",
  'first-fruit': "Fruit is a bribe: sugar, in return for carrying the seeds. The avocado's enormous stone was probably meant for giant ground sloths, which died out about 10,000 years ago. No one has told the avocado.",
  'first-glow-plant': "A plant that glows is probably advertising to something that flies at night. No plant on Earth does it by itself, but more than 70 kinds of mushroom do.",
  'pollination': "A flower cannot walk to another flower, so it pays somebody with wings. The vanilla orchid's own bee lives in Mexico. Everywhere else it is pollinated by hand, by a trick worked out in 1841 by Edmond Albius, who was twelve years old and enslaved.",
  'carnivorous-plant': "Where the soil has no nitrogen, some plants get it from insects. A Venus flytrap counts: one touch is ignored, and two within about 20 seconds shuts the trap. Rain is not worth the effort.",
  'symbiosis': "Two species that do better together can become unable to live apart. Every cell in your body is powered by what used to be a free-living bacterium, taken in by another cell over a billion years ago.",
  'mimic': "Looking like something dangerous costs far less than being dangerous. Hoverflies wear the stripes of a wasp and have no sting at all. It fools birds. It also works on picnics.",
  'convergence': "Different animals with the same problem often arrive at the same answer. At least five separate groups of crustacean have evolved into something shaped like a crab. Nobody is sure why it keeps happening.",
  'living-fossil': "Some animals change so little that they look like their own ancestors. The coelacanth was known only as a fossil, 66 million years dead, until one turned up in a fishing boat's catch in 1938.",
  'speciation': "Keep two halves of a population apart for long enough and they can no longer breed together: one species has become two. It need not take an ocean. In North America a fly that lived on hawthorn moved into the new apple orchards, and the two sets have been drifting apart ever since.",
  'radiation': "After a disaster the survivors spread into every empty place, and each place shapes them differently. Mammals had been about for well over 100 million years when the dinosaurs died. Most were small enough to miss.",
  'extinction': "A species is gone when its last member dies, and it does not come back. More than 99% of all the species that ever lived on Earth have gone this way, most of them without leaving so much as a bone.",
  'mass-extinction': "In a mass extinction, being good at living stops helping, because the rules themselves have changed. Earth has had five. After the worst, it took about ten million years for life to grow as varied again.",
  'flightless': "Wings are expensive, and on an island with no hunters a bird that saves on them does better. The dodo was a pigeon that had stopped needing to leave.",
  'island-form': "On islands, big animals tend to shrink to fit the food, and small ones grow to fill the gaps. Sicily had elephants about a metre tall. It also had giant swans.",
  'rafting': "Animals cross oceans by accident, on floating trees. In 1995, after two hurricanes, at least 15 green iguanas came ashore on Anguilla aboard a mat of logs. There had been none there before.",
  'hibernation': "When the food runs out, some animals turn themselves down and wait. An Arctic ground squirrel lets its body fall to nearly 3 °C below freezing, and wakes every few weeks to warm up before it goes under again.",
  'swarm': "Millions that come out at once cannot all be eaten. Some American cicadas stay underground for exactly 13 or 17 years. Both are prime numbers, which may be how they avoid keeping time with anything that hunts them.",
  'invasion': "A species that arrives without its enemies can outrun everything the locals have. In 1859 a landowner in Australia let a couple of dozen rabbits go, for the shooting. Within 70 years there were billions.",
  'herds': "In a herd the odds of being the one that is eaten go down, and the number of eyes goes up. Zebra and wildebeest keep company on the same walk each year, partly because they eat different parts of the same grass.",
  'old-tree': "Trees do not wear out as animals do, so if nothing burns or fells them they simply continue. A bristlecone pine in California has been alive for more than 4,800 years. It was a seedling before the pyramids were built.",
  'panspermia': "Rocks thrown off one planet by an impact can land on another, and microbes might survive the ride. More than 300 pieces of Mars have been found on Earth. So far, all the passengers have been our own.",
  // ---- rock, air and sea
  'supercontinent': "Continents drift about as fast as fingernails grow, and now and then they all end up in the same place. The last time was Pangaea, 335 million years ago. The Atlantic is the crack it came apart along, and it is still widening.",
  'earthquake': "Rock bends, sticks, and then lets go. The shaking is the energy of centuries, delivered in under a minute. After San Francisco's in 1906, fences that had crossed the fault were left in two halves, metres apart.",
  'tsunami': "A tsunami is the whole depth of the ocean moving at once, pushed by a jolt of the sea floor. Out at sea it may be lower than your knee and as fast as an airliner. It only stands up when it reaches the shore.",
  'volcanic-winter': "Sulphur from a great eruption makes a haze that dims the sun over the whole world, wherever the volcano was. One in Indonesia in 1257 left its sulphur in the ice at both poles. It took until 2013 to find out which.",
  'impact-winter': "Soot and dust from an impact shut out the sunlight, and a dark sea stops feeding anyone within weeks. At the end of the age of dinosaurs many of the animals that came through seem to have lived on rot, seeds and leftovers.",
  'snowball': "Once ice comes far enough toward the equator it throws back so much sunlight that nothing can stop it. Earth froze almost completely at least twice, about 700 million years ago. It was volcanoes, leaking carbon dioxide for millions of years, that thawed it.",
  'ice-age': "Small wobbles in a planet's orbit and tilt decide whether the summers are warm enough to melt the winter's snow. Milutin Milankovitch worked it out with pen and paper, much of it as a prisoner of the First World War.",
  'ice-age-end': "Ice ages begin slowly and end in a hurry, because the melt uncovers dark ground that soaks up heat. About 14,500 years ago the sea rose some 4 metres in each century, for centuries.",
  'greenhouse': "When volcanoes put out carbon dioxide faster than rock can take it back, the world warms for millions of years. In one such age, palms grew in the Arctic and there was no ice anywhere worth mentioning.",
  'sea-fall': "When the sea falls, the water has usually not gone away: it is sitting on land as ice. New plains appear, harbours end up on hillsides, and rivers have further to go.",
  'sea-rise': "The sea rises for two reasons: ice on land melts into it, and water swells as it warms. Ice that is already floating makes almost no difference, as anyone with a full glass can check.",
  'atoll': "A coral ring marks where a volcano used to be: the island sinks, and the reef keeps growing toward the light. Darwin guessed it in the 1830s. In 1952 someone drilled an atoll and hit volcano, more than a kilometre down.",
  'reef': "Corals are small animals that build in limestone and rent out their skins to algae, which pay in sugar. Reefs cover well under 1% of the sea floor, and house about a quarter of the kinds of life in the sea.",
  'bleaching': "Water just 1 °C too warm for a few weeks makes corals throw out the algae that feed them. What you see then is the skeleton, through the animal. It is still alive, and starving.",
  'canyon': "A river carries sand, sand is an excellent saw, and there is no hurry. The Colorado has been cutting the Grand Canyon for about 5 million years. The rock at the bottom is about 1.8 billion years old.",
  'delta': "Where a river meets the sea it slows down, and drops everything it was carrying. The Greeks named the shape after their letter Δ. Hundreds of millions of people live on one, because the soil is superb, and none of it is far above the sea.",
  'cave': "Rain picks up a little carbon dioxide and becomes a very weak acid, and limestone dissolves in it, a hair's breadth at a time. Mammoth Cave in Kentucky has over 680 km of passages. Cavers add more to the map every year.",
  'coal-field': "Coal is forest that sank into a swamp before it could rot. Most of Earth's is about 300 million years old, so a coal fire is sunlight from before the dinosaurs, let out all at once.",
  'oil-field': "Oil is mostly plankton, buried in mud and cooked slowly. There are no dinosaurs in it.",
  'permafrost': "Frozen ground is full of dead plants that never got round to rotting. Earth's holds about twice as much carbon as the air does. Thaw it, and the rotting starts again.",
  'dust': "Dust blown out to sea carries iron, and plankton in the open ocean are starved of iron. Every year the Sahara also sends dust to the Amazon, across an ocean, to replace the phosphorus the rain washes out.",
  'hurricane': "A hurricane is a heat engine that runs on warm water: it needs a sea of about 26.5 °C, and dies over land. The eye is calm. People have gone out to look at the damage in it, and met the other half.",
  'wildfire': "Fire needs fuel, heat and air with at least 16% oxygen, so a young planet cannot burn. The oldest charcoal on Earth is over 420 million years old, from plants about as high as your ankle.",
  'pole-flip': "The churning iron that makes a magnetic field can tangle and settle the other way up. Nobody feels a thing. Anything that steers by compass, and many birds and turtles do, has to learn again.",
  'tides-rise': "Tides are gravity with a timetable: the nearer the moon, the higher the water. In Canada's Bay of Fundy the sea goes up and down by as much as 16 metres, twice a day.",
  'strata-read': "Layers of rock are in order, oldest at the bottom, unless someone has been folding them. One thin layer, found all over the Earth, is full of iridium, which is rare here and common in asteroids. Below it there are dinosaurs. Above it there are none.",
  // ---- the sky
  'sun-brightens': "A star like the Sun gets about 10% brighter every billion years as its core shrinks and heats. In about another billion, Earth's oceans will start to go.",
  'red-giant': "When a star runs out of hydrogen in its core it swells to hundreds of times its size, and eats its nearest planets. The Sun will do it in about 5 billion years. Mercury and Venus are certain to go. Earth is a maybe.",
  'supernova': "A star exploding nearby can strip the ozone from a planet and salt it with fresh metal. On the bed of the Pacific there is a layer of iron-60, a kind made in exploding stars. It fell there about 2.6 million years ago.",
  'gamma-burst': "Some dying stars fire two thin beams of gamma rays, and for a few seconds outshine everything else in the universe. The side of a planet that faces one loses its ozone. The other side sees an odd glow on the horizon.",
  'flare': "Magnetic fields on a star twist until they snap, and the energy leaves as light and charged particles. The light takes minutes. The particles take a day or so, which is all the warning there is.",
  'meteor-shower': "A meteor shower is a planet driving through the crumbs left by a comet. Most shooting stars are no bigger than a grain of sand, arriving at tens of kilometres a second.",
  'eclipse': "A total eclipse needs a moon that looks exactly as big as its star. Ours does because the Sun is about 400 times wider than the Moon and about 400 times further off. It is a coincidence, and it is wearing off: the Moon is leaving.",
  'comet': "Comets come from the cold edge of the system, where the leftovers are kept. They are as old as the planets and have barely been warm since, which is why people send machines to poke them.",
  'impact': "A falling rock brings so much speed with it that it explodes when it stops, and digs a hole ten or twenty times its own width. The one that ended the age of dinosaurs was about 10 km across. When its front touched the ground, its back was still as high as an airliner flies.",
  'second-moon': "A planet can catch a passing body only if something slows it at the right moment, such as another moon or a brush with the air. Neptune's moon Triton goes round backwards. Moons that formed at home do not do that.",
  'rogue-planet': "Young planets jostle, and the losers are thrown out to drift between the stars with no sun at all. By some estimates there are more of them in our galaxy than there are stars.",
  'ring-formed': "Come too close to a planet and the near side of a moon is pulled so much harder than the far side that the moon comes apart. Saturn's rings are 280,000 km across, and mostly about 10 metres thick.",
  'neighbour-life': "Another world can have life that started by itself, or that arrived on a rock from next door. Telling which would be the biggest discovery there is. On Earth, every living thing yet examined turns out to be family.",
  // ---- a thinking people
  'first-fire': "Cooking is digestion done outside the body: it gets more energy out of the same food, and takes less gut to do it. People were using fire at least a million years ago. Burnt dinner must be exactly as old.",
  'first-village': "People settle when one place feeds them all year round, and after that they start to own things. In the Levant they built stone houses some 14,000 years ago, a few thousand years before they farmed.",
  'first-farm': "A field feeds far more people than the same land hunted over, so farmers soon outnumber everybody else. Each of them ate worse. Early farmers were shorter than the hunters they replaced, and had dreadful teeth.",
  'first-tame': "The animals that could stand being near people had more to eat, so each generation was a little less afraid. Wolves started it, at least 15,000 years ago. Cats arrived later, and have never signed anything.",
  'first-city': "A city can exist only when farmers grow more than they eat, because nobody in it is growing anything. Among the first things ever written down, in Uruk about 5,000 years ago, is who was owed how much beer.",
  'script': "Writing lets someone who is not there tell you something, even after they are dead. It was invented from nothing at least three times on Earth, in Mesopotamia, China and Central America. In Mesopotamia the first thing anyone did with it was accounts.",
  'painting': "A picture is a thought that outlives the thinker. The oldest cave art yet dated is a stencilled hand in Indonesia, at least 67,800 years old. Someone had reshaped the fingertips to look like claws.",
  'music': "Every people on Earth has music, and nobody has fully explained what it is for. The oldest known instruments are flutes of bird bone and ivory, from caves in Germany, about 40,000 years old.",
  'calendar': "A year is not a whole number of days, so every calendar slowly slides off the seasons and has to be mended. In 1582 the mend was to skip ten days. People in Rome went to bed on 4 October and got up on the 15th.",
  'trade': "Trade moves more than goods: ideas, inventions, seeds and sickness travel free. Blue stone from mines in Afghanistan was being worn in Egypt more than 5,000 years ago.",
  'bubble': "A price can rise simply because people expect it to, until one day they do not. In 1637 a single tulip bulb in Holland could cost more than a craftsman earned in years. Then, one week in February, nobody came to the sale.",
  'knowledge-lost': "Knowing how to do a thing lives in the people who do it, and it can die with them. The Antikythera mechanism, a Greek machine of bronze gears for tracking the sky, had no equal for over a thousand years after it sank.",
  'plague': "A disease needs a steady supply of people who have not had it, and towns and trade routes deliver them. The Black Death reached Europe in 1347. By 1351 at least a third of the people there were dead.",
  'electrification': "A wire can carry power for hundreds of kilometres, so work no longer has to be done beside the river or the fire that drives it. In 1882 Edison's first power station in New York lit 85 customers.",
  'radio': "Radio is light of a colour no eye can see, and it does not stop at the edge of the air. Earth's first broadcasts have now passed thousands of stars. By then they are far fainter than the hiss of the sky, so do not wait up for a reply.",
  'space-age': "An orbit is a fall that keeps missing the ground: go sideways fast enough, about 7.8 km a second, and the planet curves away beneath you. Sputnik, in 1957, weighed 84 kg. All it did was beep, and the whole world listened.",
  'moon-base': "A moon with no air has no weather, no sound and no shelter, and on ours every night lasts two weeks. The footprints of 1969 are still there. With no wind, they may last a million years.",
  'space-elevator': "Hang a cable from far enough up and its top end is flung outward as hard as its bottom is pulled in, so it stays taut. Konstantin Tsiolkovsky had the idea in 1895, looking at the Eiffel Tower. Nothing we can make in bulk is strong enough.",
  'debris-cascade': "In orbit a loose bolt hits harder than a cannonball, and every collision makes more loose bolts. In 2009 two satellites met over Siberia at nearly 12 km a second. Pieces of both are still up there.",
  'acid-rain': "Sulphur from burning coal turns to acid in the clouds and comes down on somebody else's lake. This one has good news in it: sulphur from power stations in the United States has fallen by over 90% since 1990, because people made it.",
  'warming': "Burning coal, oil and gas puts back in two centuries the carbon that took millions of years to bury, and it holds in heat. Earth has warmed by more than 1.2 °C since the late 1800s. It has not been this quick for a very long time.",
  'geoengineering': "You can cool a planet by dimming its sunlight, but you have to keep doing it. Stop, and all the warming you were hiding arrives within a few years.",
  'de-extinction': "To bring back a species you need its whole instruction book, and DNA falls apart. The Pyrenean ibex died out in 2000. In 2003 a clone was born, and lived for a few minutes, so the species has died out twice.",
  'nuclear-war': "Burning cities would put soot so high that rain could not wash it out, and the dark and cold would end harvests across the world. Most of those who died would be a long way from any bomb, and would die of hunger. It has never happened.",
  'last-border': "Countries can join by treaty as well as by force. France and Germany fought three wars in 70 years. Then in 1951 they agreed to share their coal and steel, so that neither could arm in secret, and went on from there.",
  'departure': "The distance between stars is the hard part. Voyager 1 left Earth in 1977 and covers 17 km every second. The nearest star is more than 70,000 years away at that speed.",
  // ---- a warmer world
  'climate-heat': "Shift the average temperature a little and the rare, deadly days at the hot end become common. The heat that came once in 50 years on Earth now comes about five times as often.",
  'climate-drought': "Warm air is thirstier, and takes more water out of soil and leaves. So the ground can dry out even in a year when the rain was much as usual.",
  'climate-flood': "Air holds about 7% more water for every degree it warms, so when it does rain, there is more of it to fall.",
  'climate-surge': "A storm pushes the sea ahead of it, and a higher sea gives it a running start. A few more centimetres can be the difference between the top of the wall and the street behind it.",
  'climate-fire': "Fire weather is heat, wind and dry leaves, and warming supplies two of the three. The season starts earlier, ends later, and keeps the crews from helping each other.",
  'climate-famine': "One failed harvest can be made good from somewhere else. The danger is several failing in the same year, which a warmer world makes more likely.",
};

export function eventScience(type: string, key?: string | number): string | undefined {
  return (typeof key === 'string' ? EVENT_SCIENCE[key] : undefined) ?? EVENT_SCIENCE[type];
}

/** Great events that the world does by itself and that a visitor can do too: the same science, so the same question can
 *  be asked about them. By event type, the experiment. */
export const NATURAL: Record<string, string> = {
  'impact': 'meteor', 'volcanic-winter': 'volcano', 'ice-age': 'iceage', 'greenhouse': 'heat',
  'supernova': 'burst', 'gamma-burst': 'burst', 'second-moon': 'moon', 'rogue-planet': 'rogue',
};

/** The same steps on Earth, in the order Earth took them, with how many years ago. */
const EARTH_STEPS: [key: string, name: string, ago: number, said: string][] = [
  ['first-life', 'Life', 3.5e9, '3.5 billion'],
  ['oxygen', 'Air with oxygen in it', 2.4e9, '2.4 billion'],
  ['first-animal', 'Animals', 6e8, '600 million'],
  ['first-eye', 'Eyes', 5.2e8, '520 million'],
  ['first-land-plant', 'Plants on land', 4.7e8, '470 million'],
  ['first-forest', 'Forests', 3.85e8, '385 million'],
  ['first-steps', 'Four legs on land', 3.75e8, '375 million'],
  ['first-flight', 'Flight', 3.25e8, '325 million'],
  ['first-fire', 'Fire, kept', 1e6, '1 million'],
  ['first-farm', 'Farms', 11_500, '11,500'],
  ['first-city', 'Cities', 5500, '5,500'],
  ['space-age', 'Machines in orbit', 70, '70'],
];

export interface Step { key: string; name: string; earth: string; year: number }

/** This world's steps beside Earth's, and the first pair it took the other way round. */
export function besideEarth(events: readonly ({ type: string; simYear: number; data?: Record<string, unknown> } | undefined)[]): { steps: Step[]; swapped: [first: Step, then: Step] | null } {
  const at = new Map<string, number>();
  for (const e of events) {
    if (!e) continue;
    const key = typeof e.data?.key === 'string' ? e.data.key : e.type;
    if (!at.has(key)) at.set(key, e.simYear);
  }
  const steps = EARTH_STEPS.map(([key, name, , earth]) => ({ key, name, earth, year: at.get(key) ?? -1 }));
  for (let i = 0; i < steps.length; i++) for (let j = i + 1; j < steps.length; j++) {
    const a = steps[i]!, b = steps[j]!;
    if (b.year >= 0 && a.year > b.year) return { steps, swapped: [b, a] };
  }
  return { steps, swapped: null };
}

/** When the same thing happened on Earth: one line for where this world has got to, so every stage is set beside the
 *  one real history we know. */
export function earthNow(stage: string, settlements: number, era: number, industry = false, ending = ''): string {
  if (settlements > 0) {
    if (era >= FAR_ERA) return 'nothing yet: no people on Earth has gone this far. This is one possible future, not a forecast.';
    if (ending === 'dark-age' || (industry && era < 6)) return 'nothing quite like it: Earth has never lost an industrial civilisation. The nearest are the Bronze Age collapse, around 1177 BCE, and the fall of the Western Roman Empire in 476 CE.';
    return [
      'the Old Stone Age, before about 12,000 years ago. Everyone alive was camping.',
      'the first farms and villages, about 10,000 years ago, and the first bad backs.',
      'pottery kilns and the first metals, about 7,000 years ago.',
      'walled cities and the first writing, about 5,000 years ago. Most of it was receipts.',
      'ships, sea trade and empires, from about 3,000 years ago.',
      'the printing press, from the 1450s. Knowledge got cheap, and nothing was the same.',
      'steam engines and factories, from the 1770s.',
      'the telegraph, electricity and radio, from the 1840s. For the first time news outran horses.',
      'the space age. Sputnik 1 went up in October 1957 and beeped for three weeks.',
      'nothing yet. You are ahead of us.',
    ][Math.max(0, Math.min(9, era))]!;
  }
  switch (stage) {
    case 'barren': return 'more than 3.5 billion years ago. The oceans were in. Nobody was.';
    case 'microbes': return '3.5 to 2.4 billion years ago: a billion years of nothing but microbes.';
    case 'algae': return 'about 2.4 billion years ago, when microbes filled the air with oxygen and poisoned half the neighbourhood.';
    default: return 'the last 540 million years, when animals filled the seas and then came up to see about the land.';
  }
}

/** Every idea the notebook can hold: the science of each great event, and of each experiment. */
export function allIdeas(): number { return Object.keys(EVENT_SCIENCE).length + Object.keys(SCIENCE).length; }
