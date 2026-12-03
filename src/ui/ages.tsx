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

/** A small drawn skyline for each age, so that the choice is seen as well as read (no figures, only what is built). */
const SKY: Record<string, [string, string]> = {
  animals: ['#1d3b3a', '#4f7d63'], camps: ['#2a2230', '#b8663a'], fields: ['#2b3524', '#a8a052'], kilns: ['#33261f', '#c07a45'],
  walls: ['#2a2a33', '#9a8f78'], sails: ['#1c2c3f', '#7fa3c0'], presses: ['#2b2a35', '#b4a27c'], engines: ['#2a2526', '#8c7466'],
  signals: ['#141a2c', '#5d7ac0'], orbit: ['#0e1326', '#8a9fe0'], beyond: ['#120f24', '#b69be8'],
};
function Skyline({ k }: { k: string }) {
  const [top, glow] = SKY[k] ?? ['#222', '#666'];
  const ground = 'M0 52 L200 52 L200 60 L0 60 Z';
  const shapes: Record<string, string> = {
    animals: 'M0 52 Q30 30 60 46 Q90 24 130 44 Q160 30 200 48 L200 52 Z M40 52 l6 -14 l6 14 Z M150 52 l5 -12 l5 12 Z',
    camps: 'M40 52 l14 -16 l14 16 Z M90 52 l10 -12 l10 12 Z M140 52 l14 -17 l14 17 Z',
    fields: 'M0 52 L200 52 L200 47 L0 47 Z M50 47 l0 -10 l10 -7 l10 7 l0 10 Z M120 47 l0 -9 l9 -6 l9 6 l0 9 Z',
    kilns: 'M40 52 q12 -26 24 0 Z M100 52 l0 -14 l20 0 l0 14 Z M108 38 l0 -8 l4 0 l0 8 Z M150 52 q10 -20 20 0 Z',
    walls: 'M20 52 L20 34 L30 34 L30 30 L36 30 L36 34 L170 34 L170 30 L176 30 L176 34 L186 34 L186 52 Z M90 34 L90 20 L110 20 L110 34 Z',
    sails: 'M0 52 L200 52 L200 46 L0 46 Z M60 46 l50 0 l-6 6 l-38 0 Z M84 44 l0 -30 l18 26 Z M82 44 l0 -24 l-14 22 Z',
    presses: 'M20 52 L20 32 L60 32 L60 52 Z M70 52 L70 26 L90 16 L110 26 L110 52 Z M120 52 L120 30 L170 30 L170 52 Z',
    engines: 'M10 52 L10 34 L40 34 L40 28 L70 34 L70 52 Z M50 28 L50 12 L56 12 L56 30 Z M90 52 L90 30 L130 30 L130 52 Z M140 52 L140 24 L146 24 L146 52 Z M150 52 L150 36 L190 36 L190 52 Z',
    signals: 'M20 52 L20 22 L40 22 L40 52 Z M50 52 L50 32 L70 32 L70 52 Z M90 52 L96 8 L102 52 Z M120 52 L120 16 L142 16 L142 52 Z M155 52 L155 30 L180 30 L180 52 Z',
    orbit: 'M20 52 L20 14 L34 14 L34 52 Z M44 52 L44 24 L60 24 L60 52 Z M120 52 L120 30 L170 30 L170 52 Z M141 30 L145 4 L149 30 Z M80 52 L80 20 L92 20 L92 52 Z',
    beyond: 'M10 52 Q60 10 110 52 Z M120 52 L124 2 L128 52 Z M140 52 L140 34 Q150 18 160 34 L160 52 Z M168 52 L171 26 L174 52 Z M178 52 L178 18 L182 14 L186 18 L186 52 Z',
  };
  const lit = ['signals', 'orbit', 'beyond', 'engines', 'presses'].includes(k);
  return (
    <svg viewBox="0 0 200 60" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style={{ display: 'block', width: '100%', height: '64px', borderRadius: '8px 8px 0 0' }}>
      <defs><linearGradient id={`sky-${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={top} /><stop offset="1" stop-color={glow} /></linearGradient></defs>
      <rect width="200" height="60" fill={`url(#sky-${k})`} />
      {k === 'camps' && <circle cx="104" cy="49" r="3" fill="#ffb560" />}
      {(k === 'orbit' || k === 'beyond') && <><circle cx="30" cy="8" r="0.8" fill="#fff" /><circle cx="70" cy="12" r="0.6" fill="#fff" /><circle cx="180" cy="6" r="0.7" fill="#fff" /></>}
      <path d={ground} fill="#0b0d12" />
      <path d={shapes[k] ?? ''} fill="#0b0d12" />
      {lit && <path d="M24 40 h3 v2 h-3 Z M126 22 h3 v2 h-3 Z M156 40 h3 v2 h-3 Z M56 40 h3 v2 h-3 Z" fill="#ffd98a" opacity="0.8" />}
    </svg>
  );
}

export function Ages() {
  const s = useStore();
  const ready = s.ready;
  const st = s.stats;
  return (
    <div class={`${css.panel} ${css.side} ${css.wide}`} style={{ width: 'min(600px, calc(100vw - 32px))' }}>
      <div class={css.head}><h2>Ages</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div class={css.scroll}>
        <p class={css.sub} style={{ marginTop: 0 }}>Begin in any age. Each of these is the same world, <b>{ready?.seed ?? 'amber-reef-101'}</b>, kept ready at the first year of that age: it opens in a few seconds, and from there time runs on as usual.{s.seed !== (ready?.seed ?? '') && ready ? ' It is a different world from the one on screen now, which is left as it is in its own save.' : ''}</p>
        {!ready && <p class={css.sub}>The ready-made ages are not here (this copy of the game was built without them). The world on screen can still be sent ahead, below.</p>}
        {s.readyBusy && <div class={css.goal}><b>{s.readyBusy}</b></div>}
        {ready && (
          <div class={css.ageGrid}>
            {ready.ages.map((a) => {
              const here = s.seed === ready.seed && st?.history && ERAS[st.topEra ?? 0]?.name === a.name;
              return (
                <button class={`${css.ageCard} ${here ? css.active : ''}`} key={a.key} disabled={!!s.readyBusy} onClick={() => actions.beginIn(a.key)} title={`Begin in the ${a.name}`}>
                  <Skyline k={a.key} />
                  <span class={css.ageText}>
                    <b>{a.name}</b>
                    <span class={css.sub}>{ABOUT[a.key] ?? ''}</span>
                    <span class={`${css.sub} ${css.mono}`}>{formatYear(a.year)}{a.towns ? ` · ${a.towns.toLocaleString('en-US')} towns` : ''}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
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
