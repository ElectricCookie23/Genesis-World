// The Ages: begin in any age at once. A world that has already lived through everything before each age is kept
// ready beside the page (see `game/readyworlds.ts`); choosing an age loads it in a few seconds. The other way, to
// send the world on screen ahead, is still here, and takes the minutes it takes.
import { ERAS, FAR_ERA } from '../sim/history/eras';
import { actions, update, useStore } from './store';
import { exactYear, formatYear } from './format';
import css from './ui.module.css';

const ABOUT: Record<string, string> = {
  life: 'Bare rock and warm seas, and something very small that has just worked out how to copy itself.',
  seas: 'The seas turn green. The air is next.',
  animals: 'Seas and land full of animals, and nobody to give them names.',
  land: 'A green smear above the tide line. Everything in a forest starts here.',
  giants: 'The largest animals this world has made. Stand well back.',
  fires: 'One kind of animal has looked at a fire and kept it.',
  camps: 'A few huts, a fire, and somebody telling a long story about the one that got away.',
  fields: 'Someone has planted something and is waiting for it. Villages stay where they are.',
  kilns: 'Fired clay, then metal, then towns to argue about it in.',
  walls: 'Walled towns, countries, taxes and writing. Mostly writing about taxes.',
  sails: 'Ships cross the open sea and come back with spices, maps and tall stories.',
  presses: 'Printing, lenses, museums. People start to check things.',
  engines: 'Factories, chimneys and railways. It is all very impressive and you can taste it.',
  signals: 'Electric light, radio and tall blocks. Nobody goes to bed on time again.',
  orbit: 'Towers and launch sheds. The first machines leave, and one of them beeps.',
  beyond: 'Whole quarters under one roof, and homes on stalks.',
  rings: 'A ring of stations closes round the world. Mind your head.',
  'made-moons': 'New moons rise, with streets on them.',
  fleets: 'Great ships in rows overhead, and battles where the clouds end.',
  'war-moons': 'A weapon the size of a moon, and what it is used for.',
  'many-worlds': 'Whole worlds arrive from other stars, with everyone still on them.',
};

/** A small drawn skyline for each age, so that the choice is seen as well as read (no figures, only what is built). */
const SKY: Record<string, [string, string]> = {
  life: ['#2b1a18', '#a5523a'], seas: ['#143036', '#3f9a78'], land: ['#15302a', '#5c8f4e'], giants: ['#2c2a1a', '#a08a4a'], fires: ['#1c1626', '#a0502c'],
  rings: ['#0b0d20', '#5f7fd0'], 'made-moons': ['#0c0b1c', '#7a6fb8'], fleets: ['#080c18', '#3d7f94'], 'war-moons': ['#160816', '#a83a6a'], 'many-worlds': ['#081418', '#3fa08c'],
  animals: ['#1d3b3a', '#4f7d63'], camps: ['#2a2230', '#b8663a'], fields: ['#2b3524', '#a8a052'], kilns: ['#33261f', '#c07a45'],
  walls: ['#2a2a33', '#9a8f78'], sails: ['#1c2c3f', '#7fa3c0'], presses: ['#2b2a35', '#b4a27c'], engines: ['#2a2526', '#8c7466'],
  signals: ['#141a2c', '#5d7ac0'], orbit: ['#0e1326', '#8a9fe0'], beyond: ['#120f24', '#b69be8'],
};
function Skyline({ k }: { k: string }) {
  const [top, glow] = SKY[k] ?? ['#222', '#666'];
  const ground = 'M0 52 L200 52 L200 60 L0 60 Z';
  // what stands in the sky of the far ages, and of the first
  const sky: Record<string, preact.ComponentChildren> = {
    rings: <path d="M-10 34 Q100 -14 210 34" fill="none" stroke="#dfe8ff" stroke-width="1.6" stroke-dasharray="7 1.5" />,
    'made-moons': <><circle cx="62" cy="20" r="12" fill="#b9b6cc" /><path d="M50 18 h24 M53 26 h18 M58 9 v22 M67 9 v22" stroke="#4b4766" stroke-width="0.8" /><circle cx="140" cy="13" r="6" fill="#8f8bab" /><path d="M134 13 h12" stroke="#9ff0f0" stroke-width="1" /></>,
    fleets: <><path d="M30 16 l34 -4 l10 4 l-10 4 Z M92 28 l18 -2 l5 2 l-5 2 Z M84 12 l14 -2 l4 2 l-4 2 Z M140 20 l26 -3 l8 3 l-8 3 Z" fill="#c9d3dc" /><path d="M112 14 h16 M118 24 h12" stroke="#ff8b5c" stroke-width="1" /></>,
    'war-moons': <><path d="M50 12 a16 16 0 0 1 28 0 Z M47 15 h34 a17 17 0 0 1 0 8 h-34 a17 17 0 0 1 0 -8 Z M50 26 h28 a16 16 0 0 1 -28 0 Z" fill="#8d8496" /><path d="M64 19 L190 8" stroke="#ff86c0" stroke-width="1.6" /><circle cx="186" cy="8" r="5" fill="#ffd9c8" /></>,
    'many-worlds': <><circle cx="48" cy="22" r="15" fill="#c98a5c" /><path d="M34 18 q14 6 29 0 M35 27 q12 5 26 0" stroke="#7d4f38" stroke-width="2" fill="none" /><circle cx="112" cy="13" r="8" fill="#6fbf9a" /><circle cx="158" cy="24" r="11" fill="#7f86d8" /></>,
    life: <circle cx="150" cy="18" r="9" fill="#ffd2a0" />, seas: <circle cx="150" cy="16" r="8" fill="#f3ffd8" />,
  };
  const late = 'M10 52 Q50 20 90 52 Z M96 52 L100 24 L104 52 Z M118 52 L118 38 Q128 26 138 38 L138 52 Z M150 52 L153 30 L156 52 Z M168 52 L168 34 L182 34 L182 52 Z';
  const shapes: Record<string, string> = {
    rings: late, 'made-moons': late, fleets: late, 'war-moons': late, 'many-worlds': late,
    life: 'M0 52 Q40 38 80 50 Q130 34 200 48 L200 52 Z', seas: 'M0 52 L0 46 Q12 42 25 46 T50 46 T75 46 T100 46 T125 46 T150 46 T175 46 T200 46 L200 52 Z',
    land: 'M0 52 Q50 44 100 48 T200 48 L200 52 Z M24 48 l4 -13 l4 13 Z M40 48 l5 -18 l5 18 Z M84 48 l4 -11 l4 11 Z M112 49 l5 -16 l5 16 Z M152 49 l4 -12 l4 12 Z M166 49 l5 -19 l5 19 Z',
    giants: 'M40 52 L44 36 Q60 20 86 32 L110 12 L118 14 L98 40 L96 52 L90 52 L88 42 L58 42 L56 52 Z', fires: 'M0 52 Q60 40 110 48 Q160 42 200 50 L200 52 Z M96 50 q6 -14 12 0 Z',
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
      {(k === 'camps' || k === 'fires') && <circle cx="102" cy="46" r="3" fill="#ffb560" />}
      {(k === 'orbit' || k === 'beyond') && <><circle cx="30" cy="8" r="0.8" fill="#fff" /><circle cx="70" cy="12" r="0.6" fill="#fff" /><circle cx="180" cy="6" r="0.7" fill="#fff" /></>}
      {sky[k]}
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
  // the ages in three parts. (The year is to the year from history on: rounded, every one of them began in the same.)
  const eraAt = (name: string): number => ERAS.findIndex((e) => e.name === name);
  const dawn = ready?.ages.find((a) => eraAt(a.name) >= 0)?.year ?? 0;
  const parts = [
    { title: 'Before history', ages: ready?.ages.filter((a) => eraAt(a.name) < 0) ?? [] },
    { title: 'History', ages: ready?.ages.filter((a) => eraAt(a.name) >= 0 && eraAt(a.name) < FAR_ERA) ?? [] },
    { title: 'The far future', ages: ready?.ages.filter((a) => eraAt(a.name) >= FAR_ERA) ?? [] },
  ].filter((p) => p.ages.length > 0);
  const when = (a: { name: string; year: number }): string => (eraAt(a.name) < 0 ? formatYear(a.year) : a.year === dawn ? `${exactYear(a.year)}, where history begins` : `${Math.round(a.year - dawn).toLocaleString('en-US')} years into history`);
  return (
    <div class={`${css.panel} ${css.side} ${css.wide}`} style={{ width: 'min(600px, calc(100vw - 32px))' }}>
      <div class={css.head} data-tag="AGE-18"><h2>Ages</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div class={css.scroll}>
        <p class={css.sub} style={{ marginTop: 0 }}>Drop into any age. Each of these is the same world, <b>{ready?.seed ?? 'amber-reef-101'}</b>, kept ready at the first year of that age: it opens in a few seconds, and from there time runs on as usual.{s.seed !== (ready?.seed ?? '') && ready ? ' It is a different world from the one on your screen, which keeps its own save.' : ''}</p>
        {!ready && <p class={css.sub}>The ready-made ages are not here (this copy of the game was built without them). The world on screen can still be sent ahead, below.</p>}
        {s.readyBusy && <div class={css.goal}><b>{s.readyBusy}</b></div>}
        {ready && parts.map((p) => (
          <div key={p.title}>
          <div class={css.toolGroup}><b>{p.title}</b></div>
          <div class={css.ageGrid}>
            {p.ages.map((a) => {
              const here = s.seed === ready.seed && st?.history && ERAS[st.topEra ?? 0]?.name === a.name;
              return (
                <button class={`${css.ageCard} ${here ? css.active : ''}`} key={a.key} disabled={!!s.readyBusy} onClick={() => actions.beginIn(a.key)} title={`Begin in the ${a.name.replace(/^the /i, '')}`}>
                  <Skyline k={a.key} />
                  <span class={css.ageText}>
                    <b>{a.name}</b>
                    <span class={css.sub}>{ABOUT[a.key] ?? ''}</span>
                    <span class={`${css.sub} ${css.mono}`}>{when(a)}{a.towns ? ` · ${a.towns.toLocaleString('en-US')} town${a.towns === 1 ? '' : 's'}` : ''}</span>
                  </span>
                </button>
              );
            })}
          </div>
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
