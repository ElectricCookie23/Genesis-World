// A fingerprint of the simulation's own arithmetic (src/shared/dmath.ts): every function over the same two hundred
// thousand numbers, the bits of every answer folded into one figure. The same figures must come out on every
// machine: tests/dmath.test.ts holds them, and scripts/checks/dmathpage.cjs asks the browser for them.
import { Math as own } from '../src/shared/dmath';

/** The fingerprint of the simulation's functions, or of another set of them (the engine's own `Math`, to compare). */
export function sums(D: Pick<typeof Math, 'sin' | 'cos' | 'atan' | 'atan2' | 'asin' | 'acos' | 'exp' | 'log' | 'log2' | 'log10' | 'pow' | 'hypot'> = own): Record<string, string> {
  const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  let seed = 12345;
  const rnd = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const xs: number[] = [];
  for (let i = 0; i < 200000; i++) { const r = rnd(); xs.push(i % 5 === 0 ? r : i % 5 === 1 ? r * 20 - 10 : i % 5 === 2 ? r * 1e-3 : i % 5 === 3 ? r * 700 : (r - 0.5) * 4e7); }
  const sum = (g: (i: number) => number): string => {
    let a = 0x811c9dc5, b = 0x1234567;
    for (let i = 0; i < xs.length; i++) { f[0] = g(i); a = Math.imul(a ^ u[0]!, 16777619) >>> 0; b = Math.imul(b ^ u[1]!, 16777619) >>> 0; }
    return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
  };
  const x = (i: number): number => xs[i]!;
  return {
    sin: sum((i) => D.sin(x(i))), cos: sum((i) => D.cos(x(i))),
    atan: sum((i) => D.atan(x(i))), atan2: sum((i) => D.atan2(x(i), x((i + 7) % xs.length))),
    asin: sum((i) => D.asin(x(i) % 1)), acos: sum((i) => D.acos(x(i) % 1)),
    exp: sum((i) => D.exp(x(i))), log: sum((i) => D.log(Math.abs(x(i)))), log2: sum((i) => D.log2(Math.abs(x(i)))), log10: sum((i) => D.log10(Math.abs(x(i)))),
    pow: sum((i) => D.pow(Math.abs(x(i)) + 0.001, x((i + 7) % xs.length) / 50)), powWhole: sum((i) => D.pow(x(i), (i % 41) - 20)),
    hypot: sum((i) => D.hypot(x(i), x((i + 3) % xs.length), x((i + 11) % xs.length))),
  };
}
