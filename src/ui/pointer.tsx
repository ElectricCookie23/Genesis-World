// "Show me": a ring that pulses round a place on the screen, with a word beside it, so that a task is shown before it
// is asked for. It follows the place if it moves, and goes when the task is done, when it is clicked, or after a while.
import { useEffect, useState } from 'preact/hooks';
import { state, update, useStore } from './store';
import css from './ui.module.css';

export function Pointer() {
  const p = useStore().pointAt;
  const [box, setBox] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!p) { setBox(null); return; }
    const find = () => {
      const el = document.querySelector(p.sel);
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
  const r = big ? { left: window.innerWidth / 2 - 60, top: window.innerHeight / 2 - 60, width: 120, height: 120 } : { left: box.left - 6, top: box.top - 6, width: box.width + 12, height: box.height + 12 };
  const below = r.top < window.innerHeight * 0.5;
  return (
    <div class={css.pointer} aria-hidden="true">
      <div class={css.pointerRing} style={{ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: big ? '50%' : undefined }} />
      <div class={css.pointerSay} style={{ left: `${Math.max(12, Math.min(window.innerWidth - 220, r.left + r.width / 2 - 100))}px`, top: below ? `${r.top + r.height + 10}px` : `${r.top - 40}px` }}>{p.say}</div>
    </div>
  );
}
