// Where things sit on the screen, worked out apart from the page so that it can be tested.

/** How wide each side panel is on a computer, in pixels (those not named are the ordinary 380). */
export const PANEL_WIDTH: Record<string, number> = {
  // (the Experiments, `.side.lab` in the stylesheet, were made 600 wide in December 2026 and not entered here: the
  // narration took the panel for 380 and lay across it)
  nation: 560, legends: 560, ages: 600, tools: 600, site: 620, dynasty: 680, market: 700,
  diplomacy: 720, gallery: 720, tongues: 720, tree: 720, section: 720, map: 720, archive: 720, ground: 720,
};

/** How wide the rail down the right edge is, in pixels (`--rail` in ui.module.css): panels stand against it. */
export const RAIL = 86;

/** The hue, in degrees of OKLCH, of a colour in linear light: the interface is turned to the colour of a world's sky. */
export function hueOf([r, g, b]: readonly [number, number, number]): number {
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return (Math.atan2(0.0259 * l + 0.7828 * m - 0.8087 * s, 1.978 * l - 2.4286 * m + 0.4506 * s) * 180 / Math.PI + 360) % 360;
}

/** The look of the interface for where the world has got to (docs/STYLE_GUIDE.md §5): bare rock, microbial mats, the
 *  first oxygen, wild life, then the ages of a people by the furthest any of them has come. Each has its own palette,
 *  taken from what that time is made of (lava and sulphur; mats and banded iron; chlorophyll and sea; pollen and leaf;
 *  firelight and ochre; bronze and lapis; paper and printer's red; sodium lamps and steel; spacecraft orange). */
export type Epoch = 'rock' | 'mats' | 'bloom' | 'wild' | 'camps' | 'kilns' | 'press' | 'engines' | 'orbit';
export function epochOf(st: { stage: string; history?: boolean; settlements?: number; topEra?: number } | null | undefined): Epoch {
  if (!st) return 'rock';
  if ((st.settlements ?? 0) > 0) {
    const e = st.topEra ?? 0;
    return e >= 8 ? 'orbit' : e >= 6 ? 'engines' : e === 5 ? 'press' : e >= 2 ? 'kilns' : 'camps';
  }
  return st.stage === 'animals' ? 'wild' : st.stage === 'algae' ? 'bloom' : st.stage === 'microbes' ? 'mats' : 'rock';
}

/** The most the line of narration across the bottom of the screen is wide: 760 pixels, or 88 in a hundred of a narrow screen. */
export function narrationWidth(screen: number): number {
  return Math.min(760, 0.88 * screen);
}

/** How far in from the left edge of the screen each thing that stands on the left reaches, in pixels. */
export const LEFT_REACH = { why: 396, card: 380, futures: 346 } as const;

/** The narrowest the narration is ever set: narrower than this it would be a column of five or six lines. */
export const NARRATION_LEAST = 420;

/**
 * Where the narration goes on a computer: its middle and its width in pixels, or null when there is no room for it.
 * The narration is a line across the bottom of the screen, centred; a side panel stands against the rail on the right
 * and a card (a kind of animal, one animal, why something happened, the other timeline) from the left, and all
 * of them reach down into the band the narration is written in. It used to be written straight across them (seen at
 * 1280 pixels wide with a country's panel open, and on a low screen with an animal's card open). It is now set in
 * the room that is left between them, twelve pixels clear of each: in the middle of the screen where that fits,
 * moved over and narrowed where it does not, and left out only when less than `NARRATION_LEAST` is free.
 * `panel` is the open panel's name ('none' for none), `leftReach` how far in the thing on the left reaches (0 for nothing).
 */
export function narrationPlace(panel: string, leftReach: number, screen: number): { centre: number; width: number } | null {
  const most = narrationWidth(screen);
  if (panel === 'none' && leftReach <= 0) return { centre: screen / 2, width: most };
  const from = leftReach > 0 ? leftReach + 12 : 16;
  const to = panel === 'none' ? screen - RAIL - 16 : screen - RAIL - Math.min(PANEL_WIDTH[panel] ?? 380, screen - RAIL) - 12;
  if (to - from < NARRATION_LEAST) return null;
  const width = Math.min(most, to - from);
  return { centre: Math.min(Math.max(screen / 2, from + width / 2), to - width / 2), width };
}

/** Where a great event's card begins beside an open panel (after the mission's column), the most it is wide, and the least it can be read at. */
export const FEED_FROM = 316, FEED_MOST = 380, FEED_LEAST = 200;

/**
 * How wide a great event's card is beside an open panel on a computer, in pixels, or null where it is not shown.
 * With a panel open the card stands to the left of it, after the mission's column, twelve pixels clear of the
 * panel. Its width used to be worked out in the stylesheet as if every panel were 380 wide: beside the Experiments
 * or the map on a laptop its right end, with its cross, lay under the panel, and on a screen 844 wide (a phone on
 * its side) it was a strip 42 pixels wide with two letters of its title to a line (decision 282). It is as wide as
 * the room left by the panel that is open, and not shown where that is less than `FEED_LEAST`.
 */
export function feedBeside(panel: string, screen: number): number | null {
  const to = screen - RAIL - 8 - Math.min(PANEL_WIDTH[panel] ?? 380, screen - RAIL) - 12;
  const width = Math.min(FEED_MOST, to - FEED_FROM);
  return width < FEED_LEAST ? null : width;
}

/**
 * Which points on a map can carry their name without names lying on each other or running off the sides: the points
 * are taken in the order given (the most important first), and each is named on its right, else on its left, else not.
 * `letter` is the width of a letter and `line` the height of a line, in the map's units.
 */
export function placeNames<T extends { x: number; y: number; name: string }>(points: T[], width: number, letter: number, line: number): Map<T, 'start' | 'end'> {
  const taken: [number, number, number][] = [], out = new Map<T, 'start' | 'end'>();
  for (const p of points) {
    const w = p.name.length * letter;
    for (const side of ['start', 'end'] as const) {
      const from = side === 'start' ? p.x + 8 : p.x - 8 - w;
      if (from < 0 || from + w > width || taken.some(([a, b, y]) => from < b && from + w > a && Math.abs(p.y - y) < line)) continue;
      taken.push([from, from + w, p.y]); out.set(p, side); break;
    }
  }
  return out;
}
