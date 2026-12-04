import { describe, expect, it } from 'vitest';
import { begunAgain, CHAPTERS, CRISES, NUDGE_COST, chapterProgress, crisisFrom, insightFromEvents, newCampaign, starsFor, unlockedGroups } from '../src/game/campaign';
import { TOOL_GROUPS } from '../src/ui/panels';

const ev = (id: number, type: string, importance = 1, data?: Record<string, number>) => ({ id, type, importance, simYear: id, cellId: -1, title: type, description: '', causes: [], causeWeights: [], effects: [], data });

describe('the campaign', () => {
  it('starts with Insight to spend, chapter one, and the Life nudges open', () => {
    const c = newCampaign('x');
    expect(c.chapter).toBe(0); expect(c.insight).toBeGreaterThanOrEqual(NUDGE_COST.life!);
    expect([...unlockedGroups(0)]).toEqual(['Ecological']);
    // by the last chapter every group of nudges is open, and every nudge has a price
    const all = unlockedGroups(CHAPTERS.length - 1);
    for (const [g, , tools] of TOOL_GROUPS) { expect(all.has(g)).toBe(true); for (const [id] of tools) expect(NUDGE_COST[id], id).toBeGreaterThan(0); }
  });
  it('gives stars for the objective, a healthy world and causes studied', () => {
    expect(starsFor(0.2, 0)).toBe(1); expect(starsFor(0.8, 0)).toBe(2); expect(starsFor(0.8, 3)).toBe(3);
  });
  it('earns Insight from new events only, and finds a crisis not already put', () => {
    const events = [ev(0, 'speciation'), ev(1, 'milestone', 3), ev(2, 'ice-age', 2), ev(3, 'meteor', 2, { byHand: 1 })];
    const a = insightFromEvents(events as never, -1);
    expect(a.gain).toBeGreaterThan(10); expect(a.last).toBe(3);
    expect(insightFromEvents(events as never, 3).gain).toBe(0);
    const c = crisisFrom(events as never, -1, []);
    expect(c?.key).toBe('ice-age');
    expect(crisisFrom(events as never, -1, [2])).toBeNull();
    expect(crisisFrom(events as never, -1, [], new Set(['ice-age']))).toBeNull();
    expect(crisisFrom(events as never, -1, [], new Set(), 3)).toBeNull();
    for (const k of Object.values(CRISES)) expect(k.options.some((o) => !o.tool && o.gain > 0)).toBe(true);
  });
  it('starts again with a world that starts again, and fails with one that dies', () => {
    const c = { ...newCampaign('x'), lifeEver: true, year: 5e6 };
    expect(begunAgain(c, { stage: 'barren', simYear: 2000 } as never)).toBe(true);
    expect(begunAgain(c, { stage: 'barren', simYear: 5.1e6 } as never)).toBe(false);
    expect(begunAgain(c, { stage: 'algae', simYear: 2000 } as never)).toBe(false);
  });
  it('judges the first chapters from the world\'s figures', () => {
    const st = { stage: 'barren', oxygen: 0 } as never;
    expect(chapterProgress(CHAPTERS[0]!, st, new Map()).done).toBe(false);
    expect(chapterProgress(CHAPTERS[0]!, { stage: 'microbes', oxygen: 0.01 } as never, new Map()).done).toBe(true);
    expect(chapterProgress(CHAPTERS[1]!, { stage: 'microbes', oxygen: 0.025 } as never, new Map()).progress).toBeCloseTo(0.5);
    expect(chapterProgress(CHAPTERS[2]!, st, new Map([['green', { progress: 1, done: true, note: '' }]])).done).toBe(true);
    // the crowded world asks for what its card says
    const crowd = CHAPTERS.find((c) => c.id === 'crowd')!, asked = Number.parseInt(crowd.objective, 10);
    expect(chapterProgress(crowd, { livingSpecies: asked } as never, new Map()).done).toBe(true);
    expect(chapterProgress(crowd, { livingSpecies: asked - 1 } as never, new Map()).done).toBe(false);
  });
});
