// Two small menus on the rail (owner, 2026-12-03: "improve the UI and make the game actually more playable"):
// "Go to", which flies to something worth seeing without having to know where it is, and "More", which holds the
// panels that are used less often under their names (the bar had grown to twenty-five buttons, five of them bare
// symbols).
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { actions, togglePanel, useStore, type Panel } from './store';
import { Icon, type IconName } from './icons';
import css from './ui.module.css';

/** A button that opens a small list beside the rail; the list closes on a choice, on Escape and on a click elsewhere. */
function Menu({ name, label, title, items, icon }: { name: string; label: string; title: string; icon: IconName; items: { key: string; text: string; sub?: string; on: () => void; active?: boolean; disabled?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    // (Escape gives the keyboard back to the button the list came from: it used to be left on nothing, and the next
    // Tab began again from the top of the page)
    // (and the arrow keys go through the lines, round and round, Home and End to the first and the last: they did
    // nothing, and only Tab moved through a list. Not while the keyboard is somewhere else on the page.)
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { const inside = !!ref.current?.contains(document.activeElement); setOpen(false); e.stopPropagation(); if (inside) ref.current?.querySelector('button')?.focus(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
        const at = document.activeElement;
        if (at && at !== document.body && !ref.current?.contains(at)) return;
        const lines = [...(list.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])];
        if (!lines.length) return;
        const i = lines.indexOf(at as HTMLButtonElement);
        lines[e.key === 'Home' ? 0 : e.key === 'End' ? lines.length - 1 : e.key === 'ArrowDown' ? (i + 1) % lines.length : i <= 0 ? lines.length - 1 : i - 1]!.focus();
        e.preventDefault(); e.stopPropagation();
      }
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc, true);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', esc, true); };
  }, [open]);
  // The list is kept inside the screen. It hangs from its tab (downward from "Go to", upward from "More"), and on a
  // phone held sideways, 390 points high, the last line of "Go to" was under the screen's edge and the first two of
  // "More" over it. It is made no taller than the screen (it scrolls inside itself) and pushed back in by what it
  // stands out. (In the page's own points: the interface may be drawn enlarged.)
  useLayoutEffect(() => {
    const el = list.current;
    if (!open || !el) return;
    el.style.translate = ''; el.style.maxHeight = '';
    const z = el.offsetWidth > 0 ? el.getBoundingClientRect().width / el.offsetWidth : 1, H = window.innerHeight;
    el.style.maxHeight = `${Math.floor((H - 16) / z)}px`;
    const b = el.getBoundingClientRect();
    const dy = b.top < 8 ? 8 - b.top : b.bottom > H - 8 ? H - 8 - b.bottom : 0;
    if (dy) el.style.translate = `0 ${dy / z}px`;
  }, [open, items.length]);
  return (
    <div ref={ref} class={css.railItem}>
      {/* (`data-rail` is the list's own fixed name, not its label: the mission's fieldwork and the checks find the
          list by it, and a label reworded would have left four tasks pointing at nothing) */}
      <button data-rail={name} class={open || items.some((i) => i.active) ? css.active : ''} onClick={() => setOpen(!open)} title={title} aria-haspopup="menu" aria-expanded={open}><Icon name={icon} />{label}</button>
      {open && (
        <div ref={list} class={`${css.panel} ${css.menu}`} role="menu">
          {items.map((i) => (
            <button key={i.key} role="menuitem" class={i.active ? css.active : ''} disabled={i.disabled} onClick={() => { setOpen(false); i.on(); }}>
              <span>{i.text}</span>{i.sub && <span class={css.sub}>{i.sub}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function GoToMenu() {
  const s = useStore();
  const st = s.stats;
  const towns = st ? st.settlements > 0 : false;
  const animals = st?.stage === 'animals';
  return (
    <Menu name="go to" label="Go to" icon="goto" title="Fly to something worth seeing" items={[
      { key: 'city', text: 'The greatest city', sub: towns ? 'the largest town there is' : 'no one has built one yet', on: () => actions.goTo('city'), disabled: !towns },
      { key: 'herd', text: 'A herd of animals', sub: animals ? 'down to the ground among them' : 'there are no animals yet', on: () => actions.goTo('herd'), disabled: !animals },
      { key: 'event', text: 'The latest great event', sub: 'where the chronicle last had news', on: () => actions.goTo('event') },
      { key: 'wild', text: 'Somewhere wild', sub: 'a green place far from any town', on: () => actions.goTo('wild') },
      { key: 'space', text: 'Back out to space', sub: 'the whole planet', on: () => actions.goTo('space') },
    ]} />
  );
}

export function MoreMenu() {
  const s = useStore();
  const item = (panel: Panel, text: string, sub: string) => ({ key: panel, text, sub, active: s.panel === panel, on: () => togglePanel(panel) });
  // (The map and the peoples stand here because the mission's fieldwork sends the player to "More › Map" and
  // "More › Peoples" (game/fieldwork.ts), and the map had no button anywhere, only the key M: on a phone the third
  // chapter could not be finished. tests/fieldwork.test.ts holds the two together.)
  const towns = !!s.stats && s.stats.settlements > 0;
  return (
    <Menu name="more" label="More" icon="more" title="More panels and settings" items={[
      item('map', 'Map', 'the whole world, flat (M)'),
      ...(towns ? [item('peoples', 'Peoples', 'every settlement and what it knows')] : []),
      item('guide', 'Field guide', 'every living species, and a memorial'),
      item('archive', 'Record', 'an encyclopedia, an atlas, what-ifs, a film (A)'),
      item('goals', 'Goals', 'things to try, if you want some (J)'),
      item('system', 'Star system', 'the other worlds round this star (S)'),
      item('settings', 'Settings', 'quality, sound, saves, a new world'),
      item('help', 'Controls', 'every key and gesture (?)'),
    ]} />
  );
}
