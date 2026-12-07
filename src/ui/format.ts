/** A fixed number of places, less any zeros at the end (450 thousand, not 450.0 thousand). */
const trim = (n: number, places: number): string => n.toFixed(places).replace(/\.?0+$/, '');

export function formatYear(y: number): string {
  if (y < 10) return `Year ${trim(y, 2)}`;
  if (y < 10_000) return `Year ${Math.floor(y).toLocaleString('en-US')}`;
  if (y < 1e6) return `Year ${trim(y / 1000, 1)} thousand`;
  if (y < 1e9) return `Year ${trim(y / 1e6, 2)} million`;
  return `Year ${trim(y / 1e9, 3)} billion`;
}

/** To the year: what a history is counted in, where `formatYear` would say the same thing for ten thousand years. */
export const exactYear = (y: number): string => `Year ${Math.floor(y).toLocaleString('en-US')}`;

/**
 * The year of an event in a list of events: to the year once a history is being made, as the clock at the top is.
 * `dawn` is the year history began (`stats.historyBegan`), or -1 while there is none. With `formatYear` every
 * event of a history sixty million years after the world formed was dated "Year 60.26 million": a thousand
 * chapters of the book and every row of the chronicle under one date (decision 287).
 */
export const eventYear = (y: number, dawn: number | undefined): string => (dawn !== undefined && dawn >= 0 && y >= dawn ? exactYear(y) : formatYear(y));

export function shortYear(y: number): string {
  if (y < 10_000) return `${Math.floor(y)} y`;
  if (y < 1e6) return `${(y / 1000).toFixed(0)} ky`;
  return `${(y / 1e6).toFixed(2)} My`;
}

export function bigNumber(n: number): string {
  if (n < 1000) return n.toFixed(0);
  if (n < 1e6) return `${trim(n / 1e3, 1)} thousand`;
  if (n < 1e9) return `${trim(n / 1e6, 1)} million`;
  if (n < 1e12) return `${trim(n / 1e9, 1)} billion`;
  return `${trim(n / 1e12, 1)} trillion`;
}

export function metres(m: number): string {
  return m < 1 ? `${Math.round(m * 100)} cm` : `${m.toFixed(1)} m`;
}

/** Colour for an event type, used for chronicle dots and cause-chain thumbnails. */
export function eventColor(type: string): string {
  switch (type) {
    case 'eruption': case 'super-eruption': case 'volcanic-winter': return '#ff7a3c';
    case 'impact': case 'impact-winter': return '#ffd27a';
    case 'ice-age': case 'ice-age-end': case 'sea-fall': return '#9fd4ff';
    case 'greenhouse': case 'greenhouse-end': case 'sea-rise': return '#ffb26b';
    case 'extinction': case 'mass-extinction': case 'plant-extinct': return '#c9c2d6';
    case 'speciation': case 'radiation': return '#8fe3a0';
    case 'plant-species': return '#b7e07a';
    case 'wildfire': case 'city-fire': return '#ff9d4d';
    case 'milestone': return '#fff1c9';
    case 'oxygen': return '#a8e6ff';
    case 'settlement': case 'story': case 'reformer': case 'contact': case 'language': return '#ffcf8a';
    case 'migration': case 'culture': return '#9fe0c8';
    case 'marriage': case 'union': case 'dynasty': return '#f0b8d0';
    case 'calendar': return '#d9c8ff';
    case 'network': return '#c9d6e8';
    case 'landscape': return '#c8b98a';
    case 'golden-age': case 'golden-age-end': case 'monument': case 'wonder': return '#ffd76a';
    case 'long-peace': case 'peace-broken': return '#fff1c9';
    case 'ruin': return '#b9a48c';
    case 'storm': return '#b5c4de';
    case 'earthquake': case 'tsunami': case 'city-quake': case 'city-flood': case 'building-law': return '#c7b299';
    case 'plague': case 'plague-ends': return '#b7d08a';
    case 'eclipse': case 'comet': return '#d9c8ff';
    case 'painting': case 'tamed': case 'artwork': case 'art-movement': case 'script': case 'legend': case 'bones-named': case 'festival': case 'trade-route': case 'trade-shift': case 'discovery': case 'bubble': return '#ffcf8a';
    case 'panic': case 'betrayal': case 'revolution': return '#ff8a6a';
    case 'ideology': case 'idea-spreads': case 'colony': return '#ffcf8a';
    case 'independence': return '#ffd76a';
    case 'independence-declared': case 'rising-crushed': case 'arms-race': return '#ff8a6a';
    case 'arms-race-ends': return '#c9d6e8';
    case 'theft': case 'assassination': case 'secret-treaty': case 'secret-revealed': case 'spy-sent': return '#c39bff';
    case 'plot-uncovered': case 'spy-caught': case 'world-war': case 'alliance-war': case 'order-fails': return '#ff8a6a';
    case 'great-peace': case 'institution': case 'arbitration': return '#fff1c9';
    case 'ruler-death': return '#f0b8d0';
    case 'craft-learned': return '#ffcf8a';
    case 'living-fossil': case 'convergence': return '#8fe3a0';
    case 'orbital-shift': return '#d9c8ff';
    default: return type.startsWith('tool-') ? '#fff1c9' : '#e9e4d8';
  }
}

/** A one-glyph thumbnail for an event type. */
export function eventGlyph(type: string): string {
  // (drawn as type, never as a coloured emoji)
  return glyphOf(type) + '\uFE0E';
}
function glyphOf(type: string): string {
  switch (type) {
    case 'eruption': case 'super-eruption': return '▲';
    case 'volcanic-winter': case 'impact-winter': return '☁';
    case 'impact': return '✦';
    case 'ice-age': return '❄';
    case 'ice-age-end': case 'greenhouse': case 'greenhouse-end': return '☀';
    case 'sea-fall': case 'sea-rise': return '≈';
    case 'extinction': case 'plant-extinct': return '†';
    case 'mass-extinction': return '‡';
    case 'speciation': case 'radiation': return '⑂';
    case 'plant-species': return '❦';
    case 'wildfire': case 'city-fire': return '♨';
    case 'milestone': return '★';
    case 'oxygen': return '○';
    case 'settlement': return '⌂';
    case 'story': case 'reformer': return '❝';
    case 'language': return '¶';
    case 'script': return '✎';
    case 'legend': case 'bones-named': return '☗';
    case 'festival': return '✺';
    case 'trade-route': case 'trade-shift': case 'discovery': return '⇄';
    case 'bubble': case 'panic': return '▼';
    case 'battle': return '⚔';
    case 'peace': return '☮';
    case 'treaty': return '✍';
    case 'betrayal': return '✗';
    case 'ideology': case 'idea-spreads': return '❋';
    case 'revolution': case 'independence': case 'independence-declared': return '⚑';
    case 'colony': return '⚓';
    case 'rising-crushed': return '⚔';
    case 'arms-race': case 'arms-race-ends': return '⚒';
    case 'theft': case 'assassination': case 'secret-treaty': case 'secret-revealed': case 'spy-sent': return '◈';
    case 'plot-uncovered': case 'spy-caught': case 'order-fails': return '✗';
    case 'world-war': case 'alliance-war': return '⚔';
    case 'great-peace': return '☮';
    case 'institution': case 'arbitration': return '⚖';
    case 'ruler-death': return '♔';
    case 'craft-learned': return '⚙';
    case 'artwork': case 'art-movement': return '◩';
    case 'contact': return '⇄';
    case 'migration': return '➳';
    case 'culture': return '⚭';
    case 'marriage': case 'union': return '∞';
    case 'dynasty': return '♔';
    case 'calendar': return '◷';
    case 'network': return '╫';
    case 'landscape': return '▚';
    case 'golden-age': return '☀';
    case 'golden-age-end': return '☾';
    case 'monument': return '▟';
    case 'wonder': return '✦';
    case 'long-peace': return '☮';
    case 'peace-broken': return '⚡';
    case 'ruin': return '∴';
    case 'storm': return '☇';
    case 'earthquake': case 'city-quake': return '≋';
    case 'building-law': return '▤';
    case 'tsunami': case 'city-flood': return '≈';
    case 'plague': case 'plague-ends': return '✚';
    case 'eclipse': return '◐';
    case 'comet': return '☄';
    case 'painting': return '✎';
    case 'tamed': return '∞';
    case 'living-fossil': return '◈';
    case 'convergence': return '≍';
    case 'orbital-shift': return '◔';
    default: return type.startsWith('tool-') ? '✦' : '•';
  }
}

export function hsl(h: number, s = 70, l = 62): string {
  return `hsl(${Math.round(h * 360)} ${s}% ${l}%)`;
}
