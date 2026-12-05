// The guided tour and the "what is happening now" card (docs/STYLE_GUIDE.md §2, §8). The tour points at the real
// controls one at a time with a ring of light, says in two sentences what each is for, and can be skipped at any step
// or opened again from Help. It teaches the loop the game is built on: look, set the pace, read the figures, change
// something, read what followed.
import { useEffect, useState } from 'preact/hooks';
import { actions, togglePanel, update, useStore } from './store';
import { earthNow, stageNote } from './learn';
import { Gloss } from './glossary';
const capitalise = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
import css from './ui.module.css';

interface Step { target: string; title: string; text: string }

const STEPS: Step[] = [
  { target: '', title: 'This is a whole planet', text: 'Its rock, air, sea and life change by themselves, by the same laws of physics and biology as on Earth. Drag to turn it; scroll or pinch to fly from space down to the ground.' },
  { target: 'top', title: 'When and what', text: 'The year, and the stage this world has reached. The card under it says what is happening now, what to look for, and what to try.' },
  { target: 'mission', title: 'Your mission', text: 'Game mode is a mission in nine chapters, from the first life to a people that leaves for the stars. The bar shows the chapter, its progress and your Insight (◆). Under it, research requests: do them for Insight. Click it for the whole mission.' },
  { target: 'time', title: 'Set the pace', text: 'A planet changes over millions of years. Speed time up to see continents and species change; slow it down to follow one animal or one city. Space pauses.' },
  { target: 'stats', title: 'Read the figures', text: 'Temperature, oxygen, ice, species and more, with arrows for which way each is heading. Click the box for graphs over time.' },
  { target: 'play', title: 'Change something', text: 'Experiments: make the star flare, pour carbon into the air, break the moon. Predict what will happen first, then a card shows what changed and the science behind it.' },
  { target: 'read', title: 'Follow the causes', text: 'The chronicle records everything that happens. Click any entry to see the chain of causes that led to it. The tree shows how every species is related.' },
  { target: 'help', title: 'Help is always here', text: 'Press ? or this button to see the tour again, or to read the controls. Now let time run and see what this world does.' },
];

/** Where the ring goes: the box of the element marked `data-tour`, in the units of the interface (which may be zoomed). */
function useRect(target: string, zoom: number): DOMRect | null {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!target) { setRect(null); return; }
    let raf = 0;
    const read = () => {
      const el = document.querySelector(`[data-tour="${target}"]`);
      const whole = el?.getBoundingClientRect();
      // (only the part of it that is to be seen: the mission stands in a column that scrolls on a short screen, and
      // the ring ran on down round the part that was out of sight, and off the screen)
      let top = whole?.top ?? 0, bottom = whole?.bottom ?? 0;
      for (let p = el?.parentElement; p && p !== document.body; p = p.parentElement) {
        const flow = getComputedStyle(p).overflowY;
        if (flow !== 'auto' && flow !== 'scroll' && flow !== 'hidden') continue;
        const c = p.getBoundingClientRect();
        top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom);
      }
      const r = whole && bottom > top ? new DOMRect(whole.x, top, whole.width, bottom - top) : whole;
      setRect((was) => {
        if (!r || r.width === 0) return null;
        const z = new DOMRect(r.x / zoom, r.y / zoom, r.width / zoom, r.height / zoom);
        return was && Math.abs(was.x - z.x) < 0.5 && Math.abs(was.y - z.y) < 0.5 && Math.abs(was.width - z.width) < 0.5 && Math.abs(was.height - z.height) < 0.5 ? was : z;
      });
      raf = window.requestAnimationFrame(read);
    };
    read();
    return () => window.cancelAnimationFrame(raf);
  }, [target, zoom]);
  return rect;
}

export function Tour({ zoom = 1 }: { zoom?: number }) {
  const s = useStore();
  const i = s.tour;
  // (the mission bar is shown only in Game mode, and its step with it)
  const steps = STEPS.filter((x) => x.target !== 'mission' || s.mode === 'play');
  const step = steps[Math.max(0, Math.min(steps.length - 1, i))]!;
  const rect = useRect(step.target, zoom);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); actions.endTour(); }
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(-1); }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [i]);
  if (i < 0) return null;
  const go = (d: number) => { const n = i + d; if (n >= steps.length) actions.endTour(); else if (n >= 0) update({ tour: n }); };
  const W = typeof window !== 'undefined' ? window.innerWidth / zoom : 1600, H = typeof window !== 'undefined' ? window.innerHeight / zoom : 900;
  const cw = Math.min(340, W - 32);
  // the card beside the ring: under it when the ring is in the upper half, over it when in the lower, in the middle when there is no ring
  let style: Record<string, string>;
  const ROOM = 280; // about the height of the card with the longest of the texts
  // Where the card goes. Beside a tall thing (left of the tabs, right of the mission: put to the left whatever was
  // there, the card lay on the mission it was pointing at). Otherwise under the thing when it is in the upper half
  // of the screen and over it when in the lower; where there is no room on that side (a short screen: a phone on its
  // side), beside it after all; and where there is no room there either (a tall thing on a small phone), at the
  // foot or the head of the screen over the far end of the thing, since a card that runs off the screen takes its
  // buttons with it. With no ring, under the middle of the screen, or higher where the screen is short.
  if (rect) {
    const side = rect.x - cw - 22 >= 16 ? rect.x - cw - 22 : rect.right + 22 + cw <= W - 16 ? rect.right + 22 : null;
    const beside = { left: `${side ?? 0}px`, top: `${Math.max(16, Math.min(H - ROOM - 16, rect.y))}px` };
    const left = `${Math.max(16, Math.min(W - cw - 16, rect.x + rect.width / 2 - cw / 2))}px`;
    const upper = rect.y + rect.height / 2 < H / 2;
    const under = rect.bottom + 16 + ROOM <= H, over = rect.y - 16 - ROOM >= 0;
    if (rect.height > 200 && side !== null) style = beside;
    else if (upper && under) style = { left, top: `${rect.bottom + 16}px` };
    else if (!upper && over) style = { left, bottom: `${H - rect.y + 16}px` };
    else if (side !== null) style = beside;
    else style = upper ? { left, bottom: '16px' } : { left, top: '16px' };
  } else style = { left: `${(W - cw) / 2}px`, top: `${Math.max(16, Math.min(H * 0.56, H - 16 - ROOM))}px` };
  return (
    <div class={css.tour} role="dialog" aria-modal="false" aria-labelledby="tour-title">
      {rect ? <div class={css.tourRing} style={{ left: `${rect.x - 6}px`, top: `${rect.y - 6}px`, width: `${rect.width + 12}px`, height: `${rect.height + 12}px` }} /> : <div class={css.tourDim} />}
      <div class={`${css.panel} ${css.tourCard}`} style={{ ...style, width: `${cw}px` }} key={i}>
        <div class={css.tourKick}>Guided tour, {i + 1} of {steps.length}</div>
        <h3 id="tour-title">{step.title}</h3>
        <p>{step.text}</p>
        <div class={css.tourDots} aria-hidden="true">{steps.map((_, k) => <i key={k} class={k === i ? css.tourDotOn : ''} />)}</div>
        <div class={css.tourActions}>
          <button class={css.link} onClick={() => actions.endTour()}>skip the tour</button>
          <span>
            {i > 0 && <button class={css.tourBtn} onClick={() => go(-1)}>Back</button>}
            <button class={`${css.tourBtn} ${css.tourNext}`} onClick={() => go(1)} autoFocus>{i === steps.length - 1 ? 'Start exploring' : 'Next'}</button>
          </span>
        </div>
      </div>
    </div>
  );
}

/** What is happening on this world now, what to look for, and what to try: one line, unfolding to three. */
export function NowCard() {
  const s = useStore();
  const st = s.stats;
  if (!st) return null;
  const industry = !!(s.industry && s.industry.launchedAt >= 0), ending = s.future?.ending ?? '';
  const note = stageNote(st.stage, st.settlements, st.topEra ?? 0, industry, ending);
  // It opens by itself when the world reaches a new stage and folds to its line again after twenty seconds, so that
  // it does not stand over the planet for good; a click pins it open (or shut).
  const [fresh, setFresh] = useState('');
  useEffect(() => {
    let seen = '';
    try { seen = localStorage.getItem('genesis:nowstage') ?? ''; } catch { /* (no storage) */ }
    if (seen === note.name) return;
    try { localStorage.setItem('genesis:nowstage', note.name); } catch { /* (no storage) */ }
    setFresh(note.name);
    const t = window.setTimeout(() => setFresh(''), 20000);
    return () => window.clearTimeout(t);
  }, [note.name]);
  // The X puts it away until the world reaches its next stage, when it comes back with the news.
  const [closed, setClosed] = useState(() => { try { return localStorage.getItem('genesis:nowclosed') ?? ''; } catch { return ''; } });
  const close = () => { try { localStorage.setItem('genesis:nowclosed', note.name); } catch { /* (no storage) */ } setClosed(note.name); setFresh(''); };
  const fold = (open: boolean) => { try { localStorage.setItem('genesis:now', open ? '1' : '0'); } catch { /* (no storage) */ } setFresh(''); update({ nowOpen: open }); };
  // (folded to its line while an experiment card stands below it, so that the two do not crowd the corner)
  const open = (s.nowOpen || fresh === note.name) && !s.trials.length;
  if (closed === note.name) return null;
  return (
    <section class={`${css.panel} ${css.now}`} aria-label="What is happening now" data-tour="now">
      <button class={css.nowHead} onClick={() => fold(!open)} aria-expanded={open}>
        <span class={css.learnKick}>Now</span><b>{note.name}</b><span aria-hidden="true" class={css.caret}>{open ? '▴' : '▾'}</span>
      </button>
      <button class={`${css.close} ${css.nowClose}`} onClick={close} aria-label="Close" title="Close until the next stage">×</button>
      <p class={css.onEarth}><span>On Earth</span> <Gloss text={capitalise(earthNow(st.stage, st.settlements, st.topEra ?? 0, industry, ending))} /></p>
      {open && (
        <div class={css.nowBody}>
          <p><Gloss text={note.now} /></p>
          <div class={css.learn}><span class={css.learnKick}>Watch for</span>{note.watch}</div>
          <div class={css.learn}><span class={css.learnKick}>Try</span>{note.try}</div>
        </div>
      )}
    </section>
  );
}

/** The button by the title that opens help: the tour again, or the controls. */
export function HelpButton() {
  return (
    <span class={css.helpRow}>
      <button class={css.helpBtn} data-tour="help" onClick={() => actions.startTour()} title="Show me around (?)" aria-label="Show me around">?</button>
      <button class={css.link} onClick={() => togglePanel('help')}>controls</button>
    </span>
  );
}
