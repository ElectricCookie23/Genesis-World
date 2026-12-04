// Procedural plant models: real branching geometry with leaf cards, built once per growth form.
// Every vertex carries what the shader needs: a part id (bark, leaf cluster, needles, frond, blade,
// glow bulb, cap, succulent flesh, petal), a card uv for cut-out leaf shapes, baked ambient
// occlusion, and wind weights for trunk bend, branch sway and leaf flutter.
import { BufferAttribute, BufferGeometry, type InterleavedBufferAttribute } from 'three/webgpu';
import { packAttributes } from './packed';
import type { Model } from './models';

/** `mass` is a solid body of foliage from a made model (the asset pass): tinted like leaves, but a volume, not a card. */
export const PART = { bark: 0, leaf: 1, needle: 2, frond: 3, blade: 4, bulb: 5, cap: 6, flesh: 7, petal: 8, mass: 9 } as const;

export const FORMS = ['broadleaf', 'conifer', 'umbrella', 'palm', 'bottle', 'fan', 'mushroom', 'column', 'shrub', 'fern', 'tuft', 'flower'] as const;
export type Form = (typeof FORMS)[number];

type V3 = [number, number, number];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const perp = (d: V3): V3 => norm(Math.abs(d[1]) < 0.9 ? cross(d, [0, 1, 0]) : cross(d, [1, 0, 0]));
const rotateAbout = (v: V3, axis: V3, angle: number): V3 => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)));
};

class Builder {
  pos: number[] = []; nrm: number[] = []; col: number[] = []; card: number[] = []; wind: number[] = []; idx: number[] = [];
  private rnd: () => number;
  /** Middle of the crown, for soft leaf shading and occlusion. */
  crown: V3 = [0, 0.75, 0];
  crownR = 0.45;

  constructor(seed: number) {
    let s = seed >>> 0 || 1;
    this.rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  r(a = 0, b = 1): number { return a + (b - a) * this.rnd(); }

  /** How open to the sky a point is: darker deep inside the crown and near the ground under it. */
  ao(p: V3): number {
    const d = Math.hypot(p[0] - this.crown[0], p[1] - this.crown[1], p[2] - this.crown[2]) / this.crownR;
    const inside = Math.max(0, Math.min(1, d));
    const up = Math.max(0, Math.min(1, (p[1] - this.crown[1]) / this.crownR * 0.5 + 0.5));
    return 0.38 + 0.62 * Math.min(1, inside * 0.75 + up * 0.45);
  }

  vertex(p: V3, n: V3, c: V3, u: number, v: number, part: number, ao: number, trunk: number, phase: number, flutter: number): number {
    this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.col.push(c[0], c[1], c[2]);
    this.card.push(u, v, part, ao); this.wind.push(trunk, phase, flutter);
    return this.pos.length / 3 - 1;
  }

  /** A tapering tube along a path. Returns nothing; rings share vertices so the limb is smooth. */
  limb(path: V3[], radii: number[], sides: number, colour: V3, part: number, phase: number, sway: number, ribs = 0): void {
    let side = perp(norm(sub(path[1]!, path[0]!)));
    const rings: number[][] = [];
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)]!, b = path[Math.min(path.length - 1, i + 1)]!;
      const dir = norm(sub(b, a));
      side = norm(sub(side, mul(dir, dot(side, dir))));
      const other = cross(dir, side);
      const ring: number[] = [];
      for (let k = 0; k < sides; k++) {
        const ang = (k / sides) * Math.PI * 2;
        const n = add(mul(side, Math.cos(ang)), mul(other, Math.sin(ang)));
        const rr = radii[i]! * (ribs ? 0.82 + 0.18 * Math.cos(ang * ribs) : 1);
        const p = add(path[i]!, mul(n, rr));
        const along = i / (path.length - 1);
        ring.push(this.vertex(p, n, colour, k / sides, along, part, this.ao(p) * (part === PART.bark ? 0.85 : 1), Math.max(0, p[1]) ** 2, phase, sway * along));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let k = 0; k < sides; k++) {
        const a = rings[i]![k]!, b = rings[i]![(k + 1) % sides]!, c = rings[i + 1]![k]!, d = rings[i + 1]![(k + 1) % sides]!;
        this.idx.push(a, b, c, b, d, c);
      }
    }
  }

  /** A flat card. centre, facing normal, up vector along the card, width and height. */
  quad(centre: V3, facing: V3, up: V3, w: number, h: number, part: number, phase: number, flutter: number, colour: V3 = [1, 1, 1], puff = 0.7, segments = 1, droop = 0): void {
    const right = norm(cross(up, facing));
    // no two leaves are the same green: each card is a little lighter or darker, warmer or cooler than the next.
    // (A crown of identical cards read as flat single-colour ovals from inside a forest.)
    if (part === PART.leaf || part === PART.needle || part === PART.frond) {
      const tone = this.r(0.8, 1.16), warm = this.r(-1, 1);
      colour = [colour[0] * tone * (1 + 0.08 * warm), colour[1] * tone, colour[2] * tone * (1 - 0.1 * warm)];
    }
    const rows: number[][] = [];
    for (let s = 0; s <= segments; s++) {
      const t = s / segments;
      // cards can bend along their length (fronds and blades arch over)
      const bend = droop * t * t * h;
      const mid = add(add(centre, mul(up, (t - 0.5) * h)), [0, -bend, 0]);
      const row: number[] = [];
      for (let k = 0; k < 2; k++) {
        const p = add(mid, mul(right, (k - 0.5) * w));
        const out = norm(sub(p, this.crown));
        const n = norm(lerp(facing, out, puff));
        row.push(this.vertex(p, n, colour, k, t, part, this.ao(p), Math.max(0, p[1]) ** 2, phase, flutter * (0.4 + 0.6 * t)));
      }
      rows.push(row);
    }
    for (let s = 0; s < segments; s++) this.idx.push(rows[s]![0]!, rows[s]![1]!, rows[s + 1]![0]!, rows[s]![1]!, rows[s + 1]![1]!, rows[s + 1]![0]!);
  }

  /** A blade or frond that tapers to a point, as real geometry (no cut-out needed). */
  blade(base: V3, dir: V3, facing: V3, length: number, width: number, part: number, phase: number, droop: number, colour: V3 = [1, 1, 1], segments = 3): void {
    const right = norm(cross(dir, facing));
    let prev: [number, number] | null = null;
    for (let s = 0; s <= segments; s++) {
      const t = s / segments;
      const mid = add(add(base, mul(dir, t * length)), [0, -droop * t * t * length, 0]);
      const w = width * (1 - t) * (0.6 + 0.8 * Math.min(1, t * 3));
      const n = norm(lerp(facing, [0, 1, 0], 0.5));
      if (s === segments) {
        const tip = this.vertex(mid, n, colour, 0.5, 1, part, 1, Math.max(0, mid[1]) ** 2, phase, 1);
        if (prev) this.idx.push(prev[0], prev[1], tip);
      } else {
        const a = this.vertex(add(mid, mul(right, -w / 2)), n, colour, 0, t, part, 0.55 + 0.45 * t, Math.max(0, mid[1]) ** 2, phase, t);
        const b = this.vertex(add(mid, mul(right, w / 2)), n, colour, 1, t, part, 0.55 + 0.45 * t, Math.max(0, mid[1]) ** 2, phase, t);
        if (prev) this.idx.push(prev[0], prev[1], a, prev[1], b, a);
        prev = [a, b];
      }
    }
  }

  /** A small faceted ball (glow bulbs, flower centres). */
  ball(centre: V3, radius: number, part: number, colour: V3, phase: number): void {
    // a round ball (it was an eight-sided one, which showed as a square cap on every stalk)
    const rings = 5, segs = 8;
    const ids: number[][] = [];
    for (let i = 0; i <= rings; i++) {
      const lat = (i / rings) * Math.PI, row: number[] = [];
      for (let k = 0; k <= segs; k++) {
        const lon = (k / segs) * Math.PI * 2;
        const d: V3 = [Math.sin(lat) * Math.cos(lon), Math.cos(lat), Math.sin(lat) * Math.sin(lon)];
        row.push(this.vertex(add(centre, mul(d, radius)), d, colour, 0.5, 0.5, part, 1, Math.max(0, centre[1]) ** 2, phase, 0.5));
      }
      ids.push(row);
    }
    for (let i = 0; i < rings; i++) for (let k = 0; k < segs; k++) this.idx.push(ids[i]![k]!, ids[i]![k + 1]!, ids[i + 1]![k]!, ids[i]![k + 1]!, ids[i + 1]![k + 1]!, ids[i + 1]![k]!);
  }

  /** A surface of revolution around the y axis from a profile of (radius, height) pairs. */
  lathe(profile: [number, number][], sides: number, part: number, colour: V3, phase: number, at: V3 = [0, 0, 0]): void {
    // turned shapes are drawn rounder than they are asked for: the corners of a nine-sided stalk or a fourteen-sided
    // cap showed, and triangles here cost next to nothing
    sides = Math.round(sides * 1.8);
    const rings: number[][] = [];
    for (let i = 0; i < profile.length; i++) {
      const [r, y] = profile[i]!;
      const a = profile[Math.max(0, i - 1)]!, b = profile[Math.min(profile.length - 1, i + 1)]!;
      // outward normal of the profile curve
      const ty = b[1] - a[1], tr = b[0] - a[0];
      const nl = Math.hypot(ty, tr) || 1;
      const ring: number[] = [];
      for (let k = 0; k <= sides; k++) {
        const ang = (k / sides) * Math.PI * 2;
        const c = Math.cos(ang), s = Math.sin(ang);
        const p: V3 = [at[0] + r * c, at[1] + y, at[2] + r * s];
        ring.push(this.vertex(p, norm([(ty / nl) * c, -tr / nl, (ty / nl) * s]), colour, k / sides, i / (profile.length - 1), part, part === PART.cap && -tr / nl < -0.3 ? 0.45 : 1, Math.max(0, y) ** 2, phase, 0.1));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) {
      const a = rings[i]![k]!, b = rings[i]![k + 1]!, c = rings[i + 1]![k]!, d = rings[i + 1]![k + 1]!;
      this.idx.push(a, c, b, b, c, d);
    }
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nrm), 3));
    // one shared buffer: WebGPU allows 8 vertex buffers per draw and the instance data needs room too
    packAttributes(g, [{ name: 'color', size: 3, data: this.col }, { name: 'card', size: 4, data: this.card }, { name: 'wind', size: 3, data: this.wind }], this.pos.length / 3);
    g.setIndex(this.idx);
    return g;
  }
}

const BARK: V3 = [0.15, 0.105, 0.08];
const PALE_BARK: V3 = [0.34, 0.3, 0.25];
const DARK_BARK: V3 = [0.085, 0.065, 0.055];

/** The parts a planet's trees are put together from: how they stand, and what they spread to the light. */
export const TRUNKS = ['stem', 'braid', 'stilts', 'coil', 'splay', 'beads'] as const;
export const CROWNS = ['globes', 'plates', 'cup', 'ribbons', 'rings', 'spikes', 'fins', 'bells'] as const;
/** The forms that are trees, and so are a planet's own. */
export const TREES: readonly Form[] = ['broadleaf', 'conifer', 'umbrella', 'palm', 'bottle', 'column'];

/** The trunk and crown each kind of tree has on a world: no two kinds have the same crown there. */
export function treePlan(form: Form, world: number): { trunk: (typeof TRUNKS)[number]; crown: (typeof CROWNS)[number] } {
  const k = TREES.indexOf(form), n = Math.abs(Math.floor(world));
  // (a step that shares no factor with the number of crowns goes through all of them before it repeats)
  return { trunk: TRUNKS[(Math.floor(n / 7) + k * 5) % TRUNKS.length]!, crown: CROWNS[(n + k * [1, 3, 5, 7][Math.floor(n / 11) % 4]!) % CROWNS.length]! };
}

function worldTree(b: Builder, form: Form, world: number): void {
  const { trunk, crown } = treePlan(form, world), W: V3 = [1, 1, 1];
  const bark: V3 = [b.r(0.09, 0.3), b.r(0.08, 0.2), b.r(0.08, 0.26)], tone = (): V3 => { const t = b.r(0.82, 1.2); return [t, t, t]; };
  const tall = b.r(0.5, 0.72), thick = b.r(0.032, 0.05);
  b.crown = [0, tall + 0.18, 0]; b.crownR = 0.45;
  // ---- how it stands: where the crown goes is where the stems end
  let tops: V3[] = [[0, tall, 0]];
  const stem = (path: V3[], r: number, end = 0.5, sides = 8, phase = 0): void => b.limb(path, path.map((_, i) => r * (i === 0 ? 1.5 : 1 - (1 - end) * (i / (path.length - 1)))), sides, bark, PART.bark, phase, 0.1);
  if (trunk === 'braid') {
    for (let k = 0; k < 3; k++) stem(Array.from({ length: 13 }, (_, i): V3 => { const t = i / 12, a = t * 7 + (k * Math.PI * 2) / 3, r = 0.075 * (1 - t * 0.75); return [Math.cos(a) * r, t * tall, Math.sin(a) * r]; }), thick * 0.75, 0.6, 6);
  } else if (trunk === 'stilts') {
    const knee = tall * 0.55;
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + b.r(-0.2, 0.2); stem(Array.from({ length: 6 }, (_, i): V3 => { const t = i / 5, r = 0.24 * Math.pow(1 - t, 1.6); return [Math.cos(a) * r, Math.sin(t * Math.PI * 0.5) * knee, Math.sin(a) * r]; }), thick * 0.6, 0.8, 6, k); }
    stem([[0, knee * 0.94, 0], [0, (knee + tall) / 2, 0], [0, tall, 0]], thick, 0.7);
  } else if (trunk === 'coil') {
    stem(Array.from({ length: 19 }, (_, i): V3 => { const t = i / 18, a = t * 9, r = 0.11 * Math.sin(Math.PI * Math.min(1, t * 1.08)); return [Math.cos(a) * r, t * tall, Math.sin(a) * r]; }), thick, 0.5);
  } else if (trunk === 'splay') {
    tops = [0, 1, 2].map((k) => { const a = k * 2.1 + b.r(-0.3, 0.3), out = b.r(0.2, 0.3); return [Math.cos(a) * out, tall * b.r(0.8, 1.15), Math.sin(a) * out] as V3; });
    for (const [k, t] of tops.entries()) stem([[0, 0, 0], [t[0] * 0.12, t[1] * 0.35, t[2] * 0.12], [t[0] * 0.55, t[1] * 0.75, t[2] * 0.55], t], thick * 0.85, 0.5, 7, k);
  } else if (trunk === 'beads') {
    const n = 5; for (let k = 0; k < n; k++) { const y = (k / n) * tall, h = tall / n, r = thick * (2 - k * 0.22); b.lathe([[r * 0.45, y], [r, y + h * 0.3], [r, y + h * 0.65], [r * 0.45, y + h]], 8, PART.bark, bark, 0); }
  } else stem([[0, 0, 0], [0.03, tall * 0.35, 0.01], [-0.02, tall * 0.7, 0.02], [0, tall, 0]], thick, 0.55, 9);
  // ---- what it spreads to the light, one on every stem (smaller when there are several)
  // (and each planet's are of their own size: broad or narrow, squat or drawn out)
  const s = (tops.length > 1 ? 0.62 : 1) * b.r(0.82, 1.15), high = b.r(0.75, 1.45), many = b.r();
  for (const [n, top] of tops.entries()) {
    const at = (x: number, y: number, z: number): V3 => [top[0] + x * s, top[1] + y * s, top[2] + z * s];
    if (crown === 'globes') for (let k = 0; k < 6; k++) { const a = k * 2.4, r = k ? 0.2 : 0; b.ball(at(Math.cos(a) * r, 0.06 + k * 0.055, Math.sin(a) * r), s * b.r(0.12, 0.19), PART.mass, tone(), n); }
    else if (crown === 'plates') { const count = 3 + Math.round(many * 3); b.limb([top, at(0, (count - 1) * 0.11 * high, 0)], [thick * 0.5 * s, 0.01], 6, bark, PART.bark, 0, 0.1); for (let k = 0; k < count; k++) { const r = 0.42 * (1 - (k / count) * 0.8) * s, y = k * 0.11 * s * high; b.lathe([[0.01, y - 0.015], [r, y + 0.012], [r * 1.02, y + 0.03], [r * 0.5, y + 0.055], [0.0, y + 0.06]], 9, PART.mass, tone(), k, top); } }
    else if (crown === 'cup') b.lathe([[0.02, -0.02], [0.14, 0.03], [0.3, 0.18], [0.4, 0.38], [0.37, 0.39], [0.26, 0.2], [0.1, 0.07], [0, 0.06]].map(([r, y]) => [r! * s, y! * s * high] as [number, number]), 11, PART.mass, tone(), n, top);
    else if (crown === 'ribbons') for (let k = 0; k < 15; k++) { const a = k * 2.4, d = norm([Math.cos(a), b.r(0.3, 1.1), Math.sin(a)]); b.blade(top, d, norm(cross(d, [Math.sin(a), 0, -Math.cos(a)])), s * b.r(0.55, 0.8), 0.09 * s, PART.blade, k, b.r(0.8, 1.3), tone(), 7); }
    else if (crown === 'rings') for (let k = 0; k < 3; k++) {
      const r = (0.34 - k * 0.09) * s, y = 0.04 + k * 0.15, tilt = b.r(-0.3, 0.3);
      b.limb(Array.from({ length: 19 }, (_, i): V3 => { const a = (i / 18) * Math.PI * 2; return at((Math.cos(a) * r) / s, y + Math.sin(a) * tilt * 0.3, (Math.sin(a) * r) / s); }), Array(19).fill(0.052 * s) as number[], 7, tone(), PART.mass, k, 0.2);
      for (let q = 0; q < 3; q++) { const a = q * 2.09 + k; b.limb([at(0, y - 0.06, 0), at((Math.cos(a) * r) / s, y + Math.sin(a) * tilt * 0.3, (Math.sin(a) * r) / s)], [0.014, 0.012], 5, bark, PART.bark, k, 0.2); }
      if (k === 2) b.limb([at(0, 0, 0), at(0, y, 0)], [thick * 0.5, 0.012], 6, bark, PART.bark, k, 0.1);
    }
    else if (crown === 'spikes') for (let k = 0; k < 22; k++) { const y = 1 - (k / 21) * 1.25, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.4, len = b.r(0.3, 0.44), d: V3 = [Math.cos(a) * r, y, Math.sin(a) * r]; b.limb([at(0, 0.02, 0), at(d[0] * len * 0.5, 0.02 + d[1] * len * 0.5 * high, d[2] * len * 0.5), at(d[0] * len, 0.02 + d[1] * len * high, d[2] * len)], [0.05 * s, 0.034 * s, 0.003], 6, tone(), PART.mass, k, 0.2); }
    else if (crown === 'fins') for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; b.limb(Array.from({ length: 8 }, (_, i): V3 => { const t = i / 7, q = t * Math.PI * 0.85; return at(Math.cos(a) * 0.36 * Math.sin(q), t * 0.5 * high - 0.04, Math.sin(a) * 0.36 * Math.sin(q)); }), Array.from({ length: 8 }, (_, i) => s * (0.015 + 0.085 * Math.sin((i / 7) * Math.PI))), 7, tone(), PART.mass, k, 0.2); }
    else for (let k = 0; k < (tops.length > 1 ? 3 : 6); k++) {
      // bells, hung from arms that arch over, each with a light in it
      const a = (k / (tops.length > 1 ? 3 : 6)) * Math.PI * 2 + n, r = k % 2 ? 0.34 : 0.22, y = k % 2 ? 0.1 : 0.22;
      b.limb([top, at(Math.cos(a) * r * 0.3, y * 0.7 + 0.07, Math.sin(a) * r * 0.3), at(Math.cos(a) * r * 0.72, y + 0.09, Math.sin(a) * r * 0.72), at(Math.cos(a) * r * 0.97, y + 0.05, Math.sin(a) * r * 0.97), at(Math.cos(a) * r, y - 0.03, Math.sin(a) * r)], [0.022 * s, 0.019 * s, 0.017 * s, 0.015 * s, 0.014 * s], 6, bark, PART.bark, k, 0.5);
      b.lathe([[0.005, 0.0], [0.05, -0.02], [0.075, -0.09], [0.115, -0.17], [0.1, -0.168], [0.06, -0.08], [0, -0.03]].map(([q, h]) => [q! * s, h! * s] as [number, number]), 8, PART.mass, tone(), k, at(Math.cos(a) * r, y, Math.sin(a) * r));
      b.ball(at(Math.cos(a) * r, y - 0.13, Math.sin(a) * r), 0.026 * s, PART.bulb, W, k);
    }
  }
}

/** What grows low on a planet, where Earth has its bushes and ferns. */
export const LOW = ['orbs', 'tubes', 'paddles', 'whips', 'urchin', 'shell', 'veil'] as const;
export const lowPlan = (form: Form, world: number): (typeof LOW)[number] => LOW[(Math.abs(Math.floor(world / 3)) + (form === 'fern' ? 1 + (Math.abs(Math.floor(world / 5)) % (LOW.length - 1)) : 0)) % LOW.length]!;

function lowPlant(b: Builder, form: Form, world: number): void {
  const kind = lowPlan(form, world), tone = (): V3 => { const t = b.r(0.8, 1.2); return [t, t, t]; }, bark: V3 = [b.r(0.1, 0.26), b.r(0.08, 0.18), b.r(0.08, 0.22)], W: V3 = [1, 1, 1];
  const n = 4 + Math.round(b.r() * 3), high = b.r(0.36, 0.56);
  b.crown = [0, high * 0.6, 0]; b.crownR = 0.4;
  if (kind === 'orbs') for (let k = 0; k < n + 2; k++) { const a = k * 2.4, r = k ? b.r(0.1, 0.24) : 0, q = b.r(0.07, 0.15); b.limb([[0, 0, 0], [Math.cos(a) * r, high * 0.35, Math.sin(a) * r]], [0.018, 0.012], 5, bark, PART.bark, k, 0.3); b.ball([Math.cos(a) * r, high * 0.35 + q * 0.8, Math.sin(a) * r], q, PART.mass, tone(), k); }
  else if (kind === 'tubes') for (let k = 0; k < n + 3; k++) { const a = k * 2.4, r = 0.07 * Math.sqrt(k), h = high * b.r(0.55, 1.1), w = b.r(0.03, 0.05); b.lathe([[w * 0.7, 0], [w, h * 0.5], [w * 1.5, h], [w * 1.15, h * 0.97], [0, h * 0.8]], 7, PART.mass, tone(), k, [Math.cos(a) * r, 0, Math.sin(a) * r]); }
  else if (kind === 'paddles') for (let k = 0; k < n + 2; k++) { const a = k * 2.4 + b.r(-0.2, 0.2), d = norm([Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6]); b.blade([Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03], d, norm([-Math.sin(a), 0.1, Math.cos(a)]), high * b.r(1, 1.4), 0.2, PART.blade, k, 0.1, tone(), 5); }
  else if (kind === 'whips') for (let k = 0; k < n + 4; k++) { const a = k * 2.4, out = b.r(0.14, 0.3), h = high * b.r(0.8, 1.25); const path = Array.from({ length: 9 }, (_, i): V3 => { const t = i / 8, r = out * t + 0.05 * Math.sin(t * 7); return [Math.cos(a) * r, h * Math.sin(t * 2.1), Math.sin(a) * r]; }); b.limb(path, path.map((_, i) => 0.016 * (1 - i / 11)), 5, tone(), PART.mass, k, 1); b.ball(path[8]!, 0.026, PART.bulb, W, k); }
  else if (kind === 'urchin') { b.ball([0, 0.06, 0], 0.11, PART.mass, tone(), 0); for (let k = 0; k < 26; k++) { const y = 1 - (k / 25) * 0.95, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.4, len = high * b.r(0.6, 0.95); b.limb([[0, 0.06, 0], [Math.cos(a) * r * len, 0.06 + y * len, Math.sin(a) * r * len]], [0.02, 0.002], 5, tone(), PART.mass, k, 0.2); } }
  else if (kind === 'shell') { const path = Array.from({ length: 26 }, (_, i): V3 => { const t = i / 25, a = t * 15, r = 0.22 * (1 - t) + 0.01; return [Math.cos(a) * r, 0.05 + t * high, Math.sin(a) * r]; }); b.limb(path, path.map((_, i) => 0.075 * (1 - i / 28)), 7, tone(), PART.mass, 0, 0.1); }
  else for (let k = 0; k < 3; k++) { const r = 0.3 - k * 0.08, y = k * high * 0.28; b.lathe([[0.02, y], [r * 0.5, y + 0.03], [r, y + high * 0.3], [r * 1.12, y + high * 0.34], [r * 0.9, y + high * 0.28], [0, y + 0.05]], 9, PART.mass, tone(), k); }
}

/**
 * Build the model for one growth form. Models stand on the origin and are about one unit tall. `world` is the number of the
 * planet: its trees are its own (`treePlan`), where they were the oaks, pines and palms of Earth on every one.
 */
export function buildPlant(form: Form, seed = 1, world = seed): BufferGeometry {
  const b = new Builder((seed + world * 31) * 7919 + FORMS.indexOf(form) * 104729);
  if (TREES.includes(form)) { worldTree(b, form, world); return b.build(); }
  if (form === 'shrub' || form === 'fern') { lowPlant(b, form, world); return b.build(); }
  switch (form) {
    case 'fan': {
      // an alien, coral-like plant: forking branches in one plane, tipped with glowing bulbs
      b.crown = [0, 0.6, 0]; b.crownR = 0.6;
      const fork = (base: V3, dir: V3, length: number, radius: number, level: number, phase: number): void => {
        const tip = add(base, mul(dir, length));
        // each branch curves and swells a little along its length: grown, not cut from pipe. (Under water on a real GPU
        // these were straight plain tubes forking in a V, with square white caps.)
        const side = mul(perp(dir), length * b.r(-0.16, 0.16));
        const knob = b.r(0.92, 1.18);
        b.limb([base, add(lerp(base, tip, 0.35), side), add(lerp(base, tip, 0.7), mul(side, 0.6)), tip], [radius, radius * 0.86 * knob, radius * 0.74, radius * 0.6], level < 2 ? 8 : 6, [b.r(0.85, 1.1), b.r(0.85, 1.1), 1], PART.flesh, phase, 0.3 * level);
        if (level >= 5) {
          // a small round polyp on most tips, not all
          if (b.r() < 0.7) b.ball(add(tip, mul(dir, radius * 1.1)), Math.max(0.009, radius * 1.5), PART.bulb, [1, 1, 1], phase);
          return;
        }
        const spread = 0.42 - level * 0.025;
        // two branches at each fork, now and then three, and not all in one plane
        const forks = b.r() < 0.22 ? [-1, 0, 1] : [-1, 1];
        for (const sgn of forks) {
          const d = norm(rotateAbout(dir, [0, 0, 1], sgn * spread * b.r(0.7, 1.25)));
          fork(tip, norm([d[0], d[1] + 0.12, d[2] + b.r(-0.2, 0.2)]), length * 0.74 * b.r(0.85, 1.12), radius * 0.68, level + 1, phase + sgn * (level + 1) * 1.3);
        }
      };
      fork([0, 0, 0], [0, 1, 0], 0.3, 0.05, 0, 0);
      break;
    }
    case 'mushroom': {
      b.crown = [0, 0.9, 0]; b.crownR = 0.6;
      // (a planet's own cap: flat as a table, or tall as a bell, with a stalk to match)
      const wide = b.r(0.36, 0.62), dome = b.r(0.06, 0.5), slim = b.r(0.6, 1.5);
      b.lathe([[0.1 * slim, 0], [0.075 * slim, 0.2], [0.06 * slim, 0.5], [0.07 * slim, 0.74]], 9, PART.bark, [0.86, 0.82, 0.74], 0);
      // cap: gills underneath, a dome above
      b.lathe([[0.07 * slim, 0.74], [wide * 0.54, 0.7], [wide * 0.93, 0.66], [wide, 0.7], [wide * 0.89, 0.7 + dome * 0.34], [wide * 0.64, 0.7 + dome * 0.69], [wide * 0.32, 0.7 + dome * 0.91], [0.0, 0.7 + dome]], 14, PART.cap, [1, 1, 1], 0.5);
      break;
    }
    case 'tuft': {
      b.crown = [0, 0.2, 0]; b.crownR = 0.4;
      for (let k = 0; k < 9; k++) {
        const ang = b.r(0, Math.PI * 2);
        const lean = b.r(0.1, 0.55);
        const dir = norm([Math.cos(ang) * lean, 1, Math.sin(ang) * lean]);
        const facing = norm([Math.cos(ang + 1.57), 0.1, Math.sin(ang + 1.57)]);
        b.blade([Math.cos(ang) * 0.05, 0, Math.sin(ang) * 0.05], dir, facing, b.r(0.3, 0.6), 0.05, PART.blade, k * 0.9, b.r(0.1, 0.5));
      }
      break;
    }
    case 'flower': {
      b.crown = [0, 0.75, 0]; b.crownR = 0.4;
      b.limb([[0, 0, 0], [0.02, 0.35, 0.01], [0.0, 0.7, 0]], [0.012, 0.01, 0.008], 4, [1, 1, 1], PART.flesh, 0, 1);
      for (let k = 0; k < 3; k++) {
        const ang = k * 2.1;
        const dir = norm([Math.cos(ang), 0.5, Math.sin(ang)]);
        b.blade([0, 0.05 + k * 0.08, 0], dir, norm(cross(dir, [0, 1, 0])), 0.3, 0.07, PART.blade, k, 0.4);
      }
      const head: V3 = [0, 0.72, 0];
      for (let k = 0; k < 7; k++) {
        const ang = (k / 7) * Math.PI * 2;
        const dir = norm([Math.cos(ang), 0.35, Math.sin(ang)]);
        const facing = norm(cross(dir, cross([0, 1, 0], dir)));
        b.quad(add(head, mul(dir, 0.1)), facing, dir, 0.11, 0.2, PART.petal, k * 0.5, 0.6, [1, 1, 1], 0.2);
      }
      b.ball(head, 0.04, PART.bulb, [1, 1, 1], 0);
      break;
    }
  }
  return b.build();
}

/**
 * A plant of the game's own kind made from a model someone else shaped (the asset pass). The model gives the form:
 * a trunk and a crown with real volume. Everything else stays the game's: the model is stood on the ground at the
 * height of the generated plant it replaces, its wood keeps its own colour and takes the bark shading, and its
 * foliage gives up its colour and becomes a `mass` that each species tints with its own pigment and the wind moves.
 * So a violet world's trees are violet whatever colour the model was painted.
 */
export function plantFromModel(m: Model, form: Form, height: number, how: { wood?: 'brown' | 'purple' | 'dark' | 'none'; foliage?: 'mass' | 'bulb' } = {}): BufferGeometry {
  const woodRule = how.wood ?? (form === 'mushroom' || form === 'column' || form === 'fern' ? 'none' : 'brown');
  const foliage = how.foliage === 'bulb' ? PART.bulb : PART.mass;
  const b = new Builder(1);
  const h = Math.max(1e-6, m.max[1] - m.min[1]), k = height / h;
  const cx = (m.min[0] + m.max[0]) / 2, cz = (m.min[2] + m.max[2]) / 2;
  const n = m.pos.length / 3;
  // wood is brown or grey: red at least as strong as green, or hardly any colour at all. The rest is foliage.
  const wood = new Uint8Array(n);
  let lum = 0, leaves = 0, crown: V3 = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const r = m.col[i * 3]!, g = m.col[i * 3 + 1]!, bl = m.col[i * 3 + 2]!;
    const top = Math.max(r, g, bl), low = Math.min(r, g, bl), y = (m.pos[i * 3 + 1]! - m.min[1]) / h;
    const grey = top - low < 0.06 * (top + 0.05);
    // (which colours are wood is said for each model where the usual rule would be wrong: a purple stem, a black trunk)
    const isWood = woodRule === 'none' ? false : woodRule === 'purple' ? bl > g * 1.1 && r > g : woodRule === 'dark' ? top < 0.12 || (r >= g * 1.02 && g >= bl) : (r >= g * 1.02 && g >= bl) || (grey && y < 0.5);
    wood[i] = isWood ? 1 : 0;
    if (!isWood) { lum += 0.2126 * r + 0.7152 * g + 0.0722 * bl; leaves++; crown = [crown[0] + (m.pos[i * 3]! - cx) * k, crown[1] + y * height, crown[2] + (m.pos[i * 3 + 2]! - cz) * k]; }
  }
  const mean = leaves ? lum / leaves : 0.2;
  if (leaves) crown = [crown[0] / leaves, crown[1] / leaves, crown[2] / leaves];
  let reach = 1e-6;
  for (let i = 0; i < n; i++) if (!wood[i]) reach = Math.max(reach, Math.hypot((m.pos[i * 3]! - cx) * k - crown[0], (m.pos[i * 3 + 1]! - m.min[1]) * k - crown[1], (m.pos[i * 3 + 2]! - cz) * k - crown[2]));
  b.crown = crown; b.crownR = reach;
  for (let i = 0; i < n; i++) {
    const p: V3 = [(m.pos[i * 3]! - cx) * k, (m.pos[i * 3 + 1]! - m.min[1]) * k, (m.pos[i * 3 + 2]! - cz) * k];
    const nr: V3 = [m.nrm[i * 3]!, m.nrm[i * 3 + 1]!, m.nrm[i * 3 + 2]!];
    const r = m.col[i * 3]!, g = m.col[i * 3 + 1]!, bl = m.col[i * 3 + 2]!;
    // (the beat a part sways on runs smoothly round and up the plant: a different one for every corner made a solid crown shiver)
    const y = p[1] / height, sway = y * y * 0.6, phase = y * 0.8 + Math.atan2(p[2], p[0]) / (Math.PI * 2) * 0.6;
    if (wood[i]) { b.vertex(p, nr, [r, g, bl], 0.5, y, PART.bark, 0.75 + 0.25 * y, sway, phase, 0); continue; }
    // foliage keeps only how light or dark the model painted it, so the facets of the crown still read
    const tone = Math.max(0.7, Math.min(1.3, (0.2126 * r + 0.7152 * g + 0.0722 * bl) / Math.max(1e-4, mean)));
    const part = form === 'mushroom' ? (Math.max(r, g, bl) - Math.min(r, g, bl) > 0.18 && y > 0.35 ? PART.cap : PART.flesh) : foliage;
    b.vertex(p, nr, [tone, tone, tone], 0.5, Math.max(0, Math.min(1, (p[1] - (crown[1] - reach)) / (2 * reach))), part, b.ao(p), sway, phase, part === PART.mass ? 0.25 : 0);
  }
  for (let i = 0; i < m.idx.length; i++) b.idx.push(m.idx[i]!);
  return b.build();
}

export interface PlantInstanceData { iDir: InterleavedBufferAttribute; iQuat: InterleavedBufferAttribute; iData: InterleavedBufferAttribute; iTint: InterleavedBufferAttribute; iTint2: InterleavedBufferAttribute }

/** Per-plant data for the real models (where it stands, how it is turned, size and wind, two tints), all in one shared buffer. */
export function addPlantInstanceData(g: BufferGeometry, cap: number): PlantInstanceData {
  return packAttributes(g, [
    { name: 'iDir', size: 3 }, { name: 'iQuat', size: 4 }, { name: 'iData', size: 4 }, { name: 'iTint', size: 3 }, { name: 'iTint2', size: 3 },
  ], cap, { instanced: true }) as unknown as PlantInstanceData;
}
