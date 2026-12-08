import { describe, expect, it } from 'vitest';
import { eventYear } from '../src/ui/format';
import { BOOK_NATIONS, BOOK_REPEATS, bookChapters, bookKind, bookNations, hueColour } from '../src/game/book';

const ev = (type: string, title: string, importance: number, at = 0, simYear = 0) => ({ type, title, importance, at, simYear });
// a name for each number, in letters only, as the names of a world are
const name = (i: number) => 'Z' + i.toString(26).replace(/\d/g, (d) => 'qrstuvwxyz'[Number(d)]!);

describe('the book of a planet', () => {
  it('knows two events with other names as one kind, and two with other words as two', () => {
    expect(bookKind(ev('settlement', 'Zop becomes a city', 2))).toBe(bookKind(ev('settlement', 'Gazantzoozo becomes a city', 2)));
    expect(bookKind(ev('civil-war', 'Civil war in Roraizrha', 2))).toBe(bookKind(ev('civil-war', 'Civil war in Rak', 2)));
    expect(bookKind(ev('wonder', 'Zop, the great light', 2))).not.toBe(bookKind(ev('wonder', 'Zop, the tomb of Notza', 2)));
    expect(bookKind(ev('extinction', 'Solarus armatus goes extinct', 2))).not.toBe(bookKind(ev('extinction', 'Solarus altus goes extinct', 2)));
    expect(bookKind(ev('settlement', "Ka'ro-Zan becomes a city", 2))).toBe(bookKind(ev('settlement', 'Zop becomes a city', 2)));
  });

  it('tells every great event, no small one, and a lesser kind every time while it is rare', () => {
    const all = [ev('milestone', 'First life', 3), ev('note', 'A quiet year', 1), ...Array.from({ length: BOOK_REPEATS }, (_, i) => ev('settlement', `${name(i)} becomes a city`, 2, i)), ev('mass-extinction', 'The Great Dying', 3)];
    const book = bookChapters(all);
    expect(book.length).toBe(BOOK_REPEATS + 2);
    expect(book.some((e) => e.importance < 2)).toBe(false);
    expect(book[0]!.title).toBe('First life');
    expect(book[book.length - 1]!.title).toBe('The Great Dying');
  });

  it('of a kind that happened a thousand times tells twenty, the first and the last among them, from every part of the history', () => {
    const cities = Array.from({ length: 1008 }, (_, i) => ev('settlement', `${name(i)} becomes a city`, 2, i));
    const wars = Array.from({ length: 97 }, (_, i) => ev('civil-war', `Civil war in ${name(i)}`, 2, i));
    const great = Array.from({ length: 39 }, (_, i) => ev('milestone', `The ${name(i)}`, 3, i));
    // (in the order of a chronicle: mixed)
    const all = [...cities, ...wars, ...great].sort((a, b) => a.at / (a.type === 'settlement' ? 1008 : a.type === 'civil-war' ? 97 : 39) - b.at / (b.type === 'settlement' ? 1008 : b.type === 'civil-war' ? 97 : 39));
    const book = bookChapters(all);
    const told = (type: string) => book.filter((e) => e.type === type);
    expect(told('settlement').length).toBe(BOOK_REPEATS);
    expect(told('civil-war').length).toBe(BOOK_REPEATS);
    expect(told('milestone').length).toBe(39);
    expect(told('settlement')[0]!.at).toBe(0);
    expect(told('settlement')[BOOK_REPEATS - 1]!.at).toBe(1007);
    expect(told('civil-war')[0]!.at).toBe(0);
    expect(told('civil-war')[BOOK_REPEATS - 1]!.at).toBe(96);
    // no gap between two told cities is much wider than an even share
    const at = told('settlement').map((e) => e.at);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeLessThanOrEqual(Math.ceil(1007 / (BOOK_REPEATS - 1)) + 1);
    // the book keeps the chronicle's order
    expect(book.map((e) => all.indexOf(e))).toEqual(book.map((e) => all.indexOf(e)).slice().sort((a, b) => a - b));
  });

  it('lists the countries that stand, the most peopled first, and no more than a page or two of them', () => {
    const realm = (i: number, pop: number, ended = -1, towns = 3) => ({ name: name(i), pop, towns, capital: i, ended, hue: i / 300 });
    const realms = [realm(0, 50, 900), realm(1, 10), realm(2, 4000), realm(3, 700, -1, 0), ...Array.from({ length: 240 }, (_, i) => realm(10 + i, 100 + i))];
    const listed = bookNations(realms);
    expect(listed.length).toBe(BOOK_NATIONS);
    expect(listed[0]!.pop).toBe(4000);
    expect(listed.every((r) => r.ended < 0 && r.towns > 0)).toBe(true);
    for (let i = 1; i < listed.length; i++) expect(listed[i]!.pop).toBeLessThanOrEqual(listed[i - 1]!.pop);
    expect(bookNations([realm(0, 50, 900)]).length).toBe(0);
    // the mark of a country is a colour, never white, black or grey
    for (let h = 0; h < 1; h += 0.05) { const c = hueColour(h); expect(Math.max(...c) - Math.min(...c)).toBeGreaterThan(0.5); expect(Math.max(...c)).toBeLessThanOrEqual(1); expect(Math.min(...c)).toBeGreaterThanOrEqual(0); }
  });

  it('dates an event of a history to the year, and an event before history as the ages are told', () => {
    const dawn = 60_255_100;
    expect(eventYear(60_263_007.5, dawn)).toBe('Year 60,263,007');
    expect(eventYear(60_255_100, dawn)).toBe('Year 60,255,100');
    expect(eventYear(60_255_099, dawn)).toBe('Year 60.26 million');
    expect(eventYear(450_000, dawn)).toBe('Year 450 thousand');
    // no history yet
    expect(eventYear(60_263_007, -1)).toBe('Year 60.26 million');
    expect(eventYear(60_263_007, undefined)).toBe('Year 60.26 million');
    // two events of one history a year apart are told apart
    expect(eventYear(dawn + 311, dawn)).not.toBe(eventYear(dawn + 312, dawn));
  });

  it('gives the chapters in the order of their dates, and those of one year in the order they were told', () => {
    const told = [ev('settlement', 'Zop becomes a city', 2, 0, 1850), ev('civil-war', 'Civil war in Rak', 2, 1, 1839), ev('wonder', 'Zop, the great light', 2, 2, 1850), ev('milestone', 'First life', 3, 3, 12), ev('union', 'Rak is joined to Zop', 2, 4, 1850)];
    expect(bookChapters(told).map((e) => e.at)).toEqual([3, 1, 0, 2, 4]);
    // the chronicle handed in is left as it was
    expect(told.map((e) => e.at)).toEqual([0, 1, 2, 3, 4]);
  });

  it('tells exactly twenty of any number above twenty', () => {
    for (let n = BOOK_REPEATS + 1; n < 400; n++) {
      const book = bookChapters(Array.from({ length: n }, (_, i) => ev('union', `${name(i)} is joined to ${name(i + 1)}`, 2, i)));
      expect(book.length, `of ${n}`).toBe(BOOK_REPEATS);
      expect(book[0]!.at).toBe(0);
      expect(book[book.length - 1]!.at).toBe(n - 1);
    }
  });
});
