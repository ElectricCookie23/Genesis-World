// The simulation's own arithmetic. One seed must grow one world on every machine, and the engine's own `Math.sin`,
// `Math.exp`, `Math.pow`, `Math.log` and the like do not promise the same last bit from one engine to the next:
// the node that makes the ready-made ages and runs the tests, and the browser that shows the page, disagreed in the
// last bits of nearly all of them, and a world is chaotic, so the same seed reached its history a million and a
// half years apart in the two (decision 301). Adding, subtracting, multiplying, dividing and the square root are
// laid down to the bit for every machine, so the functions here are built from those alone (after the classic
// fdlibm), and give the same bits everywhere.
//
// Every file of the simulation takes its `Math` from here:
//     import { Math } from '../shared/dmath';
// which stands in front of the engine's. It has only what is safe: a function that is missing here (`Math.tan`,
// say) does not compile in such a file until it is written here. `tests/dmath.test.ts` holds the files to this.
const M = globalThis.Math;

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);
/** Which half of a double holds its sign and exponent on this machine. */
const HI = ((): number => { f64[0] = 1; return u32[1] === 0x3ff00000 ? 1 : 0; })();

// the powers of two from 2^-1074 to 2^1023: doubling and halving are exact
const P2 = new Float64Array(2100);
P2[1075] = 1;
for (let i = 1076; i <= 1075 + 1023; i++) P2[i] = P2[i - 1]! * 2;
for (let i = 1074; i >= 1; i--) P2[i] = P2[i + 1]! / 2;
const TWO54 = 18014398509481984, TWOM1000 = 9.33263618503218878990e-302;

const LN2_HI = 6.93147180369123816490e-01, LN2_LO = 1.90821492927058770002e-10, INV_LN2 = 1.44269504088896338700e+00;
const EP1 = 1.66666666666666019037e-01, EP2 = -2.77777777770155933842e-03, EP3 = 6.61375632143793436117e-05,
  EP4 = -1.65339022054652515390e-06, EP5 = 4.13813679705723846039e-08;

function exp(x: number): number {
  if (x !== x) return NaN;
  if (x > 709.782712893384) return Infinity;
  if (x < -745.1332191019411) return 0;
  if (x === 1) return 2.718281828459045;
  const ax = x < 0 ? -x : x;
  let hi = x, lo = 0, k = 0, r = x;
  if (ax > 0.34657359027997264) {
    k = ax < 1.0397207708399179 ? (x < 0 ? -1 : 1) : (INV_LN2 * x + (x < 0 ? -0.5 : 0.5)) | 0;
    hi = x - k * LN2_HI; lo = k * LN2_LO; r = hi - lo;
  } else if (ax < 3.725290298461914e-9) return 1 + x;
  const t = r * r;
  const c = r - t * (EP1 + t * (EP2 + t * (EP3 + t * (EP4 + t * EP5))));
  if (k === 0) return 1 - ((r * c) / (c - 2) - r);
  const y = 1 - ((lo - (r * c) / (2 - c)) - hi);
  if (k > 1023) return y * 2 * P2[1075 + k - 1]!;
  if (k >= -1021) return y * P2[1075 + k]!;
  return y * P2[1075 + k + 1000]! * TWOM1000;
}

const LG1 = 6.666666666666735130e-01, LG2 = 3.999999999940941908e-01, LG3 = 2.857142874366239149e-01,
  LG4 = 2.222219843214978396e-01, LG5 = 1.818357216161805012e-01, LG6 = 1.531383769920937332e-01, LG7 = 1.479819860511658591e-01;
/** x as m times 2^k with m from the square root of a half to the square root of two: m is returned, k left in `splitK`. */
let splitK = 0;
function split(x: number): number {
  let k = 0;
  if (x < 2.2250738585072014e-308) { x *= TWO54; k = -54; }
  f64[0] = x;
  let hx = u32[HI]!;
  k += (hx >>> 20) - 1023;
  hx &= 0x000fffff;
  const i = (hx + 0x95f64) & 0x100000;
  u32[HI] = hx | (i ^ 0x3ff00000);
  splitK = k + (i >>> 20);
  return f64[0]!;
}
/** The natural logarithm of m (as `split` gives it) plus k times that of two. */
function logOf(m: number, k: number): number {
  const f = m - 1;
  const s = f / (2 + f), z = s * s, w = z * z;
  const R = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7))) + w * (LG2 + w * (LG4 + w * LG6));
  const hfsq = 0.5 * f * f;
  return s * (hfsq + R) + k * LN2_LO - hfsq + f + k * LN2_HI;
}
function log(x: number): number {
  if (x !== x || x < 0) return NaN;
  if (x === 0) return -Infinity;
  if (x === Infinity) return Infinity;
  const m = split(x);
  return logOf(m, splitK);
}
function log2(x: number): number {
  if (x !== x || x < 0) return NaN;
  if (x === 0) return -Infinity;
  if (x === Infinity) return Infinity;
  const m = split(x);
  // (a whole power of two gives a whole number)
  return logOf(m, 0) * INV_LN2 + splitK;
}
const P10 = [1, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13, 1e14, 1e15, 1e16, 1e17, 1e18, 1e19, 1e20, 1e21, 1e22];
function log10(x: number): number {
  const r = log(x) * 4.34294481903251816668e-01;
  // (a whole power of ten gives a whole number: code that counts digits asks for it)
  const n = M.round(r);
  if (n >= 0 && n <= 22 && x === P10[n]) return n;
  return r;
}

const PIO2_1 = 1.57079632673412561417e+00, PIO2_2 = 6.07710050630396597660e-11, PIO2_2T = 2.02226624879595063154e-21;
const INV_PIO2 = 6.36619772367581382433e-01, TWO_PI = 6.283185307179586, TWO_PI_LO = 2.4492935982947064e-16;
const S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03, S3 = -1.98412698298579493134e-04,
  S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;
const C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05,
  C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;
/** The sine of x + y, for |x| up to a quarter of pi (y is the tail of x). */
function ksin(x: number, y: number): number {
  const z = x * x, v = z * x;
  const r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
  return x - ((z * (0.5 * y - v * r) - y) - v * S1);
}
function kcos(x: number, y: number): number {
  const z = x * x, w = z * z;
  const r = z * (C1 + z * (C2 + z * C3)) + (w * w) * (C4 + z * (C5 + z * C6));
  const hz = 0.5 * z, a = 1 - hz;
  return a + (((1 - a) - hz) + (z * r - x * y));
}
/** x less the nearest multiple of half pi: the remainder in `remY` and its tail `remT`, the multiple returned. */
let remY = 0, remT = 0;
function rem(x: number): number {
  // (beyond a million radians the angle is first taken round the circle: the remainder is exact, and what the
  // double nearest two pi falls short of two pi is taken off for every turn)
  if (x > 1e6 || x < -1e6) { const xr = x % TWO_PI; x = xr - M.round((x - xr) / TWO_PI) * TWO_PI_LO; }
  const fn = M.floor(x * INV_PIO2 + 0.5);
  const t = x - fn * PIO2_1;
  let w = fn * PIO2_2;
  const r = t - w;
  w = fn * PIO2_2T - ((t - r) - w);
  remY = r - w;
  remT = (r - remY) - w;
  return fn | 0;
}
function sin(x: number): number {
  const ax = x < 0 ? -x : x;
  if (ax <= 0.7853981633974483) return ax < 7.450580596923828e-9 ? x : ksin(x, 0);
  if (ax === Infinity || x !== x) return NaN;
  switch (rem(x) & 3) {
    case 0: return ksin(remY, remT);
    case 1: return kcos(remY, remT);
    case 2: return -ksin(remY, remT);
    default: return -kcos(remY, remT);
  }
}
function cos(x: number): number {
  const ax = x < 0 ? -x : x;
  if (ax <= 0.7853981633974483) return kcos(x, 0);
  if (ax === Infinity || x !== x) return NaN;
  switch (rem(x) & 3) {
    case 0: return kcos(remY, remT);
    case 1: return -ksin(remY, remT);
    case 2: return -kcos(remY, remT);
    default: return ksin(remY, remT);
  }
}

const AT_HI = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00];
const AT_LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
  9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02,
  4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02];
function atan(x: number): number {
  if (x !== x) return NaN;
  const neg = x < 0;
  let a = neg ? -x : x, id = -1;
  if (a >= 7.378697629483821e19) return neg ? -1.5707963267948966 : 1.5707963267948966;
  if (a < 0.4375) { if (a < 1.862645149230957e-9) return x; }
  else if (a < 1.1875) { if (a < 0.6875) { id = 0; a = (2 * a - 1) / (2 + a); } else { id = 1; a = (a - 1) / (a + 1); } }
  else if (a < 2.4375) { id = 2; a = (a - 1.5) / (1 + 1.5 * a); }
  else { id = 3; a = -1 / a; }
  const z = a * a, w = z * z;
  const s1 = z * (AT[0]! + w * (AT[2]! + w * (AT[4]! + w * (AT[6]! + w * (AT[8]! + w * AT[10]!)))));
  const s2 = w * (AT[1]! + w * (AT[3]! + w * (AT[5]! + w * (AT[7]! + w * AT[9]!))));
  if (id < 0) { const r = a - a * (s1 + s2); return neg ? -r : r; }
  const r = AT_HI[id]! - ((a * (s1 + s2) - AT_LO[id]!) - a);
  return neg ? -r : r;
}
const PI = 3.141592653589793, PI_LO = 1.2246467991473531772e-16;
function atan2(y: number, x: number): number {
  if (x !== x || y !== y) return NaN;
  if (x === 1) return atan(y);
  if (y === 0) return x > 0 || (x === 0 && 1 / x > 0) ? y : 1 / y < 0 ? -PI : PI;
  if (x === 0) return y < 0 ? -PI / 2 : PI / 2;
  if (x === Infinity || x === -Infinity) {
    if (y === Infinity || y === -Infinity) { const q = x > 0 ? PI / 4 : 3 * PI / 4; return y < 0 ? -q : q; }
    return x > 0 ? (y < 0 ? -0 : 0) : y < 0 ? -PI : PI;
  }
  if (y === Infinity || y === -Infinity) return y < 0 ? -PI / 2 : PI / 2;
  const q = y / x;
  let z = atan(q < 0 ? -q : q);
  if (x < 0) z = PI - (z - PI_LO);
  return y < 0 ? -z : z;
}
function asin(x: number): number {
  if (!(x >= -1 && x <= 1)) return NaN;
  return atan2(x, M.sqrt((1 - x) * (1 + x)));
}
function acos(x: number): number {
  if (!(x >= -1 && x <= 1)) return NaN;
  return atan2(M.sqrt((1 - x) * (1 + x)), x);
}

function pow(x: number, y: number): number {
  if (y === 0) return 1;
  if (x !== x || y !== y) return NaN;
  if (y === 1) return x;
  if (y === 2) return x * x;
  if (y === Infinity || y === -Infinity) {
    const ax = x < 0 ? -x : x;
    return ax === 1 ? NaN : (ax > 1) === (y > 0) ? Infinity : 0;
  }
  const whole = y === M.floor(y);
  const odd = whole && y < 9007199254740992 && y > -9007199254740992 && y % 2 !== 0;
  if (x === 0) return y > 0 ? (odd ? x : 0) : odd ? 1 / x : Infinity;
  if (x === Infinity) return y > 0 ? Infinity : 0;
  if (x === -Infinity) return y > 0 ? (odd ? -Infinity : Infinity) : odd ? -0 : 0;
  if (x < 0) {
    if (!whole) return NaN;
    const r = pow(-x, y);
    return odd ? -r : r;
  }
  if (y === 0.5) return M.sqrt(x);
  if (whole && y <= 64 && y >= -64) {
    // a whole power is multiplied out
    let n = y < 0 ? -y : y, b = x, r = 1;
    for (;;) { if (n & 1) r *= b; n >>>= 1; if (n === 0) break; b *= b; }
    return y < 0 ? 1 / r : r;
  }
  const m = split(x);
  // (a whole power of a power of two is exact)
  if (m === 1 && whole) { const e = splitK * y; if (e <= 1023 && e >= -1074) return P2[1075 + e]!; }
  return exp(y * logOf(m, splitK));
}

function hypot(...v: number[]): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) { const a = v[i]!; s += a * a; }
  return M.sqrt(s);
}

const D = Object.freeze({
  PI,
  abs: M.abs, ceil: M.ceil, floor: M.floor, round: M.round, trunc: M.trunc, sign: M.sign, min: M.min, max: M.max,
  sqrt: M.sqrt, imul: M.imul, fround: M.fround,
  sin, cos, atan, atan2, asin, acos, exp, log, log2, log10, pow, hypot,
});
export { D as Math };
