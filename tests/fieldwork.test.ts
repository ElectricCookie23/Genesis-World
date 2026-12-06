// The mission's fieldwork against the interface it sends the player to. Fast time is locked until a chapter's three
// tasks are done, so a task that cannot be done stops the game: on 2026-12-05 the third chapter's first task said
// "More › Map" and the list "More" had no map (only the key M opened it, and a phone has no keys).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAPTERS, NUDGE_COST, unlockedGroups } from '../src/game/campaign';
import { FIELDWORK, tasksLeft, type Seen } from '../src/game/fieldwork';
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
