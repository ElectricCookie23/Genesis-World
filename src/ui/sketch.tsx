// The picture of an animal on its card, in the field guide, the archive and the museum: the very model that walks the
// planet, drawn from its genes on a page. (It was a drawing of its own, and showed every animal as the same fish or
// lizard whatever it had become.)
import { useEffect, useRef } from 'preact/hooks';
import { buildCreatureModel } from '../render/gfx/creaturemesh';

const TALL = 0.62;

export function CreatureSketch({ genes, width = 220 }: { genes: Float32Array; width?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = Array.from(genes, (v) => v.toFixed(2)).join();
  // (each in a moment of its own: a guide to forty animals drawn at once held the page)
  useEffect(() => { const wait = window.setTimeout(draw); return () => window.clearTimeout(wait); }, [key, width]);
  const draw = (): void => {
    const canvas = ref.current, pen = canvas?.getContext('2d');
    if (!canvas || !pen) return;
    const sharp = Math.min(3, window.devicePixelRatio || 1), W = (canvas.width = Math.round(width * sharp)), H = (canvas.height = Math.round(width * TALL * sharp));
    const model = buildCreatureModel(genes), p = model.geometry.getAttribute('position'), c = model.geometry.getAttribute('color'), e = model.geometry.getAttribute('emissive'), idx = model.geometry.index!;
    // seen from a little in front and above, its head to the right
    const turn = 0.5, tip = 0.16, n = p.count, x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const px = p.getX(i) * Math.cos(turn) - p.getZ(i) * Math.sin(turn), pz = p.getX(i) * Math.sin(turn) + p.getZ(i) * Math.cos(turn);
      x[i] = px; y[i] = p.getY(i) * Math.cos(tip) - pz * Math.sin(tip); z[i] = pz * Math.cos(tip) + p.getY(i) * Math.sin(tip);
      x0 = Math.min(x0, x[i]!); x1 = Math.max(x1, x[i]!); y0 = Math.min(y0, y[i]!); y1 = Math.max(y1, y[i]!);
    }
    const k = Math.min((W * 0.94) / (x1 - x0), (H * 0.92) / (y1 - y0)), ox = W / 2 - ((x0 + x1) / 2) * k, oy = H / 2 + ((y0 + y1) / 2) * k;
    const order = Array.from({ length: idx.count / 3 }, (_, t) => t), deep = (t: number): number => z[idx.getX(t * 3)]! + z[idx.getX(t * 3 + 1)]! + z[idx.getX(t * 3 + 2)]!;
    const depth = Float32Array.from(order, deep);
    order.sort((a, b) => depth[a]! - depth[b]!);
    pen.clearRect(0, 0, W, H);
    pen.lineWidth = 0.7;
    for (const t of order) {
      const a = idx.getX(t * 3), b = idx.getX(t * 3 + 1), d = idx.getX(t * 3 + 2);
      const ux = x[b]! - x[a]!, uy = y[b]! - y[a]!, uz = z[b]! - z[a]!, vx = x[d]! - x[a]!, vy = y[d]! - y[a]!, vz = z[d]! - z[a]!;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, lit = 0.5 + 0.5 * Math.abs((nx * 0.25 + ny * 0.75 + nz * 0.6) / (Math.hypot(nx, ny, nz) || 1));
      const of = (ch: number): number => Math.round(255 * Math.pow(Math.min(1, c.getComponent(a, ch) * lit + e.getComponent(a, ch) * 0.7), 0.6));
      pen.fillStyle = pen.strokeStyle = `rgb(${of(0)},${of(1)},${of(2)})`;
      pen.beginPath(); pen.moveTo(ox + x[a]! * k, oy - y[a]! * k); pen.lineTo(ox + x[b]! * k, oy - y[b]! * k); pen.lineTo(ox + x[d]! * k, oy - y[d]! * k); pen.closePath(); pen.fill(); pen.stroke();
    }
    model.geometry.dispose();
  };
  return <canvas ref={ref} role="img" aria-label="What the animal looks like" style={{ width: `${width}px`, height: `${Math.round(width * TALL)}px`, display: 'block', maxWidth: '100%' }} />;
}
