// Which towns should be seen burning, worked out apart from the page so that it can be tested.

/** A town as the page hears of it: its scars are five numbers each (year, kind with 0 for fire, share burnt, how rebuilt, the place it came from). */
export interface Burnable { id: number; cell: number; ruined: number; scars?: number[] }

/** A fire older than this many years when the page hears of it is not shown burning: it is over. */
export const FIRE_NEWS_YEARS = 10;

/**
 * The places of the towns that have a fire the page has not yet shown. A fire inside a town is its own event and is
 * shown burning when that event arrives; a fire that comes to a town from outside (the land round it set alight by
 * hand, a burst from the sky) leaves the same burnt quarter and has no such event, so the towns' own scars are read.
 * `seen` remembers the newest fire of each town between calls. Old fires (in a world just loaded, or passed at a
 * pace that leaves them years behind) are remembered and not shown.
 */
export function newFires(towns: Burnable[], seen: Map<number, number>, year: number): number[] {
  const cells: number[] = [];
  for (const t of towns) {
    const s = t.scars;
    if (!s || t.ruined >= 0) continue;
    let newest = -Infinity;
    for (let i = 0; i + 4 < s.length; i += 5) if (s[i + 1] === 0 && s[i]! > newest) newest = s[i]!;
    if (newest === -Infinity) continue;
    const was = seen.get(t.id);
    if (was !== undefined && newest <= was) continue;
    seen.set(t.id, newest);
    if (year - newest >= 0 && year - newest < FIRE_NEWS_YEARS) cells.push(t.cell);
  }
  return cells;
}
