// A mass extinction stops the world (owner: "pause the whole game, make a little animation, make it dramatic"). The
// screen goes red at the edges and shakes once, the words slam in, and the event is told: what is happening, how many
// kinds are alive as it begins, and Earth's own record. Time waits until the visitor goes on, or traces the cause.
import { useEffect } from 'preact/hooks';
import { actions, update, useStore } from './store';
import { eventScience } from './learn';
import { formatYear } from './format';
import { Gloss } from './glossary';
import css from './ui.module.css';

export function Catastrophe() {
  const s = useStore();
  const c = s.catastrophe;
  const ev = c ? s.events[c.id] : undefined;
  const go = (why: boolean) => {
    update({ catastrophe: null, ...(why && ev ? { whyEvent: ev.id } : {}) });
    if (c && c.resume > 0) actions.setSpeed(c.resume);
  };
  useEffect(() => {
    if (!c) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(false); } };
    window.addEventListener('keydown', key, true);
    // (hands-off mode goes on by itself, after a moment to read it)
    const t = s.mode === 'watch' ? window.setTimeout(() => go(false), 9000) : 0;
    return () => { window.removeEventListener('keydown', key, true); if (t) window.clearTimeout(t); };
  }, [c?.id]);
  if (!c || !ev) return null;
  const start = c.alive;
  const science = eventScience(ev.type, ev.data?.key as string | undefined);
  return (
    <div class={css.doom} role="alertdialog" aria-modal="true" aria-labelledby="doom-title" aria-describedby="doom-text">
      <div class={css.doomVignette} aria-hidden="true" />
      <div class={css.doomScan} aria-hidden="true" />
      <div class={css.doomBox}>
        <div class={css.doomAlarm}><span aria-hidden="true" />Alert · time stopped · {formatYear(ev.simYear)}</div>
        <h1 id="doom-title" class={css.doomWord}>{'Mass extinction'.split(' ').map((w, i) => <span key={w} style={{ animationDelay: `${0.25 + i * 0.22}s` }}>{w}</span>)}</h1>
        <h2 class={css.doomName}>{ev.title}</h2>
        <p id="doom-text" class={css.doomText}><Gloss text={ev.description} /></p>
        <div class={css.doomStats}>
          <span><i>Species alive as it began</i><b>{start}</b></span>
          <span><i>Alive now</i><b class={css.doomFall}>{s.stats?.livingSpecies ?? start}</b></span>
        </div>
        {science && <p class={css.doomEarth}><span>On Earth</span> {science}</p>}
        <div class={css.doomActions}>
          <button class={css.doomGo} onClick={() => go(false)} autoFocus>Let it happen <kbd>Enter</kbd></button>
          <button class={css.doomWhy} onClick={() => go(true)}>Trace what caused it</button>
        </div>
      </div>
    </div>
  );
}
