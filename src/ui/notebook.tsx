// The field notebook: every idea of science this world has shown you so far, in the order you met it, each with the
// moment it happened here and the same thing on Earth. Ideas are collected by watching (a great event) and by doing
// (an experiment); the count of those still to find is the pull to keep going.
//
// Two things from the research on learning (docs/DECISIONS_FIX.md, 2026-12-04): recalling an idea fixes it far better
// than reading it again, and works best when the player mostly succeeds, so "Test yourself" asks only about ideas
// already found; and a small cue that something was learnt (the note that comes in, the count on the rail) does more
// than any written instruction to send the player to the notebook.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { formatYear } from './format';
import { Gloss } from './glossary';
import type { SimEvent } from '../sim/events';
import { allIdeas, besideEarth, eventScience, SCIENCE } from './learn';
import { toolInfo } from './modes';
import { togglePanel, update, useStore } from './store';
import css from './ui.module.css';

export interface Idea { key: string; title: string; year: number; text: string; earth?: string; eventId: number; by: 'seen' | 'done' }

/** The ideas found so far, oldest first. */
// (the ideas the world's own events have shown, kept as the events come in: a late world makes forty events a year,
// and three places on the page asked for the whole list to be read again at each of them. Only the events not yet
// read are read; a new world has a new list and starts again.)
let read: { events: SimEvent[]; upto: number; got: Map<string, Idea> } | null = null;
function seenIdeas(events: SimEvent[]): Map<string, Idea> {
  if (!read || read.events !== events || events.length < read.upto) read = { events, upto: 0, got: new Map() };
  for (let i = read.upto; i < events.length; i++) {
    const e = events[i];
    if (!e) continue;
    const key = (typeof e.data?.key === 'string' ? e.data.key : '') || e.type;
    const text = eventScience(e.type, e.data?.key);
    if (!text || read.got.has(text)) continue;
    read.got.set(text, { key, title: e.title, year: e.simYear, text, eventId: e.id, by: 'seen' });
  }
  read.upto = events.length;
  return read.got;
}

export function useIdeas(): Idea[] {
  const s = useStore();
  return useMemo(() => {
    const got = new Map(seenIdeas(s.events));
    for (const t of s.trials) {
      const sci = SCIENCE[t.tool];
      if (!sci || t.natural || got.has(sci.why)) continue;
      got.set(sci.why, { key: t.tool, title: toolInfo(t.tool).name, year: t.year, text: sci.why, earth: sci.earth, eventId: t.eventId, by: 'done' });
    }
    return [...got.values()].sort((a, b) => a.year - b.year);
  }, [s.events, s.events.length, s.trials.length]);
}

const firstSentence = (t: string): string => (t.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? t);

/** A small seeded shuffle, so that a question keeps its order while it is on the screen. */
function shuffled<T>(xs: T[], seed: number): T[] {
  const out = xs.slice();
  let r = seed * 9301 + 49297;
  for (let i = out.length - 1; i > 0; i--) { r = (r * 9301 + 49297) % 233280; const j = Math.floor((r / 233280) * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}

/** One question at a time: the name of something that happened, and three explanations, one of them its own. */
function TestYourself({ ideas }: { ideas: Idea[] }) {
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [score, setScore] = useState({ right: 0, asked: 0 });
  const q = useMemo(() => {
    const at = shuffled(ideas.map((_, i) => i), n + 7)[0]!;
    const idea = ideas[at]!;
    const others = shuffled(ideas.filter((x) => x.text !== idea.text), n + 13).slice(0, 2);
    const options = shuffled([idea, ...others], n + 29).map((x) => ({ text: firstSentence(x.text), right: x === idea }));
    return { idea, options };
  }, [n, ideas.length]);
  const answer = (i: number) => {
    if (picked >= 0) return;
    setPicked(i);
    setScore((sc) => ({ right: sc.right + (q.options[i]!.right ? 1 : 0), asked: sc.asked + 1 }));
  };
  return (
    <section class={css.quizBox} aria-label="Test yourself">
      <div class={css.noteHead}><span class={css.quizKick}>Test yourself</span>{score.asked > 0 && <span>{score.right} of {score.asked} right</span>}</div>
      <h3>Which of these goes with “{q.idea.title}”?</h3>
      <div class={css.quizOptions}>
        {q.options.map((o, i) => (
          <button key={i} class={picked < 0 ? '' : o.right ? css.quizRight : i === picked ? css.quizWrong : css.quizDim} onClick={() => answer(i)} disabled={picked >= 0 && i !== picked && !o.right}>
            {o.text}
          </button>
        ))}
      </div>
      {picked >= 0 && (
        <p class={css.sub} style={{ margin: '8px 0 0' }}>
          {q.options[picked]!.right ? 'Right. ' : 'No: the right one is marked. You will remember it better for having been wrong. '}
          <button class={css.link} onClick={() => { setPicked(-1); setN(n + 1); }}>another question</button>
        </p>
      )}
    </section>
  );
}

/** The steps this world has taken beside Earth's, and the first pair it took the other way round. */
function BesideEarth() {
  const s = useStore();
  const { steps, swapped } = useMemo(() => besideEarth(s.events), [s.events.length]);
  if (steps[0]!.year < 0) return null;
  return (
    <details class={css.note}>
      <summary><b>This world beside Earth</b></summary>
      <p>{swapped
        ? <>Here, <b>{swapped[0].name.toLowerCase()}</b> came before <b>{swapped[1].name.toLowerCase()}</b>. On Earth it was the other way round. Earth's order is the only one we had ever seen, which is not the same as the only one there is.</>
        : <>So far this world has taken the same steps as Earth, in the same order. Some steps need the one before: no forest without oxygen, no city without a farm.</>} Time is squeezed here: what took Earth a billion years takes this world about fifteen million.</p>
      <table class={css.trialTable}>
        <thead><tr><th scope="col">step</th><th scope="col">here</th><th scope="col">Earth, years ago</th></tr></thead>
        <tbody>{steps.map((x) => <tr key={x.key}><th scope="row">{x.name}</th><td>{x.year < 0 ? 'not yet' : formatYear(x.year).toLowerCase()}</td><td>{x.earth}</td></tr>)}</tbody>
      </table>
    </details>
  );
}

export function Notebook() {
  const s = useStore();
  const ideas = useIdeas();
  const total = allIdeas();
  // what is in the notebook has now been seen: the count on the rail goes
  useEffect(() => { if (s.notebookSeen !== ideas.length) update({ notebookSeen: ideas.length }); }, [ideas.length]);
  return (
    <div class={`${css.panel} ${css.side}`} role="dialog" aria-label="Field notebook">
      <div class={css.head} data-tag="FIE-07"><h2>Field notebook</h2><button class={css.close} onClick={() => togglePanel('notebook')} aria-label="Close">✕</button></div>
      <div class={css.scroll}>
        <p class={css.sub} style={{ margin: '0 0 10px' }}>Everything this world has taught you so far. It fills up when something great happens, and when you break something and see why. Point at an underlined word to find out what it means.</p>
        <div class={css.noteCount}><b>{ideas.length}</b> of {total} ideas found<span class={css.noteBar}><i style={{ width: `${Math.round((ideas.length / Math.max(1, total)) * 100)}%` }} /></span></div>
        {ideas.length >= 3 && <TestYourself ideas={ideas} />}
        <BesideEarth />
        {ideas.length === 0 && <p class={css.sub}>Nothing yet. Let time run, or go and break something in Experiments.</p>}
        {ideas.slice().reverse().map((x) => (
          <article key={x.key + x.year} class={css.note}>
            <div class={css.noteHead}><span>{x.by === 'done' ? 'You tried' : 'Seen'} · {formatYear(x.year)}</span>
              {x.eventId >= 0 && <button class={css.link} onClick={() => update({ whyEvent: x.eventId })}>why it happened</button>}</div>
            <h3>{x.title}</h3>
            <p><Gloss text={x.text} /></p>
            {x.earth && <p class={css.noteEarth}><span>On Earth</span> {x.earth}</p>}
          </article>
        ))}
        {ideas.length < total && <p class={css.sub} style={{ marginTop: '14px' }}>{total - ideas.length} more to find. Some need patience, some need a catastrophe, and a few need you to cause it.</p>}
      </div>
    </div>
  );
}

/** The note that comes in when the world shows a new idea: its name, and the way to the notebook. */
export function NewIdea() {
  const s = useStore();
  const ideas = useIdeas();
  const last = useRef(-1);
  const [shown, setShown] = useState<Idea | null>(null);
  useEffect(() => {
    // (the first count is what a loaded or ready-made world already holds: nothing is announced for it)
    if (last.current >= 0 && ideas.length > last.current && s.panel !== 'notebook') setShown(ideas[ideas.length - 1] ?? null);
    if (last.current < 0 && s.notebookSeen === 0) update({ notebookSeen: ideas.length });
    last.current = ideas.length;
  }, [ideas.length]);
  useEffect(() => {
    if (!shown) return;
    const id = window.setTimeout(() => setShown(null), 9000);
    return () => window.clearTimeout(id);
  }, [shown]);
  if (!shown || s.panel === 'notebook') return null;
  return (
    <button class={css.newIdea} onClick={() => { setShown(null); togglePanel('notebook'); }}>
      <span>Discovery logged · entry {String(ideas.length).padStart(3, '0')}</span><b>{shown.title}</b><em>{shown.by === 'done' ? 'From your experiment' : 'Seen on this world'} · in the field notebook (L)</em><i aria-hidden="true" />
    </button>
  );
}

/** How many ideas came in since the notebook was last open (the count on its rail button). */
export function useUnseenIdeas(): number {
  const s = useStore();
  const n = useIdeas().length - s.notebookSeen;
  return n > 0 && s.panel !== 'notebook' ? n : 0;
}
