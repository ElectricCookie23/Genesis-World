import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { besideEarth, EVENT_SCIENCE, NATURAL, SCIENCE } from '../src/ui/learn';

const sim = (dir: string): string => readdirSync(dir, { withFileTypes: true }).map((f) => f.isDirectory() ? sim(join(dir, f.name)) : readFileSync(join(dir, f.name), 'utf8')).join('\n');

describe('lessons', () => {
  it('each belongs to something that can happen', () => {
    const text = sim('src/sim');
    // (the kinds of bad year are put together when they happen: 'climate-' and the kind)
    expect(Object.keys(EVENT_SCIENCE).filter((k) => !k.startsWith('climate-') && !text.includes(`'${k}'`))).toEqual([]);
  });
  it('each begins with a sentence short enough to be an answer in "Test yourself"', () => {
    const all = [...Object.values(EVENT_SCIENCE), ...Object.values(SCIENCE).map((s) => s.why)];
    expect(all.filter((t) => t.match(/^.*?[.!?](?=\s|$)/)![0].length > 230)).toEqual([]);
  });
  it('asks about natural events only where there is science to answer with', () => {
    expect(Object.entries(NATURAL).filter(([type, tool]) => !SCIENCE[tool] || !EVENT_SCIENCE[type])).toEqual([]);
  });
  it('finds the first step a world took in another order than Earth', () => {
    const e = (key: string, simYear: number) => ({ type: 'milestone', simYear, data: { key } });
    expect(besideEarth([e('first-life', 1), e('first-animal', 5), e('first-eye', 9)]).swapped).toBeNull();
    expect(besideEarth([e('first-life', 1), e('first-flight', 5), e('first-forest', 9)]).swapped?.map((x) => x.key)).toEqual(['first-flight', 'first-forest']);
  });
});
