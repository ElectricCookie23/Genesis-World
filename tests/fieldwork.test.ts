// The mission's fieldwork against the interface it sends the player to. Fast time is locked until a chapter's three
// tasks are done, so a task that cannot be done stops the game: on 2026-12-05 the third chapter's first task said
// "More › Map" and the list "More" had no map (only the key M opened it, and a phone has no keys).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAPTERS, NUDGE_COST, unlockedGroups } from '../src/game/campaign';
import { FIELDWORK, tasksLeft, type Seen, type World } from '../src/game/fieldwork';
import { TOOL_GROUPS } from '../src/ui/panels';

const NOTHING: Seen = { panel: 'none', figure: '', whyType: '', tried: [], species: false, creature: false, sky: '', overlay: 'none' };
const read = (f: string) => readFileSync(new URL(`../src/ui/${f}`, import.meta.url), 'utf8');
const app = read('App.tsx'), menus = read('menus.tsx'), store = read('store.ts');

/** Every panel the page has, from the type that names them. */
const PANELS = [...(/export type Panel = ([^;]+);/.exec(store)?.[1] ?? '').matchAll(/'([a-z]+)'/g)].map((m) => m[1]!);
/** The tabs of the rail that open a panel, by panel. */
const TABS = new Set([...app.matchAll(/<RailButton panel="([a-z]+)"/g)].map((m) => m[1]!));
/** The lists of the rail: the name each is found by on the page (its own fixed name, whatever its label says:
 *  decision 270), and the panels its lines open. */
const LISTS = new Map([...menus.matchAll(/<Menu name="([^"]+)"([\s\S]*?)\]\} \/>/g)].map((m) => [m[1]!, [...m[2]!.matchAll(/item\('([a-z]+)'/g)].map((x) => x[1]!)] as const));
/** The figures of the top row. */
const FIGURES = new Set([...app.matchAll(/<Figure k="([a-z]+)"/g)].map((m) => m[1]!));
const all = Object.entries(FIELDWORK).flatMap(([ch, tasks]) => tasks.map((t) => ({ ch, t })));

describe('the fieldwork', () => {
  it('reads the interface as this test expects it', () => {
    expect(PANELS.length).toBeGreaterThan(10);
    expect(TABS.has('chronicle')).toBe(true);
    expect(LISTS.has('more')).toBe(true);
    // (a list is found by its name, not by its label: a label reworded must not leave a task pointing at nothing)
    expect(menus.includes('data-rail={name}')).toBe(true);
    expect(FIGURES.has('temp')).toBe(true);
  });

  it('gives every chapter three tasks, none of them done by looking at nothing', () => {
    expect(Object.keys(FIELDWORK).sort()).toEqual(CHAPTERS.map((c) => c.id).sort());
    const ids = all.map(({ t }) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of CHAPTERS) {
      const tasks = FIELDWORK[c.id]!;
      expect(tasks.length, c.id).toBe(3);
      for (const t of tasks) { expect(t.id.startsWith(`${c.id}-`), t.id).toBe(true); expect(t.check(NOTHING), t.id).toBe(false); expect(t.point.length, t.id).toBeGreaterThan(0); }
      expect(tasksLeft(c.id, [tasks[0]!.id]).map((t) => t.id)).toEqual([tasks[1]!.id, tasks[2]!.id]);
    }
  });

  it('asks only for experiments the chapter has open', () => {
    const tools = TOOL_GROUPS.flatMap(([g, , list]) => list.map(([id]) => ({ id, g })));
    let asked = 0;
    CHAPTERS.forEach((c, k) => {
      for (const t of FIELDWORK[c.id]!) {
        const would = tools.filter((x) => t.check({ ...NOTHING, tried: [{ tool: x.id, predicted: true }] }));
        if (!would.length) continue;
        asked++;
        const open = would.filter((x) => unlockedGroups(k).has(x.g));
        expect(open.map((x) => x.id), `${t.id}: none of ${would.map((x) => x.id).join(', ')} is open in chapter ${k + 1}`).not.toEqual([]);
        for (const x of open) expect(NUDGE_COST[x.id], x.id).toBeGreaterThan(0);
      }
    });
    expect(asked).toBeGreaterThanOrEqual(3);
  });

  it('points at a tab, a list or a figure that is on the page', () => {
    for (const { t } of all) {
      const tab = /^\[data-rail="([^"]+)"\]$/.exec(t.point)?.[1], fig = /^\[data-fig="([^"]+)"\]$/.exec(t.point)?.[1];
      if (tab !== undefined) expect(TABS.has(tab) || LISTS.has(tab), `${t.id} points at the tab "${tab}"`).toBe(true);
      else if (fig !== undefined) { expect(FIGURES.has(fig), `${t.id} points at the figure "${fig}"`).toBe(true); expect(t.check({ ...NOTHING, figure: fig }), t.id).toBe(true); }
      else expect(t.point, t.id).toBe('canvas');
    }
  });

  it('can be done from where it points, when all it asks is that a panel be opened', () => {
    // (a country is opened by a click on its name on the map: the task points at the way to the map)
    const BY_WAY_OF: Record<string, string> = { 'nations-one': 'map' };
    let panels = 0;
    for (const { t } of all) {
      const tab = /^\[data-rail="([^"]+)"\]$/.exec(t.point)?.[1];
      const wanted = PANELS.filter((p) => p !== 'none' && t.check({ ...NOTHING, panel: p }));
      if (tab === undefined || !wanted.length) continue;
      panels++;
      const reach = TABS.has(tab) ? [tab] : LISTS.get(tab) ?? [];
      const need = BY_WAY_OF[t.id] ? [BY_WAY_OF[t.id]!] : wanted;
      expect(need.some((p) => reach.includes(p)), `${t.id} waits for the panel ${need.join(' or ')}, and "${tab}" opens only ${reach.join(', ') || 'nothing'}`).toBe(true);
    }
    expect(panels).toBeGreaterThanOrEqual(8);
  });
});

// A task whose subject is not in the world (decision 275). The whole mission replayed on a phone stopped at "Open a
// country": the people had gone from 958 towns and 24 countries to 2 towns and no country in under six thousand years,
// the task could not be done and fast time stayed locked behind it.
describe('a task whose subject is not in the world', () => {
  const EMPTY: World = { animals: false, kinds: 0, towns: 0, nations: 0, told: new Set() };
  const FULL: World = { animals: true, kinds: 12, towns: 40, nations: 6, told: new Set(['speciation', 'extinction', 'mass-extinction', 'war']) };
  const ids = (ch: string, done: string[], w?: World) => tasksLeft(ch, done, w).map((x) => x.id);

  it('stands aside, and comes back with its subject', () => {
    expect(ids('nations', ['nations-map', 'nations-war'], { ...FULL, nations: 0 })).toEqual([]);
    expect(ids('nations', ['nations-map', 'nations-war'], FULL)).toEqual(['nations-one']);
    expect(ids('nations', [], { ...FULL, told: new Set(['speciation']) })).toEqual(['nations-map', 'nations-one']);
    expect(ids('city', [], { ...FULL, towns: 0 })).toEqual(['city-harvest']);
    expect(ids('ashore', [], EMPTY)).toEqual(['ashore-tree']);
    expect(ids('fires', [], { ...FULL, told: new Set() })).toEqual(['fires-animals', 'fires-ages']);
    // (without a world given, every task not done: what the card lists)
    expect(ids('nations', ['nations-map'])).toEqual(['nations-war', 'nations-one']);
  });

  it('is no task at all where the world has everything', () => {
    for (const c of CHAPTERS) expect(ids(c.id, [], FULL), c.id).toEqual(FIELDWORK[c.id]!.map((x) => x.id));
  });

  it('is every task that is done on something the page shows only sometimes', () => {
    // the figures of the top row that stand under a condition, and the lines of "More" that do
    const sometimes = [...app.matchAll(/&& <Figure k="([a-z]+)"/g)].map((m) => m[1]!);
    expect(sometimes).toContain('towns');
    const lines = [...menus.matchAll(/\? \[item\('([a-z]+)'/g)].map((m) => m[1]!);
    expect(lines).toContain('peoples');
    for (const { t } of all) {
      for (const k of sometimes) {
        if (!t.check({ ...NOTHING, figure: k })) continue;
        // (the Warming figure is shown whenever its task is the next one: decision 270)
        if (k === 'warming') expect(app.includes('warmingAsked')).toBe(true);
        else { expect(t.needs, t.id).toBeDefined(); expect(t.needs!(EMPTY), t.id).toBe(false); expect(t.needs!(FULL), t.id).toBe(true); }
      }
      for (const p of lines) if (t.check({ ...NOTHING, panel: p })) { expect(t.needs, t.id).toBeDefined(); expect(t.needs!(EMPTY), t.id).toBe(false); expect(t.needs!(FULL), t.id).toBe(true); }
      // and every task that asks for an entry of a kind in the chronicle, or for a country
      for (const ty of ['speciation', 'extinction', 'mass-extinction', 'war', 'civil-war', 'world-war']) {
        if (!t.check({ ...NOTHING, whyType: ty }) || t.check({ ...NOTHING, whyType: 'no such kind' })) continue;
        expect(t.needs, t.id).toBeDefined(); expect(t.needs!(EMPTY), t.id).toBe(false); expect(t.needs!({ ...EMPTY, told: new Set([ty]) }), `${t.id}: ${ty}`).toBe(true);
      }
      if (t.check({ ...NOTHING, panel: 'nation' })) { expect(t.needs!(EMPTY), t.id).toBe(false); expect(t.needs!({ ...EMPTY, nations: 1 }), t.id).toBe(true); }
    }
  });
});

