# The science library

Genesis is an educational game: however alien its world, the rules that run it should be the rules science has found. This library is the basis for those rules: **1,568 peer-reviewed journal articles and reviews** across 123 topics, from the formation of planets to the spread of writing, each tied to the part of the game whose logic it supports.

- Made 2026-12-03 from [OpenAlex](https://openalex.org), an open index of the scholarly literature, by `scripts/science/fetch.py` (topics in `scripts/science/topics.mjs`; run again to refresh or extend).
- For each topic: journal articles and reviews that best match its search, cited at least 30 times by later work (5 for a narrow topic), outside the health sciences.
- **1,154 are strong matches** (the title names the topic); 414 are weaker matches, found by the abstract, kept as wider reading and marked `"match": "weak"`.
- 865 can be read free (`free_url`). 237 carry their abstract, only where the licence allows reuse (CC BY, CC BY-SA, CC0); the rest are listed by citation only.
- Every record: DOI, title, authors, year, journal, citation count, discipline, topic, and the game system it supports (`library.json`).

**How it is meant to be used.** When a rule in the simulation is written or changed, the sources for its system below are where its numbers and its logic should come from, and the decision notes (`docs/DECISIONS_FIX.md`, `HANDOFF.md`) should name the source used. An alien world may have different starting conditions (two suns, no moon, a stilled core); what follows from them should be what physics, chemistry and biology say would follow.

## By field

| Field | Articles | Strong matches |
|---|---:|---:|
| Stars and their light | 147 | 110 |
| Planets and orbits | 156 | 113 |
| Life and ecology | 16 | 9 |
| Impacts | 31 | 21 |
| Inside the planet | 56 | 41 |
| Rock and land | 140 | 120 |
| Air and climate | 173 | 135 |
| Origin of life | 56 | 21 |
| Cells | 124 | 79 |
| Evolution | 252 | 219 |
| Ecology | 182 | 156 |
| Peoples and societies | 175 | 97 |
| Far futures | 60 | 33 |

## By part of the game

For each system, the five strongest-matched, most-cited sources (the full list is in `library.json`).

### Stars and their light

**sim/cosmos.ts (the star's brightening and swelling)** — 14 sources; searched as: mass-luminosity relation main sequence stars, stellar evolution main sequence luminosity

- Salpeter (1955). [The Luminosity Function and Stellar Evolution.](https://doi.org/10.1086/145971). *The Astrophysical Journal*. Cited 10,144.
- Palla et al. (1993). [The Pre-Main-Sequence Evolution of Intermediate-Mass Stars](https://doi.org/10.1086/173402). *The Astrophysical Journal*. Cited 604.
- Icko (1965). [Stellar Evolution. I. The Approach to the Main Sequence.](https://doi.org/10.1086/148193). *The Astrophysical Journal*. Cited 377.
- Eker et al. (2015). [MAIN-SEQUENCE EFFECTIVE TEMPERATURES FROM A REVISED MASS–LUMINOSITY RELATION BASED ON ACCURATE PROPERTIES](https://doi.org/10.1088/0004-6256/149/4/131). *The Astronomical Journal*. Cited 174 · free to read.
- Somers et al. (2015). [OLDER AND COLDER: THE IMPACT OF STARSPOTS ON PRE-MAIN-SEQUENCE STELLAR EVOLUTION](https://doi.org/10.1088/0004-637x/807/2/174). *The Astrophysical Journal*. Cited 146 · free to read.

**shared/recipe.ts (a star's light from its mass)** — 14 sources; searched as: mass-luminosity relation main sequence stars, stellar evolution main sequence luminosity

- Kroupa et al. (1993). [The distribution of low-mass stars in the Galactic disc](https://doi.org/10.1093/mnras/262.3.545). *Monthly Notices of the Royal Astronomical Society*. Cited 1,966.
- Henry et al. (1993). [The mass-luminosity relation for stars of mass 1.0 to 0.08 solar mass](https://doi.org/10.1086/116685). *The Astronomical Journal*. Cited 514.
- Bonfils et al. (2005). [Metallicity of M dwarfs: I. A photometric calibration and the impact on the mass-luminosity relation at the bottom of the main sequence](https://doi.org/10.1051/0004-6361:20053046). *Astronomy and Astrophysics*. Cited 277 · free to read.
- Benedict et al. (2016). [THE SOLAR NEIGHBORHOOD. XXXVII. THE MASS–LUMINOSITY RELATION FOR MAIN-SEQUENCE M DWARFS*](https://doi.org/10.3847/0004-6256/152/5/141). *The Astronomical Journal*. Cited 250 · free to read.
- Henry et al. (1999). [The Optical Mass‐Luminosity Relation at the End of the Main Sequence (0.08–0.20 M ⊙)](https://doi.org/10.1086/306793). *The Astrophysical Journal*. Cited 212 · free to read.

**sim/cosmos.ts, sim/climate.ts (a young star's weaker light)** — 14 sources; searched as: faint young sun paradox

- Rosing et al. (2010). [No climate paradox under the faint early Sun](https://doi.org/10.1038/nature08955). *Nature*. Cited 287.
- Ueno et al. (2009). [Geological sulfur isotopes indicate elevated OCS in the Archean atmosphere, solving faint young sun paradox](https://doi.org/10.1073/pnas.0903518106). *Proceedings of the National Academy of Sciences*. Cited 164 · free to read.
- Kasting (2010). [Faint young Sun redux](https://doi.org/10.1038/464687a). *Nature*. Cited 98.
- Gaidos et al. (2000). [The Faint Young Sun Paradox: An observational test of an alternative solar model](https://doi.org/10.1029/1999gl010740). *Geophysical Research Letters*. Cited 96 · free to read.
- Goldblatt et al. (2011). [Faint young Sun paradox remains](https://doi.org/10.1038/nature09961). *Nature*. Cited 87 · free to read.

**sim/cosmos.ts (the giant phase)** — 12 sources; searched as: red giant evolution habitable zone

- Lopez et al. (2005). [Can Life Develop in the Expanded Habitable Zones around Red Giant Stars?](https://doi.org/10.1086/430416). *The Astrophysical Journal*. Cited 52 · free to read.
- Cuntz et al. (2011). [Habitability of super-Earth planets around main-sequence stars including red giant branch evolution: models based on the integrated system approach](https://doi.org/10.1017/s1473550411000280). *International Journal of Astrobiology*. Cited 33 · free to read.
- Bloh et al. (2009). [Habitability of Super-Earth Planets Around Other Suns: Models Including Red Giant Branch Evolution](https://doi.org/10.1089/ast.2008.0285). *Astrobiology*. Cited 25 · free to read.
- Stern (2003). [Delayed Gratification Habitable Zones: When Deep Outer Solar System Regions Become Balmy During Post-Main Sequence Stellar Evolution](https://doi.org/10.1089/153110703769016406). *Astrobiology*. Cited 15.
- Chen et al. (2023). [Exoplanets around Red Giants: Distribution and Habitability](https://doi.org/10.3390/galaxies11060112). *Galaxies*. Cited 6 · free to read.

**sim/simulation.ts (the star flares)** — 14 sources; searched as: stellar flares M dwarf planets atmosphere

- Tilley et al. (2019). [Modeling Repeated M Dwarf Flaring at an Earth-like Planet in the Habitable Zone: Atmospheric Effects for an Unmagnetized Planet](https://doi.org/10.1089/ast.2017.1794). *Astrobiology*. Cited 321 · free to read.
- Chen et al. (2020). [Persistence of flare-driven atmospheric chemistry on rocky habitable zone worlds](https://doi.org/10.1038/s41550-020-01264-1). *Nature Astronomy*. Cited 139 · free to read.
- Grenfell et al. (2012). [Response of Atmospheric Biomarkers to NO x -Induced Photochemistry Generated by Stellar Cosmic Rays for Earth-like Planets in the Habitable Zone of M Dwarf Stars](https://doi.org/10.1089/ast.2011.0682). *Astrobiology*. Cited 77 · free to read.
- Ridgway et al. (2022). [3D modelling of the impact of stellar activity on tidally locked terrestrial exoplanets: atmospheric composition and habitability](https://doi.org/10.1093/mnras/stac3105). *Monthly Notices of the Royal Astronomical Society*. Cited 67 · free to read.
- Louca et al. (2022). [The impact of time-dependent stellar activity on exoplanet atmospheres](https://doi.org/10.1093/mnras/stac1220). *Monthly Notices of the Royal Astronomical Society*. Cited 47 · free to read.

**sim/simulation.ts (flares, a stilled core)** — 14 sources; searched as: coronal mass ejection space weather planetary atmospheres

- Kilpua et al. (2017). [Coronal mass ejections and their sheath regions in interplanetary space](https://doi.org/10.1007/s41116-017-0009-6). *Living Reviews in Solar Physics*. Cited 545 · free to read.
- Temmer (2021). [Space weather: the solar perspective](https://doi.org/10.1007/s41116-021-00030-3). *Living Reviews in Solar Physics*. Cited 348 · free to read.
- Airapetian et al. (2019). [Impact of space weather on climate and habitability of terrestrial-type exoplanets](https://doi.org/10.1017/s1473550419000132). *International Journal of Astrobiology*. Cited 321 · free to read.
- Zic et al. (2020). [A Flare-type IV Burst Event from Proxima Centauri and Implications for Space Weather](https://doi.org/10.3847/1538-4357/abca90). *The Astrophysical Journal*. Cited 99 · free to read.
- Manchester et al. (2014). [Flux rope evolution in interplanetary coronal mass ejections: the 13 May 2005 event](https://doi.org/10.1088/0741-3335/56/6/064006). *Plasma Physics and Controlled Fusion*. Cited 71.

**sim/cosmos.ts (gamma-ray burst)** — 5 sources; searched as: gamma-ray burst mass extinction ozone

- Melott et al. (2004). [Did a gamma-ray burst initiate the late Ordovician mass extinction?](https://doi.org/10.1017/s1473550404001910). *International Journal of Astrobiology*. Cited 201 · free to read.
- Thomas et al. (2005). [Gamma‐Ray Bursts and the Earth: Exploration of Atmospheric, Biological, Climatic, and Biogeochemical Effects](https://doi.org/10.1086/496914). *The Astrophysical Journal*. Cited 157 · free to read.
- Thomas et al. (2005). [Terrestrial Ozone Depletion due to a Milky Way Gamma-Ray Burst](https://doi.org/10.1086/429799). *The Astrophysical Journal*. Cited 80 · free to read.
- Melott et al. (2005). [Climatic and biogeochemical effects of a galactic gamma ray burst](https://doi.org/10.1029/2005gl023073). *Geophysical Research Letters*. Cited 41 · free to read.
- Gowanlock (2016). [ASTROBIOLOGICAL EFFECTS OF GAMMA-RAY BURSTS IN THE MILKY WAY GALAXY](https://doi.org/10.3847/0004-637x/832/1/38). *The Astrophysical Journal*. Cited 31 · free to read.

**sim/simulation.ts (two suns)** — 14 sources; searched as: binary star circumbinary planet habitability

- Orosz et al. (2012). [Kepler-47: A Transiting Circumbinary Multiplanet System](https://doi.org/10.1126/science.1228380). *Science*. Cited 395 · free to read.
- Kostov et al. (2014). [KEPLER-413B: A SLIGHTLY MISALIGNED, NEPTUNE-SIZE TRANSITING CIRCUMBINARY PLANET](https://doi.org/10.1088/0004-637x/784/1/14). *The Astrophysical Journal*. Cited 206 · free to read.
- Welsh et al. (2015). [KEPLER 453 b—THE 10th KEPLER TRANSITING CIRCUMBINARY PLANET](https://doi.org/10.1088/0004-637x/809/1/26). *The Astrophysical Journal*. Cited 192 · free to read.
- Kostov et al. (2016). [KEPLER-1647B: THE LARGEST AND LONGEST-PERIOD KEPLER TRANSITING CIRCUMBINARY PLANET](https://doi.org/10.3847/0004-637x/827/1/86). *The Astrophysical Journal*. Cited 147 · free to read.
- Haghighipour et al. (2013). [CALCULATING THE HABITABLE ZONE OF BINARY STAR SYSTEMS. II. P-TYPE BINARIES](https://doi.org/10.1088/0004-637x/777/2/166). *The Astrophysical Journal*. Cited 108 · free to read.

**shared/recipe.ts (how often a world has two suns)** — 13 sources; searched as: stellar multiplicity binary fraction solar-type stars

- Raghavan et al. (2010). [A SURVEY OF STELLAR FAMILIES: MULTIPLICITY OF SOLAR-TYPE STARS](https://doi.org/10.1088/0067-0049/190/1/1). *The Astrophysical Journal Supplement Series*. Cited 2,194 · free to read.
- Rosa et al. (2013). [The VAST Survey – III. The multiplicity of A-type stars within 75 pc](https://doi.org/10.1093/mnras/stt1932). *Monthly Notices of the Royal Astronomical Society*. Cited 370 · free to read.
- Fuhrmann et al. (2012). [MULTIPLICITY AMONG F-TYPE STARS](https://doi.org/10.1088/0067-0049/203/2/30). *The Astrophysical Journal Supplement Series*. Cited 223 · free to read.
- Ward-Duong et al. (2015). [The M-dwarfs in Multiples (MinMs) survey – I. Stellar multiplicity among low-mass stars within 15 pc★](https://doi.org/10.1093/mnras/stv384). *Monthly Notices of the Royal Astronomical Society*. Cited 145 · free to read.
- Sana et al. (2025). [A high fraction of close massive binary stars at low metallicity](https://doi.org/10.1038/s41550-025-02610-x). *Nature Astronomy*. Cited 65 · free to read.

**shared/recipe.ts (which kind of star a world has)** — 14 sources; searched as: stellar initial mass function

- Bastian et al. (2010). [A Universal Stellar Initial Mass Function? A Critical Look at Variations](https://doi.org/10.1146/annurev-astro-082708-101642). *Annual Review of Astronomy and Astrophysics*. Cited 1,264 · free to read.
- Padoan et al. (2002). [The Stellar Initial Mass Function from Turbulent Fragmentation](https://doi.org/10.1086/341790). *The Astrophysical Journal*. Cited 1,179 · free to read.
- Cappellari et al. (2012). [Systematic variation of the stellar initial mass function in early-type galaxies](https://doi.org/10.1038/nature10972). *Nature*. Cited 677 · free to read.
- Padoan et al. (1997). [The universality of the stellar initial mass function](https://doi.org/10.1093/mnras/288.1.145). *Monthly Notices of the Royal Astronomical Society*. Cited 588 · free to read.
- Larson (1998). [Early star formation and the evolution of the stellar initial mass function in galaxies](https://doi.org/10.1046/j.1365-8711.1998.02045.x). *Monthly Notices of the Royal Astronomical Society*. Cited 538 · free to read.

**shared/recipe.ts (how long a star stays steady)** — 14 sources; searched as: main sequence lifetime stellar ages

- Kasting et al. (1993). [Habitable Zones around Main Sequence Stars](https://doi.org/10.1006/icar.1993.1010). *Icarus*. Cited 2,833.
- Aguirre et al. (2013). [STELLAR AGES AND CONVECTIVE CORES IN FIELD MAIN-SEQUENCE STARS: FIRST ASTEROSEISMIC APPLICATION TO TWO KEPLER TARGETS](https://doi.org/10.1088/0004-637x/769/2/141). *The Astrophysical Journal*. Cited 155 · free to read.
- Richert et al. (2018). [Circumstellar disc lifetimes in numerous galactic young stellar clusters](https://doi.org/10.1093/mnras/sty949). *Monthly Notices of the Royal Astronomical Society*. Cited 146 · free to read.
- Jeffries et al. (2011). [No wide spread of stellar ages in the Orion Nebula Cluster](https://doi.org/10.1111/j.1365-2966.2011.19613.x). *Monthly Notices of the Royal Astronomical Society*. Cited 115 · free to read.
- Wolff et al. (1997). [The Angular Momentum of Main Sequence Stars and Its Relation to Stellar Activity](https://doi.org/10.1086/133942). *Publications of the Astronomical Society of the Pacific*. Cited 94 · free to read.

**shared/recipe.ts (red dwarfs flare)** — 6 sources; searched as: M dwarf flare frequency activity age rotation

- Stauffer et al. (1997). [Rotational Velocities and Chromospheric/Coronal Activity of Low‐Mass Stars in the Young Open Clusters IC 2391 and IC 2602](https://doi.org/10.1086/303930). *The Astrophysical Journal*. Cited 208 · free to read.
- Medina et al. (2022). [Galactic Kinematics and Observed Flare Rates of a Volume-complete Sample of Mid-to-late M Dwarfs: Constraints on the History of the Stellar Radiation Environment of Planets Orbiting Low-mass Stars](https://doi.org/10.3847/1538-4357/ac77f9). *The Astrophysical Journal*. Cited 56 · free to read.
- Loyd et al. (2023). [Flares, Rotation, Activity Cycles, and a Magnetic Star–Planet Interaction Hypothesis for the Far-ultraviolet Emission of GJ 436](https://doi.org/10.3847/1538-3881/acbbc8). *The Astronomical Journal*. Cited 24 · free to read.
- Savanov et al. (2018). [Activity of Young Dwarfs with Planetary Systems: EPIC 211901114 and K2–33](https://doi.org/10.1134/s1063772918080073). *Astronomy Reports*. Cited 13.
- Mamonova et al. (2025). [Flare frequency in M dwarfs belonging to young moving groups](https://doi.org/10.1051/0004-6361/202554614). *Astronomy and Astrophysics*. Cited 7 · free to read.

### Planets and orbits

**shared/recipe.ts** — 5 sources; searched as: habitable zone terrestrial planets, occurrence rate habitable zone terrestrial planets M dwarfs

- Mulders et al. (2015). [A STELLAR-MASS-DEPENDENT DROP IN PLANET OCCURRENCE RATES](https://doi.org/10.1088/0004-637x/798/2/112). *The Astrophysical Journal*. Cited 344 · free to read.
- Kopparapu (2013). [A REVISED ESTIMATE OF THE OCCURRENCE RATE OF TERRESTRIAL PLANETS IN THE HABITABLE ZONES AROUND KEPLER M-DWARFS](https://doi.org/10.1088/2041-8205/767/1/l8). *The Astrophysical Journal Letters*. Cited 321 · free to read.
- Kane et al. (2020). [Dynamical Packing in the Habitable Zone: The Case of Beta CVn](https://doi.org/10.3847/1538-3881/ab9ffe). *The Astronomical Journal*. Cited 24 · free to read.
- Kane et al. (2014). [ON THE FREQUENCY OF POTENTIAL VENUS ANALOGS FROM KEPLER DATA](https://doi.org/10.1088/2041-8205/794/1/l5). *The Astrophysical Journal Letters*. Cited 135 · free to read.
- Limbach et al. (2022). [A new method for finding nearby white dwarfs exoplanets and detecting biosignatures](https://doi.org/10.1093/mnras/stac2823). *Monthly Notices of the Royal Astronomical Society*. Cited 35 · free to read.

**sim/cosmos.ts, sim/climate.ts** — 14 sources; searched as: habitable zone terrestrial planets, occurrence rate habitable zone terrestrial planets M dwarfs, tidally locked exoplanet climate

- Kopparapu (2013). [A REVISED ESTIMATE OF THE OCCURRENCE RATE OF TERRESTRIAL PLANETS IN THE HABITABLE ZONES AROUND KEPLER M-DWARFS](https://doi.org/10.1088/2041-8205/767/1/l8). *The Astrophysical Journal Letters*. Cited 321 · free to read.
- Wordsworth et al. (2014). [ABIOTIC OXYGEN-DOMINATED ATMOSPHERES ON TERRESTRIAL HABITABLE ZONE PLANETS](https://doi.org/10.1088/2041-8205/785/2/l20). *The Astrophysical Journal Letters*. Cited 279 · free to read.
- Kopparapu et al. (2017). [Habitable Moist Atmospheres on Terrestrial Planets near the Inner Edge of the Habitable Zone around M Dwarfs](https://doi.org/10.3847/1538-4357/aa7cf9). *The Astrophysical Journal*. Cited 240 · free to read.
- Zechmeister et al. (2009). [The M dwarf planet search programme at the ESO VLT + UVES: A search for terrestrial planets in the habitable zone of M dwarfs](https://doi.org/10.1051/0004-6361/200912479). *Astronomy and Astrophysics*. Cited 154 · free to read.
- Johnstone et al. (2015). [THE EVOLUTION OF STELLAR ROTATION AND THE HYDROGEN ATMOSPHERES OF HABITABLE-ZONE TERRESTRIAL PLANETS](https://doi.org/10.1088/2041-8205/815/1/l12). *The Astrophysical Journal Letters*. Cited 153 · free to read.

**sim/moons.ts (what a broken moon becomes)** — 7 sources; searched as: Roche limit tidal disruption satellite ring formation

- Canup et al. (1995). [Accretion in the Roche Zone: Coexistence of Rings and Ringmoons](https://doi.org/10.1006/icar.1995.1026). *Icarus*. Cited 101.
- Hyodo et al. (2016). [Ring formation around giant planets by tidal disruption of a single passing large Kuiper belt object](https://doi.org/10.1016/j.icarus.2016.09.012). *Icarus*. Cited 69 · free to read.
- Hyodo et al. (2016). [FORMATION OF CENTAURS’ RINGS THROUGH THEIR PARTIAL TIDAL DISRUPTION DURING PLANETARY ENCOUNTERS](https://doi.org/10.3847/2041-8205/828/1/l8). *The Astrophysical Journal Letters*. Cited 47 · free to read.
- Leinhardt et al. (2012). [Tidal disruption of satellites and formation of narrow rings](https://doi.org/10.1111/j.1365-2966.2012.21328.x). *Monthly Notices of the Royal Astronomical Society*. Cited 37 · free to read.
- Hesselbrock et al. (2019). [Three Dynamical Evolution Regimes for Coupled Ring-satellite Systems and Implications for the Formation of the Uranian Satellite Miranda](https://doi.org/10.3847/1538-3881/aaf23a). *The Astronomical Journal*. Cited 30 · free to read.

**sim/moons.ts (rings thin and rain away)** — 10 sources; searched as: origin and age of Saturn rings

- Dones (1991). [A recent cometary origin for Saturn's rings?](https://doi.org/10.1016/0019-1035(91)90045-u). *Icarus*. Cited 116.
- Crida et al. (2019). [Are Saturn’s rings actually young?](https://doi.org/10.1038/s41550-019-0876-y). *Nature Astronomy*. Cited 60 · free to read.
- Zhang et al. (2017). [Exposure age of Saturn's A and B rings, and the Cassini Division as suggested by their non-icy material content](https://doi.org/10.1016/j.icarus.2017.04.008). *Icarus*. Cited 60.
- Crida et al. (2025). [The Age and Origin of Saturn’s Rings](https://doi.org/10.1007/s11214-025-01189-z). *Space Science Reviews*. Cited 12 · free to read.
- Ferrari et al. (1997). [Arcs and clumps in the Encke division of Saturn's rings](https://doi.org/10.1016/s0032-0633(97)00059-7). *Planetary and Space Science*. Cited 11.

**sim/moons.ts (a moon re-forming from its ring)** — 1 sources; searched as: ring-moon cycle Mars satellites Phobos

- Hesselbrock et al. (2017). [An ongoing satellite–ring cycle of Mars and the origins of Phobos and Deimos](https://doi.org/10.1038/ngeo2916). *Nature Geoscience*. Cited 89.

**shared/recipe.ts (how many moons a world has)** — 1 sources; searched as: satellite system formation multiple moons terrestrial planets

- Dasgupta et al. (2018). [Polygonal Impact Craters in the Thaumasia Minor, Mars: Role of Pre-existing Faults in Their Formation](https://doi.org/10.1007/s12524-018-0919-3). *Journal of the Indian Society of Remote Sensing*. Cited 12.

**sim/moons.ts (tides from the moons)** — 3 sources; searched as: tidal dissipation lunar recession ocean tides

- Williams et al. (2016). [Secular tidal changes in lunar orbit and Earth rotation](https://doi.org/10.1007/s10569-016-9702-3). *Celestial Mechanics and Dynamical Astronomy*. Cited 87.
- Korenaga (2023). [Rapid solidification of Earth’s magma ocean limits early lunar recession](https://doi.org/10.1016/j.icarus.2023.115564). *Icarus*. Cited 27 · free to read.
- Farhat et al. (2022). [The resonant tidal evolution of the Earth-Moon distance](https://doi.org/10.1051/0004-6361/202243445). *Astronomy and Astrophysics*. Cited 136 · free to read.

**world types to come** — 28 sources; searched as: habitable zone terrestrial planets, orbital eccentricity climate habitability exoplanet, tidal heating exomoon habitability, tidally locked exoplanet climate

- Merlis et al. (2010). [Atmospheric Dynamics of Earth‐Like Tidally Locked Aquaplanets](https://doi.org/10.3894/james.2010.2.13). *Journal of Advances in Modeling Earth Systems*. Cited 214 · free to read.
- Hu et al. (2013). [Role of ocean heat transport in climates of tidally locked exoplanets around M dwarf stars](https://doi.org/10.1073/pnas.1315215111). *Proceedings of the National Academy of Sciences*. Cited 179 · free to read.
- Heller et al. (2013). [Exomoon Habitability Constrained by Illumination and Tidal Heating](https://doi.org/10.1089/ast.2012.0859). *Astrobiology*. Cited 170 · free to read.
- Carone et al. (2015). [Connecting the dots – II. Phase changes in the climate dynamics of tidally locked terrestrial exoplanets](https://doi.org/10.1093/mnras/stv1752). *Monthly Notices of the Royal Astronomical Society*. Cited 98 · free to read.
- Heller (2012). [Exomoon habitability constrained by energy flux and orbital stability](https://doi.org/10.1051/0004-6361/201220003). *Astronomy and Astrophysics*. Cited 95 · free to read.

**sim/simulation.ts (a stretched orbit), sim/climate.ts** — 14 sources; searched as: Milankovitch orbital forcing glacial cycles

- Muller et al. (1997). [Glacial Cycles and Astronomical Forcing](https://doi.org/10.1126/science.277.5323.215). *Science*. Cited 281 · free to read.
- Gildor et al. (2000). [Sea ice as the glacial cycles’ Climate switch: role of seasonal and orbital forcing](https://doi.org/10.1029/1999pa000461). *Paleoceanography*. Cited 234 · free to read.
- Davis et al. (2008). [Orbital forcing and role of the latitudinal insolation/temperature gradient](https://doi.org/10.1007/s00382-008-0480-9). *Climate Dynamics*. Cited 210 · free to read.
- Lachniet et al. (2014). [Orbital control of western North America atmospheric circulation and climate over two glacial cycles](https://doi.org/10.1038/ncomms4805). *Nature Communications*. Cited 138 · free to read.
- Calov et al. (2005). [Multistability and hysteresis in the climate‐cryosphere system under orbital forcing](https://doi.org/10.1029/2005gl024518). *Geophysical Research Letters*. Cited 111.

**sim/simulation.ts (a stretched orbit)** — 14 sources; searched as: orbital eccentricity climate habitability exoplanet, tidal heating exomoon habitability

- Turbet et al. (2016). [The habitability of Proxima Centauri b: II. Possible climates and observability](https://doi.org/10.1051/0004-6361/201629577). *Astronomy and Astrophysics*. Cited 312 · free to read.
- Dressing et al. (2010). [HABITABLE CLIMATES: THE INFLUENCE OF ECCENTRICITY](https://doi.org/10.1088/0004-637x/721/2/1295). *The Astrophysical Journal*. Cited 189 · free to read.
- Genio et al. (2019). [Habitable Climate Scenarios for Proxima Centauri b with a Dynamic Ocean](https://doi.org/10.1089/ast.2017.1760). *Astrobiology*. Cited 141 · free to read.
- Spiegel et al. (2010). [GENERALIZED MILANKOVITCH CYCLES AND LONG-TERM CLIMATIC HABITABILITY](https://doi.org/10.1088/0004-637x/721/2/1308). *The Astrophysical Journal*. Cited 134 · free to read.
- Bolmont et al. (2016). [Habitability of planets on eccentric orbits: Limits of the mean flux approximation](https://doi.org/10.1051/0004-6361/201628073). *Astronomy and Astrophysics*. Cited 117 · free to read.

**sim/simulation.ts (the wandering axis)** — 4 sources; searched as: obliquity variations moon stabilization climate

- Laskar et al. (1993). [Stabilization of the Earth's obliquity by the Moon](https://doi.org/10.1038/361615a0). *Nature*. Cited 406.
- Lissauer et al. (2011). [Obliquity variations of a moonless Earth](https://doi.org/10.1016/j.icarus.2011.10.013). *Icarus*. Cited 107.
- Li et al. (2014). [ON THE SPIN-AXIS DYNAMICS OF A MOONLESS EARTH](https://doi.org/10.1088/0004-637x/790/1/69). *The Astrophysical Journal*. Cited 54 · free to read.
- Quarles et al. (2019). [Obliquity Evolution of Circumstellar Planets in Sun-like Stellar Binaries](https://doi.org/10.3847/1538-4357/ab46b5). *The Astrophysical Journal*. Cited 13 · free to read.

**the opening (a world from dust)** — 14 sources; searched as: planet formation terrestrial accretion

- Kleine et al. (2002). [Rapid accretion and early core formation on asteroids and the terrestrial planets from Hf–W chronometry](https://doi.org/10.1038/nature00982). *Nature*. Cited 872.
- Kleine et al. (2009). [Hf–W chronology of the accretion and early evolution of asteroids and terrestrial planets](https://doi.org/10.1016/j.gca.2008.11.047). *Geochimica et Cosmochimica Acta*. Cited 708.
- Albarède (2009). [Volatile accretion history of the terrestrial planets and dynamic implications](https://doi.org/10.1038/nature08477). *Nature*. Cited 583.
- Raymond et al. (2009). [Building the terrestrial planets: Constrained accretion in the inner Solar System](https://doi.org/10.1016/j.icarus.2009.05.016). *Icarus*. Cited 505 · free to read.
- Lambrechts et al. (2019). [Formation of planetary systems by pebble accretion and migration: How the radial pebble flux determines a terrestrial-planet or super-Earth growth mode](https://doi.org/10.1051/0004-6361/201834229). *Astronomy and Astrophysics*. Cited 305 · free to read.

**sim/simulation.ts (moons)** — 14 sources; searched as: moon formation giant impact

- Canup et al. (2001). [Origin of the Moon in a giant impact near the end of the Earth's formation](https://doi.org/10.1038/35089010). *Nature*. Cited 1,281.
- Wiechert et al. (2001). [Oxygen Isotopes and the Moon-Forming Giant Impact](https://doi.org/10.1126/science.1063037). *Science*. Cited 518.
- Young et al. (2016). [Oxygen isotopic evidence for vigorous mixing during the Moon-forming giant impact](https://doi.org/10.1126/science.aad0525). *Science*. Cited 311 · free to read.
- Halliday (2008). [A young Moon-forming giant impact at 70–110 million years accompanied by late-stage mixing, core formation and degassing of the Earth](https://doi.org/10.1098/rsta.2008.0209). *Philosophical Transactions of the Royal Society A Mathematical Physical and Engineering Sciences*. Cited 173.
- NEWSOM et al. (1989). [Geochemical implications of the formation of the Moon by a single giant impact](https://doi.org/10.1038/338029a0). *Nature*. Cited 141.

**sim/simulation.ts (a broken moon becomes a ring)** — 14 sources; searched as: planetary rings formation dynamics

- Miranda et al. (2019). [On the Planetary Interpretation of Multiple Gaps and Rings in Protoplanetary Disks Seen By ALMA](https://doi.org/10.3847/2041-8213/ab22a7). *The Astrophysical Journal Letters*. Cited 66 · free to read.
- Miranda et al. (2020). [Gaps and Rings in Protoplanetary Disks with Realistic Thermodynamics: The Critical Role of In-plane Radiation Transport](https://doi.org/10.3847/1538-4357/abbee7). *The Astrophysical Journal*. Cited 55 · free to read.
- Lewis et al. (2000). [Collisional Dynamics of Perturbed Planetary Rings. I.](https://doi.org/10.1086/316853). *The Astronomical Journal*. Cited 45 · free to read.
- Horányi (1996). [CHARGED DUST DYNAMICS IN THE SOLAR SYSTEM](https://doi.org/10.1146/annurev.astro.34.1.383). *Annual Review of Astronomy and Astrophysics*. Cited 681.
- Shukla (2001). [A survey of dusty plasma physics](https://doi.org/10.1063/1.1343087). *Physics of Plasmas*. Cited 575.

**sim/cosmos.ts (the giant sends comets)** — 2 sources; searched as: giant planet migration comet delivery inner solar system

- Gomes et al. (2005). [Origin of the cataclysmic Late Heavy Bombardment period of the terrestrial planets](https://doi.org/10.1038/nature03676). *Nature*. Cited 2,082.
- Xie et al. (2020). [Change in the Earth–Moon impactor population at about 3.5 billion years ago](https://doi.org/10.1038/s41550-020-01241-8). *Nature Astronomy*. Cited 33.

**render/gfx/exoplanets.ts** — 14 sources; searched as: astrobiology biosignatures, exoplanet atmosphere characterization transmission spectroscopy

- Lustig‐Yaeger et al. (2019). [The Detectability and Characterization of the TRAPPIST-1 Exoplanet Atmospheres with JWST](https://doi.org/10.3847/1538-3881/ab21e0). *The Astronomical Journal*. Cited 273 · free to read.
- Fujii et al. (2018). [Exoplanet Biosignatures: Observational Prospects](https://doi.org/10.1089/ast.2017.1733). *Astrobiology*. Cited 224 · free to read.
- Cadieux et al. (2024). [Transmission Spectroscopy of the Habitable Zone Exoplanet LHS 1140 b with JWST/NIRISS](https://doi.org/10.3847/2041-8213/ad5afa). *The Astrophysical Journal Letters*. Cited 109 · free to read.
- Πάλλη et al. (2025). [Ground-breaking exoplanet science with the ANDES spectrograph at the ELT](https://doi.org/10.1007/s10686-025-10000-4). *Experimental Astronomy*. Cited 105 · free to read.
- Gao et al. (2023). [The Hazy and Metal-rich Atmosphere of GJ 1214 b Constrained by Near- and Mid-infrared Transmission Spectroscopy](https://doi.org/10.3847/1538-4357/acd16f). *The Astrophysical Journal*. Cited 99 · free to read.

**alien life, sim/cosmos.ts (life on neighbours)** — 14 sources; searched as: astrobiology biosignatures, exoplanet atmosphere characterization transmission spectroscopy

- Fujii et al. (2018). [Exoplanet Biosignatures: Observational Prospects](https://doi.org/10.1089/ast.2017.1733). *Astrobiology*. Cited 224 · free to read.
- Schwieterman et al. (2018). [Exoplanet Biosignatures: A Review of Remotely Detectable Signs of Life](https://doi.org/10.1089/ast.2017.1729). *Astrobiology*. Cited 753 · free to read.
- Meadows et al. (2018). [Exoplanet Biosignatures: Understanding Oxygen as a Biosignature in the Context of Its Environment](https://doi.org/10.1089/ast.2017.1727). *Astrobiology*. Cited 412 · free to read.
- Hays et al. (2017). [Biosignature Preservation and Detection in Mars Analog Environments](https://doi.org/10.1089/ast.2016.1627). *Astrobiology*. Cited 310 · free to read.
- Catling et al. (2018). [Exoplanet Biosignatures: A Framework for Their Assessment](https://doi.org/10.1089/ast.2017.1737). *Astrobiology*. Cited 281 · free to read.

### Life and ecology

**sim/moons.ts (shore life and the tides)** — 14 sources; searched as: intertidal zonation tidal range ecology

- Evans (1947). [The Intertidal Ecology of Selected Localities in the Plymouth Neighbourhood](https://doi.org/10.1017/s0025315400014168). *Journal of the Marine Biological Association of the United Kingdom*. Cited 93.
- Carrère et al. (2004). [Comparison of simple techniques for estimating chlorophyll a concentration in the intertidal zone using high spectral-resolution field-spectrometer data](https://doi.org/10.3354/meps274031). *Marine Ecology Progress Series*. Cited 61 · free to read.
- Evans (1947). [The Intertidal Ecology of Cardigan Bay](https://doi.org/10.2307/2256720). *Journal of Ecology*. Cited 57.
- Evans (1957). [The Intertidal Ecology of Some Localities on the Atlantic Coast of France](https://doi.org/10.2307/2257088). *Journal of Ecology*. Cited 29.
- Andrades et al. (2018). [Intertidal Biogeographic Subprovinces: Local and Regional Factors Shaping Fish Assemblages](https://doi.org/10.3389/fmars.2018.00412). *Frontiers in Marine Science*. Cited 29 · free to read.

**sim/moons.ts (moonlight and the night)** — 2 sources; searched as: lunar cycle moonlight animal behaviour spawning

- Vignoli et al. (2014). [Contrasted influences of moon phases on the reproduction and movement patterns of four amphibian species inhabiting different habitats in central Italy](https://doi.org/10.1163/15685381-00002943). *Amphibia-Reptilia*. Cited 20.
- Raible et al. (2014). [Platynereis dumerilii](https://doi.org/10.1016/j.cub.2014.06.032). *Current Biology*. Cited 15.

### Impacts

**sim/simulation.ts (meteor)** — 28 sources; searched as: asteroid impact mass extinction Chicxulub, impact winter climate effects

- Schulte et al. (2010). [The Chicxulub Asteroid Impact and Mass Extinction at the Cretaceous-Paleogene Boundary](https://doi.org/10.1126/science.1177265). *Science*. Cited 1,827 · free to read.
- Chase et al. (2000). [Simulated impacts of historical land cover changes on global climate in northern winter](https://doi.org/10.1007/s003820050007). *Climate Dynamics*. Cited 595.
- Schoene et al. (2014). [U-Pb geochronology of the Deccan Traps and relation to the end-Cretaceous mass extinction](https://doi.org/10.1126/science.aaa0118). *Science*. Cited 570.
- Estiarte et al. (2015). [Alteration of the phenology of leaf senescence and fall in winter deciduous species by climate change: effects on nutrient proficiency](https://doi.org/10.1111/gcb.12804). *Global Change Biology*. Cited 516 · free to read.
- Schaller et al. (2016). [Human influence on climate in the 2014 southern England winter floods and their impacts](https://doi.org/10.1038/nclimate2927). *Nature Climate Change*. Cited 364 · free to read.

**sim/cosmos.ts (comets)** — 3 sources; searched as: cometary delivery of water organics early Earth

- Todd et al. (2020). [Cometary Delivery of Hydrogen Cyanide to the Early Earth](https://doi.org/10.1089/ast.2019.2187). *Astrobiology*. Cited 66.
- Lammer et al. (2003). [Estimation of the past and present Martian water-ice reservoirs by isotopic constraints on exchange between the atmosphere and the surface](https://doi.org/10.1017/s1473550403001605). *International Journal of Astrobiology*. Cited 42.
- Brack et al. (1998). [Life on Mars: chemical arguments and clues from Martian meteorites](https://doi.org/10.1007/s007920050074). *Extremophiles*. Cited 40.

### Inside the planet

**sim/strange.ts, sim/simulation.ts (the core)** — 14 sources; searched as: geodynamo magnetic field generation core

- Olson et al. (1999). [Numerical modeling of the geodynamo: Mechanisms of field generation and equilibration](https://doi.org/10.1029/1999jb900013). *Journal of Geophysical Research Atmospheres*. Cited 316 · free to read.
- Kono et al. (2002). [RECENT GEODYNAMO SIMULATIONS AND OBSERVATIONS OF THE GEOMAGNETIC FIELD](https://doi.org/10.1029/2000rg000102). *Reviews of Geophysics*. Cited 262.
- Sakuraba et al. (2009). [Generation of a strong magnetic field using uniform heat flux at the surface of the core](https://doi.org/10.1038/ngeo643). *Nature Geoscience*. Cited 141.
- Nimmo (2002). [Why does Venus lack a magnetic field?](https://doi.org/10.1130/0091-7613(2002)030<0987:wdvlam>2.0.co;2). *Geology*. Cited 139.
- Tassin et al. (2021). [Geomagnetic semblance and dipolar–multipolar transition in top-heavy double-diffusive geodynamo models](https://doi.org/10.1093/gji/ggab161). *Geophysical Journal International*. Cited 56 · free to read.

**sim/strange.ts (the poles flip)** — 14 sources; searched as: geomagnetic reversal

- Glatzmaier et al. (1999). [The role of the Earth's mantle in controlling the frequency of geomagnetic reversals](https://doi.org/10.1038/44776). *Nature*. Cited 640.
- Cox (1969). [Geomagnetic Reversals](https://doi.org/10.1126/science.163.3864.237). *Science*. Cited 596.
- Laj et al. (1991). [Geomagnetic reversal paths](https://doi.org/10.1038/351447a0). *Nature*. Cited 330 · free to read.
- Smith et al. (1969). [Geomagnetic Reversal in Brunhes Normal Polarity Epoch](https://doi.org/10.1126/science.163.3867.565). *Science*. Cited 235.
- Cox (1975). [The frequency of geomagnetic reversals and the symmetry of the nondipole field](https://doi.org/10.1029/rg013i003p00035). *Reviews of Geophysics*. Cited 182.

**sim/simulation.ts (a stilled core thins the air)** — 14 sources; searched as: magnetosphere atmospheric escape planets

- Gunell et al. (2018). [Why an intrinsic magnetic field does not protect a planet against atmospheric escape](https://doi.org/10.1051/0004-6361/201832934). *Astronomy and Astrophysics*. Cited 164 · free to read.
- Egan et al. (2019). [Planetary magnetic field control of ion escape from weakly magnetized planets](https://doi.org/10.1093/mnras/stz1819). *Monthly Notices of the Royal Astronomical Society*. Cited 91 · free to read.
- Kislyakova et al. (2013). [XUV-Exposed, Non-Hydrostatic Hydrogen-Rich Upper Atmospheres of Terrestrial Planets. Part II: Hydrogen Coronae and Ion Escape](https://doi.org/10.1089/ast.2012.0958). *Astrobiology*. Cited 69 · free to read.
- Carolan et al. (2021). [The effects of magnetic fields on observational signatures of atmospheric escape in exoplanets: Double tail structures](https://doi.org/10.1093/mnras/stab2947). *Monthly Notices of the Royal Astronomical Society*. Cited 58 · free to read.
- Collinson et al. (2018). [Solar Wind Induced Waves in the Skies of Mars: Ionospheric Compression, Energization, and Escape Resulting From the Impact of Ultralow Frequency Magnetosonic Waves Generated Upstream of the Martian Bow Shock](https://doi.org/10.1029/2018ja025414). *Journal of Geophysical Research Space Physics*. Cited 58 · free to read.

**sim/geology.ts** — 28 sources; searched as: mantle convection plate tectonics onset, supercontinent cycle

- Nance et al. (2013). [The supercontinent cycle: A retrospective essay](https://doi.org/10.1016/j.gr.2012.12.026). *Gondwana Research*. Cited 818.
- Bradley (2011). [Secular trends in the geologic record and the supercontinent cycle](https://doi.org/10.1016/j.earscirev.2011.05.003). *Earth-Science Reviews*. Cited 395.
- Audet et al. (2011). [Dominant role of tectonic inheritance in supercontinent cycles](https://doi.org/10.1038/ngeo1080). *Nature Geoscience*. Cited 260.
- Barley et al. (1992). [Supercontinent cycles and the distribution of metal deposits through time](https://doi.org/10.1130/0091-7613(1992)020<0291:scatdo>2.3.co;2). *Geology*. Cited 250.
- Mitchell et al. (2021). [The supercontinent cycle](https://doi.org/10.1038/s43017-021-00160-0). *Nature Reviews Earth & Environment*. Cited 248 · free to read.

### Rock and land

**sim/geology.ts (uplift)** — 14 sources; searched as: plate tectonics mountain building orogeny

- Chatterjee et al. (2012). [The longest voyage: Tectonic, magmatic, and paleoclimatic evolution of the Indian plate during its northward flight from Gondwana to Asia](https://doi.org/10.1016/j.gr.2012.07.001). *Gondwana Research*. Cited 605.
- Farías et al. (2010). [Crustal‐scale structural architecture in central Chile based on seismicity and surface geology: Implications for Andean mountain building](https://doi.org/10.1029/2009tc002480). *Tectonics*. Cited 183 · free to read.
- Carter et al. (2007). [Was the Indosinian orogeny a Triassic mountain building or a thermotectonic reactivation event?](https://doi.org/10.1016/j.crte.2007.08.011). *Comptes Rendus Géoscience*. Cited 176 · free to read.
- Dobretsov et al. (1996). [Meso- and Cenozoic Tectonics of the Central Asian Mountain Belt: Effects of Lithospheric Plate Interaction and Mantle Plumes](https://doi.org/10.1080/00206819709465345). *International Geology Review*. Cited 134.
- Faccenna et al. (2013). [Mountain building and mantle dynamics](https://doi.org/10.1002/tect.20012). *Tectonics*. Cited 131 · free to read.

**sim/geology.ts (hotspots)** — 14 sources; searched as: hotspot volcanism mantle plume island chains

- Geldmacher et al. (2005). [New 40Ar /39Ar age and geochemical data from seamounts in the Canary and Madeira volcanic provinces: Support for the mantle plume hypothesis](https://doi.org/10.1016/j.epsl.2005.04.037). *Earth and Planetary Science Letters*. Cited 265.
- Rison et al. (1983). [Helium isotopes and mantle volatiles in Loihi Seamount and Hawaiian Island basalts and xenoliths](https://doi.org/10.1016/0012-821x(83)90155-3). *Earth and Planetary Science Letters*. Cited 233.
- Storey et al. (1988). [Geochemical evidence for plume—mantle interactions beneath Kerguelen and Heard Islands, Indian Ocean](https://doi.org/10.1038/336371a0). *Nature*. Cited 134.
- Huang et al. (2011). [Geochemical zoning of volcanic chains associated with Pacific hotspots](https://doi.org/10.1038/ngeo1263). *Nature Geoscience*. Cited 118.
- Griffiths et al. (1991). [On the dynamics of long-lived plume conduits in the convecting mantle](https://doi.org/10.1016/0012-821x(91)90162-b). *Earth and Planetary Science Letters*. Cited 116.

**sim/simulation.ts (eruptions)** — 14 sources; searched as: volcanic eruption climate sulfate aerosol cooling

- Robock (2000). [Volcanic eruptions and climate](https://doi.org/10.1029/1998rg000054). *Reviews of Geophysics*. Cited 3,210.
- Driscoll et al. (2012). [Coupled Model Intercomparison Project 5 (CMIP5) simulations of climate following volcanic eruptions](https://doi.org/10.1029/2012jd017607). *Journal of Geophysical Research Atmospheres*. Cited 327 · free to read.
- Oman et al. (2005). [Climatic response to high‐latitude volcanic eruptions](https://doi.org/10.1029/2004jd005487). *Journal of Geophysical Research Atmospheres*. Cited 267.
- Stenchikov et al. (2006). [Arctic Oscillation response to volcanic eruptions in the IPCC AR4 climate models](https://doi.org/10.1029/2005jd006286). *Journal of Geophysical Research Atmospheres*. Cited 263 · free to read.
- Proctor et al. (2018). [Estimating global agricultural effects of geoengineering using volcanic eruptions](https://doi.org/10.1038/s41586-018-0417-3). *Nature*. Cited 205.

**sim/simulation.ts (super-eruptions)** — 14 sources; searched as: large igneous province mass extinction

- Wignall (2001). [Large igneous provinces and mass extinctions](https://doi.org/10.1016/s0012-8252(00)00037-4). *Earth-Science Reviews*. Cited 1,346.
- Zhou et al. (2002). [A temporal link between the Emeishan large igneous province (SW China) and the end-Guadalupian mass extinction](https://doi.org/10.1016/s0012-821x(01)00608-2). *Earth and Planetary Science Letters*. Cited 641.
- Bond et al. (2016). [On the causes of mass extinctions](https://doi.org/10.1016/j.palaeo.2016.11.005). *Palaeogeography Palaeoclimatology Palaeoecology*. Cited 602 · free to read.
- Shellnutt (2013). [The Emeishan large igneous province: A synthesis](https://doi.org/10.1016/j.gsf.2013.07.003). *Geoscience Frontiers*. Cited 468 · free to read.
- Ernst et al. (2004). [Frontiers in large igneous province research](https://doi.org/10.1016/j.lithos.2004.09.004). *Lithos*. Cited 368.

**sim/simulation.ts (earthquakes, tsunamis)** — 14 sources; searched as: earthquake fault rupture tsunami generation

- Wang et al. (2006). [An analysis of 2004 Sumatra earthquake fault plane mechanisms and Indian Ocean tsunami](https://doi.org/10.1080/00221686.2006.9521671). *Journal of Hydraulic Research*. Cited 305.
- Okal et al. (2009). [The 1956 earthquake and tsunami in Amorgos, Greece](https://doi.org/10.1111/j.1365-246x.2009.04237.x). *Geophysical Journal International*. Cited 174 · free to read.
- Baba et al. (2006). [High precision slip distribution of the 1944 Tonankai earthquake inferred from tsunami waveforms: Possible slip on a splay fault](https://doi.org/10.1016/j.tecto.2006.02.015). *Tectonophysics*. Cited 147.
- Lay et al. (2011). [The 25 October 2010 Mentawai tsunami earthquake (Mw7.8) and the tsunami hazard presented by shallow megathrust ruptures](https://doi.org/10.1029/2010gl046552). *Geophysical Research Letters*. Cited 142 · free to read.
- Yamazaki et al. (2011). [Modeling near-field tsunami observations to improve finite-fault slip models for the 11 March 2011 Tohoku earthquake](https://doi.org/10.1029/2011gl049130). *Geophysical Research Letters*. Cited 137 · free to read.

**sim/geology.ts (erosion, canyons)** — 14 sources; searched as: erosion landscape evolution river incision

- Whipple et al. (2000). [River incision into bedrock: Mechanics and relative efficacy of plucking, abrasion, and cavitation](https://doi.org/10.1130/0016-7606(2000)112<490:riibma>2.0.co;2). *Geological Society of America Bulletin*. Cited 813.
- Whipple et al. (2002). [Implications of sediment‐flux‐dependent river incision models for landscape evolution](https://doi.org/10.1029/2000jb000044). *Journal of Geophysical Research Atmospheres*. Cited 739 · free to read.
- Larsen et al. (2012). [Landslide erosion coupled to tectonics and river incision](https://doi.org/10.1038/ngeo1479). *Nature Geoscience*. Cited 539.
- Snyder et al. (2003). [Importance of a stochastic distribution of floods and erosion thresholds in the bedrock river incision problem](https://doi.org/10.1029/2001jb001655). *Journal of Geophysical Research Atmospheres*. Cited 301.
- Ouimet et al. (2007). [The influence of large landslides on river incision in a transient landscape: Eastern margin of the Tibetan Plateau (Sichuan, China)](https://doi.org/10.1130/b26136.1). *Geological Society of America Bulletin*. Cited 286.

**sim/geology.ts (fjords)** — 14 sources; searched as: glacial erosion fjord formation

- Powell et al. (1989). [Glacimarine sedimentary processes, facies and morphology of the south-southeast Alaska shelf and fjords](https://doi.org/10.1016/0025-3227(89)90160-6). *Marine Geology*. Cited 298.
- Steer et al. (2012). [Bimodal Plio–Quaternary glacial erosion of fjords and low-relief surfaces in Scandinavia](https://doi.org/10.1038/ngeo1549). *Nature Geoscience*. Cited 130.
- Baode et al. (1986). [Glacial sediments and erosional pavements near the Cambrian—Precambrian boundary in western Henan Province, China](https://doi.org/10.1144/gsjgs.143.2.0311). *Journal of the Geological Society*. Cited 62.
- Normandeau et al. (2019). [Retreat Pattern of Glaciers Controls the Occurrence of Turbidity Currents on High‐Latitude Fjord Deltas (Eastern Baffin Island)](https://doi.org/10.1029/2018jf004970). *Journal of Geophysical Research Earth Surface*. Cited 52 · free to read.
- Skov et al. (2020). [Constraints from cosmogenic nuclides on the glaciation and erosion history of Dove Bugt, northeast Greenland](https://doi.org/10.1130/b35410.1). *Geological Society of America Bulletin*. Cited 33.

**sim/simulation.ts (the sea's level)** — 14 sources; searched as: sea level change ice volume

- Shackleton (1987). [Oxygen isotopes, ice volume and sea level](https://doi.org/10.1016/0277-3791(87)90003-5). *Quaternary Science Reviews*. Cited 1,683.
- Huybrechts (2002). [Sea-level changes at the LGM from ice-dynamic reconstructions of the Greenland and Antarctic ice sheets during the glacial cycles](https://doi.org/10.1016/s0277-3791(01)00082-8). *Quaternary Science Reviews*. Cited 717 · free to read.
- Dutton et al. (2012). [Ice Volume and Sea Level During the Last Interglacial](https://doi.org/10.1126/science.1205749). *Science*. Cited 646.
- Miller et al. (2011). [A 180-Million-Year Record of Sea Level and Ice Volume Variations from Continental Margin and Deep-Sea Isotopic Records](https://doi.org/10.5670/oceanog.2011.26). *Oceanography*. Cited 537 · free to read.
- García-Soto et al. (2021). [An Overview of Ocean Climate Change Indicators: Sea Surface Temperature, Ocean Heat Content, Ocean pH, Dissolved Oxygen Concentration, Arctic Sea Ice Extent, Thickness and Volume, Sea Level and Strength of the AMOC (Atlantic Meridional Overturning Circulation)](https://doi.org/10.3389/fmars.2021.642372). *Frontiers in Marine Science*. Cited 357 · free to read.

**sim/geology.ts** — 28 sources; searched as: mantle convection plate tectonics onset, supercontinent cycle

- Nance et al. (2013). [The supercontinent cycle: A retrospective essay](https://doi.org/10.1016/j.gr.2012.12.026). *Gondwana Research*. Cited 818.
- Bradley (2011). [Secular trends in the geologic record and the supercontinent cycle](https://doi.org/10.1016/j.earscirev.2011.05.003). *Earth-Science Reviews*. Cited 395.
- Audet et al. (2011). [Dominant role of tectonic inheritance in supercontinent cycles](https://doi.org/10.1038/ngeo1080). *Nature Geoscience*. Cited 260.
- Barley et al. (1992). [Supercontinent cycles and the distribution of metal deposits through time](https://doi.org/10.1130/0091-7613(1992)020<0291:scatdo>2.3.co;2). *Geology*. Cited 250.
- Mitchell et al. (2021). [The supercontinent cycle](https://doi.org/10.1038/s43017-021-00160-0). *Nature Reviews Earth & Environment*. Cited 248 · free to read.

**the fossils overlay, the rock layers** — 14 sources; searched as: fossilization taphonomy fossil record

- Raff et al. (2006). [Experimental taphonomy shows the feasibility of fossil embryos](https://doi.org/10.1073/pnas.0601536103). *Proceedings of the National Academy of Sciences*. Cited 125 · free to read.
- Briggs et al. (2000). [The biomolecular paleontology of continental fossils](https://doi.org/10.1017/s0094837300026920). *Paleobiology*. Cited 120.
- Butler et al. (2015). [Experimental taphonomy of Artemia reveals the role of endogenous microbes in mediating decay and fossilization](https://doi.org/10.1098/rspb.2015.0476). *Proceedings of the Royal Society B Biological Sciences*. Cited 115 · free to read.
- Tütken et al. (2011). [Nd and Sr isotope compositions in modern and fossil bones – Proxies for vertebrate provenance and taphonomy](https://doi.org/10.1016/j.gca.2011.07.024). *Geochimica et Cosmochimica Acta*. Cited 82.
- Suarez et al. (2010). [Heterogeneous rare earth element (REE) patterns and concentrations in a fossil bone: Implications for the use of REE in vertebrate taphonomy and fossilization history](https://doi.org/10.1016/j.gca.2010.02.023). *Geochimica et Cosmochimica Acta*. Cited 73.

### Air and climate

**sim/climate.ts (the thermostat)** — 14 sources; searched as: carbon-silicate cycle weathering climate regulation

- Maher et al. (2014). [Hydrologic Regulation of Chemical Weathering and the Geologic Carbon Cycle](https://doi.org/10.1126/science.1250770). *Science*. Cited 714.
- Isson et al. (2020). [Evolution of the Global Carbon Cycle and Climate Regulation on Earth](https://doi.org/10.1029/2018gb006061). *Global Biogeochemical Cycles*. Cited 243 · free to read.
- Jacobson et al. (2015). [Silicate versus carbonate weathering in Iceland: New insights from Ca isotopes](https://doi.org/10.1016/j.epsl.2015.01.030). *Earth and Planetary Science Letters*. Cited 157 · free to read.
- Coogan et al. (2013). [Evidence that low‐temperature oceanic hydrothermal systems play an important role in the silicate‐carbonate weathering cycle and long‐term climate regulation](https://doi.org/10.1002/ggge.20113). *Geochemistry Geophysics Geosystems*. Cited 155 · free to read.
- Colbourn et al. (2015). [The time scale of the silicate weathering negative feedback on atmospheric CO 2](https://doi.org/10.1002/2014gb005054). *Global Biogeochemical Cycles*. Cited 145 · free to read.

**sim/climate.ts (greenhouse)** — 14 sources; searched as: greenhouse effect radiative forcing carbon dioxide

- Sitch et al. (2007). [Indirect radiative forcing of climate change through ozone effects on the land-carbon sink](https://doi.org/10.1038/nature06059). *Nature*. Cited 1,172.
- Betts et al. (2007). [Projected increase in continental runoff due to plant responses to increasing carbon dioxide](https://doi.org/10.1038/nature06045). *Nature*. Cited 739.
- Ahmed et al. (2019). [Recent advances in carbon-based renewable adsorbent for selective carbon dioxide capture and separation-A review](https://doi.org/10.1016/j.jclepro.2019.118409). *Journal of Cleaner Production*. Cited 370 · free to read.
- Krupa et al. (1989). [The Greenhouse effect: Impacts of ultraviolet-B (UV-B) radiation, carbon dioxide (CO2), and ozone (O3) on vegetation](https://doi.org/10.1016/0269-7491(89)90166-8). *Environmental Pollution*. Cited 343.
- Feldman et al. (2015). [Observational determination of surface radiative forcing by CO2 from 2000 to 2010](https://doi.org/10.1038/nature14240). *Nature*. Cited 297 · free to read.

**sim/climate.ts, goals (snowball and thaw)** — 14 sources; searched as: snowball Earth glaciation

- Hoffman et al. (1998). [A Neoproterozoic Snowball Earth](https://doi.org/10.1126/science.281.5381.1342). *Science*. Cited 3,033.
- Fairchild et al. (2007). [Neoproterozoic glaciation in the Earth System](https://doi.org/10.1144/0016-76492006-191). *Journal of the Geological Society*. Cited 276.
- Schrag et al. (2002). [On the initiation of a snowball Earth](https://doi.org/10.1029/2001gc000219). *Geochemistry Geophysics Geosystems*. Cited 253.
- Kendall et al. (2004). [Constraints on the timing of Marinoan ?Snowball Earth? glaciation by 187Re?187Os dating of a Neoproterozoic, post-glacial black shale in Western Canada](https://doi.org/10.1016/j.epsl.2004.04.004). *Earth and Planetary Science Letters*. Cited 219.
- Halverson et al. (2002). [A major perturbation of the carbon cycle before the Ghaub glaciation (Neoproterozoic) in Namibia: Prelude to snowball Earth?](https://doi.org/10.1029/2001gc000244). *Geochemistry Geophysics Geosystems*. Cited 178 · free to read.

**sim/climate.ts (ice)** — 14 sources; searched as: ice-albedo feedback climate sensitivity

- Curry et al. (1995). [Sea Ice-Albedo Climate Feedback Mechanism](https://doi.org/10.1175/1520-0442(1995)008<0240:siacfm>2.0.co;2). *Journal of Climate*. Cited 799.
- Hall (2004). [The Role of Surface Albedo Feedback in Climate](https://doi.org/10.1175/1520-0442(2004)017<1550:trosaf>2.0.co;2). *Journal of Climate*. Cited 587 · free to read.
- Ingram et al. (1989). [Modeling climate change: An assessment of sea ice and surface albedo feedbacks](https://doi.org/10.1029/jd094id06p08609). *Journal of Geophysical Research Atmospheres*. Cited 203.
- Andrews et al. (2019). [Forcings, Feedbacks, and Climate Sensitivity in HadGEM3‐GC3.1 and UKESM1](https://doi.org/10.1029/2019ms001866). *Journal of Advances in Modeling Earth Systems*. Cited 187 · free to read.
- Farnsworth et al. (2019). [Climate Sensitivity on Geological Timescales Controlled by Nonlinear Feedbacks and Ocean Circulation](https://doi.org/10.1029/2019gl083574). *Geophysical Research Letters*. Cited 176 · free to read.

**sim/climate.ts (winds)** — 14 sources; searched as: atmospheric circulation Hadley cell

- Frierson et al. (2007). [Width of the Hadley cell in simple and comprehensive general circulation models](https://doi.org/10.1029/2007gl031115). *Geophysical Research Letters*. Cited 320 · free to read.
- Wang (2002). [Atmospheric Circulation Cells Associated with the El Niño–Southern Oscillation](https://doi.org/10.1175/1520-0442(2002)015<0399:accawt>2.0.co;2). *Journal of Climate*. Cited 306.
- Trenberth et al. (2003). [Seamless Poleward Atmospheric Energy Transports and Implications for the Hadley Circulation](https://doi.org/10.1175/1520-0442(2003)016<3706:spaeta>2.0.co;2). *Journal of Climate*. Cited 273 · free to read.
- Wang (2002). [Atlantic Climate Variability and Its Associated Atmospheric Circulation Cells](https://doi.org/10.1175/1520-0442(2002)015<1516:acvaia>2.0.co;2). *Journal of Climate*. Cited 259.
- Mitas et al. (2005). [Has the Hadley cell been strengthening in recent decades?](https://doi.org/10.1029/2004gl021765). *Geophysical Research Letters*. Cited 241.

**sim/climate.ts (currents)** — 14 sources; searched as: ocean circulation thermohaline

- Haug et al. (1998). [Effect of the formation of the Isthmus of Panama on Atlantic Ocean thermohaline circulation](https://doi.org/10.1038/31447). *Nature*. Cited 1,143.
- Delworth et al. (1993). [Interdecadal Variations of the Thermohaline Circulation in a Coupled Ocean-Atmosphere Model](https://doi.org/10.1175/1520-0442(1993)006<1993:ivottc>2.0.co;2). *Journal of Climate*. Cited 870.
- Knorr et al. (2003). [Southern Ocean origin for the resumption of Atlantic thermohaline circulation during deglaciation](https://doi.org/10.1038/nature01855). *Nature*. Cited 399 · free to read.
- Schiller et al. (1997). [The stability of the North Atlantic thermohaline circulation in a coupled ocean-atmosphere general circulation model](https://doi.org/10.1007/s003820050169). *Climate Dynamics*. Cited 332 · free to read.
- Piotrowski et al. (2004). [Intensification and variability of ocean thermohaline circulation through the last deglaciation](https://doi.org/10.1016/j.epsl.2004.06.002). *Earth and Planetary Science Letters*. Cited 291.

**sim/plants.ts (oxygen)** — 14 sources; searched as: great oxidation event atmospheric oxygen

- Planavsky et al. (2014). [Evidence for oxygenic photosynthesis half a billion years before the Great Oxidation Event](https://doi.org/10.1038/ngeo2122). *Nature Geoscience*. Cited 718 · free to read.
- Gumsley et al. (2017). [Timing and tempo of the Great Oxidation Event](https://doi.org/10.1073/pnas.1608824114). *Proceedings of the National Academy of Sciences*. Cited 588 · free to read.
- Konhauser et al. (2009). [Oceanic nickel depletion and a methanogen famine before the Great Oxidation Event](https://doi.org/10.1038/nature07858). *Nature*. Cited 566.
- Schirrmeister et al. (2013). [Evolution of multicellularity coincided with increased diversification of cyanobacteria and the Great Oxidation Event](https://doi.org/10.1073/pnas.1209927110). *Proceedings of the National Academy of Sciences*. Cited 425 · free to read.
- Konhauser et al. (2011). [Aerobic bacterial pyrite oxidation and acid rock drainage during the Great Oxidation Event](https://doi.org/10.1038/nature10511). *Nature*. Cited 401.

**sim/creatures.ts (an age of giants)** — 9 sources; searched as: atmospheric oxygen animal body size evolution

- Burger et al. (2008). [APPLICATION OF TRACKING AND DATA-LOGGING TECHNOLOGY IN RESEARCH AND CONSERVATION OF SEABIRDS](https://doi.org/10.1525/auk.2008.1408). *The Auk*. Cited 329 · free to read.
- Farmer (2015). [The Evolution of Unidirectional Pulmonary Airflow](https://doi.org/10.1152/physiol.00056.2014). *Physiology*. Cited 76.
- Vize et al. (2004). [A Homeric view of kidney evolution: A reprint of H.W. Smith's classic essay with a new introduction](https://doi.org/10.1002/ar.a.20017). *The Anatomical Record Part A Discoveries in Molecular Cellular and Evolutionary Biology*. Cited 44.
- Gaidos et al. (2007). [The Precambrian emergence of animal life: a geobiological perspective](https://doi.org/10.1111/j.1472-4669.2007.00125.x). *Geobiology*. Cited 38.
- Flamholz et al. (2020). [Cell biology of photosynthesis over geologic time](https://doi.org/10.1016/j.cub.2020.01.076). *Current Biology*. Cited 33 · free to read.

**sim/simulation.ts (flares, radiation)** — 14 sources; searched as: ozone layer ultraviolet radiation life

- Andrady et al. (1998). [Effects of increased solar ultraviolet radiation on materials](https://doi.org/10.1016/s1011-1344(98)00188-2). *Journal of Photochemistry and Photobiology B Biology*. Cited 501.
- Segura et al. (2003). [Ozone Concentrations and Ultraviolet Fluxes on Earth-Like Planets Around Other Stars](https://doi.org/10.1089/153110703322736024). *Astrobiology*. Cited 426.
- Day et al. (1992). [Are some plant life forms more effective than others in screening out ultraviolet-B radiation?](https://doi.org/10.1007/bf00317843). *Oecologia*. Cited 279.
- Barnes et al. (2022). [Environmental effects of stratospheric ozone depletion, UV radiation, and interactions with climate change: UNEP Environmental Effects Assessment Panel, Update 2021](https://doi.org/10.1007/s43630-022-00176-5). *Photochemical & Photobiological Sciences*. Cited 134 · free to read.
- Hansson (2000). [Induced pigmentation in zooplankton: a trade–off between threats from predation and ultraviolet radiation](https://doi.org/10.1098/rspb.2000.1287). *Proceedings of the Royal Society B Biological Sciences*. Cited 130 · free to read.

**sim/climate.ts** — 14 sources; searched as: paleoclimate Phanerozoic temperature

- Zheng et al. (2024). [Using deep learning to integrate paleoclimate and global biogeochemistry over the Phanerozoic Eon](https://doi.org/10.5194/gmd-17-5413-2024). *Geoscientific model development*. Cited 13 · free to read.
- Payne et al. (2016). [The response of Phanerozoic surface temperature to variations in atmospheric oxygen concentration](https://doi.org/10.1002/2016jd025459). *Journal of Geophysical Research Atmospheres*. Cited 8.
- Jaffrés et al. (2007). [The oxygen isotope evolution of seawater: A critical review of a long-standing controversy and an improved geological water cycle model for the past 3.4 billion years](https://doi.org/10.1016/j.earscirev.2007.04.002). *Earth-Science Reviews*. Cited 448 · free to read.
- Cui et al. (2014). [Global warming and the end-Permian extinction event: Proxy and modeling perspectives](https://doi.org/10.1016/j.earscirev.2014.04.007). *Earth-Science Reviews*. Cited 149 · free to read.
- Goldberg et al. (2021). [A high-resolution record of early Paleozoic climate](https://doi.org/10.1073/pnas.2013083118). *Proceedings of the National Academy of Sciences*. Cited 147 · free to read.

**sim/climate.ts (rain)** — 14 sources; searched as: precipitation patterns monsoon dynamics

- Sinha et al. (2011). [The leading mode of Indian Summer Monsoon precipitation variability during the last millennium](https://doi.org/10.1029/2011gl047713). *Geophysical Research Letters*. Cited 320 · free to read.
- Cai et al. (2018). [Spatial-seasonal patterns reveal large-scale atmospheric controls on Asian Monsoon precipitation water isotope ratios](https://doi.org/10.1016/j.epsl.2018.09.028). *Earth and Planetary Science Letters*. Cited 119 · free to read.
- Malik et al. (2010). [Spatial structures and directionalities in Monsoonal precipitation over South Asia](https://doi.org/10.5194/npg-17-371-2010). *Nonlinear processes in geophysics*. Cited 108 · free to read.
- Akinsanola et al. (2015). [Assessing the Capabilities of Three Regional Climate Models over CORDEX Africa in Simulating West African Summer Monsoon Precipitation](https://doi.org/10.1155/2015/935431). *Advances in Meteorology*. Cited 90 · free to read.
- Scarsoglio et al. (2013). [Climate Dynamics: A Network-Based Approach for the Analysis of Global Precipitation](https://doi.org/10.1371/journal.pone.0071129). *PLoS ONE*. Cited 87 · free to read.

**sim/simulation.ts (wildfire)** — 10 sources; searched as: wildfire fire ecology regrowth

- Zinck et al. (2009). [Unifying Wildfire Models from Ecology and Statistical Physics](https://doi.org/10.1086/605959). *The American Naturalist*. Cited 78.
- Packham et al. (2002). [Macrofungal diversity and community ecology in mature and regrowth wet eucalypt forest in Tasmania: A multivariate study](https://doi.org/10.1046/j.1442-9993.2002.01167.x). *Austral Ecology*. Cited 68.
- Benyon et al. (2012). [Ground and satellite-based assessments of wet eucalypt forest survival and regeneration for predicting long-term hydrological responses to a large wildfire](https://doi.org/10.1016/j.foreco.2012.04.003). *Forest Ecology and Management*. Cited 68.
- Synnott et al. (2021). [Evidence for widespread wildfires and their environmental impact in the Late Cretaceous Canadian Arctic](https://doi.org/10.1016/j.gloplacha.2021.103515). *Global and Planetary Change*. Cited 22.
- Mitchell et al. (2023). [Fire, flammability and functional traits at the forefront of global change ecology](https://doi.org/10.1111/1365-2435.14432). *Functional Ecology*. Cited 8 · free to read.

**sim/simulation.ts (drought)** — 14 sources; searched as: drought ecological impacts

- Vicente-Serrano et al. (2012). [Performance of Drought Indices for Ecological, Agricultural, and Hydrological Applications](https://doi.org/10.1175/2012ei000434.1). *Earth Interactions*. Cited 1,042.
- Bradford et al. (2020). [Robust ecological drought projections for drylands in the 21st century](https://doi.org/10.1111/gcb.15075). *Global Change Biology*. Cited 305.
- Bogale et al. (2022). [Drought vulnerability and impacts of climate change on livestock production and productivity in different agro-Ecological zones of Ethiopia](https://doi.org/10.1080/09712119.2022.2103563). *Journal of Applied Animal Research*. Cited 203 · free to read.
- Salmon et al. (2019). [Drought impacts on tree phloem: from cell-level responses to ecological significance](https://doi.org/10.1093/treephys/tpy153). *Tree Physiology*. Cited 118 · free to read.
- Tomasella et al. (2012). [The droughts of 1997 and 2005 in Amazonia: floodplain hydrology and its potential ecological and human impacts](https://doi.org/10.1007/s10584-012-0508-3). *Climatic Change*. Cited 90.

### Origin of life

**sim/plants.ts (vents), the first life** — 14 sources; searched as: origin of life hydrothermal vents

- Martin et al. (2008). [Hydrothermal vents and the origin of life](https://doi.org/10.1038/nrmicro1991). *Nature Reviews Microbiology*. Cited 1,868.
- Baross et al. (1985). [Submarine hydrothermal vents and associated gradient environments as sites for the origin and evolution of life](https://doi.org/10.1007/bf01808177). *Origins of Life and Evolution of Biospheres*. Cited 706 · free to read.
- Dick (2019). [The microbiomes of deep-sea hydrothermal vents: distributed globally, shaped locally](https://doi.org/10.1038/s41579-019-0160-2). *Nature Reviews Microbiology*. Cited 445.
- Sojo et al. (2016). [The Origin of Life in Alkaline Hydrothermal Vents](https://doi.org/10.1089/ast.2015.1406). *Astrobiology*. Cited 400.
- Herschy et al. (2014). [An Origin-of-Life Reactor to Simulate Alkaline Hydrothermal Vents](https://doi.org/10.1007/s00239-014-9658-4). *Journal of Molecular Evolution*. Cited 217 · free to read.

**the first life** — 28 sources; searched as: RNA world hypothesis, prebiotic chemistry abiogenesis

- Bernhardt (2012). [The RNA world hypothesis: the worst theory of the early evolution of life (except for all the others)a](https://doi.org/10.1186/1745-6150-7-23). *Biology Direct*. Cited 326 · free to read.
- Neveu et al. (2013). [The “Strong” RNA World Hypothesis: Fifty Years Old](https://doi.org/10.1089/ast.2012.0868). *Astrobiology*. Cited 280.
- Ranjan et al. (2017). [The Surface UV Environment on Planets Orbiting M Dwarfs: Implications for Prebiotic Chemistry and the Need for Experimental Follow-up](https://doi.org/10.3847/1538-4357/aa773e). *The Astrophysical Journal*. Cited 163 · free to read.
- Orgel (2003). [Some Consequences of the RNA World Hypothesis](https://doi.org/10.1023/a:1024616317965). *Origins of Life and Evolution of Biospheres*. Cited 136.
- Ranjan et al. (2017). [Constraints on the Early Terrestrial Surface UV Environment Relevant to Prebiotic Chemistry](https://doi.org/10.1089/ast.2016.1519). *Astrobiology*. Cited 100 · free to read.

**the first life, microbes** — 14 sources; searched as: earliest evidence of life microfossils stromatolites, photosynthesis evolution cyanobacteria

- Homann (2019). [Earliest life on Earth: Evidence from the Barberton Greenstone Belt, South Africa](https://doi.org/10.1016/j.earscirev.2019.102888). *Earth-Science Reviews*. Cited 115 · free to read.
- Wacey (2012). [Earliest evidence for life on Earth: an Australian perspective](https://doi.org/10.1080/08120099.2011.592989). *Australian Journal of Earth Sciences*. Cited 26.
- Blankenship (2010). [Early Evolution of Photosynthesis](https://doi.org/10.1104/pp.110.161687). *PLANT PHYSIOLOGY*. Cited 477 · free to read.
- Djokic et al. (2017). [Earliest signs of life on land preserved in ca. 3.5 Ga hot spring deposits](https://doi.org/10.1038/ncomms15263). *Nature Communications*. Cited 436 · free to read.
- Pearce et al. (2018). [Constraining the Time Interval for the Origin of Life on Earth](https://doi.org/10.1089/ast.2017.1674). *Astrobiology*. Cited 167 · free to read.

**sim/plants.ts** — 14 sources; searched as: earliest evidence of life microfossils stromatolites, photosynthesis evolution cyanobacteria

- Soo et al. (2017). [On the origins of oxygenic photosynthesis and aerobic respiration in Cyanobacteria](https://doi.org/10.1126/science.aal3794). *Science*. Cited 444.
- Sánchez‐Baracaldo et al. (2019). [On the origin of oxygenic photosynthesis and Cyanobacteria](https://doi.org/10.1111/nph.16249). *New Phytologist*. Cited 379 · free to read.
- Dagan et al. (2012). [Genomes of Stigonematalean Cyanobacteria (Subsection V) and the Evolution of Oxygenic Photosynthesis from Prokaryotes to Plastids](https://doi.org/10.1093/gbe/evs117). *Genome Biology and Evolution*. Cited 278 · free to read.
- Johnson et al. (2013). [Manganese-oxidizing photosynthesis before the rise of cyanobacteria](https://doi.org/10.1073/pnas.1305530110). *Proceedings of the National Academy of Sciences*. Cited 264 · free to read.
- Badger et al. (1994). [Measurement of CO2 and HCO3- fluxes in cyanobacteria and microalgae during steady-state photosynthesis](https://doi.org/10.1111/j.1399-3054.1994.tb08811.x). *Physiologia Plantarum*. Cited 176.

### Cells

**sim/creatures.ts (complex cells)** — 14 sources; searched as: endosymbiosis origin of eukaryotes mitochondria

- Lang et al. (1999). [Mitochondrial Genome Evolution and the Origin of Eukaryotes](https://doi.org/10.1146/annurev.genet.33.1.351). *Annual Review of Genetics*. Cited 887.
- Martin et al. (2015). [Endosymbiotic theories for eukaryote origin](https://doi.org/10.1098/rstb.2014.0330). *Philosophical Transactions of the Royal Society B Biological Sciences*. Cited 706 · free to read.
- Martin et al. (2001). [An Overview of Endosymbiotic Models for the Origins of Eukaryotes, Their ATP-Producing Organelles (Mitochondria and Hydrogenosomes), and Their Heterotrophic Lifestyle](https://doi.org/10.1515/bc.2001.187). *Biological Chemistry*. Cited 265.
- Taylor (1974). [II. IMPLICATIONS AND EXTENSIONS OF THE SERIAL ENDOSYMBIOSIS THEORY OF THE ORIGIN OF EUKARYOTES](https://doi.org/10.2307/1218702). *Taxon*. Cited 238.
- Richards et al. (2006). [Evolution of the Isd11–IscS Complex Reveals a Single α-Proteobacterial Endosymbiosis for All Eukaryotes](https://doi.org/10.1093/molbev/msl001). *Molecular Biology and Evolution*. Cited 80 · free to read.

**sim/creatures.ts (first animals)** — 14 sources; searched as: origin of multicellularity

- Bonner (1998). [The origins of multicellularity](https://doi.org/10.1002/(sici)1520-6602(1998)1:1<27::aid-inbi4>3.0.co;2-6). *Integrative Biology Issues News and Reviews*. Cited 463.
- Schirrmeister et al. (2011). [The origin of multicellularity in cyanobacteria](https://doi.org/10.1186/1471-2148-11-45). *BMC Evolutionary Biology*. Cited 368 · free to read.
- Rokas (2008). [The Origins of Multicellularity and the Early History of the Genetic Toolkit For Animal Development](https://doi.org/10.1146/annurev.genet.42.110807.091513). *Annual Review of Genetics*. Cited 341.
- Ruiz‐Trillo et al. (2007). [The origins of multicellularity: a multi-taxon genome initiative](https://doi.org/10.1016/j.tig.2007.01.005). *Trends in Genetics*. Cited 229.
- Ratcliff et al. (2015). [Origins of multicellular evolvability in snowflake yeast](https://doi.org/10.1038/ncomms7102). *Nature Communications*. Cited 218 · free to read.

**sim/plants.ts** — 14 sources; searched as: earliest evidence of life microfossils stromatolites, photosynthesis evolution cyanobacteria

- Soo et al. (2017). [On the origins of oxygenic photosynthesis and aerobic respiration in Cyanobacteria](https://doi.org/10.1126/science.aal3794). *Science*. Cited 444.
- Sánchez‐Baracaldo et al. (2019). [On the origin of oxygenic photosynthesis and Cyanobacteria](https://doi.org/10.1111/nph.16249). *New Phytologist*. Cited 379 · free to read.
- Dagan et al. (2012). [Genomes of Stigonematalean Cyanobacteria (Subsection V) and the Evolution of Oxygenic Photosynthesis from Prokaryotes to Plastids](https://doi.org/10.1093/gbe/evs117). *Genome Biology and Evolution*. Cited 278 · free to read.
- Johnson et al. (2013). [Manganese-oxidizing photosynthesis before the rise of cyanobacteria](https://doi.org/10.1073/pnas.1305530110). *Proceedings of the National Academy of Sciences*. Cited 264 · free to read.
- Badger et al. (1994). [Measurement of CO2 and HCO3- fluxes in cyanobacteria and microalgae during steady-state photosynthesis](https://doi.org/10.1111/j.1399-3054.1994.tb08811.x). *Physiologia Plantarum*. Cited 176.

**sim/genetics.ts (mutation)** — 14 sources; searched as: DNA mutation rate evolution

- Drake (1991). [A constant rate of spontaneous mutation in DNA-based microbes.](https://doi.org/10.1073/pnas.88.16.7160). *Proceedings of the National Academy of Sciences*. Cited 1,393 · free to read.
- Lynch et al. (2016). [Genetic drift, selection and the evolution of the mutation rate](https://doi.org/10.1038/nrg.2016.104). *Nature Reviews Genetics*. Cited 1,057.
- Denamur et al. (2006). [Evolution of mutation rates in bacteria](https://doi.org/10.1111/j.1365-2958.2006.05150.x). *Molecular Microbiology*. Cited 483 · free to read.
- Sung et al. (2012). [Drift-barrier hypothesis and mutation-rate evolution](https://doi.org/10.1073/pnas.1216223109). *Proceedings of the National Academy of Sciences*. Cited 457 · free to read.
- Pál et al. (2007). [Coevolution with viruses drives the evolution of bacterial mutation rates](https://doi.org/10.1038/nature06350). *Nature*. Cited 375.

**sim/simulation.ts (radiation)** — 14 sources; searched as: ionizing radiation mutagenesis

- Wood et al. (1990). [Mechanistic studies of ionizing radiation and oxidative mutagenesis: genetic effects of a single 8-hydroxyguanine (7-hydro-8-oxoguanine) residue inserted at a unique site in a viral genome](https://doi.org/10.1021/bi00482a011). *Biochemistry*. Cited 754.
- Sage et al. (2016). [Radiation-induced clustered DNA lesions: Repair and mutagenesis](https://doi.org/10.1016/j.freeradbiomed.2016.12.008). *Free Radical Biology and Medicine*. Cited 330 · free to read.
- Markillie et al. (1999). [Targeted Mutagenesis by Duplication Insertion in the Radioresistant Bacterium Deinococcus radiodurans: Radiation Sensitivities of Catalase (katA) and Superoxide Dismutase (sodA) Mutants](https://doi.org/10.1128/jb.181.2.666-669.1999). *Journal of Bacteriology*. Cited 164 · free to read.
- An et al. (2005). [C → T mutagenesis and γ‐radiation sensitivity due to deficiency in the Smug1 and Ung DNA glycosylases](https://doi.org/10.1038/sj.emboj.7600689). *The EMBO Journal*. Cited 134 · free to read.
- Iyer et al. (2000). [Effects of Ionizing Radiation in Targeted and Nontargeted Cells](https://doi.org/10.1006/abbi.1999.1684). *Archives of Biochemistry and Biophysics*. Cited 127.

**sim/creatures.ts (size and metabolism)** — 14 sources; searched as: metabolic scaling body size

- Savage et al. (2007). [Scaling of number, size, and metabolic rate of cells with body size in mammals](https://doi.org/10.1073/pnas.0611235104). *Proceedings of the National Academy of Sciences*. Cited 357 · free to read.
- Glazier (2008). [Effects of metabolic level on the body size scaling of metabolic rate in birds and mammals](https://doi.org/10.1098/rspb.2008.0118). *Proceedings of the Royal Society B Biological Sciences*. Cited 195 · free to read.
- Reiss (1988). [Scaling of home range size: Body size, metabolic needs and ecology](https://doi.org/10.1016/0169-5347(88)90025-0). *Trends in Ecology & Evolution*. Cited 152.
- West et al. (2003). [Why does metabolic rate scale with body size?](https://doi.org/10.1038/421713a). *Nature*. Cited 143.
- Glazier (2009). [Activity affects intraspecific body-size scaling of metabolic rate in ectothermic animals](https://doi.org/10.1007/s00360-009-0363-3). *Journal of Comparative Physiology B*. Cited 141.

**sim/genetics.ts (warm blood)** — 14 sources; searched as: thermoregulation endothermy evolution

- Kemp (2006). [The origin of mammalian endothermy: a paradigm for the evolution of complex biological structure](https://doi.org/10.1111/j.1096-3642.2006.00226.x). *Zoological Journal of the Linnean Society*. Cited 160 · free to read.
- Little et al. (2014). [The evolution of endothermy is explained by thyroid hormone-mediated responses to cold in early vertebrates](https://doi.org/10.1242/jeb.088880). *Journal of Experimental Biology*. Cited 90.
- Niewiarowski et al. (2000). [Phenotypic Effects of Leptin in an Ectotherm: A New Tool to Study the Evolution of Life Histories and Endothermy?](https://doi.org/10.1242/jeb.203.2.295). *Journal of Experimental Biology*. Cited 84.
- Bozinovic (1992). [Scaling of Basal and Maximum Metabolic Rate in Rodents and the Aerobic Capacity Model for the Evolution of Endothermy](https://doi.org/10.1086/physzool.65.5.30158550). *Physiological Zoology*. Cited 81.
- Stevens (1973). [The evolution of endothermy](https://doi.org/10.1016/0022-5193(73)90260-9). *Journal of Theoretical Biology*. Cited 53.

**alien life** — 14 sources; searched as: extremophiles limits of life

- Merino et al. (2019). [Living at the Extremes: Extremophiles and the Limits of Life in a Planetary Context](https://doi.org/10.3389/fmicb.2019.00780). *Frontiers in Microbiology*. Cited 820 · free to read.
- Pikuta et al. (2007). [Microbial Extremophiles at the Limits of Life](https://doi.org/10.1080/10408410701451948). *Critical Reviews in Microbiology*. Cited 512.
- Mesbah et al. (2008). [Life at Extreme Limits: The Anaerobic Halophilic Alkalithermophiles](https://doi.org/10.1196/annals.1419.028). *Annals of the New York Academy of Sciences*. Cited 122.
- Martin et al. (2017). [Sea ice, extremophiles and life on extra-terrestrial ocean worlds](https://doi.org/10.1017/s1473550416000483). *International Journal of Astrobiology*. Cited 84 · free to read.
- Zajc et al. (2014). [Chaophilic or chaotolerant fungi: a new category of extremophiles?](https://doi.org/10.3389/fmicb.2014.00708). *Frontiers in Microbiology*. Cited 75 · free to read.

**alien life, sim/cosmos.ts (life on neighbours)** — 14 sources; searched as: astrobiology biosignatures, exoplanet atmosphere characterization transmission spectroscopy

- Fujii et al. (2018). [Exoplanet Biosignatures: Observational Prospects](https://doi.org/10.1089/ast.2017.1733). *Astrobiology*. Cited 224 · free to read.
- Schwieterman et al. (2018). [Exoplanet Biosignatures: A Review of Remotely Detectable Signs of Life](https://doi.org/10.1089/ast.2017.1729). *Astrobiology*. Cited 753 · free to read.
- Meadows et al. (2018). [Exoplanet Biosignatures: Understanding Oxygen as a Biosignature in the Context of Its Environment](https://doi.org/10.1089/ast.2017.1727). *Astrobiology*. Cited 412 · free to read.
- Hays et al. (2017). [Biosignature Preservation and Detection in Mars Analog Environments](https://doi.org/10.1089/ast.2016.1627). *Astrobiology*. Cited 310 · free to read.
- Catling et al. (2018). [Exoplanet Biosignatures: A Framework for Their Assessment](https://doi.org/10.1089/ast.2017.1737). *Astrobiology*. Cited 281 · free to read.

### Evolution

**sim/creatures.ts, sim/genetics.ts** — 14 sources; searched as: natural selection adaptation evolutionary theory

- Pinker et al. (1990). [Natural language and natural selection](https://doi.org/10.1017/s0140525x00081061). *Behavioral and Brain Sciences*. Cited 2,781.
- Parker et al. (1990). [Optimality theory in evolutionary biology](https://doi.org/10.1038/348027a0). *Nature*. Cited 1,151.
- Gould (1982). [Darwinism and the Expansion of Evolutionary Theory](https://doi.org/10.1126/science.7041256). *Science*. Cited 774.
- Reeve et al. (1993). [Adaptation and the Goals of Evolutionary Research](https://doi.org/10.1086/417909). *The Quarterly Review of Biology*. Cited 628.
- Mather (1943). [POLYGENIC INHERITANCE and NATURAL SELECTION](https://doi.org/10.1111/j.1469-185x.1943.tb00287.x). *Biological reviews/Biological reviews of the Cambridge Philosophical Society*. Cited 526.

**sim/creatures.ts (new species)** — 14 sources; searched as: speciation mechanisms allopatric

- Hoskin et al. (2005). [Reinforcement drives rapid allopatric speciation](https://doi.org/10.1038/nature04004). *Nature*. Cited 607.
- Lande (1980). [Genetic Variation and Phenotypic Evolution During Allopatric Speciation](https://doi.org/10.1086/283642). *The American Naturalist*. Cited 558.
- Kohn (2005). [Mechanisms of Fungal Speciation](https://doi.org/10.1146/annurev.phyto.43.040204.135958). *Annual Review of Phytopathology*. Cited 212.
- April et al. (2012). [Glacial cycles as an allopatric speciation pump in north‐eastern A merican freshwater fishes](https://doi.org/10.1111/mec.12116). *Molecular Ecology*. Cited 171.
- Whitaker (2006). [Allopatric origins of microbial species](https://doi.org/10.1098/rstb.2006.1927). *Philosophical Transactions of the Royal Society B Biological Sciences*. Cited 120 · free to read.

**sim/creatures.ts** — 56 sources; searched as: Cambrian explosion animal diversification, adaptive radiation, latitudinal diversity gradient, predator prey population dynamics

- Hillebrand (2004). [On the Generality of the Latitudinal Diversity Gradient](https://doi.org/10.1086/381004). *The American Naturalist*. Cited 2,431 · free to read.
- D (2004). [Hybridization and adaptive radiation](https://doi.org/10.1016/j.tree.2004.01.003). *Trends in Ecology & Evolution*. Cited 2,148.
- Mittelbach et al. (2007). [Evolution and the latitudinal diversity gradient: speciation, extinction and biogeography](https://doi.org/10.1111/j.1461-0248.2007.01020.x). *Ecology Letters*. Cited 2,019 · free to read.
- Rainey et al. (1998). [Adaptive radiation in a heterogeneous environment](https://doi.org/10.1038/27900). *Nature*. Cited 1,477.
- Jablonski et al. (2006). [Out of the Tropics: Evolutionary Dynamics of the Latitudinal Diversity Gradient](https://doi.org/10.1126/science.1130880). *Science*. Cited 1,093.

**sim/creatures.ts, sim/simulation.ts** — 14 sources; searched as: mass extinction recovery biodiversity

- Romano et al. (2012). [Climatic and biotic upheavals following the end-Permian mass extinction](https://doi.org/10.1038/ngeo1667). *Nature Geoscience*. Cited 302 · free to read.
- Twitchett (2005). [The palaeoclimatology, palaeoecology and palaeoenvironmental analysis of mass extinction events](https://doi.org/10.1016/j.palaeo.2005.05.019). *Palaeogeography Palaeoclimatology Palaeoecology*. Cited 299.
- Jablonski (2008). [Extinction and the spatial dynamics of biodiversity](https://doi.org/10.1073/pnas.0801919105). *Proceedings of the National Academy of Sciences*. Cited 245 · free to read.
- Kirchner et al. (2000). [Delayed biological recovery from extinctions throughout the fossil record](https://doi.org/10.1038/35004564). *Nature*. Cited 202.
- Ezcurra et al. (2018). [The rise of the ruling reptiles and ecosystem recovery from the Permo-Triassic mass extinction](https://doi.org/10.1098/rspb.2018.0361). *Proceedings of the Royal Society B Biological Sciences*. Cited 165 · free to read.

**sim/creatures.ts (similar forms in different lines)** — 14 sources; searched as: convergent evolution

- Stern (2013). [The genetic causes of convergent evolution](https://doi.org/10.1038/nrg3483). *Nature Reviews Genetics*. Cited 947.
- Pichersky et al. (2011). [Convergent Evolution in Plant Specialized Metabolism](https://doi.org/10.1146/annurev-arplant-042110-103814). *Annual Review of Plant Biology*. Cited 622.
- Foote et al. (2015). [Convergent evolution of the genomes of marine mammals](https://doi.org/10.1038/ng.3198). *Nature Genetics*. Cited 525 · free to read.
- Bull et al. (1997). [Exceptional Convergent Evolution in a Virus](https://doi.org/10.1093/genetics/147.4.1497). *Genetics*. Cited 406 · free to read.
- Doolittle (1994). [Convergent evolution: the need to be explicit](https://doi.org/10.1016/0968-0004(94)90167-8). *Trends in Biochemical Sciences*. Cited 377.

**sim/genetics.ts (ornament)** — 14 sources; searched as: sexual selection ornament

- Andersson (1986). [EVOLUTION OF CONDITION-DEPENDENT SEX ORNAMENTS AND MATING PREFERENCES: SEXUAL SELECTION BASED ON VIABILITY DIFFERENCES](https://doi.org/10.1111/j.1558-5646.1986.tb00540.x). *Evolution*. Cited 725.
- Tobias et al. (2012). [The evolution of female ornaments and weaponry: social selection, sexual selection and ecological competition](https://doi.org/10.1098/rstb.2011.0280). *Philosophical Transactions of the Royal Society B Biological Sciences*. Cited 529 · free to read.
- Jawor et al. (2003). [MELANIN ORNAMENTS, HONESTY, AND SEXUAL SELECTION](https://doi.org/10.1093/auk/120.2.249). *The Auk*. Cited 350 · free to read.
- Chaine et al. (2008). [Adaptive Plasticity in Female Mate Choice Dampens Sexual Selection on Male Ornaments in the Lark Bunting](https://doi.org/10.1126/science.1149167). *Science*. Cited 343 · free to read.
- Møller et al. (1991). [Patterns of fluctuating asymmetry in avian feather ornaments: implications for models of sexual selection](https://doi.org/10.1098/rspb.1991.0080). *Proceedings of the Royal Society B Biological Sciences*. Cited 245.

**sim/genetics.ts (intelligence)** — 14 sources; searched as: evolution of intelligence cognition animals

- Pinker (2010). [The cognitive niche: Coevolution of intelligence, sociality, and language](https://doi.org/10.1073/pnas.0914630107). *Proceedings of the National Academy of Sciences*. Cited 704 · free to read.
- Sasaki et al. (2017). [Cumulative culture can emerge from collective intelligence in animal groups](https://doi.org/10.1038/ncomms15049). *Nature Communications*. Cited 309 · free to read.
- Wasserman (1997). [The science of animal cognition: Past, present, and future.](https://doi.org/10.1037/0097-7403.23.2.123). *Journal of Experimental Psychology Animal Behavior Processes*. Cited 33.
- Emery et al. (2004). [The Mentality of Crows: Convergent Evolution of Intelligence in Corvids and Apes](https://doi.org/10.1126/science.1098410). *Science*. Cited 1,401.
- Burkart et al. (2016). [The evolution of general intelligence](https://doi.org/10.1017/s0140525x16000959). *Behavioral and Brain Sciences*. Cited 271 · free to read.

**sim/genetics.ts (sociality)** — 14 sources; searched as: evolution of sociality cooperation

- Ohtsuki et al. (2006). [A simple rule for the evolution of cooperation on graphs and social networks](https://doi.org/10.1038/nature04605). *Nature*. Cited 2,486 · free to read.
- Santos et al. (2018). [Social norm complexity and past reputations in the evolution of cooperation](https://doi.org/10.1038/nature25763). *Nature*. Cited 301.
- Rand et al. (2010). [Anti-social punishment can prevent the co-evolution of punishment and cooperation](https://doi.org/10.1016/j.jtbi.2010.06.010). *Journal of Theoretical Biology*. Cited 234 · free to read.
- Strassmann et al. (2011). [Evolution of cooperation and control of cheating in a social microbe](https://doi.org/10.1073/pnas.1102451108). *Proceedings of the National Academy of Sciences*. Cited 231 · free to read.
- Sussman et al. (2005). [Importance of cooperation and affiliation in the evolution of primate sociality](https://doi.org/10.1002/ajpa.20196). *American Journal of Physical Anthropology*. Cited 223.

**sim/creatures.ts (size on islands)** — 14 sources; searched as: island dwarfism gigantism

- Keogh et al. (2005). [RAPID AND REPEATED ORIGIN OF INSULAR GIGANTISM AND DWARFISM IN AUSTRALIAN TIGER SNAKES](https://doi.org/10.1111/j.0014-3820.2005.tb00909.x). *Evolution*. Cited 188.
- Gould et al. (2004). [Chapter 17: Gigantism, Dwarfism, and Cope's Rule: “Nothing in Evolution Makes Sense without a Phylogeny”](https://doi.org/10.1206/0003-0090(2004)285<0219:c>2.0.co;2). *Bulletin of the American Museum of Natural History*. Cited 117 · free to read.
- Rozzi et al. (2023). [Dwarfism and gigantism drive human-mediated extinctions on islands](https://doi.org/10.1126/science.add8606). *Science*. Cited 72 · free to read.
- Rozzi et al. (2017). [Rapid Dwarfing of an Insular Mammal – The Feral Cattle of Amsterdam Island](https://doi.org/10.1038/s41598-017-08820-2). *Scientific Reports*. Cited 43 · free to read.
- Lomolino (2005). [Body size evolution in insular vertebrates: generality of the island rule](https://doi.org/10.1111/j.1365-2699.2005.01314.x). *Journal of Biogeography*. Cited 783.

**sim/creatures.ts (life comes ashore)** — 14 sources; searched as: colonization of land plants animals terrestrialization

- Rota‐Stabelli et al. (2013). [Molecular Timetrees Reveal a Cambrian Colonization of Land and a New Scenario for Ecdysozoan Evolution](https://doi.org/10.1016/j.cub.2013.01.026). *Current Biology*. Cited 383 · free to read.
- Yue et al. (2012). [Widespread impact of horizontal gene transfer on plant colonization of land](https://doi.org/10.1038/ncomms2148). *Nature Communications*. Cited 239 · free to read.
- Dahl et al. (2020). [The impacts of land plant evolution on Earth's climate and oxygenation state – An interdisciplinary review](https://doi.org/10.1016/j.chemgeo.2020.119665). *Chemical Geology*. Cited 179 · free to read.
- Edel et al. (2014). [Increasing complexity and versatility: How the calcium signaling toolkit was shaped during plant land colonization](https://doi.org/10.1016/j.ceca.2014.10.013). *Cell Calcium*. Cited 164.
- Ali (2011). [Colonizing the Caribbean: is the GAARlandia land‐bridge hypothesis gaining a foothold?](https://doi.org/10.1111/j.1365-2699.2011.02674.x). *Journal of Biogeography*. Cited 145.

**sim/genetics.ts (wings)** — 14 sources; searched as: evolution of flight

- Zhang et al. (2012). [Comparative Analysis of Bat Genomes Provides Insight into the Evolution of Flight and Immunity](https://doi.org/10.1126/science.1230835). *Science*. Cited 686 · free to read.
- Simmons et al. (2008). [Primitive Early Eocene bat from Wyoming and the evolution of flight and echolocation](https://doi.org/10.1038/nature06549). *Nature*. Cited 462 · free to read.
- Hamel et al. (1996). [Evolution of flight vehicle system identification](https://doi.org/10.2514/3.46898). *Journal of Aircraft*. Cited 294.
- Dial (2003). [Wing-Assisted Incline Running and the Evolution of Flight](https://doi.org/10.1126/science.1078237). *Science*. Cited 269 · free to read.
- Dial et al. (2008). [A fundamental avian wing-stroke provides a new perspective on the evolution of flight](https://doi.org/10.1038/nature06517). *Nature*. Cited 165.

**sim/genetics.ts (eyes, sight)** — 14 sources; searched as: evolution of vision eyes

- Warrant (2017). [The remarkable visual capacities of nocturnal insects: vision at the limits with small eyes and tiny brains](https://doi.org/10.1098/rstb.2016.0063). *Philosophical Transactions of the Royal Society B Biological Sciences*. Cited 134 · free to read.
- Garm et al. (2014). [Visual navigation in starfish: first evidence for the use of vision and eyes in starfish](https://doi.org/10.1098/rspb.2013.3011). *Proceedings of the Royal Society B Biological Sciences*. Cited 101 · free to read.
- Changizi et al. (2008). [“X-ray vision” and the evolution of forward-facing eyes](https://doi.org/10.1016/j.jtbi.2008.07.011). *Journal of Theoretical Biology*. Cited 85.
- Nilsson (2021). [The Diversity of Eyes and Vision](https://doi.org/10.1146/annurev-vision-121820-074736). *Annual Review of Vision Science*. Cited 83.
- Frentiu et al. (2007). [Adaptive evolution of color vision as seen through the eyes of butterflies](https://doi.org/10.1073/pnas.0701447104). *Proceedings of the National Academy of Sciences*. Cited 79 · free to read.

**sim/genetics.ts (glow)** — 14 sources; searched as: bioluminescence evolution

- Bocáková et al. (2007). [Molecular phylogenetics of Elateriformia (Coleoptera): evolution of bioluminescence and neoteny](https://doi.org/10.1111/j.1096-0031.2007.00164.x). *Cladistics*. Cited 168 · free to read.
- Davis et al. (2016). [Repeated and Widespread Evolution of Bioluminescence in Marine Fishes](https://doi.org/10.1371/journal.pone.0155154). *PLoS ONE*. Cited 148 · free to read.
- Martin et al. (2016). [Total evidence phylogeny and the evolution of adult bioluminescence in fireflies (Coleoptera: Lampyridae)](https://doi.org/10.1016/j.ympev.2016.12.017). *Molecular Phylogenetics and Evolution*. Cited 116 · free to read.
- Day et al. (2004). [Evolution of beetle bioluminescence: the origin of beetle luciferin](https://doi.org/10.1002/bio.749). *Luminescence*. Cited 115.
- Branham et al. (2001). [The Evolution of Bioluminescence in Cantharoids (Coleoptera: Elateroidea)](https://doi.org/10.2307/3496389). *Florida Entomologist*. Cited 107 · free to read.

**sim/genetics.ts (venom, toxicity)** — 14 sources; searched as: venom toxin evolution

- Fry (2005). [From genome to “venome”: Molecular origin and evolution of the snake venom proteome inferred from phylogenetic analysis of toxin sequences and related body proteins](https://doi.org/10.1101/gr.3228405). *Genome Research*. Cited 532 · free to read.
- Fry et al. (2003). [Molecular Evolution and Phylogeny of Elapid Snake Venom Three-Finger Toxins](https://doi.org/10.1007/s00239-003-2461-2). *Journal of Molecular Evolution*. Cited 402.
- Jiang et al. (2011). [Venom gland transcriptomes of two elapid snakes (Bungarus multicinctus and Naja atra) and evolution of toxin genes](https://doi.org/10.1186/1471-2164-12-1). *BMC Genomics*. Cited 344 · free to read.
- Fry et al. (2004). [Assembling an Arsenal: Origin and Evolution of the Snake Venom Proteome Inferred from Phylogenetic Analysis of Toxin Sequences](https://doi.org/10.1093/molbev/msh091). *Molecular Biology and Evolution*. Cited 267 · free to read.
- Casewell et al. (2011). [Domain Loss Facilitates Accelerated Evolution and Neofunctionalization of Duplicate Snake Venom Metalloproteinase Toxin Genes](https://doi.org/10.1093/molbev/msr091). *Molecular Biology and Evolution*. Cited 218.

**the Tree panel** — 28 sources; searched as: molecular clock divergence times, phylogenetics tree of life

- Letunić et al. (2021). [Interactive Tree Of Life (iTOL) v5: an online tool for phylogenetic tree display and annotation](https://doi.org/10.1093/nar/gkab301). *Nucleic Acids Research*. Cited 12,435 · free to read.
- Letunić et al. (2024). [Interactive Tree of Life (iTOL) v6: recent updates to the phylogenetic tree display and annotation tool](https://doi.org/10.1093/nar/gkae268). *Nucleic Acids Research*. Cited 5,614 · free to read.
- Letunić et al. (2016). [Interactive tree of life (iTOL) v3: an online tool for the display and annotation of phylogenetic and other trees](https://doi.org/10.1093/nar/gkw290). *Nucleic Acids Research*. Cited 5,514 · free to read.
- Letunić et al. (2006). [Interactive Tree Of Life (iTOL): an online tool for phylogenetic tree display and annotation](https://doi.org/10.1093/bioinformatics/btl529). *Bioinformatics*. Cited 3,712 · free to read.
- Sanderson (2003). [r8s: inferring absolute rates of molecular evolution and divergence times in the absence of a molecular clock](https://doi.org/10.1093/bioinformatics/19.2.301). *Bioinformatics*. Cited 1,952.

**sim/genetics.ts** — 14 sources; searched as: genetic drift population size

- Nei et al. (1981). [GENETIC DRIFT AND ESTIMATION OF EFFECTIVE POPULATION SIZE](https://doi.org/10.1093/genetics/98.3.625). *Genetics*. Cited 649 · free to read.
- Jorde et al. (2007). [Unbiased Estimator for Genetic Drift and Effective Population Size](https://doi.org/10.1534/genetics.107.075481). *Genetics*. Cited 348 · free to read.
- Hedgecock et al. (1990). [Genetic drift and effective population sizes of hatchery-propagated stocks of the Pacific oyster, Crassostrea gigas](https://doi.org/10.1016/0044-8486(90)90316-f). *Aquaculture*. Cited 223.
- Moody et al. (1993). [Genetic variation and random drift in autotetraploid populations.](https://doi.org/10.1093/genetics/134.2.649). *Genetics*. Cited 194 · free to read.
- Pardo et al. (2005). [The Effect of Genetic Drift in a Young Genetically Isolated Population](https://doi.org/10.1046/j.1469-1809.2005.00162.x). *Annals of Human Genetics*. Cited 191.

### Ecology

**sim/creatures.ts** — 56 sources; searched as: Cambrian explosion animal diversification, adaptive radiation, latitudinal diversity gradient, predator prey population dynamics

- Hillebrand (2004). [On the Generality of the Latitudinal Diversity Gradient](https://doi.org/10.1086/381004). *The American Naturalist*. Cited 2,431 · free to read.
- D (2004). [Hybridization and adaptive radiation](https://doi.org/10.1016/j.tree.2004.01.003). *Trends in Ecology & Evolution*. Cited 2,148.
- Mittelbach et al. (2007). [Evolution and the latitudinal diversity gradient: speciation, extinction and biogeography](https://doi.org/10.1111/j.1461-0248.2007.01020.x). *Ecology Letters*. Cited 2,019 · free to read.
- Rainey et al. (1998). [Adaptive radiation in a heterogeneous environment](https://doi.org/10.1038/27900). *Nature*. Cited 1,477.
- Jablonski et al. (2006). [Out of the Tropics: Evolutionary Dynamics of the Latitudinal Diversity Gradient](https://doi.org/10.1126/science.1130880). *Science*. Cited 1,093.

**sim/creatures.ts, sim/plants.ts** — 14 sources; searched as: food web trophic cascade

- Schmitz et al. (1997). [BEHAVIORALLY MEDIATED TROPHIC CASCADES: EFFECTS OF PREDATION RISK ON FOOD WEB INTERACTIONS](https://doi.org/10.1890/0012-9658(1997)078[1388:bmtceo]2.0.co;2). *Ecology*. Cited 1,108.
- Nakano et al. (1999). [TERRESTRIAL–AQUATIC LINKAGES: RIPARIAN ARTHROPOD INPUTS ALTER TROPHIC CASCADES IN A STREAM FOOD WEB](https://doi.org/10.1890/0012-9658(1999)080[2435:talrai]2.0.co;2). *Ecology*. Cited 669.
- Polis (1994). [Food webs, trophic cascades and community structure](https://doi.org/10.1111/j.1442-9993.1994.tb00475.x). *Australian Journal of Ecology*. Cited 295.
- Stein et al. (1995). [Food-web regulation by a planktivore: exploring the generality of the trophic cascade hypothesis](https://doi.org/10.1139/f95-842). *Canadian Journal of Fisheries and Aquatic Sciences*. Cited 277 · free to read.
- Mikola et al. (1998). [NO EVIDENCE OF TROPHIC CASCADES IN AN EXPERIMENTAL MICROBIAL-BASED SOIL FOOD WEB](https://doi.org/10.1890/0012-9658(1998)079[0153:neotci]2.0.co;2). *Ecology*. Cited 258.

**sim/creatures.ts (ranges)** — 14 sources; searched as: island biogeography species area

- Whittaker et al. (2017). [Island biogeography: Taking the long view of nature’s laboratories](https://doi.org/10.1126/science.aam8326). *Science*. Cited 795 · free to read.
- Kadmon et al. (2007). [Integrating the Effects of Area, Isolation, and Habitat Heterogeneity on Species Diversity: A Unification of Island Biogeography and Niche Theory](https://doi.org/10.2307/4541107). *The American Naturalist*. Cited 371.
- Zimmerman et al. (1986). [Relevance of the Equilibrium Theory of Island Biogeography and Species-Area Relations to Conservation with a Case from Amazonia](https://doi.org/10.2307/2844988). *Journal of Biogeography*. Cited 365.
- Chown et al. (1998). [Ecological Biogeography of Southern Ocean Islands: Species-Area Relationships, Human Impacts, and Conservation](https://doi.org/10.2307/2463357). *The American Naturalist*. Cited 339 · free to read.
- Helmus et al. (2014). [Island biogeography of the Anthropocene](https://doi.org/10.1038/nature13739). *Nature*. Cited 333.

**sim/world.ts (biomes)** — 14 sources; searched as: biome classification climate vegetation

- Woodward et al. (2004). [Global climate and the distribution of plant biomes](https://doi.org/10.1098/rstb.2004.1525). *Philosophical Transactions of the Royal Society B Biological Sciences*. Cited 608 · free to read.
- Rehfeldt et al. (2012). [North American vegetation model for land‐use planning in a changing climate: a solution to large classification problems](https://doi.org/10.1890/11-0495.1). *Ecological Applications*. Cited 280.
- Kaplan et al. (2006). [Arctic climate change with a 2 ∘C global warming: Timing, climate patterns and vegetation change](https://doi.org/10.1007/s10584-006-9113-7). *Climatic Change*. Cited 239 · free to read.
- Costa et al. (2017). [Biome stability in South America over the last 30 kyr: Inferences from long‐term vegetation dynamics and habitat modelling](https://doi.org/10.1111/geb.12694). *Global Ecology and Biogeography*. Cited 195.
- Kirilenko et al. (1998). [Modeling Dynamic Vegetation Response to Rapid Climate Change Using Bioclimatic Classification](https://doi.org/10.1023/a:1005379630126). *Climatic Change*. Cited 88.

**sim/plants.ts (what grows back)** — 14 sources; searched as: ecological succession

- Walker et al. (2010). [The use of chronosequences in studies of ecological succession and soil development](https://doi.org/10.1111/j.1365-2745.2010.01664.x). *Journal of Ecology*. Cited 1,518 · free to read.
- Pielou (1966). [Species-diversity and pattern-diversity in the study of ecological succession](https://doi.org/10.1016/0022-5193(66)90133-0). *Journal of Theoretical Biology*. Cited 1,468.
- Sousa (1979). [Experimental Investigations of Disturbance and Ecological Succession in a Rocky Intertidal Algal Community](https://doi.org/10.2307/1942484). *Ecological Monographs*. Cited 847.
- Prach et al. (2011). [Four opportunities for studies of ecological succession](https://doi.org/10.1016/j.tree.2010.12.007). *Trends in Ecology & Evolution*. Cited 483.
- Chang et al. (2019). [Ecological succession in a changing world](https://doi.org/10.1111/1365-2745.13132). *Journal of Ecology*. Cited 334 · free to read.

**sim/genetics.ts (migration)** — 14 sources; searched as: animal migration

- Wilcove et al. (2008). [Going, Going, Gone: Is Animal Migration Disappearing](https://doi.org/10.1371/journal.pbio.0060188). *PLoS Biology*. Cited 869 · free to read.
- Li et al. (2013). [Animal migration optimization: an optimization algorithm inspired by animal migration behavior](https://doi.org/10.1007/s00521-013-1433-8). *Neural Computing and Applications*. Cited 311.
- Dingle (2006). [Animal migration: is there a common migratory syndrome?](https://doi.org/10.1007/s10336-005-0052-2). *Journal für Ornithologie*. Cited 283.
- Shaw (2016). [Drivers of animal migration and implications in changing environments](https://doi.org/10.1007/s10682-016-9860-5). *Evolutionary Ecology*. Cited 262.
- Tesch et al. (1979). [Evolutionary Ecology of Animal Migration](https://doi.org/10.2307/1443891). *Copeia*. Cited 231.

**sim/simulation.ts (disease)** — 14 sources; searched as: wildlife disease epidemics population

- Choisy et al. (2006). [Harvesting can increase severity of wildlife disease epidemics](https://doi.org/10.1098/rspb.2006.3554). *Proceedings of the Royal Society B Biological Sciences*. Cited 149 · free to read.
- Craft et al. (2009). [Distinguishing epidemic waves from disease spillover in a wildlife population](https://doi.org/10.1098/rspb.2008.1636). *Proceedings of the Royal Society B Biological Sciences*. Cited 136 · free to read.
- Smith et al. (2002). [A mathematical model for the control of diseases in wildlife populations: culling, vaccination and fertility control](https://doi.org/10.1016/s0304-3800(01)00471-9). *Ecological Modelling*. Cited 117.
- Hollings et al. (2013). [Wildlife disease ecology in changing landscapes: Mesopredator release and toxoplasmosis](https://doi.org/10.1016/j.ijppaw.2013.02.002). *International Journal for Parasitology Parasites and Wildlife*. Cited 116 · free to read.
- Osnas et al. (2009). [Spatial and temporal patterns of chronic wasting disease: fine‐scale mapping of a wildlife epidemic in Wisconsin](https://doi.org/10.1890/08-0578.1). *Ecological Applications*. Cited 98.

**sim/geology.ts (reefs)** — 14 sources; searched as: coral reef ecology

- Fabricius (2004). [Effects of terrestrial runoff on the ecology of corals and coral reefs: review and synthesis](https://doi.org/10.1016/j.marpolbul.2004.11.028). *Marine Pollution Bulletin*. Cited 2,718.
- Szmant (1986). [Reproductive ecology of Caribbean reef corals](https://doi.org/10.1007/bf00302170). *Coral Reefs*. Cited 626.
- Lesser et al. (2009). [Ecology of mesophotic coral reefs](https://doi.org/10.1016/j.jembe.2009.05.009). *Journal of Experimental Marine Biology and Ecology*. Cited 615.
- Kahng et al. (2010). [Community ecology of mesophotic coral reef ecosystems](https://doi.org/10.1007/s00338-010-0593-6). *Coral Reefs*. Cited 566.
- Stoddart (1969). [ECOLOGY AND MORPHOLOGY OF RECENT CORAL REEFS](https://doi.org/10.1111/j.1469-185x.1969.tb00609.x). *Biological reviews/Biological reviews of the Cambridge Philosophical Society*. Cited 545.

**sim/plants.ts (thorns, poisons)** — 14 sources; searched as: plant defense herbivory coevolution

- Atsatt et al. (1976). [Plant Defense Guilds](https://doi.org/10.1126/science.193.4247.24). *Science*. Cited 566.
- Fox (1981). [Defense and Dynamics in Plant-Herbivore Systems](https://doi.org/10.1093/icb/21.4.853). *American Zoologist*. Cited 261.
- Biere et al. (2004). [Plant chemical defense against herbivores and pathogens: generalized defense or trade-offs?](https://doi.org/10.1007/s00442-004-1603-6). *Oecologia*. Cited 199.
- Rasmann et al. (2008). [In Defense of Roots: A Research Agenda for Studying Plant Resistance to Belowground Herbivory](https://doi.org/10.1104/pp.107.112045). *PLANT PHYSIOLOGY*. Cited 173 · free to read.
- Mauricio (2000). [Natural selection and the joint evolution of toleranceand resistance as plant defenses](https://doi.org/10.1023/a:1010909829269). *Evolutionary Ecology*. Cited 117.

**the fungal overlay** — 14 sources; searched as: fungal networks mycorrhiza

- Wipf et al. (2019). [Trading on the arbuscular mycorrhiza market: from arbuscules to common mycorrhizal networks](https://doi.org/10.1111/nph.15775). *New Phytologist*. Cited 566.
- Fitter et al. (1998). [Carbon transfer between plants and its control in networks of arbuscular mycorrhizas](https://doi.org/10.1046/j.1365-2435.1998.00206.x). *Functional Ecology*. Cited 199 · free to read.
- Jansa et al. (2019). [Arbuscular mycorrhiza and soil organic nitrogen: network of players and interactions](https://doi.org/10.1186/s40538-019-0147-2). *Chemical and Biological Technologies in Agriculture*. Cited 153 · free to read.
- Frey‐Klett et al. (2005). [Mycorrhiza helper bacteria: a promising model for the genomic analysis of fungal–bacterial interactions](https://doi.org/10.1111/j.1469-8137.2005.01553.x). *New Phytologist*. Cited 107.
- Recorbet et al. (2008). [Fungal proteins in the extra‐radical phase of arbuscular mycorrhiza: a shotgun proteomic picture](https://doi.org/10.1111/j.1469-8137.2008.02659.x). *New Phytologist*. Cited 32.

**sim/genetics.ts (night)** — 14 sources; searched as: nocturnality activity patterns

- Gerkema et al. (2013). [The nocturnal bottleneck and the evolution of activity patterns in mammals](https://doi.org/10.1098/rspb.2013.0508). *Proceedings of the Royal Society B Biological Sciences*. Cited 326 · free to read.
- LaVal et al. (1977). [Foraging Behavior and Nocturnal Activity Patterns of Missouri Bats, with Emphasis on the Endangered Species Myotis grisescens and Myotis sodalis](https://doi.org/10.2307/1380007). *Journal of Mammalogy*. Cited 142.
- López‐Olmeda et al. (2006). [Melatonin effects on food intake and activity rhythms in two fish species with different activity patterns: Diurnal (goldfish) and nocturnal (tench)](https://doi.org/10.1016/j.cbpa.2006.02.031). *Comparative Biochemistry and Physiology Part A Molecular & Integrative Physiology*. Cited 106 · free to read.
- Ward et al. (2014). [The active nightlife of diurnal birds: extraterritorial forays and nocturnal activity patterns](https://doi.org/10.1016/j.anbehav.2013.11.024). *Animal Behaviour*. Cited 78.
- Wimsatt (1969). [Transient Behavior, Nocturnal Activity Patterns, and Feeding Efficiency of Vampire Bats (Desmodus rotundus) under Natural Conditions](https://doi.org/10.2307/1378339). *Journal of Mammalogy*. Cited 78.

**sim/genetics.ts (burrowing)** — 14 sources; searched as: burrowing fossorial adaptation

- McNab (1979). [The Influence of Body Size on the Energetics and Distribution of Fossorial and Burrowing Mammals](https://doi.org/10.2307/1936869). *Ecology*. Cited 300.
- Darden (1972). [Respiratory adaptations of a fossorial mammal, the pocket gopher (Thomomys bottae)](https://doi.org/10.1007/bf00693609). *Journal of Comparative Physiology A*. Cited 111.
- Samuels et al. (2009). [Craniodental adaptations for digging in extinct burrowing beavers](https://doi.org/10.1080/02724634.2009.10010376). *Journal of Vertebrate Paleontology*. Cited 80.
- Arieli et al. (1977). [Metabolic Responses of a Fossorial Rodent (Spalax ehrenbergi) to Simulated Burrow Conditions](https://doi.org/10.1086/physzool.50.1.30155716). *Physiological Zoology*. Cited 79.
- Rose et al. (1983). [Extraordinary fossorial adaptations in the oligocene palaeanodonts Epoicotherium and Xenocranium (Mammalia)](https://doi.org/10.1002/jmor.1051750105). *Journal of Morphology*. Cited 74.

### Peoples and societies

**sim/civilization.ts (fields)** — 14 sources; searched as: origins of agriculture domestication

- Zeder (2008). [Domestication and early agriculture in the Mediterranean Basin: Origins, diffusion, and impact](https://doi.org/10.1073/pnas.0801317105). *Proceedings of the National Academy of Sciences*. Cited 1,465 · free to read.
- Barton et al. (2009). [Agricultural origins and the isotopic identity of domestication in northern China](https://doi.org/10.1073/pnas.0809960106). *Proceedings of the National Academy of Sciences*. Cited 605 · free to read.
- Fuller et al. (2011). [Cultivation and domestication had multiple origins: arguments against the core area hypothesis for the origins of agriculture in the Near East](https://doi.org/10.1080/00438243.2011.624747). *World Archaeology*. Cited 314.
- Kilian et al. (2007). [Molecular Diversity at 18 Loci in 321 Wild and 92 Domesticate Lines Reveal No Reduction of Nucleotide Diversity during Triticum monococcum (Einkorn) Domestication: Implications for the Origin of Agriculture](https://doi.org/10.1093/molbev/msm192). *Molecular Biology and Evolution*. Cited 214 · free to read.
- Zizumbo‐Villarreal et al. (2010). [Origin of agriculture and plant domestication in West Mesoamerica](https://doi.org/10.1007/s10722-009-9521-4). *Genetic Resources and Crop Evolution*. Cited 162.

**sim/civilization.ts (towns)** — 14 sources; searched as: emergence of cities urbanization ancient

- Chang (1974). [Urbanism and the king in ancient China](https://doi.org/10.1080/00438243.1974.9979585). *World Archaeology*. Cited 47.
- Campagno (2018). [Initial Urbanization and the Emergence of the State in Hierakonpolis (Nile Valley) and Monte Albán (Oaxaca Valley)](https://doi.org/10.1007/s10816-018-9371-5). *Journal of Archaeological Method and Theory*. Cited 6 · free to read.
- Walsham (2016). [The Social History of the Archive: Record-Keeping in Early Modern Europe](https://doi.org/10.1093/pastj/gtw033). *Past & Present*. Cited 242 · free to read.
- Kwass (2006). [Big Hair: A Wig History of Consumption in Eighteenth-Century France](https://doi.org/10.1086/ahr.111.3.631). *The American Historical Review*. Cited 91.
- Pugh et al. (2017). [Early Urban Planning, Spatial Strategies, and the Maya Gridded City of Nixtun-Ch’ich’, Petén, Guatemala](https://doi.org/10.1086/693779). *Current Anthropology*. Cited 68.

**sim/history (countries)** — 14 sources; searched as: state formation social complexity

- Kim et al. (2008). [Pathways to Social Complexity and State Formation in the Southern Zambezian Region](https://doi.org/10.1007/s10437-008-9031-3). *African Archaeological Review*. Cited 62.
- Capriles et al. (2014). [Fishing and environmental change during the emergence of social complexity in the Lake Titicaca Basin](https://doi.org/10.1016/j.jaa.2014.02.001). *Journal of Anthropological Archaeology*. Cited 43 · free to read.
- Joffe (1991). [Early Bronze 1 and the Evolution of Social Complexity in the Southern Levant](https://doi.org/10.1558/jmea.v4i1.00). *Journal of Mediterranean Archaeology*. Cited 32.
- Tuğal (2009). [Transforming everyday life: Islamism and social movement theory](https://doi.org/10.1007/s11186-009-9091-7). *Theory and Society*. Cited 158 · free to read.
- Wengrow (2001). [The evolution of simplicity: Aesthetic labour and social change in the Neolithic Near East](https://doi.org/10.1080/00438240126807). *World Archaeology*. Cited 153.

**sim/history (ruin)** — 14 sources; searched as: collapse of complex societies

- Middleton (2012). [Nothing Lasts Forever: Environmental Discourses on the Collapse of Past Societies](https://doi.org/10.1007/s10814-011-9054-1). *Journal of Archaeological Research*. Cited 202 · free to read.
- Tainter (1995). [Sustainability of complex societies](https://doi.org/10.1016/0016-3287(95)00016-p). *Futures*. Cited 95.
- Haldon et al. (2020). [Demystifying Collapse: Climate, environment, and social agency in pre-modern societies](https://doi.org/10.1515/mill-2020-0002). *Millennium*. Cited 86 · free to read.
- Balkansky (1998). [Origin and Collapse of Complex Societies in Oaxaca (Mexico): Evaluating the Era from 1965 to the Present](https://doi.org/10.1023/a:1022870516264). *Journal of World Prehistory*. Cited 74.
- Lechner et al. (2016). [Resilience in a complex world – Avoiding cross-sector collapse](https://doi.org/10.1016/j.ijdrr.2016.08.006). *International Journal of Disaster Risk Reduction*. Cited 59 · free to read.

**sim/history (culture)** — 14 sources; searched as: cultural evolution transmission

- Henrich et al. (2001). [The evolution of prestige: freely conferred deference as a mechanism for enhancing the benefits of cultural transmission](https://doi.org/10.1016/s1090-5138(00)00071-4). *Evolution and Human Behavior*. Cited 2,996.
- Bisin et al. (2000). ["Beyond the Melting Pot": Cultural Transmission, Marriage, and the Evolution of Ethnic and Religious Traits*](https://doi.org/10.1162/003355300554953). *The Quarterly Journal of Economics*. Cited 1,407.
- Mesoudi et al. (2008). [The multiple roles of cultural transmission experiments in understanding human cultural evolution](https://doi.org/10.1098/rstb.2008.0129). *Philosophical Transactions of the Royal Society B Biological Sciences*. Cited 481 · free to read.
- Boyd et al. (1982). [Cultural transmission and the evolution of cooperative behavior](https://doi.org/10.1007/bf01531189). *Human Ecology*. Cited 217.
- Spencer (1993). [Human Agency, Biased Transmission, and the Cultural Evolution of Chiefly Authority](https://doi.org/10.1006/jaar.1993.1002). *Journal of Anthropological Archaeology*. Cited 181.

**sim/history/language.ts** — 14 sources; searched as: language evolution diversification

- Nicholls et al. (2008). [Dated Ancestral Trees from Binary Trait Data and Their Application to the Diversification of Languages](https://doi.org/10.1111/j.1467-9868.2007.00648.x). *Journal of the Royal Statistical Society Series B (Statistical Methodology)*. Cited 64 · free to read.
- Hannenhalli et al. (2009). [The evolution of Fox genes and their role in development and disease](https://doi.org/10.1038/nrg2523). *Nature Reviews Genetics*. Cited 754 · free to read.
- Mace et al. (2004). [A phylogenetic approach to cultural evolution](https://doi.org/10.1016/j.tree.2004.12.002). *Trends in Ecology & Evolution*. Cited 348.
- Zhao et al. (2010). [China’s policy of Chinese as a foreign language and the use of overseas Confucius Institutes](https://doi.org/10.1007/s10671-009-9078-1). *Educational Research for Policy and Practice*. Cited 151.
- Schepartz (1993). [Language and modern human origins](https://doi.org/10.1002/ajpa.1330360607). *American Journal of Physical Anthropology*. Cited 143 · free to read.

**sim/history (markets)** — 14 sources; searched as: trade networks prehistoric exchange

- Hung et al. (2007). [Ancient jades map 3,000 years of prehistoric exchange in Southeast Asia](https://doi.org/10.1073/pnas.0707304104). *Proceedings of the National Academy of Sciences*. Cited 293 · free to read.
- Stern et al. (2007). [FROM SUSA TO ANURADHAPURA: RECONSTRUCTING ASPECTS OF TRADE AND EXCHANGE IN BITUMEN‐COATED CERAMIC VESSELS BETWEEN IRAN AND SRI LANKA FROM THE THIRD TO THE NINTH CENTURIES AD*](https://doi.org/10.1111/j.1475-4754.2007.00347.x). *Archaeometry*. Cited 92.
- Murillo‐Barroso et al. (2012). [Amber Sources and Trade in the Prehistory of the Iberian Peninsula](https://doi.org/10.1179/1461957112y.0000000009). *European Journal of Archaeology*. Cited 84.
- Creel (1991). [Bison Hides in Late Prehistoric Exchange in the Southern Plains](https://doi.org/10.2307/280971). *American Antiquity*. Cited 59.
- Wright (2005). [New Perspectives on Early Regional Interaction Networks of East African Trade: A View from Tsavo National Park, Kenya](https://doi.org/10.1007/s10437-005-8041-7). *African Archaeological Review*. Cited 42.

**sim/history (wars)** — 7 sources; searched as: warfare origins conflict prehistoric

- Lahr et al. (2016). [Inter-group violence among early Holocene hunter-gatherers of West Turkana, Kenya](https://doi.org/10.1038/nature16477). *Nature*. Cited 438 · free to read.
- Thorpe (2003). [Anthropology, archaeology, and the origin of warfare](https://doi.org/10.1080/0043824032000079198). *World Archaeology*. Cited 220.
- Allen et al. (2016). [Resource scarcity drives lethal aggression among prehistoric hunter-gatherers in central California](https://doi.org/10.1073/pnas.1607996113). *Proceedings of the National Academy of Sciences*. Cited 107 · free to read.
- Cohen et al. (1998). [Blood Rites: Origins and History of the Passions of War](https://doi.org/10.2307/20048809). *Foreign Affairs*. Cited 77.
- Näsman (2006). [Danerne og det danske kongeriges opkomst – Om forskningsprogrammet »Fra Stamme til Stat i Danmark«](https://doi.org/10.7146/kuml.v55i55.24694). *Kuml*. Cited 52 · free to read.

**sim/history (plagues)** — 14 sources; searched as: pandemics historical demography

- Schumacher et al. (2024). [Global age-sex-specific mortality, life expectancy, and population estimates in 204 countries and territories and 811 subnational locations, 1950–2021, and the impact of the COVID-19 pandemic: a comprehensive demographic analysis for the Global Burden of Disease Study 2021](https://doi.org/10.1016/s0140-6736(24)00476-8). *The Lancet*. Cited 1,330 · free to read.
- Doran et al. (2023). [What can we learn from historical pandemics? A systematic review of the literature](https://doi.org/10.1016/j.socscimed.2023.116534). *Social Science & Medicine*. Cited 34 · free to read.
- Heaton et al. (2006). [Global Explanations Versus Local Interpretations: The Historiography of the Influenza Pandemic of 1918-19 in Africa](https://doi.org/10.1353/hia.2006.0014). *History in Africa*. Cited 33.
- Hunter (2006). [The changing political economy of sex in South Africa: The significance of unemployment and inequalities to the scale of the AIDS pandemic](https://doi.org/10.1016/j.socscimed.2006.09.015). *Social Science & Medicine*. Cited 378.
- Harper (2015). [Pandemics and passages to late antiquity: rethinking the plague of c.249–270 described by Cyprian](https://doi.org/10.1017/s1047759415002470). *Journal of Roman Archaeology*. Cited 231.

**sim/history/tech.ts** — 14 sources; searched as: technological innovation diffusion

- Pennings et al. (1992). [The diffusion of technological innovation in the commercial banking industry](https://doi.org/10.1002/smj.4250130104). *Strategic Management Journal*. Cited 385.
- Robertson et al. (1996). [The Role of Networks In the Diffusion of Technological Innovation*](https://doi.org/10.1111/j.1467-6486.1996.tb00805.x). *Journal of Management Studies*. Cited 334 · free to read.
- Leonard‐Barton (1985). [Experts as Negative Opinion Leaders in the Diffusion of a Technological Innovation](https://doi.org/10.1086/209026). *Journal of Consumer Research*. Cited 281.
- Czepiel (1974). [Word-of-Mouth Processes in the Diffusion of a Major Technological Innovation](https://doi.org/10.1177/002224377401100208). *Journal of Marketing Research*. Cited 244.
- Danaher et al. (2001). [Marketing-Mix Variables and the Diffusion of Successive Generations of a Technological Innovation](https://doi.org/10.1509/jmkr.38.4.501.18907). *Journal of Marketing Research*. Cited 234.

**sim/industry** — 14 sources; searched as: industrial revolution energy transition

- Pearson et al. (2012). [A low carbon industrial revolution? Insights and challenges from past technological and economic transformations](https://doi.org/10.1016/j.enpol.2012.07.061). *Energy Policy*. Cited 263 · free to read.
- Barca (2010). [Energy, property, and the industrial revolution narrative](https://doi.org/10.1016/j.ecolecon.2010.03.012). *Ecological Economics*. Cited 166 · free to read.
- Yang et al. (2021). [Evolution of energy and metal demand driven by industrial revolutions and its trend analysis](https://doi.org/10.1016/j.cjpre.2021.12.028). *Chinese Journal of Population Resources and Environment*. Cited 127 · free to read.
- Parvazian et al. (2024). [The roll-to-roll revolution to tackle the industrial leap for perovskite solar cells](https://doi.org/10.1038/s41467-024-48518-4). *Nature Communications*. Cited 106 · free to read.
- Zou et al. (2023). [Global energy transition revolution and the connotation and pathway of the green and intelligent energy system](https://doi.org/10.1016/s1876-3804(23)60423-9). *Petroleum Exploration and Development*. Cited 100 · free to read.

**sim/history** — 14 sources; searched as: climate change societal collapse

- deMenocal (2001). [Cultural Responses to Climate Change During the Late Holocene](https://doi.org/10.1126/science.1059287). *Science*. Cited 1,397.
- Kemp et al. (2022). [Climate Endgame: Exploring catastrophic climate change scenarios](https://doi.org/10.1073/pnas.2108146119). *Proceedings of the National Academy of Sciences*. Cited 1,046 · free to read.
- Degroot et al. (2021). [Towards a rigorous understanding of societal responses to climate change](https://doi.org/10.1038/s41586-021-03190-2). *Nature*. Cited 412.
- Richards et al. (2021). [Re-framing the threat of global warming: an empirical causal loop diagram of climate change, food insecurity and societal collapse](https://doi.org/10.1007/s10584-021-02957-w). *Climatic Change*. Cited 178 · free to read.
- Kaniewski et al. (2015). [Drought and societal collapse 3200 years ago in the Eastern Mediterranean: a review](https://doi.org/10.1002/wcc.345). *Wiley Interdisciplinary Reviews Climate Change*. Cited 175.

**sim/history (writing)** — 14 sources; searched as: writing systems origin

- Ćwiek et al. (2021). [The bouba/kiki effect is robust across cultures and writing systems](https://doi.org/10.1098/rstb.2020.0390). *Philosophical Transactions of the Royal Society B Biological Sciences*. Cited 281 · free to read.
- Dobel et al. (2007). [How Writing System and Age Influence Spatial Representations of Actions: A Developmental, Cross-Linguistic Study](https://doi.org/10.1111/j.1467-9280.2007.01926.x). *Psychological Science*. Cited 183.
- Justeson (1986). [The origin of writing systems: Preclassic Mesoamerica](https://doi.org/10.1080/00438243.1986.9979981). *World Archaeology*. Cited 112.
- Bottéro et al. (1996). [The Origin and Early Development of the Chinese Writing System](https://doi.org/10.2307/605196). *Journal of the American Oriental Society*. Cited 98.
- Gerow et al. (1997). [The World's Writing Systems](https://doi.org/10.2307/605687). *Journal of the American Oriental Society*. Cited 54.

### Far futures

**sim/cosmos.ts (fleets)** — 14 sources; searched as: interstellar travel feasibility

- Forward (1986). [Feasibility of interstellar travel: A review](https://doi.org/10.1016/0094-5765(86)90126-8). *Acta Astronautica*. Cited 31.
- Perakis et al. (2016). [Project Dragonfly: A feasibility study of interstellar travel using laser-powered light sail propulsion](https://doi.org/10.1016/j.actaastro.2016.09.030). *Acta Astronautica*. Cited 23.
- Dobrushin (1970). [Prescribing a System of Random Variables by Conditional Distributions](https://doi.org/10.1137/1115049). *Theory of Probability and Its Applications*. Cited 721.
- Gray (2015). [The Fermi Paradox Is Neither Fermi's Nor a Paradox](https://doi.org/10.1089/ast.2014.1247). *Astrobiology*. Cited 92 · free to read.
- Zackay et al. (2017). [AN ACCURATE AND EFFICIENT ALGORITHM FOR DETECTION OF RADIO BURSTS WITH AN UNKNOWN DISPERSION MEASURE, FOR SINGLE-DISH TELESCOPES AND INTERFEROMETERS](https://doi.org/10.3847/1538-4357/835/1/11). *The Astrophysical Journal*. Cited 85 · free to read.

**sim/legacy.ts (messages)** — 14 sources; searched as: search for extraterrestrial intelligence SETI

- Tarter (2001). [The Search for Extraterrestrial Intelligence (SETI)](https://doi.org/10.1146/annurev.astro.39.1.511). *Annual Review of Astronomy and Astrophysics*. Cited 394.
- Wright et al. (2014). [THE Ĝ INFRARED SEARCH FOR EXTRATERRESTRIAL CIVILIZATIONS WITH LARGE ENERGY SUPPLIES. I. BACKGROUND AND JUSTIFICATION](https://doi.org/10.1088/0004-637x/792/1/26). *The Astrophysical Journal*. Cited 154 · free to read.
- Forgan (2009). [A numerical testbed for hypotheses of extraterrestrial life and intelligence](https://doi.org/10.1017/s1473550408004321). *International Journal of Astrobiology*. Cited 60 · free to read.
- Abeysekara et al. (2016). [A SEARCH FOR BRIEF OPTICAL FLASHES ASSOCIATED WITH THE SETI TARGET KIC 8462852](https://doi.org/10.3847/2041-8205/818/2/l33). *The Astrophysical Journal Letters*. Cited 57 · free to read.
- Mullan et al. (2018). [Population growth, energy use, and the implications for the search for extraterrestrial intelligence](https://doi.org/10.1016/j.futures.2018.06.009). *Futures*. Cited 52 · free to read.

**the far future** — 14 sources; searched as: terraforming planets

- Schwartz (2013). [On the Moral Permissibility of Terraforming](https://doi.org/10.2979/ethicsenviro.18.2.1). *Ethics & the Environment*. Cited 60 · free to read.
- Fogg (1998). [Terraforming Mars: A review of current research](https://doi.org/10.1016/s0273-1177(98)00166-5). *Advances in Space Research*. Cited 53.
- Çelekli et al. (2024). [Breathing life into Mars: Terraforming and the pivotal role of algae in atmospheric genesis](https://doi.org/10.1016/j.lssr.2024.03.001). *Life Sciences in Space Research*. Cited 29.
- Amini et al. (2022). [Design of a set of habitat units and the corresponding surrounding cluster for long-term scientific missions in the pre-terraforming era on Mars](https://doi.org/10.1016/j.icarus.2022.115119). *Icarus*. Cited 28.
- Woods (2019). [“Terraforming Earth”: Climate and Recursivity](https://doi.org/10.1353/dia.2019.0024). *diacritics*. Cited 27.

**sim/future.ts (collectors round the star)** — 4 sources; searched as: Dyson sphere technosignatures

- Suazo et al. (2024). [Project Hephaistos – II. Dyson sphere candidates from Gaia DR3, 2MASS, and WISE](https://doi.org/10.1093/mnras/stae1186). *Monthly Notices of the Royal Astronomical Society*. Cited 48 · free to read.
- Huston et al. (2022). [Evolutionary and Observational Consequences of Dyson Sphere Feedback](https://doi.org/10.3847/1538-4357/ac3421). *The Astrophysical Journal*. Cited 15 · free to read.
- Sheikh et al. (2025). [Earth Detecting Earth: At What Distance Could Earth’s Constellation of Technosignatures Be Detected with Present-day Technology?](https://doi.org/10.3847/1538-3881/ada3c7). *The Astronomical Journal*. Cited 24 · free to read.
- Kopparapu et al. (2024). [Detectability of Solar Panels as a Technosignature](https://doi.org/10.3847/1538-4357/ad43d7). *The Astrophysical Journal*. Cited 8 · free to read.

**sim/cosmos.ts (the star swells)** — 14 sources; searched as: long-term future of Earth biosphere

- Green et al. (2019). [Large influence of soil moisture on long-term terrestrial carbon uptake](https://doi.org/10.1038/s41586-018-0848-x). *Nature*. Cited 902 · free to read.
- Boyd (2001). [Nitrogen in future biosphere studies](https://doi.org/10.1016/s0009-2541(00)00405-8). *Chemical Geology*. Cited 79.
- Franck et al. (1999). [Modelling the global carbon cycle for the past and future evolution of the earth system](https://doi.org/10.1016/s0009-2541(99)00043-1). *Chemical Geology*. Cited 72.
- Davies et al. (2019). [Evolutionary synchrony of Earth’s biosphere and sedimentary-stratigraphic record](https://doi.org/10.1016/j.earscirev.2019.102979). *Earth-Science Reviews*. Cited 66 · free to read.
- Franck et al. (2006). [Causes and timing of future biosphere extinctions](https://doi.org/10.5194/bg-3-85-2006). *Biogeosciences*. Cited 51 · free to read.

