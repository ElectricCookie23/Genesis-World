// Real planets of other stars that a world here can take after: every confirmed planet under 1.9 Earth radii that gets
// between a fifth of and twice the light Earth does. From the NASA Exoplanet Archive (Planetary Systems Composite
// Parameters, https://exoplanetarchive.ipac.caltech.edu), read on 2026-12-03.
export interface RealPlanet {
  name: string;
  /** Temperature of its star's surface, in kelvin. */
  star: number;
  /** How wide its star looks in its sky, beside the Sun in ours. */
  sun: number;
  /** The light it gets, of what Earth gets. */
  light: number;
  /** Light years away, its radius in Earths, and the year it was found. */
  away: number;
  radius: number;
  found: number;
}
const ROWS: [string, number, number, number, number, number, number][] = [
  ['Proxima Cen b', 2900, 2.91, 0.64, 4, 1.02, 2016],
  ['Proxima Cen d', 2900, 4.89, 1.81, 4, 0.69, 2025],
  ['Ross 128 b', 3192, 3.97, 1.38, 11, 1.11, 2017],
  ['tau Cet f', 5310, 0.62, 0.28, 12, 1.81, 2017],
  ['GJ 1061 d', 2953, 2.89, 0.6, 12, 1.16, 2020],
  ['GJ 1061 c', 2953, 4.56, 1.4, 12, 1.19, 2020],
  ["Teegarden's Star c", 3034, 2.64, 0.35, 12, 1.02, 2019],
  ["Teegarden's Star b", 3034, 4.63, 1.08, 12, 1.05, 2019],
  ['Wolf 1061 c', 3342, 3.45, 1.3, 14, 1.66, 2015],
  ['GJ 1002 c', 3024, 1.86, 0.26, 16, 1.1, 2022],
  ['GJ 1002 b', 3024, 3.0, 0.67, 16, 1.03, 2022],
  ['GJ 251 c', 3342, 1.84, 0.4, 18, 1.8, 2025],
  ['GJ 273 b', 3382, 3.22, 1.06, 19, 1.51, 2017],
  ['Gl 725 B c', 3379, 2.01, 0.47, 22, 1.66, 2026],
  ['GJ 3378 b', 3340, 2.84, 0.91, 25, 1.32, 2026],
  ['Wolf 1069 b', 3158, 2.7, 0.65, 31, 1.08, 2023],
  ['L 98-59 f', 3415, 3.0, 1.1, 35, 1.48, 2025],
  ['G 261-6 b', 2907, 5.16, 1.8, 35, 1.1, 2025],
  ['Ross 508 b', 3071, 3.94, 1.25, 37, 1.83, 2022],
  ['Gliese 12 b', 3328, 3.96, 1.62, 40, 0.93, 2024],
  ['TRAPPIST-1 d', 2566, 5.35, 1.11, 41, 0.79, 2016],
  ['TRAPPIST-1 e', 2566, 4.08, 0.65, 41, 0.92, 2017],
  ['TRAPPIST-1 f', 2566, 3.1, 0.37, 41, 1.04, 2017],
  ['TRAPPIST-1 g', 2566, 2.55, 0.25, 41, 1.13, 2017],
  ['LHS 1140 b', 3096, 2.28, 0.43, 49, 1.73, 2017],
  ['TOI-1452 b', 3185, 4.51, 1.8, 100, 1.67, 2022],
  ['TOI-700 e', 3459, 3.07, 1.27, 102, 0.92, 2023],
  ['TOI-700 d', 3459, 2.5, 0.85, 102, 1.15, 2020],
  ['TOI-6002 b', 3229, 4.25, 1.68, 104, 1.65, 2024],
  ['LP 890-9 c', 2850, 3.91, 0.91, 106, 1.37, 2022],
  ['TOI-1266 d', 3563, 2.8, 1.3, 117, 1.74, 2025],
  ['TOI-2095 c', 3759, 3.21, 1.84, 137, 1.33, 2023],
  ['TOI-715 b', 3075, 2.89, 0.67, 138, 1.55, 2023],
  ['K2-3 d', 3844, 2.71, 1.44, 144, 1.46, 2015],
  ['K2-72 e', 3360, 3.12, 1.2, 217, 1.29, 2016],
  ['Kepler-138 e', 3841, 2.97, 1.73, 218, 0.8, 2022],
  ['K2-133 e', 3655, 3.38, 1.8, 245, 1.73, 2019],
  ['Kepler-1649 c', 3240, 3.57, 0.75, 301, 1.06, 2020],
  ['Kepler-1512 b', 4372, 4.89, 1.6, 528, 1.18, 2016],
  ['Kepler-296 e', 3740, 2.84, 1.41, 545, 1.53, 2014],
  ['Kepler-296 f', 3740, 1.88, 0.62, 545, 1.8, 2014],
  ['Kepler-186 f', 3755, 1.21, 0.3, 579, 1.17, 2014],
  ['Kepler-438 b', 3748, 3.13, 1.4, 639, 1.12, 2015],
  ['Kepler-1652 b', 3638, 2.31, 0.81, 822, 1.6, 2017],
  ['Kepler-1229 b', 3784, 1.7, 0.52, 866, 1.4, 2016],
  ['Kepler-441 b', 4340, 0.86, 0.21, 874, 1.64, 2015],
  ['Kepler-62 f', 4925, 0.89, 0.5, 981, 1.41, 2013],
  ['Kepler-62 e', 4925, 1.5, 1.35, 981, 1.61, 2013],
  ['Kepler-440 b', 4134, 2.31, 1.2, 982, 1.86, 2015],
  ['Kepler-1544 b', 4886, 1.36, 0.83, 1093, 1.78, 2016],
  ['Kepler-442 b', 4402, 1.46, 0.66, 1194, 1.34, 2015],
  ['Kepler-1410 b', 4092, 2.36, 1.06, 1197, 1.78, 2016],
  ['Kepler-283 c', 4351, 1.66, 0.95, 1527, 1.82, 2014],
  ['Kepler-1389 b', 5078, 1.93, 1.87, 1621, 1.77, 2016],
  ['Kepler-452 b', 5757, 1.06, 1.1, 1800, 1.63, 2015],
];
export const REAL_PLANETS: RealPlanet[] = ROWS.map(([name, star, sun, light, away, radius, found]) => ({ name, star, sun, light, away, radius, found }));
