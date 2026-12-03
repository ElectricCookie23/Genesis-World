import { describe, expect, it } from 'vitest';
import { buildCreatureModel, faceOf } from '../src/render/gfx/creaturemesh';
import { G } from '../src/sim/genetics';

describe('what an animal looks like follows its genes', () => {
  const genes = (set: Partial<Record<number, number>> = {}) => Object.assign(new Float32Array(G.COUNT as number).fill(0.2), { [G.Head]: 0.6, [G.EyeCount]: 0.4, [G.Hearing]: 0.2 }, set) as Float32Array;
  it('the gene that stands out most gives the face', () => {
    expect(faceOf(genes())).toBe('jaw');
    const faces = ([[G.Segments, 'mandibles'], [G.Aggression, 'split'], [G.Hearing, 'trumpet'], [G.Burrow, 'drill'], [G.Echo, 'bar'], [G.Sight, 'visor'], [G.Territorial, 'mask'], [G.Migration, 'comb']] as const);
    for (const [gene, face] of faces) expect(faceOf(genes({ [gene]: 1 }))).toBe(face);
  });
  it('every gene of the body changes the model, and no model has a broken corner', () => {
    const shape = (g: Float32Array): string => { const p = buildCreatureModel(g).geometry.getAttribute('position'); let s = 0; for (let i = 0; i < p.count; i++) { const v = p.getX(i) * 3 + p.getY(i) * 5 + p.getZ(i) * p.getZ(i) * 7; expect(Number.isFinite(v)).toBe(true); s += v; } return `${p.count} ${s.toFixed(3)}`; };
    for (const limbs of [0.1, 0.4, 0.6, 0.9]) {
      const plain = shape(genes({ [G.LimbType]: limbs, [G.LimbPairs]: 0.5 }));
      for (const gene of [G.BodyRatio, G.Segments, G.Neck, G.Tail, G.Head, G.Horn, G.Ornament, G.EyeCount, G.EyeSize, G.Lifespan, G.Metamorphosis, G.Care, G.Toxicity, G.Glow, G.Curiosity, G.Hearing, G.Aggression, G.Burrow, G.Territorial]) expect(shape(genes({ [G.LimbType]: limbs, [G.LimbPairs]: 0.5, [gene]: 0.95 })), `gene ${gene}`).not.toBe(plain);
    }
  });
});
