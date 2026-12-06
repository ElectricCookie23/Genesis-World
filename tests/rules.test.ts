// Small rules of the first build that were looked at again after the review of November 2026.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { PG, PLANT_GENES } from '../src/sim/genetics';
import { POOR_SOIL, eatsMeat } from '../src/sim/plants';
import { Simulation } from '../src/sim/simulation';
import { rewindPoints } from '../src/game/limits';
import { FIRE_NEWS_YEARS, newFires } from '../src/game/fires';
import { years, yearsAgo } from '../src/ui/words';
import { shareLink } from '../src/game/share';
import { fadeNotice, newest, state, update } from '../src/ui/store';
import { FEED_FROM, FEED_LEAST, FEED_MOST, LEFT_REACH, NARRATION_LEAST, PANEL_WIDTH, RAIL, feedBeside, hueOf, placeNames, narrationPlace, narrationWidth } from '../src/ui/layout';

describe('meat-eating plants (feature 129)', () => {
  const genes = (over: Partial<Record<number, number>>): Float32Array => { const g = new Float32Array(PLANT_GENES).fill(0.3); for (const [k, v] of Object.entries(over)) g[Number(k)] = v!; return g; };
  it('a plant takes to eating animals only on poor soil, only if it grows slowly, and only if it has something to catch with', () => {
    const armed = genes({ [PG.Thorns]: 0.6, [PG.Toxicity]: 0.3, [PG.Growth]: 0.3 });
    expect(eatsMeat(armed, POOR_SOIL - 0.1)).toBe(true);
    // the same plant on good ground has no need to
    expect(eatsMeat(armed, POOR_SOIL + 0.1)).toBe(false);
    expect(eatsMeat(armed, 1)).toBe(false);
    // a plant that grows nowhere has no soil under it
    expect(eatsMeat(armed, -1)).toBe(false);
    // a fast grower on poor soil outgrows the problem; a plant with neither spines nor poison has nothing to turn into a trap
    expect(eatsMeat(genes({ [PG.Thorns]: 0.6, [PG.Toxicity]: 0.3, [PG.Growth]: 0.8 }), 0.3)).toBe(false);
    expect(eatsMeat(genes({ [PG.Thorns]: 0.1, [PG.Toxicity]: 0.1, [PG.Growth]: 0.3 }), 0.3)).toBe(false);
    // poison alone will do, if there is enough of it
    expect(eatsMeat(genes({ [PG.Thorns]: 0.05, [PG.Toxicity]: 0.8, [PG.Growth]: 0.3 }), 0.3)).toBe(true);
  });

  it('the soil under a plant is the ground it actually stands in, weighted by how much of it stands where', () => {
    const sim = new Simulation('amber-reef-101', 9);
    const pl = sim.plants, regions = sim.regions.count, slots = pl.slotSp.length / regions;
    pl.slotSp.fill(-1); pl.slotCover.fill(0);
    const fertility = new Float32Array(regions).fill(0.9);
    fertility[2] = 0.2; fertility[5] = 0.6;
    // three quarters of it on the poor ground of region 2, a quarter on the middling ground of region 5
    pl.slotSp[2 * slots] = 7; pl.slotCover[2 * slots] = 0.3;
    pl.slotSp[5 * slots + 1] = 7; pl.slotCover[5 * slots + 1] = 0.1;
    pl.slotSp[8 * slots] = 3; pl.slotCover[8 * slots] = 0.5;
    expect(pl.soilUnder(7, fertility)).toBeCloseTo((0.3 * 0.2 + 0.1 * 0.6) / 0.4, 5);
    expect(pl.soilUnder(3, fertility)).toBeCloseTo(0.9, 5);
    expect(pl.soilUnder(99, fertility)).toBe(-1);
  });
});

describe('eclipses (feature 96)', () => {
  it('a world with no moon records no eclipse, and a world with one does', () => {
    const run = (moons: number): number => {
      const sim = new Simulation('amber-reef-101', 9);
      sim.sky.list = []; for (let k = 0; k < moons; k++) sim.sky.add(1, 60);
      sim.moons = moons; sim.bornMoons = moons;
      for (let t = 0; t < 40e6; t += 15000) { sim.step(15000); if (moons === 0) { sim.sky.list = []; sim.moons = 0; } }
      return sim.events.events.filter((e) => e.type === 'eclipse').length;
    };
    expect(run(0)).toBe(0);
    expect(run(1)).toBeGreaterThan(0);
  }, 300000);
});

describe('points to go back to (feature 86)', () => {
  it('a phone keeps five, a computer twelve, and one with memory to spare twenty', () => {
    expect(rewindPoints(true)).toBe(5);
    expect(rewindPoints(true, 16)).toBe(5);
    expect(rewindPoints(false)).toBe(12);
    expect(rewindPoints(false, 4)).toBe(12);
    expect(rewindPoints(false, 8)).toBe(20);
    expect(rewindPoints(false, 32)).toBe(20);
  });
});

describe('the narration and what else is on the screen', () => {
  it('the interface takes the hue of the sky', () => {
    expect(Math.round(hueOf([1, 0, 0]))).toBe(29); expect(Math.round(hueOf([0, 0, 1]))).toBe(264); // (red and blue in OKLCH)
  });
  const PANELS = ['none', 'peoples', 'nation', 'market', 'map'];
  const wide = (p: string, w: number) => (p === 'none' ? 0 : Math.min(PANEL_WIDTH[p] ?? 380, w - RAIL));
  it('names on a map never lie on each other or run off its sides, and the first asked for wins', () => {
    const a = { x: 50, y: 50, name: 'aaaaaaaaaa' }, b = { x: 60, y: 52, name: 'bbbb' }, c = { x: 195, y: 90, name: 'cccccccccc' }, d = { x: 55, y: 51, name: 'dddddddddd' };
    const at = placeNames([a, b, c, d], 200, 6, 11);
    expect([at.get(a), at.get(b), at.get(c), at.get(d)]).toEqual(['start', 'end', 'end', undefined]);
  });
  it('a great event\'s card beside a panel ends clear of that panel, whichever it is, and is never a strip', () => {
    let shown = 0, left = 0, narrowed = 0;
    for (const w of [760, 844, 900, 1024, 1180, 1280, 1440, 1920, 2560]) for (const p of PANELS) {
      if (p === 'none') continue;
      const width = feedBeside(p, w);
      if (width === null) { left++; continue; }
      shown++;
      if (width < FEED_MOST) narrowed++;
      expect(width, `${p} ${w}`).toBeGreaterThanOrEqual(FEED_LEAST);
      expect(width).toBeLessThanOrEqual(FEED_MOST);
      // (the panel stands eight pixels in from the rail)
      expect(FEED_FROM + width, `${p} ${w} right`).toBeLessThanOrEqual(w - RAIL - 8 - wide(p, w) - 12 + 1e-9);
    }
    expect(shown).toBeGreaterThan(0); expect(left).toBeGreaterThan(0); expect(narrowed).toBeGreaterThan(0);
    // a phone on its side and a small tablet: no room beside any panel (it was a strip 42 and 98 pixels wide)
    for (const p of PANELS) if (p !== 'none') { expect(feedBeside(p, 844)).toBeNull(); expect(feedBeside(p, 900)).toBeNull(); }
    // a laptop: whole beside an ordinary panel, narrower beside the Experiments (its end and its cross lay under them)
    expect(feedBeside('chronicle', 1280)).toBe(380);
    expect(feedBeside('tools', 1280)).toBe(1280 - RAIL - 8 - 600 - 12 - FEED_FROM);
    expect(feedBeside('map', 1280)).toBeNull();
    expect(feedBeside('map', 1440)).toBe(1440 - RAIL - 8 - 720 - 12 - FEED_FROM);
  });
  it('with nothing open it is in the middle at its full width, on any screen', () => {
    for (const w of [390, 844, 1280, 1920, 2560]) expect(narrationPlace('none', 0, w)).toEqual({ centre: w / 2, width: narrationWidth(w) });
  });
  it('wherever it is set it is clear of the panel on the right and the card on the left, and never narrower than the least', () => {
    let moved = 0, left = 0, shown = 0;
    for (const w of [800, 1024, 1280, 1440, 1920, 2560, 3440]) for (const p of PANELS) for (const reach of [0, LEFT_REACH.futures, LEFT_REACH.card, LEFT_REACH.why]) {
      const at = narrationPlace(p, reach, w);
      if (!at) { left++; continue; }
      shown++;
      if (at.centre !== w / 2) moved++;
      expect(at.width, `${p} ${reach} ${w}`).toBeGreaterThanOrEqual(Math.min(NARRATION_LEAST, narrationWidth(w)));
      expect(at.width).toBeLessThanOrEqual(narrationWidth(w));
      expect(at.centre - at.width / 2, `${p} ${reach} ${w} left`).toBeGreaterThanOrEqual(reach > 0 ? reach + 12 : 16 - 1e-9);
      if (p !== 'none') expect(at.centre + at.width / 2, `${p} ${reach} ${w} right`).toBeLessThanOrEqual(w - RAIL - wide(p, w) - 12 + 1e-9);
    }
    // all three happen: left where it is, moved over, and left out
    expect(shown).toBeGreaterThan(0); expect(moved).toBeGreaterThan(0); expect(left).toBeGreaterThan(0);
  });
  it('a small laptop keeps the narration beside an ordinary panel and a country\'s; a wide screen leaves it in the middle', () => {
    // 1280 wide: beside the 380 panel there are 786 pixels, so it keeps its full width and moves left only as far as it must
    expect(narrationPlace('peoples', 0, 1280)).toEqual({ centre: 1280 - RAIL - 380 - 12 - 760 / 2, width: 760 });
    // beside a country's 560 there are 606
    expect(narrationPlace('nation', 0, 1280)).toEqual({ centre: 16 + 606 / 2, width: 606 });
    // beside the widest panels there are 446, and with an animal's card open as well there is no room
    expect(narrationPlace('map', 0, 1280)!.width).toBe(446);
    expect(narrationPlace('map', LEFT_REACH.card, 1280)).toBeNull();
    // 1920 wide: an ordinary panel does not reach the narration at all
    expect(narrationPlace('peoples', 0, 1920)).toEqual({ centre: 960, width: 760 });
    // the Experiments are as wide here as the stylesheet makes them (they were widened there and not here, and the
    // narration lay across them, 2026-12-05)
    const lab = /\.side\.lab \{ width: min\((\d+)px/.exec(readFileSync(new URL('../src/ui/ui.module.css', import.meta.url), 'utf8'));
    expect(lab).not.toBeNull();
    expect(PANEL_WIDTH.tools).toBe(Number(lab![1]));
    // an animal's card alone at 1280: moved right of the card
    const beside = narrationPlace('none', LEFT_REACH.card, 1280)!;
    expect(beside.centre - beside.width / 2).toBe(LEFT_REACH.card + 12);
  });
});

describe('the notice line', () => {
  // The skip's own stop notice ("The skip has stopped: ...") was wiped after five seconds by the timer of the
  // notice before it, which cleared whatever was showing (found by the skip check, 2026-12-05).
  it('a notice timer takes down its own notice and never a later one', () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', globalThis);
    try {
      update({ notice: 'first' }); fadeNotice(9000);
      vi.advanceTimersByTime(4000);
      update({ notice: 'second' }); fadeNotice(9000);
      vi.advanceTimersByTime(5000);
      expect(state.notice).toBe('second'); // the first one's time is up: the second stays
      vi.advanceTimersByTime(4000);
      expect(state.notice).toBe('');
      update({ notice: 'third' }); fadeNotice(3000);
      vi.advanceTimersByTime(3000);
      expect(state.notice).toBe('');
    } finally { vi.unstubAllGlobals(); vi.useRealTimers(); update({ notice: '' }); }
  });
  it('no part of the page clears the notice without looking at whose it is', () => {
    for (const f of ['../src/main.ts', '../src/ui/campaign.tsx', '../src/ui/panels.tsx', '../src/ui/modes.tsx'])
      expect(/setTimeout\(\(\) => update\(\{ notice: '' \}\)/.test(readFileSync(new URL(f, import.meta.url), 'utf8')), f).toBe(false);
  });
});

describe('fires the page shows burning', () => {
  // scars as the page hears them: year, kind (0 fire, others not), share, how rebuilt, where it came from
  const town = (id: number, scars?: number[], ruined = -1) => ({ id, cell: 100 + id, ruined, scars });
  it('a new fire in a town is shown once; an old one, another kind of scar, or a ruin is not', () => {
    const seen = new Map<number, number>();
    // a fire this year, a flood this year, a fire long ago, a fire in a ruin, and a town with no scars
    const towns = [town(1, [5000, 0, 0.3, 1, -1]), town(2, [5000, 1, 0.3, 1, -1]), town(3, [5000 - FIRE_NEWS_YEARS, 0, 0.3, 1, -1]), town(4, [5000, 0, 0.3, 1, -1], 4990), town(5)];
    expect(newFires(towns, seen, 5000)).toEqual([101]);
    // told again of the same towns, nothing burns twice
    expect(newFires(towns, seen, 5001)).toEqual([]);
    // a second fire in the first town, after its first: shown; the old one of the third is remembered and never shown
    towns[0] = town(1, [5000, 0, 0.3, 1, -1, 5003, 0, 0.2, 0, -1]);
    expect(newFires(towns, seen, 5003)).toEqual([101]);
    expect(newFires(towns, seen, 5004)).toEqual([]);
  });
  it('a world just loaded does not burst into flames: fires years behind are remembered, not shown', () => {
    const seen = new Map<number, number>();
    const towns = [town(1, [4000, 0, 0.5, 1, -1]), town(2, [4900, 0, 0.5, 1, -1, 4950, 2, 0.2, 0, -1])];
    expect(newFires(towns, seen, 5000)).toEqual([]);
    expect(seen.get(1)).toBe(4000); expect(seen.get(2)).toBe(4900);
    // and a town whose years run behind the page's (a world gone back to) is not shown burning either
    expect(newFires([town(3, [6000, 0, 0.5, 1, -1])], seen, 5000)).toEqual([]);
  });
});

describe('counts written in the panels', () => {
  it('one year is a year, and none ago is this year', () => {
    expect(years(1)).toBe('1 year');
    expect(years(0)).toBe('0 years');
    expect(years(2)).toBe('2 years');
    expect(years(1200)).toBe('1,200 years');
    expect(years(35296193.75)).toBe('35,296,194 years');
    expect(years(0.6)).toBe('1 year');
    expect(years(21)).toBe('21 years');
    expect(yearsAgo(0)).toBe('this year');
    expect(yearsAgo(1)).toBe('1 year ago');
    expect(yearsAgo(845)).toBe('845 years ago');
  });
});

describe('sharing a world', () => {
  it('the link goes to the clipboard where there is one, and is shown to be copied by hand where there is not or it is refused', async () => {
    const url = 'https://example.org/?seed=amber-reef-101';
    let written = '', shown = '';
    const show = (u: string): void => { shown = u; };
    expect(await shareLink(url, { writeText: async (t) => { written = t; } }, show)).toBe('copied');
    expect(written).toBe(url); expect(shown).toBe('');
    // refused (the browser asks, and the answer is no): no error escapes, and the link is shown
    expect(await shareLink(url, { writeText: async () => { throw new Error('Write permission denied.'); } }, show)).toBe('shown');
    expect(shown).toBe(url);
    // no clipboard at all (a page not served securely), or one that cannot write
    for (const none of [undefined, null, {}]) { shown = ''; expect(await shareLink(url, none, show)).toBe('shown'); expect(shown).toBe(url); }
  });

  it('the newest events of a kind are the same as the whole list filtered, read from its end', () => {
    // (the panels asked for "the last twelve wars" by filtering every event; they now read from the end and stop)
    type E = Parameters<Parameters<typeof newest>[2]>[0];
    const list: (E | undefined)[] = [];
    for (let i = 0; i < 400; i++) list.push(i % 37 === 5 ? undefined : ({ id: i, type: i % 7 === 0 ? 'war' : i % 11 === 0 ? 'civil-war' : 'festival', importance: i % 3, cellId: i % 5 ? i : -1 } as unknown as E));
    const tests: [number, (e: E) => boolean][] = [[12, (e) => e.type === 'war' || e.type === 'civil-war'], [12, (e) => e.importance >= 2 && e.cellId >= 0], [3, (e) => e.type === 'festival'], [6, (e) => e.type === 'nothing of the kind'], [1000, (e) => e.type === 'war']];
    for (const [n, test] of tests) expect(newest(list, n, test)).toEqual(list.filter((e): e is E => !!e && test(e)).slice(-n).reverse());
    expect(newest([], 5, () => true)).toEqual([]);
  });
});
