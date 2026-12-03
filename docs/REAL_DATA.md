# Real data behind the worlds

The worlds are random planets of other stars. What is taken from real measurements, and what the game was checked against (Mac session, 2026-12-03, at the owner's request).

## Used in the game

- **Stars.** A world whose star is red, orange or yellow takes it from a real planet: the star's surface temperature gives its colour, and its width and the planet's distance give its size in the sky. 55 planets under 1.9 Earth radii that get between a fifth of and twice Earth's light (`src/render/gfx/exoplanets.ts`). None like that is known round a white or blue-white star, so those stay invented. Source: [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu), Planetary Systems Composite Parameters.
- **Craters** on a young world (`craterField` in `gfx/terrain.ts`, `craterHeight` in `gfx/ground.ts`): three sizes that cover equal ground, a bowl a fifth as deep as it is wide, a rim, a central peak in the great ones. These are the general proportions known from the Moon and Mars, not a table that was read. They wear away over some twenty million years.
- **Cloud** from the first day: a new world had a quarter of the cloud it has half a million years later.

## Checked against Earth (`scripts/earthlike.ts`)

| | Earth | Six new worlds before | and since |
|---|---|---|---|
| Land | 29% | 30 to 41% | 26 to 37% |
| Mean height of land | 0.79 km | 0.68 to 2.35 km | 0.83 to 1.12 km |
| Mean depth of sea | 3.68 km | 1.34 to 2.62 km | 2.81 to 3.96 km |

With Earth's own heights put in, the game's climate gave a mean of 13.5 C where the measured mean is 14.2 C, and was within about 6 degrees in most belts of latitude (colder than Earth beyond 45 degrees north, warmer near the equator and over the south pole). So the climate rules hold up. The land did not, and was changed at the owner's word (`realRelief` in `sim/geology.ts`): each place keeps its rank in height, so coasts stay where they were, and takes the height that rank has on Earth, times a scale of the world's own. **Every seed's history changed with it.**

Sources: heights from ETOPO through [NOAA ERDDAP](https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.html); temperatures from the NCEP/NCAR Reanalysis long-term means, [NOAA PSL](https://psl.noaa.gov). Rainfall (GPCP) was not read: the server was busy.
