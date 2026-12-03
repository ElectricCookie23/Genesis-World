import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/sim/simulation';

describe('what is told of a world with no life on it yet', () => {
  it('names no forests, trees, leaves or animals', () => {
    const sim = new Simulation('bare-1', 15), words = /forest|\btrees?\b|leaves|animal|birds?\b|herds?\b/i;
    while (sim.stage !== 'animals' && sim.simYear < 60e6) sim.step(15000);
    // (one that tells of life beginning may name it)
    const told = sim.events.events.filter((e) => e.simYear < sim.simYear && !/first|life|arrival|speciation/i.test(e.type + e.title));
    expect(told.length).toBeGreaterThan(3);
    for (const e of told) expect(e.description, `${e.type}: ${e.description}`).not.toMatch(words);
  });
});
