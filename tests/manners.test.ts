import { describe, expect, it } from 'vitest';
import { mannerOf } from '../src/render/creatures';
import { G } from '../src/sim/genetics';

describe('what animals do with their days', () => {
  it('follows the gene that stands out, and most kinds have a manner of their own', () => {
    const genes = (set: Partial<Record<number, number>> = {}) => Object.assign(new Float32Array(G.COUNT as number).fill(0.2), { [G.Sociality]: 0.6 }, set) as Float32Array;
    expect(mannerOf(genes())).toBe('wander');
    for (const [gene, manner] of [[G.Migration, 'march'], [G.Territorial, 'patrol'], [G.Aggression, 'dash'], [G.Ornament, 'dance'], [G.Burrow, 'dig']] as const) expect(mannerOf(genes({ [gene]: 0.95 }))).toBe(manner);
    expect(mannerOf(genes({ [G.Sociality]: 1 }))).toBe('wheel');
  });
});
