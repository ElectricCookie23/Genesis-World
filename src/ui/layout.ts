// Where things sit on the screen, worked out apart from the page so that it can be tested.

/** How wide each side panel is on a computer, in pixels (those not named are the ordinary 380). */
export const PANEL_WIDTH: Record<string, number> = {
  nation: 560, legends: 560, site: 620, dynasty: 680, market: 700,
  diplomacy: 720, gallery: 720, tongues: 720, tree: 720, section: 720, map: 720, archive: 720, ground: 720,
};

/** The most the line of narration across the bottom of the screen is wide: 760 pixels, or 88 in a hundred of a narrow screen. */
export function narrationWidth(screen: number): number {
  return Math.min(760, 0.88 * screen);
}

/**
 * Is there room for the narration beside the open panel? The narration is centred; a side panel hangs 16 pixels in
 * from one edge. Where the two would touch, the narration is left out while the panel is open: it used to be
 * written straight across the panel's own text (seen at 1280 pixels wide with a country's panel open).
 */
export function narrationClear(panel: string, screen: number): boolean {
  if (panel === 'none') return true;
  const width = Math.min(PANEL_WIDTH[panel] ?? 380, screen - 32);
  return screen / 2 + narrationWidth(screen) / 2 + 12 <= screen - 16 - width;
}
