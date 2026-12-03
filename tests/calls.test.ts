import { describe, expect, it } from 'vitest';
import { callOf } from '../src/audio/calls';
import { G } from '../src/sim/genetics';

describe('the voices of the animals', () => {
  const genes = (set: Partial<Record<number, number>> = {}) => Object.assign(new Float32Array(G.COUNT as number).fill(0.2), { [G.Head]: 0.6, [G.EyeCount]: 0.4 }, set) as Float32Array;
  it('a kind always calls the same way, and what it is can be heard', () => {
    expect(callOf(genes())).toEqual(callOf(genes()));
    expect(callOf(genes({ [G.Size]: 0.95 })).notes[0]!.hz).toBeLessThan(callOf(genes({ [G.Size]: 0.1 })).notes[0]!.hz / 4);
    expect(callOf(genes({ [G.Sociality]: 1 })).notes.length).toBeGreaterThan(callOf(genes({ [G.Sociality]: 0 })).notes.length + 3);
    expect(callOf(genes({ [G.Hearing]: 1 })).throat).toBe('horn');
    expect(callOf(genes({ [G.Segments]: 1 })).throat).toBe('click');
  });
  it('every animal there could be makes a sound that can be heard, and soon ends', () => {
    let seed = 5;
    for (let k = 0; k < 500; k++) {
      const c = callOf(genes().map(() => (seed = (seed * 16807) % 2147483647) / 2147483647));
      expect(c.throat).toBeTruthy();
      expect(c.seconds).toBeLessThan(6);
      for (const n of c.notes) { expect(n.hz).toBeGreaterThanOrEqual(45); expect(n.hz).toBeLessThanOrEqual(2600); expect(n.long).toBeGreaterThan(0.01); expect(n.hard).toBeLessThanOrEqual(1); }
    }
  });
});
