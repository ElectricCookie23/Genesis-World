// How much the page lets itself keep, by what kind of machine it is on.

/**
 * How many points in time the visitor can go back to (besides the start of each age, which is always kept). Each
 * is a copy of the world held in memory: about twelve megabytes for a full-size planet since copies began to share
 * what has not changed between them (it was twenty-seven). The first brief asked for fifty, which would be six
 * hundred megabytes; a phone gets five, an ordinary computer twelve, and one the browser reports as having eight
 * gigabytes or more gets twenty. `deviceMemory` is the browser's own figure in gigabytes, where it gives one.
 */
export function rewindPoints(mobile: boolean, deviceMemory?: number): number {
  if (mobile) return 5;
  return deviceMemory !== undefined && deviceMemory >= 8 ? 20 : 12;
}
