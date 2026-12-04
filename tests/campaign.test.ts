import { describe, expect, it } from 'vitest';
import { begunAgain, clock, todaysSeed, CHAPTERS, CRISES, INSTRUMENTS, NUDGE_COST, QUESTIONS, REQUESTS, STUCK_HELP, chapterProgress, crisisFrom, insightFromEvents, newCampaign, nextQuestion, nudgePrice, rankOf, scoreOf, starsFor, topUpRequests, unlockedGroups, upgradeCampaign } from '../src/game/campaign';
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
    expect(crisisFrom(events as never, -1, [], new Set(['ice-age']))).toBeNull();
    expect(crisisFrom(events as never, -1, [], new Set(), 3)).toBeNull();
    for (const k of Object.values(CRISES)) expect(k.options.some((o) => !o.tool && o.gain > 0)).toBe(true);
  });
  it('gives everyone the same world on the same day, and times in minutes', () => {
    const a = todaysSeed(new Date('2026-12-04T01:00:00Z')), b = todaysSeed(new Date('2026-12-04T23:00:00Z')), c = todaysSeed(new Date('2026-12-05T01:00:00Z'));
    expect(a).toBe(b); expect(a).not.toBe(c); expect(a).toMatch(/^[a-z]+-[a-z]+-\d{3}$/);
    expect(clock(125)).toBe('2:05'); expect(clock(59.6)).toBe('0:59');
  });
  it('starts a mission with every list it keeps', () => {
    const c = newCampaign('x');
    for (const k of ['banked', 'instruments', 'requests', 'requestsDone', 'asked', 'papers', 'found'] as const) expect(Array.isArray(c[k])).toBe(true);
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
    expect(chapterProgress(CHAPTERS[3]!, st, new Map([['ashore', { progress: 1, done: true, note: '' }]])).done).toBe(true);
    // green land: the ozone layer forming is the first part of the bar, then the land turning green
    const green = (oxygen: number, landCover: number) => chapterProgress(CHAPTERS[2]!, { stage: 'animals', oxygen, landCover, oceanFraction: 0.7 } as never, new Map());
    expect(green(0.02, 0).progress).toBe(0);
    expect(green(0.05, 0).progress).toBeCloseTo(0.3);
    expect(green(0.05, 0).note).toMatch(/ozone/);
    expect(green(0.08, 0.015).progress).toBeCloseTo(0.8);
    expect(green(0.08, 0.035).done).toBe(true);
    // the crowded world asks for what its card says
    const crowd = CHAPTERS.find((c) => c.id === 'crowd')!, asked = Number.parseInt(crowd.objective, 10);
    expect(chapterProgress(crowd, { livingSpecies: asked } as never, new Map()).done).toBe(true);
    expect(chapterProgress(crowd, { livingSpecies: asked - 1 } as never, new Map()).done).toBe(false);
  });

  it('keeps the world\'s own Insight a trickle, however fast it makes species', () => {
    const many = Array.from({ length: 300 }, (_, i) => ev(i, i % 3 ? 'speciation' : 'storm', i % 3 ? 1 : 2));
    expect(insightFromEvents(many as never, -1).gain).toBeLessThanOrEqual(16);
  });
  it('prices nudges with the instruments owned and a half-price offer', () => {
    const c = newCampaign('x');
    expect(nudgePrice(c, 'heat')).toBe(NUDGE_COST.heat);
    c.instruments = ['probes', 'kit']; c.discount = 'heat';
    expect(nudgePrice(c, 'heat', true)).toBe(Math.round(NUDGE_COST.heat! * 0.75 * 0.5 * 0.5));
    for (const it of INSTRUMENTS) expect(it.chapter).toBeLessThan(CHAPTERS.length);
  });
  it('keeps three requests open from those the chapter allows, and asks each question once', () => {
    const c = newCampaign('x');
    topUpRequests(c);
    expect(c.requests!.length).toBe(3);
    for (const id of c.requests!) expect(REQUESTS.find((r) => r.id === id)!.chapter).toBe(0);
    c.requestsDone = [c.requests![0]!]; c.chapter = 4; topUpRequests(c);
    expect(c.requests!.length).toBe(3); expect(c.requests).not.toContain(c.requestsDone[0]);
    const q = nextQuestion(c)!; expect(q.chapter).toBeLessThanOrEqual(4);
    c.asked = QUESTIONS.map((x) => x.id); expect(nextQuestion(c)).toBeNull();
    for (const x of QUESTIONS) { expect(x.answer).toBeLessThan(x.options.length); expect(x.why.length).toBeGreaterThan(20); }
  });
  it('offers a stalled chapter only a nudge that chapter has open', () => {
    CHAPTERS.forEach((ch, i) => {
      const h = STUCK_HELP[ch.id];
      if (!h) return;
      const group = TOOL_GROUPS.find(([, , tools]) => tools.some(([id]) => id === h.tool))![0];
      expect(unlockedGroups(i).has(group), `${ch.id}: ${h.tool}`).toBe(true);
    });
  });
  it('scores and ranks a mission, and reads back an older save', () => {
    const c = newCampaign('x');
    expect(rankOf(scoreOf(c))).toBe('Trainee observer');
    c.stars = [3, 3, 3, 3, 3, 3, 3, 3, 3]; c.earned = 1200;
    expect(rankOf(scoreOf(c))).toBe('Planetary scientist');
    const old = { ...newCampaign('y') } as Record<string, unknown>;
    delete old.banked; delete old.requests;
    const up = upgradeCampaign(old as never);
    expect(up.banked).toEqual([]); expect(up.requests).toEqual([]);
  });
});
