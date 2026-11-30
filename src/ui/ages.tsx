// The Ages: begin in any age at once. A world that has already lived through everything before each age is kept
// ready beside the page (see `game/readyworlds.ts`); choosing an age loads it in a few seconds. The other way, to
// send the world on screen ahead, is still here, and takes the minutes it takes.
import { ERAS } from '../sim/history/eras';
import { actions, update, useStore } from './store';
import { formatYear } from './format';
import css from './ui.module.css';

const ABOUT: Record<string, string> = {
  animals: 'Seas and land full of animals, a hundred million years before anyone builds anything.',
  camps: 'The first camps: fire, huts, and the first stories.',
  fields: 'Farming begins. Villages stay where they are.',
  kilns: 'Fired clay, metal, the first towns.',
  walls: 'Walled towns, countries, wars and writing.',
  sails: 'Ships cross the seas. Colonies and trade.',
  presses: 'Printing, science, museums.',
  engines: 'Factories, chimneys, railways, long rows of houses.',
  signals: 'Electric light, radio, tall blocks and masts.',
  orbit: 'Towers and launch sheds. The first machines leave the world.',
  beyond: 'The far future: whole quarters under one roof, needles, homes on stalks.',
};

export function Ages() {
  const s = useStore();
  const ready = s.ready;
  const st = s.stats;
  return (
    <div class={`${css.panel} ${css.side} ${css.wide}`} style={{ width: 'min(520px, calc(100vw - 32px))' }}>
      <div class={css.head}><h2>Ages</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div class={css.scroll}>
        <p class={css.sub} style={{ marginTop: 0 }}>Begin in any age. Each of these is the same world, <b>{ready?.seed ?? 'amber-reef-101'}</b>, kept ready at the first year of that age: it opens in a few seconds, and from there time runs on as usual.{s.seed !== (ready?.seed ?? '') && ready ? ' It is a different world from the one on screen now, which is left as it is in its own save.' : ''}</p>
        {!ready && <p class={css.sub}>The ready-made ages are not here (this copy of the game was built without them). The world on screen can still be sent ahead, below.</p>}
        {s.readyBusy && <div class={css.goal}><b>{s.readyBusy}</b></div>}
        {ready && ready.ages.map((a) => (
          <div class={css.row} key={a.key}>
            <span><b>{a.name}</b><br /><span class={css.sub}>{ABOUT[a.key] ?? ''} {formatYear(a.year)}{a.towns ? `, ${a.towns.toLocaleString('en-US')} towns` : ''}.</span></span>
            <button class={css.btn} disabled={!!s.readyBusy} onClick={() => actions.beginIn(a.key)}>begin here</button>
          </div>
        ))}
        <div class={css.toolGroup}><b>Or send this world ahead</b><span class={css.sub}>the world on screen lives through everything on the way: minutes, not seconds</span></div>
        {st?.skipTo != null
          ? <div class={css.row}><span>Skipping ahead{typeof st.skipTo === 'number' ? ` to the ${ERAS[st.skipTo]!.name}` : ''}<br /><span class={css.sub}>now at {formatYear(st.simYear).toLowerCase()}</span></span><button class={css.btn} onClick={() => actions.skipTo(-1)}>stop</button></div>
          : ERAS.map((e, i) => !(st?.history && (st.topEra ?? 0) >= i) && (
            <div class={css.row} key={e.name}>
              <span>{i === 0 ? 'Dawn of history' : e.name}</span>
              <button class={css.btn} onClick={() => { actions.skipTo(i); update({ panel: 'none' }); }}>skip ahead</button>
            </div>
          ))}
      </div>
    </div>
  );
}
