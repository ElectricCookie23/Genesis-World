// The field notebook: every idea of science this world has shown you so far, in the order you met it, each with the
// moment it happened here and the same thing on Earth. Ideas are collected by watching (a great event) and by doing
// (an experiment); the count of those still to find is the pull to keep going.
import { useMemo } from 'preact/hooks';
import { formatYear } from './format';
import { Gloss } from './glossary';
import { allIdeas, eventScience, SCIENCE } from './learn';
import { toolInfo } from './modes';
import { togglePanel, update, useStore } from './store';
import css from './ui.module.css';

interface Idea { key: string; title: string; year: number; text: string; earth?: string; eventId: number; by: 'seen' | 'done' }

export function Notebook() {
  const s = useStore();
  const ideas = useMemo(() => {
    const got = new Map<string, Idea>();
    for (const e of s.events) {
      if (!e) continue;
      const key = (typeof e.data?.key === 'string' ? e.data.key : '') || e.type;
      const text = eventScience(e.type, e.data?.key);
      if (!text || got.has(text)) continue;
      got.set(text, { key, title: e.title, year: e.simYear, text, eventId: e.id, by: 'seen' });
    }
    for (const t of s.trials) {
      const sci = SCIENCE[t.tool];
      if (!sci || got.has(sci.why)) continue;
      got.set(sci.why, { key: t.tool, title: toolInfo(t.tool).name, year: t.year, text: sci.why, earth: sci.earth, eventId: t.eventId, by: 'done' });
    }
    return [...got.values()].sort((a, b) => a.year - b.year);
  }, [s.events.length, s.trials.length]);
  const total = allIdeas();
  return (
    <div class={`${css.panel} ${css.side}`} role="dialog" aria-label="Field notebook">
      <div class={css.head}><h2>Field notebook</h2><button class={css.close} onClick={() => togglePanel('notebook')} aria-label="Close">✕</button></div>
      <div class={css.scroll}>
        <p class={css.sub} style={{ margin: '0 0 10px' }}>Every idea of science this world has shown you, with the same thing on Earth. Watch great events and make experiments to fill it. Point at an underlined word to see what it means.</p>
        <div class={css.noteCount}><b>{ideas.length}</b> of {total} ideas found<span class={css.noteBar}><i style={{ width: `${Math.round((ideas.length / Math.max(1, total)) * 100)}%` }} /></span></div>
        {ideas.length === 0 && <p class={css.sub}>Nothing yet. Let time run, or try an experiment.</p>}
        {ideas.map((x) => (
          <article key={x.key + x.year} class={css.note}>
            <div class={css.noteHead}><span>{x.by === 'done' ? 'You tried' : 'Seen'} · {formatYear(x.year)}</span>
              {x.eventId >= 0 && <button class={css.link} onClick={() => update({ whyEvent: x.eventId })}>why it happened</button>}</div>
            <h3>{x.title}</h3>
            <p><Gloss text={x.text} /></p>
            {x.earth && <p class={css.noteEarth}><span>On Earth</span> {x.earth}</p>}
          </article>
        ))}
        {ideas.length < total && <p class={css.sub} style={{ marginTop: '14px' }}>{total - ideas.length} more to find: oxygen filling the air, the first forests, a mass extinction, the first fire, the space age and more.</p>}
      </div>
    </div>
  );
}
