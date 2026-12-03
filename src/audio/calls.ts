// The voices of the animals. Every species calls in its own way, worked out from its genes, so that what is heard on a
// world is what lives there. (The game had played recordings of birds, crickets and frogs, which no other world has.)
import { faceOf } from '../render/gfx/creaturemesh';
import { G } from '../sim/genetics';

export type Throat = 'whistle' | 'horn' | 'rasp' | 'growl' | 'click' | 'bell';
export interface Call { throat: Throat; notes: { hz: number; at: number; long: number; hard: number }[]; seconds: number }

/** What makes the sound, by the face the animal has. */
const THROATS: Record<string, Throat> = { jaw: 'whistle', trumpet: 'horn', mandibles: 'click', split: 'growl', drill: 'rasp', bar: 'click', visor: 'bell', mask: 'horn', comb: 'rasp', maw: 'growl', petals: 'bell' };

export function callOf(g: ArrayLike<number>): Call {
  const face = g[G.Head]! < 0.34 ? 'maw' : g[G.EyeCount]! < 0.17 ? 'petals' : faceOf(g), throat = THROATS[face]!;
  // big bodies rumble and small ones chirp
  const base = 60 * Math.pow(2, (1 - g[G.Size]!) * 4.6) * (throat === 'growl' ? 0.7 : throat === 'click' ? 1.5 : 1);
  // the company it keeps makes its call longer, the pace it lives at makes it quicker
  const count = 1 + Math.round(g[G.Sociality]! * 5), beat = 0.34 - 0.24 * g[G.Metabolism]! - (throat === 'click' ? 0.06 : 0);
  const notes: Call['notes'] = [];
  let at = 0;
  for (let i = 0; i < count; i++) {
    // the tune is the lineage's own: it comes of the genes of its colours, which only its kin share
    const turn = Math.sin(i * (2 + 9 * g[G.Hue2]!) + g[G.Hue]! * 20) * (0.12 + 0.5 * g[G.PatternType]!);
    const last = i === count - 1, long = beat * (last ? 1 + 2.5 * g[G.Territorial]! : 0.75);
    notes.push({ hz: Math.max(45, Math.min(2600, base * Math.pow(2, turn))), at, long, hard: 0.25 + 0.5 * g[G.Boldness]! });
    at += beat * (1 + (i % 2 ? g[G.PatternScale]! : 0)) + (last ? long : 0);
  }
  return { throat, notes, seconds: at };
}
