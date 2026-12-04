import { describe, expect, it } from 'vitest';
import { epochOf } from '../src/ui/layout';

describe('the look of the interface follows the world', () => {
  it('names the stages before history by the life there is', () => {
    expect(epochOf(null)).toBe('rock');
    expect(epochOf({ stage: 'barren' })).toBe('rock');
    expect(epochOf({ stage: 'microbes' })).toBe('mats');
    expect(epochOf({ stage: 'algae' })).toBe('bloom');
    expect(epochOf({ stage: 'animals' })).toBe('wild');
  });
  it('names the ages of a people by the furthest any of them has come', () => {
    const at = (topEra: number) => epochOf({ stage: 'animals', settlements: 3, topEra });
    expect([0, 1, 2, 4, 5, 6, 7, 8, 9].map(at)).toEqual(['camps', 'camps', 'kilns', 'kilns', 'press', 'engines', 'engines', 'orbit', 'orbit']);
  });
});
