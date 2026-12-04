import { expect, it } from 'vitest';
import { skyStory } from '../src/ui/skycard';

it('everything in the sky has a name and a story, before and after there is anything to know about it', () => {
  const bare = { seed: 'amber-reef-101', stats: null, cosmos: null, future: null, industry: null } as never;
  for (const id of ['star', 'sun2', 'moon:0', 'comet', 'rogue', 'ring', 'satellites', 'works', 'made:0', 'gate', 'fleet:0', 'battle', 'visitors']) {
    const t = skyStory(id, bare);
    expect(t.name, id).not.toBe('It has gone');
    expect(t.text.length, id).toBeGreaterThan(20);
  }
  const body = { name: 'Oru', kind: 'ice', au: 5, period: 11, phase: 0, size: 1, hue: 0, life: 0, lifeStage: 0, lifeSince: 0 };
  expect(skyStory('body:0', { seed: 'x', cosmos: { bodies: [body] } } as never).name).toBe('Oru');
  expect(skyStory('body:7', { seed: 'x', cosmos: { bodies: [body] } } as never).name).toBe('It has gone');
  // a moon like ours, as far off as ours, pulls as ours does
  const moon = skyStory('moon:3', { seed: 'x', stats: { simYear: 1, sky: { moons: [{ id: 3, size: 1, dist: 60 }], ring: 0, tide: 1 } } } as never);
  expect(moon.facts.find(([k]) => k === 'pull on the sea')![1]).toMatch(/^1\.0 /);
});
