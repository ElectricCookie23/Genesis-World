// "Show me": a ring that pulses round a place on the screen, with a word beside it, so that a task is shown before it
// is asked for. It follows the place if it moves, and goes when the task is done, when it is clicked, or after a while.
import { useEffect, useState } from 'preact/hooks';
import { state, update, useStore } from './store';
import css from './ui.module.css';

// The ring stands six points outside the thing, and inside the screen: round a figure of the top row it was cut
// off along its upper side.
function ringOf(box: DOMRect): { left: number; top: number; width: number; height: number } {
  const left = Math.max(2, box.left - 6), top = Math.max(2, box.top - 6);
  const right = Math.min(window.innerWidth - 2, box.right + 6), bottom = Math.min(window.innerHeight - 2, box.bottom + 6);
  return { left, top, width: Math.max(12, right - left), height: Math.max(12, bottom - top) };
}

export function Pointer() {
  const p = useStore().pointAt;
  const [box, setBox] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!p) { setBox(null); return; }
    // (a figure of the top row may be out of sight to one side: the row is pushed along until it is in view, once)
    let brought = false;
    const find = () => {
      const el = document.querySelector(p.sel);
      if (el && !brought) {
        brought = true;
        // (the row itself is moved and nothing else: `scrollIntoView` moves every box the thing stands in, the page too)
        const row = el.parentElement, b = el.getBoundingClientRect(), r = row?.getBoundingClientRect();
        if (row && r && row.scrollWidth > row.clientWidth + 1 && (b.left < r.left || b.right > r.right - 24)) row.scrollLeft += b.left + b.width / 2 - (r.left + r.width / 2);
      }
      setBox(el ? el.getBoundingClientRect() : null);
    };
    find();
    const t = window.setInterval(find, 250);
    // (each puts away its own ring only: "Show me" pressed while the ring was up put away the ring it had just asked for)
    const away = () => { if (state.pointAt === p) update({ pointAt: null }); };
    const gone = window.setTimeout(away, 15000);
    // (a click on the place itself, or anywhere, puts the ring away)
    const off = () => window.setTimeout(away, 400);
    window.addEventListener('pointerdown', off, { once: true });
    return () => { window.clearInterval(t); window.clearTimeout(gone); window.removeEventListener('pointerdown', off); };
  }, [p]);
  if (!p || !box) return null;
  // the whole canvas is too big to ring: point at its middle instead
  const big = box.width > window.innerWidth * 0.6;
  const r = big ? { left: window.innerWidth / 2 - 60, top: window.innerHeight / 2 - 60, width: 120, height: 120 } : ringOf(box);
  const below = r.top < window.innerHeight * 0.5;
  return (
    <div class={css.pointer} aria-hidden="true">
      <div class={css.pointerRing} style={{ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: big ? '50%' : undefined }} />
      <div class={css.pointerSay} style={{ left: `${Math.max(12, Math.min(window.innerWidth - 220, r.left + r.width / 2 - 100))}px`, top: below ? `${r.top + r.height + 10}px` : `${r.top - 40}px` }}>{p.say}</div>
    </div>
  );
}
