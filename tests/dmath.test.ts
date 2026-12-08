// The simulation's own arithmetic (decision 301). One seed must grow one world on every machine, and the engine's
// own sine, exponential, power and logarithm differ in their last bits from one engine to the next. So: the
// simulation's functions give these bits and no others (the figures below were taken in node and in the browser
// and are the same; scripts/checks/dmathpage.cjs asks a browser again); they are as near the true values as the
// engine's own; and no file of the simulation reaches past them for the engine's.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Math as D } from '../src/shared/dmath';
import { sums } from './dmathsums';

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.ts$/.test(name) && !/\.test\.ts$/.test(name)) out.push(p);
  }
  return out;
}

const f = new Float64Array(1), u = new BigInt64Array(f.buffer);
const bits = (x: number): bigint => { f[0] = x; return u[0]!; };
/** How many representable numbers apart two answers are. */
const apart = (a: number, b: number): number => {
  if (Object.is(a, b) || a === b || (a !== a && b !== b)) return 0;
  if (!isFinite(a) || !isFinite(b) || Math.sign(a) !== Math.sign(b)) return Infinity;
  const d = bits(a) - bits(b);
  return Number(d < 0n ? -d : d);
};

describe('the simulation\'s own arithmetic', () => {
  it('gives the same bits on every machine', () => {
    expect(sums()).toEqual({
      sin: 'd83f41ecbf9215e1', cos: 'e5fe6fb1c05ccd58', atan: '685922ed649a8251', atan2: 'cca37f06fc8e5aaf',
      asin: 'ae912e1af2e529ff', acos: 'cc4ce2a4179c1e33', exp: 'cf4687e169144a16', log: '1eb5b16f8d98a476',
      log2: '30ab997d27a57d4e', log10: '5dfe20aef320958a', pow: 'e01fcef8ca0307f3', powWhole: 'b6a5363179abe65b',
      hypot: 'da7d52a7a023bd72',
    });
  });

  it('is as near the true values as the engine\'s own', () => {
    let seed = 99;
    const rnd = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const worst = (g: (x: number) => number, h: (x: number) => number, lo: number, hi: number): number => {
      let w = 0;
      for (let i = 0; i < 20000; i++) { const x = lo + rnd() * (hi - lo); w = Math.max(w, apart(g(x), h(x))); }
      return w;
    };
    expect(worst(D.exp, Math.exp, -700, 700)).toBeLessThanOrEqual(2);
    expect(worst(D.exp, Math.exp, -1e-6, 1e-6)).toBeLessThanOrEqual(2);
    expect(worst(D.log, Math.log, 1e-300, 10)).toBeLessThanOrEqual(2);
    expect(worst(D.log, Math.log, 1, 1e300)).toBeLessThanOrEqual(2);
    expect(worst(D.log2, Math.log2, 1e-9, 1e9)).toBeLessThanOrEqual(3);
    expect(worst(D.log10, Math.log10, 1e-9, 1e9)).toBeLessThanOrEqual(4);
    expect(worst(D.sin, Math.sin, -1e5, 1e5)).toBeLessThanOrEqual(2);
    expect(worst(D.cos, Math.cos, -1e5, 1e5)).toBeLessThanOrEqual(2);
    expect(worst(D.sin, Math.sin, 3.14159, 3.1416)).toBeLessThanOrEqual(2);
    expect(worst(D.atan, Math.atan, -50, 50)).toBeLessThanOrEqual(2);
    expect(worst(D.asin, Math.asin, -1, 1)).toBeLessThanOrEqual(4);
    expect(worst(D.acos, Math.acos, -1, 1)).toBeLessThanOrEqual(4);
    expect(worst((x) => D.atan2(x, 0.37), (x) => Math.atan2(x, 0.37), -9, 9)).toBeLessThanOrEqual(2);
    expect(worst((x) => D.atan2(x, -2.1), (x) => Math.atan2(x, -2.1), -9, 9)).toBeLessThanOrEqual(2);
    // (a power is multiplied out or taken through the logarithm: good to a few parts in a thousand million million)
    expect(worst((x) => D.pow(x, 0.7), (x) => Math.pow(x, 0.7), 0, 50)).toBeLessThanOrEqual(64);
    expect(worst((x) => D.pow(x, -3.3), (x) => Math.pow(x, -3.3), 0.01, 50)).toBeLessThanOrEqual(64);
    expect(worst((x) => D.pow(x, 7), (x) => Math.pow(x, 7), -3, 3)).toBeLessThanOrEqual(64);
    // far round the circle the angle is still right to a part in a million million
    for (let i = 0; i < 2000; i++) { const x = 1e6 + rnd() * 1e9; expect(Math.abs(D.sin(x) - Math.sin(x))).toBeLessThan(1e-10); expect(Math.abs(D.cos(x) - Math.cos(x))).toBeLessThan(1e-10); }
  });

  it('gives the plain answers plainly', () => {
    const same: [number, number][] = [
      [D.exp(0), 1], [D.exp(1), Math.E], [D.exp(-Infinity), 0], [D.exp(710), Infinity], [D.exp(NaN), NaN],
      [D.log(1), 0], [D.log(0), -Infinity], [D.log(-1), NaN], [D.log(Infinity), Infinity],
      [D.log2(8), 3], [D.log2(1024), 10], [D.log2(0.125), -3], [D.log10(1000), 3], [D.log10(1e22), 22], [D.log10(1), 0],
      [D.sin(0), 0], [D.sin(-0), -0], [D.cos(0), 1], [D.sin(Infinity), NaN], [D.cos(NaN), NaN],
      [D.acos(1), 0], [D.acos(-1), Math.PI], [D.acos(0), Math.PI / 2], [D.asin(1), Math.PI / 2], [D.asin(-1), -Math.PI / 2], [D.acos(1.0000001), NaN],
      [D.atan(Infinity), Math.PI / 2], [D.atan2(0, -1), Math.PI], [D.atan2(-0, -1), -Math.PI], [D.atan2(1, 0), Math.PI / 2], [D.atan2(-1, 0), -Math.PI / 2], [D.atan2(0, 0), 0], [D.atan2(1, 1), Math.PI / 4],
      [D.pow(2, 10), 1024], [D.pow(10, 22), 1e22], [D.pow(10, 3), 1000], [D.pow(3, 4), 81], [D.pow(2, 0.5), Math.SQRT2], [D.pow(-8, 3), -512], [D.pow(-8, 0.5), NaN],
      [D.pow(0, 0), 1], [D.pow(NaN, 0), 1], [D.pow(0, -1), Infinity], [D.pow(0, 3), 0], [D.pow(2, 1023), 8.98846567431158e307], [D.pow(2, -1074), 5e-324], [D.pow(4, -511), Math.pow(4, -511)],
      [D.pow(1.5, Infinity), Infinity], [D.pow(0.5, Infinity), 0], [D.pow(7, 1), 7], [D.pow(-3, 2), 9],
      [D.hypot(3, 4), 5], [D.hypot(1, 2, 2), 3], [D.PI, Math.PI],
    ];
    same.forEach(([got, want], i) => expect(Object.is(got, want) || (got !== got && want !== want), `case ${i}: ${got} for ${want}`).toBe(true));
    // a whole power of ten counts its digits right
    for (let n = 0; n <= 22; n++) expect(Math.floor(D.log10(Number(`1e${n}`)))).toBe(n);
  });

  it('is what every file of the simulation uses', () => {
    // (what is exact everywhere may be taken from the engine: the rest, and the power operator, may not)
    const exact = new Set(['PI', 'abs', 'ceil', 'floor', 'round', 'trunc', 'sign', 'min', 'max', 'sqrt', 'imul', 'fround']);
    const wrong: string[] = [];
    for (const file of [...files('src/sim'), ...files('src/shared')]) {
      if (file.endsWith('dmath.ts')) continue;
      const text = readFileSync(file, 'utf8');
      const own = /^import \{ Math \} from '[.\/\w]*\/dmath';$/m.test(text);
      text.split('\n').forEach((line, i) => {
        const code = line.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
        if (/^\s*(\*|\/\*)/.test(line)) return;
        if (/[\w)\]!]\s*\*\*\s*[-\w(.]/.test(code.replace(/(['"`]).*?\1/g, ''))) wrong.push(`${file}:${i + 1}: the power operator is the engine's own: Math.pow from dmath instead`);
        if (own) return;
        for (const m of code.matchAll(/\bMath\.(\w+)/g)) if (!exact.has(m[1]!)) wrong.push(`${file}:${i + 1}: Math.${m[1]} is the engine's own here: import { Math } from dmath`);
      });
    }
    expect(wrong).toEqual([]);
  });

  it('is not undone by a sort that draws a number each time it compares', () => {
    // (how often a sort compares two things is the engine's own business: a comparison that takes a number from the
    // world's dice takes a different count of them in node and in the browser, and every later draw differs)
    const wrong: string[] = [];
    for (const file of [...files('src/sim'), ...files('src/shared')]) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
        for (let at = line.indexOf('.sort('); at >= 0; at = line.indexOf('.sort(', at + 1)) {
          // what stands between the sort's own brackets
          let depth = 1, end = at + 6;
          while (end < line.length && depth > 0) { const c = line[end]!; if (c === '(') depth++; else if (c === ')') depth--; end++; }
          const inside = line.slice(at + 6, end - 1);
          if (/\b(rng|rand|random|dice)\w*\b|\.next\(\)|\.(range|int|chance|pick)\(/i.test(inside)) wrong.push(`${file}:${i + 1}: .sort(${inside.slice(0, 90)}`);
        }
      });
    }
    expect(wrong).toEqual([]);
  });

  it('is not undone by a text or an order that depends on the machine\'s language', () => {
    // (a number written out the way the visitor's own country writes it, or names put in the order of the visitor's
    // own alphabet, are part of the world's record and of what is drawn from it: the same on every machine or not at all)
    const wrong: string[] = [];
    for (const file of [...files('src/sim'), ...files('src/shared')]) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
        for (const m of line.matchAll(/\.toLocale\w+\(([^)]*)\)/g)) if (m[1] !== "'en-US'") wrong.push(`${file}:${i + 1}: ${m[0]}`);
        if (/\.localeCompare\(|\bIntl\./.test(line)) wrong.push(`${file}:${i + 1}: ${line.trim().slice(0, 90)}`);
      });
    }
    expect(wrong).toEqual([]);
  });
});
