// A ship from another world is overhead, and waits: what does the player have this people do? Time is slowed to a
// year a second while the question stands (`main.ts`), and goes on at the old pace when it is answered or let pass.
import { actions, useStore } from './store';
import css from './ui.module.css';

const ASK: Record<string, string> = {
  watchers: 'It only watches. No one has ever heard it speak.',
  traders: 'Their holds are open, and they are waiting to see what you bring.',
  raiders: 'The city is burning under them.',
  settlers: 'They have nowhere else to go.',
};
const ANSWERS = [
  ['welcome', 'Welcome them', 'Light every lamp in the city.'],
  ['trade', 'Offer a trade', 'What you know for what they know.'],
  ['fight', 'Drive them off', 'Turn everything in orbit on them.'],
] as const;

// (The card may come up over an open panel, on a phone over the Lab's sheet: it is all but opaque, so that the
// panel's words do not show through its own. At 0.86 they did.)
export function VisitCard() {
  const v = useStore().visit;
  if (!v) return null;
  return (
    <div class={css.panel} role="dialog" aria-label={v.title} style={{ position: 'fixed', left: '50%', bottom: 'calc(120px + var(--bar-lift, 0px))', transform: 'translateX(-50%)', width: 'min(620px, calc(100vw - 32px))', boxSizing: 'border-box', padding: '14px 16px', pointerEvents: 'auto', zIndex: 15, background: 'rgba(10, 12, 18, 0.97)' }}>
      <div style={{ font: "600 18px/1.2 var(--face)" }}>{v.title}</div>
      <div class={css.sub} style={{ margin: '4px 0 10px' }}>{ASK[v.kind] ?? ''} What do they do?</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
        {ANSWERS.map(([how, name, text]) => <button key={how} class={css.welcomeChoice} style={{ padding: '10px 12px' }} onClick={() => actions.answerVisit(how)}><b>{name}</b><span>{text}</span></button>)}
      </div>
      <div style={{ marginTop: '10px' }}>
        <button class={css.link} onClick={() => actions.flyToCell(v.cell, 0.06)}>go and look</button>
        {' · '}
        <button class={css.link} onClick={() => actions.answerVisit('')}>keep still</button>
      </div>
    </div>
  );
}
