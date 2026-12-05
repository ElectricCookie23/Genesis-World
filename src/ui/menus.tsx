// Two small menus on the rail (owner, 2026-12-03: "improve the UI and make the game actually more playable"):
// "Go to", which flies to something worth seeing without having to know where it is, and "More", which holds the
// panels that are used less often under their names (the bar had grown to twenty-five buttons, five of them bare
// symbols).
import { useEffect, useRef, useState } from 'preact/hooks';
import { actions, togglePanel, useStore, type Panel } from './store';
import { Icon, type IconName } from './icons';
import css from './ui.module.css';

/** A button that opens a small list beside the rail; the list closes on a choice, on Escape and on a click elsewhere. */
function Menu({ label, title, items, icon }: { label: string; title: string; icon: IconName; items: { key: string; text: string; sub?: string; on: () => void; active?: boolean; disabled?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    // (Escape gives the keyboard back to the button the list came from: it used to be left on nothing, and the next
    // Tab began again from the top of the page)
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { const inside = !!ref.current?.contains(document.activeElement); setOpen(false); e.stopPropagation(); if (inside) ref.current?.querySelector('button')?.focus(); } };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc, true);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', esc, true); };
  }, [open]);
  return (
    <div ref={ref} class={css.railItem}>
      <button data-rail={label.toLowerCase()} class={open || items.some((i) => i.active) ? css.active : ''} onClick={() => setOpen(!open)} title={title} aria-haspopup="menu" aria-expanded={open}><Icon name={icon} />{label}</button>
      {open && (
        <div class={`${css.panel} ${css.menu}`} role="menu">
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
    <Menu label="Go to" icon="goto" title="Fly to something worth seeing" items={[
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
  return (
    <Menu label="More" icon="more" title="More panels and settings" items={[
      item('guide', 'Field guide', 'every living species, and a memorial'),
      item('archive', 'Record', 'an encyclopedia, an atlas, what-ifs, a film (A)'),
      item('goals', 'Goals', 'things to try, if you want some (J)'),
      item('system', 'Star system', 'the other worlds round this star (S)'),
      item('settings', 'Settings', 'quality, sound, saves, a new world'),
      item('help', 'Controls', 'every key and gesture (?)'),
    ]} />
  );
}
