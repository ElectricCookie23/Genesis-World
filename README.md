<div align="center">

# Exo Planet Simulator

**A living planet in your browser.** Geology, climate, evolution and civilization unfold on their own, from a molten world to the far future, and every event can be traced back to what caused it.

[**Open the live site**](https://electriccookie23.github.io/Genesis-World/) · [Controls](#controls) · [Run it locally](#run-it-locally) · [How it works](#how-it-works) · [Documentation](#documentation)

[![CI and deploy](https://github.com/ElectricCookie23/Genesis-World/actions/workflows/ci.yml/badge.svg)](https://github.com/ElectricCookie23/Genesis-World/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-WebGPU%20%2B%20WebGL2-000000?logo=threedotjs&logoColor=white)
![Runs in the browser](https://img.shields.io/badge/runs%20in-the%20browser-4c8bf5)

![An Exo Planet Simulator world seen from orbit, half in daylight](docs/images/hero-terminator.jpg)

</div>

## What it is

Exo Planet Simulator simulates one small, alien planet from its formation onward. Plates drift and build mountains, winds and currents set the climate, rivers cut valleys, and life starts in the sea. Species are populations with real genomes: they eat, are eaten, migrate, mutate and go extinct, and no fitness score decides any of it. In some worlds one lineage grows clever and founds camps, then towns, countries, languages, wars, trade and science, and perhaps a space age.

Nothing is scripted. Every species, extinction, war and invention emerges from the simulation and records its causes, so you can click any line of the chronicle, ask *why did this happen?*, and walk the chain back to its root.

You can simply watch, follow a single animal, or change one thing (a meteor, an ice age, a new species of your own design) and see what follows. A seed gives the same planet every time, and every planet is different: its own star, sky, seas and plant colours, never Earth's.

## Highlights

**The planet**
- Drifting continents, erosion, volcanoes, ice ages, rising and falling seas, a moon with tides and eclipses, auroras, and a star system with neighbouring worlds.
- A full climate model: temperature, moisture, wind, biomes, storms, cyclones, snow and sea ice.

**Life**
- Plants and animals evolve from genomes; their bodies and plant forms are built from their genes.
- Herds migrate, hunters chase, species fill empty niches, and mass extinctions clear the way for new ones.
- A tree of life with every named species, a field guide, and a memorial for those that are gone.

**Peoples and history**
- Ten ages, from the Age of Camps to the Age Beyond, each with its own buildings and city size.
- Countries rise and fall with rulers, dynasties, calendars, festivals and music of their own.
- Generated languages and scripts, place names that drift over centuries, paintings of real events, and stories told about real fossils.
- Trade and markets, wars fought battle by battle, diplomacy, revolutions, colonies, plagues and world wars.
- Each country writes its own history, which you can read beside what really happened.

**Ways to explore**
- **Ages:** begin in any age of a ready-made world in a few seconds, or send your own world ahead.
- **Experiments:** meteors, comets, rogue planets, axis tilts, ice ages, floods, plagues, radiation, and a species designer.
- **Record:** an encyclopedia of everything that has existed, an atlas through time, what-if runs, and a documentary cut from your planet's own events.
- **Ground:** follow a citizen's day, watch one place through the ages, see the world through an animal's senses, and walk among the plants, animals and streets.
- **Keepsakes:** photo modes, video and GIF capture, a printable illustrated history, save slots and rewind points.

**Rendering**
- WebGPU with an automatic WebGL2 fallback, with shaders written in Three.js TSL.
- Quadtree terrain with GPU erosion, an FFT ocean, volumetric clouds, atmospheric scattering, aurora curtains, ground shadows and temporal anti-aliasing.
- Instanced plants, animals with jointed, rigged bodies, and towns laid out on street plans.

## Gallery

Captured on a real GPU (WebGPU, High preset) during review. The ages strip at the bottom comes from the software renderer used in testing.

<table>
  <tr>
    <td width="50%" align="center"><img src="docs/images/coast.jpg" alt="A coastline with forests and rivers"><br><sub>A coast with its forests and rivers</sub></td>
    <td width="50%" align="center"><img src="docs/images/aurora-forest.jpg" alt="Aurora over a forest at night"><br><sub>Aurora over a forest at night</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/images/nations-at-night.jpg" alt="Countries seen as lights on the night side"><br><sub>Countries as networks of light on the night side</sub></td>
    <td width="50%" align="center"><img src="docs/images/animals.jpg" alt="Animals on open ground"><br><sub>Animals built from their genomes</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/images/town-wonder.jpg" alt="A harbour town with a domed wonder"><br><sub>A harbour town with a wonder raised for a real event</sub></td>
    <td width="50%" align="center"><img src="docs/images/town-streets.jpg" alt="A town's streets and building sites"><br><sub>Streets, plots and building sites from above</sub></td>
  </tr>
</table>

<p align="center"><img src="docs/images/ages.jpg" alt="One town drawn in four late ages"><br><sub>The same town in four late ages. Each age builds what the one before it could not.</sub></p>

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

On the bar at the bottom of the screen:

- **Ages** opens any age of a ready-made world in a few seconds, or sends your own world ahead.
- **Go to** flies to something worth seeing: the greatest city, a herd of animals, the latest great event, somewhere wild, or back out to space.
- **Experiments** changes something and lets you watch what follows.
- **More** holds the field guide, the Record, goals, the star system, graphs, settings and the full list of controls.

A first visit opens on a short welcome with four ways to begin.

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

## How it works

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

- **Simulation.** The planet is an icosphere of 39,692 cells holding elevation, temperature, moisture, biome, vegetation and more. Life is simulated as populations with genomes on a coarser grid of regions. From the first camps, history runs in yearly ticks: settlements, countries, cultures, languages, technologies and rulers. Every event is written to a cause graph. The simulation runs in a Web Worker, is deterministic for a seed, and can be saved and restored exactly.
- **Rendering.** Each update, the simulation's per-cell state is baked into cube-map textures, and every layer reads the planet from them: the terrain, ocean, clouds, atmosphere and night lights. Plants, animals and buildings are instanced models placed on the ground in the vertex shader.
- **Interface.** A light Preact overlay that asks the worker for what it needs, such as an article, a battle or a country's records, and never changes the world itself.
- **Testing.** Unit tests, and several whole planets run from formation through history, checking stability, determinism, saves and the cause graph. Continuous integration type-checks, tests, makes the ready-made worlds, builds and deploys to GitHub Pages on every push to `main`.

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

Exo Planet Simulator is written with [Claude Code](https://claude.com/claude-code). Several AI coding sessions work on the same repository under the project owner's direction: one builds features in order, one fixes and reviews, and one checks the look and the frame rate on real hardware. The handoff, decision and review documents above are how those sessions keep track of each other's work.

## Credits

Built with [Three.js](https://threejs.org/), [Preact](https://preactjs.com/), [Tone.js](https://tonejs.github.io/), [simplex-noise](https://github.com/jwagner/simplex-noise.js), [idb-keyval](https://github.com/jakearchibald/idb-keyval), [Vite](https://vite.dev/) and [Vitest](https://vitest.dev/). The typeface is Archivo (SIL Open Font License). The downloaded models and sounds are public domain (CC0), from [Kenney](https://kenney.nl/) and [Poly Pizza](https://poly.pizza/). Everything else, including terrain, plants, animals, skies and music, is generated in code. See [CREDITS.md](CREDITS.md) for the full list.
