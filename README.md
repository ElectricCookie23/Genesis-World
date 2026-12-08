<div align="center">

# Exo Planet Simulator

**A living planet in your browser.** Geology, climate, evolution and civilization unfold on their own, from a molten world to the far future, and every event can be traced back to what caused it.

[**Open the live site**](https://electriccookie23.github.io/Genesis-World/) · [Controls](#controls) · [Run it locally](#run-it-locally) · [Before and after](#before-and-after) · [How the world works](#how-the-world-works) · [How the pictures were made](#how-the-pictures-were-made) · [Documentation](#documentation)

[![CI and deploy](https://github.com/ElectricCookie23/Genesis-World/actions/workflows/ci.yml/badge.svg)](https://github.com/ElectricCookie23/Genesis-World/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-WebGPU%20%2B%20WebGL2-000000?logo=threedotjs&logoColor=white)
![Runs in the browser](https://img.shields.io/badge/runs%20in-the%20browser-4c8bf5)

![An Exo Planet Simulator world seen from orbit](docs/images/now-orbit.jpg)

</div>

## What it is

Exo Planet Simulator simulates one small, alien planet from its formation onward, in the browser, with no server. Plates drift and build mountains, winds and currents set the climate, rivers cut valleys, and life starts in the sea. Species are populations with real genomes: they eat, are eaten, migrate, mutate and go extinct, and no fitness score decides any of it. In some worlds one lineage grows clever and founds camps, then towns, countries, languages, wars, trade and science, and perhaps a space age and a far future of rings, made moons and fleets.

Nothing is scripted. Every species, extinction, war and invention comes out of the simulation and records its causes, so you can click any line of the chronicle, ask *why did this happen?*, and follow the chain back to its root.

It is meant to teach. Figures along the top (temperature, oxygen, ice, species, animals) open a card that says what each one measures, which way it is going and how Earth compares. Terms are explained where they appear, experiments ask you to predict before you act, and a field notebook keeps what you have found.

A seed gives the same planet every time, and every planet is different: its own star, sky, seas and plant colours, never Earth's. There are no gods or religion in the game, and nothing human-looking: the peoples are the planet's own species.

### Three ways to play

<p align="center"><img src="docs/images/ui-title.jpg" alt="The title screen: the world's readout, its colour key and the three modes" width="860"></p>

- **Game mode.** A mission in nine chapters, from the first spark of life to a people that leaves for the stars. Each chapter has three fieldwork tasks (read a figure, trace a cause, make a prediction), each with a *Show me* pointer and a reason it matters. Fast time stays locked until they are done, so a chapter cannot be won by the clock alone. Insight earned from correct predictions buys nudges in a crisis.
- **Experiment mode.** Change one thing and see what follows: a meteor, a comet, breaking up the moon, a rogue planet, a stellar flare, a tilted axis, new mountains, an ice age, a new species of your own design. Each experiment asks what you expect first, and a card then shows how the world is answering.
- **Hands-off mode.** Nothing is touched. Time runs, the camera goes to whatever happens, and great events come in down the side. A mass extinction stops the clock and shows what was lost.

## Before and after

The project began on 2026-11-19 as a low-poly globe in a software renderer. These are the same kinds of view then and now.

<table>
  <tr><th width="50%">Before (2026-11-19)</th><th width="50%">Now</th></tr>
  <tr>
    <td><img src="docs/screenshots/before/1-space-day.jpg" alt="The first planet: flat-shaded, blocky clouds"></td>
    <td><img src="docs/images/now-orbit.jpg" alt="The planet now: atmosphere, cloud, ice caps and moons"></td>
  </tr>
  <tr><td colspan="2" align="center"><sub>From orbit. Flat colours and sprite clouds became ray-marched atmosphere, cloud and the seed's own colours of sea and land.</sub></td></tr>
  <tr>
    <td><img src="docs/screenshots/before/5-coast-mid.jpg" alt="An early coast: flat sea, dotted plants"></td>
    <td><img src="docs/images/now-coast.jpg" alt="A coast now: eroded land, roads and towns, cloud and an FFT ocean"></td>
  </tr>
  <tr><td colspan="2" align="center"><sub>A coast. Dots for plants and a flat sea became eroded terrain, roads between towns, cloud and a wave-spectrum ocean.</sub></td></tr>
  <tr>
    <td><img src="docs/screenshots/before/6-forest-ground.jpg" alt="Early ground view: identical cone trees"></td>
    <td><img src="docs/images/now-town.jpg" alt="Close to the ground now: a town's streets, houses and lights"></td>
  </tr>
  <tr><td colspan="2" align="center"><sub>Close to the ground. Rows of identical cones became towns laid out on street plans, with traffic, lamps and lit windows, among plants grown from their species' genes.</sub></td></tr>
  <tr>
    <td><img src="docs/images/welcome.jpg" alt="The first welcome card"></td>
    <td><img src="docs/images/ui-experiments.jpg" alt="The interface now: figures, the Lab's experiment tiles, the line of time"></td>
  </tr>
  <tr><td colspan="2" align="center"><sub>The interface. A welcome card became a survey-instrument layout: the world's figures along the top, panels on the right, the line of time along the bottom.</sub></td></tr>
</table>

The full set of eight fixed views from the first renderer is in [`docs/screenshots/before`](docs/screenshots/before), and the record of every check on real hardware since is in [`docs/screenshots/gpu`](docs/screenshots/gpu).

## Highlights

**The planet**
- Drifting continents, erosion, volcanoes, ice ages, rising and falling seas, moons with tides and eclipses, auroras, and a star system with neighbouring worlds.
- A full climate model: temperature, moisture, wind, biomes, storms, cyclones, snow and sea ice.

**Life**
- Plants and animals evolve from genomes; their bodies and plant forms are built from their genes.
- Herds migrate, hunters chase, species fill empty niches, and mass extinctions clear the way for new ones.
- A tree of life with every named species, a field guide, and a memorial for those that are gone.

**Peoples and history**
- Ten ages from the Age of Camps to the Age Beyond, then five far ages (Rings, Made Moons, Fleets, War Moons, Many Worlds), each with its own buildings and city size.
- Countries rise and fall with rulers, dynasties, calendars, festivals and music of their own.
- Generated languages and scripts, place names that drift over centuries, paintings of real events, and stories told about real fossils.
- Trade and markets, wars fought battle by battle, diplomacy, revolutions, colonies, plagues and world wars.

**Ways to explore**
- **Ages:** begin in any age of a ready-made world in a few seconds, or send your own world ahead.
- **Record:** an encyclopedia of everything that has existed, an atlas through time, what-if runs, and a documentary cut from your planet's own events.
- **Ground:** follow a citizen's day, watch one place through the ages, see the world through an animal's senses, and walk among the plants, animals and streets.
- **Keepsakes:** photo modes, video and GIF capture, a printable illustrated history, save slots and rewind points.

## How the world works

The simulation and the renderer are separate programs. The simulation runs in a Web Worker, contains no drawing code, and is fully deterministic: every random number comes from one seeded generator (mulberry32) split into named streams, so a seed always gives the same planet and the same history, and a save restores it exactly. The page only asks the worker for what it needs (an article, a battle, a country's records) and never changes the world itself.

```
 seed ──► Worker: simulation (deterministic)                Page: renderer + interface
          ┌──────────────────────────────────┐   per-cell   ┌──────────────────────────────┐
          │ geology ► climate ► plants ►      │   arrays     │ cube-map bake ► terrain,      │
          │ animals ► peoples ► history       │ ───────────► │ ocean, clouds, atmosphere,    │
          │        │                          │              │ plants, animals, towns        │
          │        ▼                          │   events,    │                               │
          │ event log + cause graph           │ ───────────► │ chronicle, cards, graphs      │
          └──────────────────────────────────┘   answers    └──────────────────────────────┘
```

**The planet.** The surface is a geodesic icosphere of 39,692 cells. Each cell holds elevation, crust type, temperature, moisture, wind, snow, biome, vegetation and more. Tectonic plates really drift: each plate's crust is carried round its own rotation pole, so the plate outlines move. Where two plates meet, lighter continental crust rides up and mountains grow; where a plate leaves, new sea floor forms at a ridge. Erosion and drainage carve valleys and fill basins, and sea level rises and falls with ice.

**Climate.** Temperature follows the star's light, latitude, height, the season and the air's greenhouse gases. Moisture comes off the sea and falls where winds meet high ground, so rain shadows and deserts form by themselves. Biomes come from temperature and rain. Long cycles bring ice ages and thaws. Oxygen rises only once life makes it.

**Plants.** Plant species have genomes and compete for light and water in every region. Forests, grasslands and deserts are not painted on: they are where each kind of plant wins. Each species' growth form (broadleaf, conifer, umbrella, palm, bottle trunk, fan, giant cap, column, shrub, fern, grass, flower) and pigment come from its genes and the star's light.

**Animals.** An animal species is a set of cohorts: groups of one species in one region sharing a genome of 50 genes. The genes run from size, limbs, neck, tail, armour and senses through diet, warm blood, toxins and lifespan to sociality, migration and intelligence. Cohorts eat, are eaten, starve, freeze, breed, wander and mutate. Selection is simply whatever happens to them. When two groups drift far enough apart in their genes, they are counted as two species, and the tree of life grows a branch.

**Peoples.** A lineage that stays clever long enough begins to keep what it learns, and its bands make camps. Prehistory runs on the planet's clock. Once a camp plants fields, history switches to a yearly clock: nations are founded, rulers are born, reign and die, knowledge grows, and towns are founded and abandoned. Each nation is in its own age, so one can be building engines while another still keeps to its fields. Ordinary people are never simulated one by one; only those history remembers are stored.

**History.** Languages are sound systems with a history of sound changes, so daughter languages keep related words and place names drift over centuries. Trade follows prices: a country sells what its land gives and what it knows how to make, to whoever pays most. Wars are campaigns: an army is raised, marches along roads, eats what it carries, and meets defenders in the field or at the walls, decided by numbers, knowledge, supply, morale, ground and leaders before luck. Towns are planned from the place and their past (roads to neighbours, streets, plots, quarters, walls), never stored, so the same town is always drawn the same way.

**Causes.** Every significant event is written to an event log with links to what caused it: a drought to the shifted rain belt, a famine to the drought, a war to the famine. The chronicle's *why did this happen?* walks those links back.

**Consequences.** Changes made in experiments feed the same systems. A meteor heats the air and darkens the sky with dust; cold kills plants, then the animals that ate them. Breaking up a moon changes the tides and rains debris on the world.

## How it is drawn

The renderer is Three.js with WebGPU, falling back automatically to WebGL2. Shaders are written once in Three.js TSL (node materials), so the same code runs on both backends.

- **From cells to pixels.** Each update, the simulation's per-cell arrays are baked into cube-map textures. A one-time table maps every texel to the three icosphere cells under it, with barycentric weights, so a re-bake is a weighted sum that takes a few milliseconds. Every layer then reads the planet from these textures.
- **Terrain.** A chunked cube-sphere with quadtree level of detail: one grid patch is instanced for every visible leaf, projected onto the sphere in the vertex shader, and split as the camera approaches, with skirts hiding the cracks between levels. Fine detail comes from GPU hydraulic erosion (a pipe-model shallow-water simulation in ping-pong float targets) applied with triplanar mapping. Materials blend by slope, height, moisture and temperature.
- **Ocean.** A Tessendorf FFT wave spectrum, animated in time and inverse-transformed on the GPU with butterfly passes. Wave strength follows the simulation's wind; colour follows depth, plankton and ice.
- **Sky.** Rayleigh and Mie single scattering, ray-marched, for the atmosphere. Volumetric clouds are ray-marched through a layer of air: where they are comes from the simulation (cover, storms, cyclones), their shape from tileable 3D noise. They take the star's colour at dusk, glow with lightning, and cast shadows.
- **Living things.** Plants are real branching geometry with leaf cards, built once per growth form, with wind weights baked into each vertex. Animal bodies are lofted from their genomes: one continuous skin along a spine from tail to snout, with jointed legs, wings, fins, horns, eyes, plates and fur shells. Plants, animals and buildings are instanced and placed on the ground in the vertex shader.
- **A world's look.** The seed picks the star (red dwarf to blue-white), the air's make-up, the minerals that colour seas and rock, and the pigments plants use. Nothing is Earth's colours.
- **Finishing.** Ground-truth ambient occlusion (GTAO), temporal anti-aliasing, depth of field, auto exposure, restrained bloom, AgX tone mapping and a colour grade for each age.
- **Sound.** Generative ambient music in Tone.js that shifts with the state of the planet. Each species' call is worked out from its genes.

The interface is a light Preact overlay with CSS modules. Its style guide is [`docs/STYLE_GUIDE.md`](docs/STYLE_GUIDE.md): a deep-space survey instrument, where the stage's colour marks only what is chosen or what needs the player now.

## How the pictures were made

### Screenshots

Every screenshot in this repository is a capture of the running game. None is painted over or generated.

- **Real GPU captures** (`docs/screenshots/gpu/`) were taken on an Apple M3 Pro MacBook in Chrome, on WebGPU at the High preset. A Claude Code session on that Mac drives the page with scripted camera positions and a fixed seed (`amber-reef-101` unless noted), so the same view can be retaken after every change and compared. The same runs record frame times ([`docs/PERFORMANCE.md`](docs/PERFORMANCE.md)).
- **Software-renderer captures** (`docs/screenshots/before`, `after`, `expansion`, the gallery and every picture of the game as it is now in this README) come from headless Chromium driven by Playwright in the cloud, with WebGL2 running on SwiftShader (`--use-gl=swiftshader`). They are slower and plainer than a GPU, but exactly repeatable. Address options such as `&webgl&noadapt&dsize=96` fix the quality settings, and the page exposes its state to the script so a capture can wait for the world to reach a given year. The scripts are in [`scripts/checks`](scripts/checks).
- **Before and after** pairs were taken with the same scripts at the start of the project and after each graphics pass. The eight fixed views (space by day and night, the terminator, the night map, a coast, forest ground, ground at night, under water) are in [`docs/screenshots/before`](docs/screenshots/before) and [`after`](docs/screenshots/after).

### Concept art: Midjourney and Higgsfield

The game draws everything in code, so it needed a clear target for what "sculpted" and "grounded" should look like. The owner used two tools to set that target. **Higgsfield** was for the moodboard and style frames: the overall mood, palette and feel of exploring an alien world. **Midjourney** was for all the concept art of the things in it: the animals, settlements, plants and the world itself. The Midjourney batch kept here is sixteen images made on 2026-11-21 from prompts written by the Mac GPU session. They asked for "smooth stylised 3D game models" of animals, settlements, plants and the planet from orbit, and the owner kept one image per prompt. They are in [`docs/concepts`](docs/concepts), reduced to 1,400 px, with a [contact sheet](docs/concepts/contact-sheet.jpg).

<p align="center"><img src="docs/concepts/contact-sheet.jpg" alt="Contact sheet of the sixteen Midjourney concept images" width="860"></p>

**They are direction, not assets.** No concept image, and no part of one, is in the game. They are more detailed and more Earth-like than the game is meant to be (the grazer is close to a deer, the market town to medieval Europe). So they were read for **shape, proportion and layout only**, and each lesson was written down as a rule the generators could follow ([`docs/VISUAL_TARGETS.md`](docs/VISUAL_TARGETS.md), [`docs/CREATURE_SCULPTING.md`](docs/CREATURE_SCULPTING.md)):

| Concept | What was taken from it | Where it went in the code |
|---|---|---|
| Grazer, runner (01, 02) | A deep chest and tucked waist; a thigh several times thicker than the shin; a tail as long as the body to balance a runner | Proportions in `src/render/gfx/creaturemesh.ts`, scaled by each animal's own genes |
| Twelve heads, nine feet (03, 07) | Each skull different (muzzles, beaks, crests), eyes set under a brow; a foot for the life an animal leads | Heads grow out of the neck with a closed snout and jaw line; four kinds of foot (pillar, hoof, paw, clawed) picked from size and diet |
| Armoured, glider, swimmer (04–06) | Overlapping plates that follow the back; a membrane stretched between limbs; rayed fins and a row of glowing spots | A carapace of overlapping scutes; swept wings; rayed fins with flank lights for sea animals that glow |
| Camp, village, market town (08–10) | Huts in a ring on bare, trodden earth; crop rows by the houses; density and one tall landmark make a town read from far away | Trodden ground round towns in `terrain.ts`; streets that go from earth to paving; town plans with quarters and a landmark in `cityplan.ts` |
| Town at night (13) | Night as many small warm windows, the ground itself dark | Night lights as points from windows and lamps, not lit patches of ground |
| Plant forms, forest (14, 15) | Real volume in crowns, flared roots, a layered canopy, light through leaves | Branching plant meshes with leaf cards and baked occlusion in `plantmesh.ts` |
| Planet from orbit (16) | Cloud with depth and shadow, a thin bright limb | The target for the orbit view's exposure and cloud shading |

Then the game's own rules took over. Every animal is still built from its genes, so no two species look alike. Every culture is invented. And, at the owner's direction, nothing human-looking is shown: the thinking species may live like people, but they are never drawn as people.

<table>
  <tr><th width="50%">Concept (Midjourney)</th><th width="50%">In the game</th></tr>
  <tr><td><img src="docs/concepts/10-market-town-a.jpg" alt="Concept: a market town on a headland"></td><td><img src="docs/images/now-harbour.jpg" alt="A harbour city in the game"></td></tr>
  <tr><td><img src="docs/concepts/13-town-night-a.jpg" alt="Concept: a town at night"></td><td><img src="docs/images/now-city-night.jpg" alt="A city at night in the game"></td></tr>
  <tr><td><img src="docs/concepts/16-planet-orbit-a.jpg" alt="Concept: the planet from orbit"></td><td><img src="docs/images/now-orbit-nations.jpg" alt="The planet from orbit in the game, with its countries named"></td></tr>
</table>

### Models and sounds

Apart from a small set of public-domain (CC0) models and sound loops from Kenney and Poly Pizza (listed in [CREDITS.md](CREDITS.md)), everything you see and hear is generated in code at run time: terrain, sea, sky, plants, animals, towns, music and animal calls.

## Gallery

Taken from the current build (the ready-made world `amber-reef-101`, in the Age of Engines and the Age of Orbit) in the software renderer used for testing. On a real GPU the same views are sharper and brighter.

<table>
  <tr>
    <td width="50%" align="center"><img src="docs/images/now-orbit-nations.jpg" alt="The planet from orbit with its countries named"><br><sub>The planet from orbit, its countries named in their own languages</sub></td>
    <td width="50%" align="center"><img src="docs/images/now-city-night.jpg" alt="A city at night"><br><sub>A city at dusk in the Age of Orbit: towers, domes and lit streets</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/images/now-harbour.jpg" alt="A harbour city with a bridge and ships"><br><sub>A harbour city on a hillside, with a bridge, docks and ships</sub></td>
    <td width="50%" align="center"><img src="docs/images/now-town.jpg" alt="A town's streets with traffic and lamps"><br><sub>Streets laid out from the place and its past, with traffic and lamps</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/images/now-island.jpg" alt="An island country from above"><br><sub>An island country from above, its shipping lanes out to sea</sub></td>
    <td width="50%" align="center"><img src="docs/images/now-towers.jpg" alt="Towers on the waterfront"><br><sub>Towers on the waterfront, close up</sub></td>
  </tr>
</table>

## Controls

| Input | Action |
|---|---|
| Drag | Orbit the planet |
| Scroll, pinch, or `+` and `-` | Zoom, from deep space down to the ground |
| Right-drag or two-finger drag | Turn and tilt near the surface |
| Arrow keys | Turn the planet |
| Click a creature | Select it; double-click or `F` to follow it |
| `V` | First-person view from the creature you are following |
| `Space` | Pause or play |
| `1` to `7` | Speed: pause, 1x, 10x, History, 100x, 1000x, Epoch |
| `C` / `T` / `M` | Chronicle / tree of life / flat map |
| `A` / `B` | Record / Ground |
| `G` / `J` / `S` | Experiments / goals / the star system |
| `O` | Cycle the overlays (temperature, rain, life, people, nations and more) |
| `X` | Cross-section of the ground under the view |
| `N` | The microbe layer |
| `U` | Allow the camera to dive under the sea |
| `P` / `H` | Postcard mode / hide the interface |
| `W` `A` `S` `D` | Walk, while walking (Ground panel) |
| Mouse | Look around, while walking; `Esc` frees the mouse, a click on the picture takes it again |
| `R` `F` | Rise and sink, while walking |
| `Esc` | Close panels, stop following or walking |
| `?` | The full list in the game |

The panels are down the right side: **Mission** (Game mode), **Lab** (the experiments), **Ages**, **Go to** (the greatest city, a herd, the latest great event, somewhere wild, space), **Ground**, **Notebook**, **Chronicle**, **Graphs**, **Tree**, and **More** (map, peoples, field guide, the Record, the star system, settings). The speeds and the line of time are along the bottom.

A first visit opens on the title screen with the three modes, then a short guided tour.

<p align="center"><img src="docs/images/ui-chronicle.jpg" alt="The chronicle open beside the planet" width="860"></p>

## Run it locally

Requires [Node.js](https://nodejs.org/) 22 or newer.

```bash
npm install
npm run dev
```

Then open the address Vite prints. Other commands:

| Command | What it does |
|---|---|
| `npm test` | Runs the headless test suite, including several whole histories (a few minutes) |
| `npm run typecheck` | Checks the TypeScript |
| `npm run build` | Builds the static site into `dist/` |

The ready-made worlds that the Ages panel opens are not kept in the repository. The published site makes them on every deploy; to make them locally (about five minutes):

```bash
npx vite-node scripts/makeworlds.ts amber-reef-101 public/worlds
```

### Address options

| Option | Effect |
|---|---|
| `?seed=amber-reef-101` | Choose the world |
| `&age=engines` | Open in an age of the ready-made world: `life`, `seas`, `animals`, `giants`, `land`, `fires`, `fields`, `kilns`, `walls`, `sails`, `presses`, `engines`, `signals`, `orbit`, `beyond`, `rings`, `made-moons`, `fleets`, `war-moons` or `many-worlds` |
| `&skip` | Skip the opening sequence |
| `&fresh` | Ignore this seed's autosave and start again |
| `&slot=3` | Load a named save slot |
| `&webgl` | Force WebGL2 instead of WebGPU |
| `&neighbor=<seed>` | Link a second world that can be discovered across space |
| `&noassets` | Draw everything from generated shapes only, without the downloaded models and sounds |

### Browsers and devices

Exo Planet Simulator is developed and checked in Chrome on desktop, on both WebGPU and WebGL2. Other browsers may work but have not been tested. Phone and tablet layouts exist and use the Low quality preset, but they have only been tried on emulated screens so far. Quality presets (Low, Medium, High, Ultra) are in Settings; High is meant for a good laptop.

## Code layout

```
src/
  sim/       the simulation: planet, climate, life, history (runs in a Web Worker, no rendering code)
  render/    Three.js renderer: terrain, ocean, clouds, atmosphere, plants, animals, towns, sky
  ui/        Preact interface: panels, chronicle, tree of life, maps, the Ages chooser
  game/      page-level features: goals, film-making, ready-made worlds
  audio/     generative music and ambient sound (Tone.js)
  shared/    the messages between the simulation and the page
tests/       headless tests run in Node with Vitest
scripts/     command-line tools: history printers, scans, page checks (scripts/checks)
public/      static assets: CC0 models and sound loops, with their manifest
docs/        design briefs, reviews, decisions, screenshots
```

- **Testing.** Unit tests, plus several whole planets run headless from formation through history, checking stability, determinism, saves and the cause graph. Continuous integration type-checks, tests, makes the ready-made worlds, builds and deploys to GitHub Pages on every push to `main`.

## Project status

Exo Planet Simulator is under active development. The original brief (150 features) and the expansion (100 systems) are built. Many systems are first passes that work and are tested but are simpler than their briefs describe, and some views have so far been checked only in a software renderer. Two design decisions shape the game: it has no religion and no gods, and it shows nothing human-looking, because the peoples are the planet's own species.

- [PROGRESS.md](PROGRESS.md): the status of every feature, and what each simplifies
- [docs/OPEN_FINDINGS.md](docs/OPEN_FINDINGS.md): known issues, prioritised
- [docs/REVIEW_2026-11.md](docs/REVIEW_2026-11.md): the last full review of what breaks, what is slow, and what the briefs asked for

## Documentation

| Document | Contents |
|---|---|
| [BRIEF.md](BRIEF.md) | The original design brief |
| [docs/EXPANSION_BRIEF.md](docs/EXPANSION_BRIEF.md) | The expansion brief: 100 further systems |
| [docs/GRAPHICS_BRIEF.md](docs/GRAPHICS_BRIEF.md) | The graphics brief behind the renderer |
| [PROGRESS.md](PROGRESS.md) | Feature-by-feature status |
| [DECISIONS.md](DECISIONS.md), [docs/DECISIONS_FIX.md](docs/DECISIONS_FIX.md) | Design and engineering decisions, numbered |
| [docs/PERFORMANCE.md](docs/PERFORMANCE.md) | Frame-time measurements on a real GPU |
| [docs/GPU_REVIEW.md](docs/GPU_REVIEW.md) | Visual reviews on real hardware |
| [HANDOFF.md](HANDOFF.md), [docs/FIX_SESSION_HANDOFF.md](docs/FIX_SESSION_HANDOFF.md) | Working notes for picking up development |
| [CREDITS.md](CREDITS.md) | Fonts, libraries, models and sounds, with their licences |

## How it is built

Exo Planet Simulator is written with [Claude Code](https://claude.com/claude-code). Several AI coding sessions work on the same repository under the project owner's direction: a cloud session builds and fixes the interface and features and checks them in a headless browser, and a session on a Mac with a real GPU owns the simulation and the visuals and checks the look and the frame rate on real hardware. The handoff, decision and review documents above are how those sessions keep track of each other's work. Much of the design was the sessions' own work: they turned the owner's requests into rules (the style guide), looked at how other simulation games teach their players before designing Game mode, wrote the prompts for the concept art and turned the images into rules for the generators, wrote tests that run whole planets, checked their own work in scripted browsers and on a real GPU, and recorded every decision with its reason.

## Credits

Built with [Three.js](https://threejs.org/), [Preact](https://preactjs.com/), [Tone.js](https://tonejs.github.io/), [simplex-noise](https://github.com/jwagner/simplex-noise.js), [idb-keyval](https://github.com/jakearchibald/idb-keyval), [Vite](https://vite.dev/) and [Vitest](https://vitest.dev/). The typefaces are Jost and Atkinson Hyperlegible Next (SIL Open Font License). The downloaded models and sounds are public domain (CC0), from [Kenney](https://kenney.nl/) and [Poly Pizza](https://poly.pizza/). Everything else, including terrain, plants, animals, skies and music, is generated in code. See [CREDITS.md](CREDITS.md) for the full list.
