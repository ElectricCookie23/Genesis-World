// While an experiment is chosen and waiting for a place, a small label follows the pointer over the planet: what will
// happen where it is clicked, and how to cancel. Without it the only sign was a highlighted row in a side panel.
import { useEffect, useState } from 'preact/hooks';
import { nudgePrice } from '../game/campaign';
import { toolInfo } from './modes';
import { useStore } from './store';
import css from './ui.module.css';

export function ToolCursor({ zoom = 1 }: { zoom?: number }) {
  const s = useStore();
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const armed = !!s.tool && !s.handsOff;
  useEffect(() => {
    if (!armed) { setAt(null); return; }
    const move = (e: PointerEvent) => setAt((e.target as Element | null)?.tagName === 'CANVAS' ? { x: e.clientX / zoom, y: e.clientY / zoom } : null);
    window.addEventListener('pointermove', move);
    document.body.classList.add(css.aiming!);
    return () => { window.removeEventListener('pointermove', move); document.body.classList.remove(css.aiming!); };
  }, [armed, zoom]);
  if (!armed || !at) return null;
  return (
    <div class={css.toolCursor} style={{ left: `${at.x + 18}px`, top: `${at.y + 14}px` }} aria-hidden="true">
      Click to place: <b>{toolInfo(s.tool).name}</b>{s.mode === 'play' && s.campaign ? ` · ${nudgePrice(s.campaign, s.tool)} ◆` : ''}<span>Esc to cancel</span>
    </div>
  );
}
