// Which events the book of a planet's history holds, worked out apart from the page so that it can be tested.

/** What the choice needs of an event. */
export interface Told { type: string; title: string; importance: number; simYear: number }

/** How many of one kind of lesser event the book holds, however many times that kind happened. */
export const BOOK_REPEATS = 20;

/**
 * The kind of an event for the book: its type and its title with every name taken out ("Zop becomes a city" and
 * "Maroza becomes a city" are one kind, "Civil war in Roraizrha" another). A name is any word that begins with a
 * capital, the first word included, so "The first reefs" and "The first eye" are two kinds by their other words;
 * a number counts as a name too.
 */
export function bookKind(e: Told): string {
  return `${e.type}|${e.title.replace(/\p{Lu}[\p{L}'-]*/gu, '*').replace(/\d+/g, '#')}`;
}

/**
 * The chapters of the book, from the chronicle in its order: every great event (importance 3 and up), and the
 * lesser ones (importance 2) kind by kind. A kind that happened up to `repeats` times is told every time. Of a
 * kind that happened more often, `repeats` are told, spread evenly over all the times it happened, the first and
 * the last among them, so that the whole length of a history is in the book and no age of it is left bare.
 *
 * In a world with a long history two chapters in three were "X becomes a city" with one sentence between them:
 * 1,008 of 1,531 in a world of sixty million years, and after them 97 civil wars and 92 unions. The book was 207
 * pages (decision 287). Nothing is reworded and nothing summed up; the chronicle in the page still has it all.
 * The chapters are given in the order of their dates.
 */
export function bookChapters<E extends Told>(chronicle: readonly E[], repeats = BOOK_REPEATS): E[] {
  const times = new Map<string, number>();
  for (const e of chronicle) if (e.importance === 2) { const k = bookKind(e); times.set(k, (times.get(k) ?? 0) + 1); }
  const met = new Map<string, number>();
  const out: E[] = [];
  for (const e of chronicle) {
    if (e.importance < 2) continue;
    if (e.importance === 2) {
      const k = bookKind(e), n = times.get(k)!, i = met.get(k) ?? 0;
      met.set(k, i + 1);
      if (n > repeats && !spread(i, n, repeats)) continue;
    }
    out.push(e);
  }
  // (in the order of their dates: the chronicle is in the order things were told, and where the world moves a
  // step of twenty-five years at a time one thing can be told before another that is dated some years earlier.
  // Dated to the year, 19 of 226 chapters of a history stood before an earlier one. The sort keeps the told order
  // of events of one year.)
  return out.sort((a, b) => a.simYear - b.simYear);
}

/** Whether the i-th of n is one of `r` taken evenly from them, the first and the last included (n > r > 1). */
function spread(i: number, n: number, r: number): boolean {
  if (r <= 1) return i === 0;
  // (the r taken are round(k * step) for k from 0 to r - 1; step is more than 1, so no two of them are the same)
  const step = (n - 1) / (r - 1), near = Math.round(i / step);
  for (let k = Math.max(0, near - 1); k <= Math.min(r - 1, near + 1); k++) if (Math.round(k * step) === i) return true;
  return false;
}

/** What the book needs of a country. */
export interface Realm { name: string; pop: number; towns: number; capital: number; ended: number; hue: number }

/** How many countries the book's last pages list. */
export const BOOK_NATIONS = 24;

/** The countries of the book's last pages: those that stand, with at least one town, the most peopled first. */
export function bookNations<R extends Realm>(realms: readonly R[], most = BOOK_NATIONS): R[] {
  return realms.filter((r) => r.ended < 0 && r.towns > 0).sort((a, b) => b.pop - a.pop || a.name.localeCompare(b.name)).slice(0, most);
}

/** A country's colour for its mark on the page, from its hue (0 to 1): as the page shows it, a little darker for paper. Red, green, blue, each 0 to 1. */
export function hueColour(hue: number): [number, number, number] {
  const h = (((hue % 1) + 1) % 1) * 6, s = 0.7, l = 0.5;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
}
