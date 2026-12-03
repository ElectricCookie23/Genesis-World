import { describe, expect, it } from 'vitest';
import { traitsOf } from '../src/ui/panels';
import { G, GENE_COUNT, HUNTER_DIET } from '../src/sim/genetics';

const genes = (set: Record<number, number>) => { const g = new Float32Array(GENE_COUNT).fill(0.5); for (const [k, v] of Object.entries(set)) g[Number(k)] = v; return g; };

describe('a kind of animal at a glance', () => {
  it('names what it eats and where it lives first', () => {
    expect(traitsOf(genes({ [G.Diet]: HUNTER_DIET + 0.1, [G.Water]: 0.9 })).slice(0, 2)).toEqual(['hunter', 'lives in water']);
    expect(traitsOf(genes({ [G.Diet]: 0.1, [G.Water]: 0.1 })).slice(0, 2)).toEqual(['plant-eater', 'lives on land']);
  });
  it('adds only the marked traits', () => {
    expect(traitsOf(genes({ [G.Diet]: 0.3 }))).toEqual(['eats anything', 'shore and shallows']);
    expect(traitsOf(genes({ [G.Sociality]: 0.9, [G.Glow]: 0.9, [G.Venom]: 0.9 }))).toEqual(expect.arrayContaining(['in herds', 'glows', 'venomous']));
  });
});
