// The ways to play, chosen at every start and changed at any time from the button at the top left (owner,
// 2026-12-03: "split the game to go into a game mode, or just experiment mode or just hands off mode ... You should
// always be prompted at the start ... You can still switch later"). And the two things every mode shares: great
// events coming in as cards down the side of the screen (no black bars, nothing across the middle), and, after an
// experiment, a card that says what was done, what to expect, and what has changed since, in figures and in graphs.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { SimEvent } from '../sim/events';
import { actions, readingOf, togglePanel, update, useStore, type Mode, type Reading, type Trial } from './store';
import { TOOL_GROUPS } from './panels';
import { bigNumber, formatYear, eventYear } from './format';
import { years } from './words';
import { FIGURE_HELP, NATURAL, SCIENCE, eventScience } from './learn';
import { Gloss } from './glossary';
import { Icon, type IconName } from './icons';
import { ColourKey } from './system';
import { feedBeside } from './layout';
import { worldRecipe } from '../shared/recipe';
import css from './ui.module.css';

export const GAME_NAME = 'Exo Planet Simulator';

export const MODES: { id: Exclude<Mode, ''>; name: string; mark: IconName; short: string; long: string }[] = [
  { id: 'play', name: 'Game', mark: 'mission', short: 'a mission in nine chapters', long: 'Nine chapters, from the first living cell to a people that leaves for the stars. Find things out to earn Insight, spend it on giving the world a push, and try not to lose everyone in between.' },
  { id: 'experiment', name: 'Experiment', mark: 'experiments', short: 'poke it and see', long: 'Make the star flare, warm the air, wake a volcano or break the moon. You say what will happen. Then it happens, and a card shows how you did and why.' },
  { id: 'watch', name: 'Hands-off', mark: 'watch', short: 'sit back', long: 'Nothing is touched. Time runs fast, the camera goes wherever the trouble is, and the great events come in down the side.' },
];

/** Asked at every start: which way to play. */
export function ModeChooser() {
  const s = useStore();
  const last = s.mode || 'play';
  // (the way played last has the keyboard from the start, without the screen being scrolled to it: on a small phone
  // the title screen opened scrolled past its own name)
  const focused = useRef(false);
  const focusOnce = (el: HTMLButtonElement | null) => { if (el && !focused.current) { focused.current = true; el.focus({ preventScroll: true }); } };
  const k = worldRecipe(s.seed).starClass, st = s.stats;
  // (the readout: what is known of this world before it starts, as figures only)
  const read: [string, string][] = [['world', s.seed], ['star', `${k.spectral}-type · ${k.kelvin.toLocaleString('en-US')} K`], ...(st ? [['surface', `${st.meanTemp.toFixed(0)} °C`], ['moons', String(st.moons)]] as [string, string][] : [])];
  return (
    <div class={css.welcomeBack}>
      <div class={css.splash} role="dialog" aria-modal="true" aria-labelledby="mode-q">
        <div class={css.titleTop}>
          <div class={css.titleRead} aria-label="This world">{read.map(([a, b]) => <span key={a}><i>{a}</i>{b}</span>)}</div>
        </div>
        <div class={css.titleMain}>
          <div class={css.titleKick} aria-hidden="true"><span /></div>
          <h1 class={css.titleName}>{GAME_NAME.split(' ').map((w, i) => <span key={i} style={{ animationDelay: `${0.15 + i * 0.12}s` }}>{w}</span>)}</h1>
          <p class={css.titleLead}>{'There is an alien planet here, and it is already going. Its rock, weather and life run on the same laws as Earth\'s. Every species, war and invention on it has a cause you can trace.'}</p>
          <div class={css.titleKey}><ColourKey seed={s.seed} /></div>
        </div>
        <div class={css.titleModes}>
          <h2 id="mode-q" class={css.titleAsk}>What do you want to do to this planet?</h2>
          <div class={css.titleRow}>
            {MODES.map((m, i) => (
              <button key={m.id} class={`${css.titleMode} ${m.id === last ? css.titleModeLast : ''}`} onClick={() => actions.setMode(m.id)} ref={m.id === last ? focusOnce : undefined} style={{ animationDelay: `${0.5 + i * 0.1}s` }}>
                <span class={css.titleModeNo}>0{i + 1}</span>
                <i aria-hidden="true"><Icon name={m.mark} /></i>
                <b>{m.name} mode</b>
                <em>{m.short}</em>
                <span class={css.titleModeLong}>{m.long}</span>
                <span class={css.titleGo} aria-hidden="true">Begin <svg viewBox="0 0 16 10" width="16" height="10"><path d="M1 5h13M10 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" /></svg></span>
              </button>
            ))}
          </div>
          <div class={css.modeAlso}>
            <button class={css.link} onClick={() => { actions.setMode('watch'); togglePanel('ages'); }}>or drop in on an age already alive</button>
            <span class={css.sub}>You can change mode at any time from the button at the top left.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The mode the visitor is in, by name, and a list to change it. */
export function ModeSwitch() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    // (and the keyboard goes back to the button the menu came from)
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { const inside = !!box.current?.contains(document.activeElement); setOpen(false); if (inside) box.current?.querySelector('button')?.focus(); } };
    window.addEventListener('pointerdown', off); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', off); window.removeEventListener('keydown', esc); };
  }, [open]);
  const now = MODES.find((m) => m.id === s.mode);
  return (
    <div class={css.modeSwitch} ref={box}>
      <button class={css.modeButton} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} title="Change how you play">
        <i aria-hidden="true"><Icon name={now?.mark ?? 'mission'} /></i>{now ? `${now.name} mode` : 'Choose a mode'}<svg class={css.caret} viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.4" /></svg>
      </button>
      {open && (
        <div class={`${css.panel} ${css.modeMenu}`} role="menu">
          {MODES.map((m) => (
            <button key={m.id} role="menuitemradio" aria-checked={m.id === s.mode} class={m.id === s.mode ? css.active : ''} onClick={() => { setOpen(false); actions.setMode(m.id); }}>
              <i aria-hidden="true"><Icon name={m.mark} /></i><b>{m.name}</b><span class={css.sub}>{m.short}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Whether the visitor can still be asked what will follow from this: something the world did by itself, not yet answered. */
const asks = (e: SimEvent | undefined, trials: Trial[]): boolean => !!e && !!NATURAL[e.type] && e.data?.byHand !== 1 && !trials.some((t) => t.eventId === e.id || t.eventId < 0);

/** "What happens next?": the question asked before an experiment, asked about something the world has just done. The
 *  answer is kept as an experiment is, so the same card shows how it turned out. The lesson waits until it is answered. */
function NextQuestion({ eventId }: { eventId: number }) {
  const s = useStore();
  const e = s.events[eventId]!;
  if (!asks(e, s.trials) || !s.stats) return null;
  const tool = NATURAL[e.type]!, figure = FIGURES.find((x) => x.key === SCIENCE[tool]!.predict)!;
  const say = (predicted: -1 | 0 | 1) => {
    const before = readingOf(s.stats!);
    update({ trials: [{ key: performance.now(), tool, name: e.title, group: toolInfo(tool).group, year: before.year, eventId, before, samples: [], predicted, natural: true }, ...s.trials].slice(0, 4) });
  };
  return (
    <div class={`${css.learn} ${css.feedLearn}`}>
      <span class={css.learnKick}>What happens next?</span>
      {figure.label} will…
      <div class={css.predictChoices}>
        {([[1, '▲ rise'], [0, '– stay'], [-1, '▼ fall']] as const).map(([d, t]) => <button key={d} onClick={() => say(d)}>{t}</button>)}
      </div>
    </div>
  );
}

/** Great events, as cards down the side: each says when, what, and offers its causes and where it happened. */
export function EventFeed() {
  const s = useStore();
  // On a phone, the card found too high for its room with its note of the science (or its question) in it: which
  // card, and in which room. The notes are of two lines or of seven, so this is measured on the card as drawn, before
  // it is seen, and that card is drawn again without the note (decision 312).
  const [noNote, setNoNote] = useState('');
  const fit = useRef<{ mark: string; floor: number } | null>(null);
  fit.current = null;
  useLayoutEffect(() => {
    const f = fit.current;
    if (!f || f.mark === noNote) return;
    const card = document.querySelector(`.${css.feedCard}`), note = card?.querySelector<HTMLElement>(`.${css.learn}`);
    if (card && note && note.offsetHeight > 0 && card.getBoundingClientRect().bottom > f.floor + 0.5) setNoNote(f.mark);
  });
  if (!s.feed.length) return null;
  const left = s.panel !== 'none';
  // On a phone the cards came in at the top left, where the mission's card is: each stays twenty seconds, a world
  // of nations has a great event more often than that, and the task to do next lay under one most of the time
  // (seen in the pictures of the whole mission replayed, 2026-12-06). There they now come in under whatever stands
  // at the top left (the foot of that column, as it stands on the screen), in their short form where the room
  // down to the clock, or to an open sheet, is small, and not at all where there is no room for the short form.
  // (and not while an experiment is chosen and waits to be placed: what is left of the planet is for the finger)
  if (s.mobile && s.tool) return null;
  let place: { top?: string; width?: string } | undefined, short = false, tight = false, plain = false;
  // (on a computer, beside an open panel: as wide as the room that panel leaves, and not shown where a card could
  // not be read in it, `feedBeside`)
  if (!s.mobile && left) {
    const width = feedBeside(s.panel, typeof window !== 'undefined' ? window.innerWidth : 1600);
    if (width === null) return null;
    place = { width: `${width}px` };
  }
  if (s.mobile && typeof window !== 'undefined') {
    const rect = (c: string | undefined) => (c ? [...document.querySelectorAll(`.${c}`)].map((el) => el.getBoundingClientRect()).filter((r) => r.height > 2) : []);
    // the foot of the column at the top left as it is on the screen now, and the head of whatever stands below:
    // the clock, an experiment's card, or a sheet (sheets are of different heights)
    const foot = s.uiHidden ? 0 : Math.max(0, ...rect(css.leftCol).map((r) => r.bottom));
    const top = Math.max(100, foot + 8);
    const floor = Math.min(window.innerHeight - 50 - 104, ...[css.side, css.card, css.short, css.trial].flatMap(rect).map((r) => r.top));
    const room = floor - top - 8;
    // (the short form is 112 high with a title of one line and 131 with one of two: a title of two lines ran
    // nineteen pixels under an open sheet, feedplace.cjs 2026-12-08. Where the room is for one line the title is
    // held to one, and the short form to two. A sheet's head stands on a part of a pixel: 103, not 104.)
    if (room < 103) return null;
    short = room < 215;
    tight = room < 124;
    // (and the whole form is 150 high without its note of the science and up to twice that with it: see above)
    const mark = `${s.feed[0]!.key}:${Math.round(top)}:${Math.round(floor)}`;
    if (!short) fit.current = { mark, floor };
    plain = noNote === mark;
    place = { top: `${top}px` };
  }
  return (
    <div class={`${css.feed} ${left ? css.feedLeft : ''} ${short ? css.feedShort : ''} ${tight ? css.feedTight : ''} ${plain ? css.feedPlain : ''}`} style={place} aria-label="Great events">
      {s.feed.slice(0, left || s.mobile ? 1 : 4).map((f, i) => (
        <div class={`${css.panel} ${css.feedCard} ${f.kind === 'age' ? css.feedAge : ''} ${(s.events[f.eventId]?.type ?? '').startsWith('climate-') ? css.feedClimate : ''}`} key={f.key}>
          <div class={css.feedKick}>{f.kind === 'age' ? 'A new age' : (s.events[f.eventId]?.type ?? '').startsWith('climate-') ? 'Climate' : 'Great event'} · {eventYear(f.year, s.stats?.historyBegan).toLowerCase()}</div>
          <b>{f.title}</b>
          {f.text && <p><Gloss text={f.text} /></p>}
          {i === 0 && s.events[f.eventId] && <NextQuestion eventId={f.eventId} />}
          {(() => { const e = s.events[f.eventId]; const sci = e ? eventScience(e.type, e.data?.key) : undefined; return sci && i === 0 && !asks(e, s.trials) ? <div class={`${css.learn} ${css.feedLearn}`}><span class={css.learnKick}>Why it matters</span>{sci}</div> : null; })()}
          <div class={css.feedActions}>
            {f.eventId >= 0 && <button class={css.link} onClick={() => update({ whyEvent: f.eventId })}>why it happened</button>}
            {f.eventId >= 0 && s.events[f.eventId] && s.events[f.eventId]!.cellId >= 0 && <button class={css.link} onClick={() => actions.flyToCell(s.events[f.eventId]!.cellId)}>go there</button>}
            <button class={css.close} aria-label="Dismiss" onClick={() => update({ feed: s.feed.filter((x) => x.key !== f.key) })}>✕</button>
          </div>
        </div>
      ))}
    </div>
  );
}

/** The figures an experiment is watched by, with how to show them and which way is good for life. */
const FIGURES: { key: keyof Omit<Reading, 'year'>; label: string; fmt: (n: number) => string; diff: (n: number) => string; colour: string; good: number }[] = [
  { key: 'temp', label: 'Mean temperature', fmt: (n) => `${n.toFixed(1)} °C`, diff: (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)} °C`, colour: '#ffb26b', good: 0 },
  { key: 'ice', label: 'Ice cover', fmt: (n) => `${(n * 100).toFixed(0)}%`, diff: (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n * 100).toFixed(1)} pts`, colour: '#cfe8ff', good: 0 },
  { key: 'oxygen', label: 'Oxygen', fmt: (n) => `${(n * 100).toFixed(1)}%`, diff: (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n * 100).toFixed(2)} pts`, colour: '#a8e6ff', good: 0 },
  { key: 'land', label: 'Plants on land', fmt: (n) => `${(n * 100).toFixed(0)}%`, diff: (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n * 100).toFixed(1)} pts`, colour: '#b7e07a', good: 1 },
  { key: 'species', label: 'Animal species', fmt: (n) => n.toFixed(0), diff: (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(0)}`, colour: '#8fe3a0', good: 1 },
  { key: 'pop', label: 'Animals alive', fmt: bigNumber, diff: (n) => `${n >= 0 ? '+' : '−'}${bigNumber(Math.abs(n))}`, colour: '#e9e4d8', good: 1 },
  { key: 'tide', label: 'Tides (ours = 1)', fmt: (n) => `×${n.toFixed(n < 10 ? 2 : 0)}`, diff: (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(2)}`, colour: '#7fc8ff', good: 1 },
  { key: 'extremes', label: 'Bad years a century', fmt: (n) => n.toFixed(0), diff: (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(0)}`, colour: '#ff8f7a', good: -1 },
  { key: 'moons', label: 'Moons', fmt: (n) => n.toFixed(0), diff: (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(0)}`, colour: '#d9d4ff', good: 1 },
  { key: 'towns', label: 'Settlements', fmt: (n) => n.toFixed(0), diff: (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(0)}`, colour: '#ffd59a', good: 1 },
];
/** Which figures each kind of change moves first. */
const WATCH: Record<string, string[]> = {
  shatter: ['moons', 'tide', 'temp', 'species'],
  moon: ['moons', 'tide', 'temp', 'species'],
  carbon: ['temp', 'extremes', 'ice', 'towns'],
  heat: ['temp', 'extremes', 'ice', 'species'],
  scrub: ['temp', 'ice', 'extremes', 'species'],
  veil: ['temp', 'extremes', 'land', 'species'],
  current: ['temp', 'ice', 'extremes', 'species'],
  Astronomical: ['temp', 'ice', 'species', 'pop'],
  Cosmic: ['temp', 'oxygen', 'species', 'pop'],
  Geological: ['temp', 'land', 'species', 'pop'],
  Environmental: ['temp', 'ice', 'land', 'species'],
  Ecological: ['land', 'species', 'pop'],
};

export function toolInfo(tool: string): { name: string; what: string; group: string } {
  for (const [group, , tools] of TOOL_GROUPS) for (const [id, name, what] of tools) if (id === tool) return { name, what, group };
  return { name: tool, what: '', group: '' };
}

/** A readable line graph: its range on the left, its years along the bottom, the moment of a change marked. */
export function Chart({ values, years: ys, colour, fmt, mark, label, height = 70 }: { values: number[]; years: number[]; colour: string; fmt: (n: number) => string; mark?: number[]; label: string; height?: number }) {
  if (values.length < 2) return <div class={css.chartEmpty}>filling in…</div>;
  const W = 320, H = height, L = 0, T = 6, B = 14;
  const lo = Math.min(...values), hi = Math.max(...values), span = Math.max(1e-9, hi - lo);
  const y0 = ys[0]!, y1 = ys[ys.length - 1]!, ySpan = Math.max(1e-9, y1 - y0);
  const px = (y: number) => L + ((y - y0) / ySpan) * (W - L);
  const py = (v: number) => T + (1 - (v - lo) / span) * (H - T - B);
  const pts = values.map((v, i) => `${px(ys[i]!).toFixed(1)},${py(v).toFixed(1)}`).join(' ');
  const first = values[0]!, last = values[values.length - 1]!;
  return (
    <figure class={css.chart} role="img" aria-label={`${label}: from ${fmt(first)} to ${fmt(last)}, lowest ${fmt(lo)}, highest ${fmt(hi)}`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: `${H}px` }}>
        <line x1="0" x2={W} y1={T} y2={T} class={css.chartGrid} />
        <line x1="0" x2={W} y1={H - B} y2={H - B} class={css.chartGrid} />
        {(mark ?? []).filter((m) => m >= y0 && m <= y1).map((m) => <line key={m} x1={px(m)} x2={px(m)} y1={T - 4} y2={H - B} class={css.chartMark} />)}
        <polyline points={pts} fill="none" stroke={colour} stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
        <circle cx={px(y1)} cy={py(last)} r="3" fill={colour} />
      </svg>
      <figcaption>
        <span>{fmt(hi)}<br />{fmt(lo)}</span>
        <span>{formatYear(y0).toLowerCase()} → {formatYear(y1).toLowerCase()}</span>
      </figcaption>
    </figure>
  );
}

/** Predict, observe, explain: the prediction made before the change set beside what the figure has done since. */
function Verdict({ t }: { t: Trial }) {
  const sc = SCIENCE[t.tool]!;
  const f = FIGURES.find((x) => x.key === sc.predict);
  if (!f) return null;
  const now = t.samples[t.samples.length - 1] ?? t.before;
  const d = now[f.key] - t.before[f.key];
  const rel = Math.abs(d) / Math.max(Math.abs(t.before[f.key]), 1e-6);
  const seen: -1 | 0 | 1 = rel < 0.01 ? 0 : d > 0 ? 1 : -1;
  const word = (x: number) => (x > 0 ? 'rise' : x < 0 ? 'fall' : 'stay about the same');
  const early = t.samples.length < 3;
  const said = t.predicted;
  return (
    <div class={css.verdict}>
      <span class={css.learnKick}>Predict · OBSERVE</span>
      {said !== undefined ? <>You predicted {f.label.toLowerCase()} would <b>{word(said)}</b>. </> : <>No prediction made. </>}
      So far it has {seen === 0 ? <b>stayed about the same</b> : <b>{seen > 0 ? 'risen' : 'fallen'} ({f.diff(d)})</b>}.
      {said !== undefined && !early && <> {said === seen ? <b class={css.toneUp}> That is what you said.</b> : <b class={css.toneDown}> That is not what you said. Good: the reason is below.</b>}</>}
      {early && <span class={css.sub}> Give it time. Planets can take thousands of years to react.</span>}
    </div>
  );
}

/** After an experiment: what was done, what to expect, how the world has answered, and what has followed from it. */
export function TrialCard() {
  const s = useStore();
  const [pick, setPick] = useState(0);
  // (on a phone it starts folded to its title, above the bar: one tap opens it)
  const [open, setOpen] = useState(!s.mobile);
  const trials = s.trials;
  if (!trials.length || s.panel === 'tools' && s.mobile) return null;
  const t: Trial = trials[Math.min(pick, trials.length - 1)]!;
  const info = toolInfo(t.tool);
  const sc = SCIENCE[t.tool];
  const now = t.samples[t.samples.length - 1] ?? t.before;
  const since = Math.max(0, now.year - t.year);
  const watch = new Set([...(WATCH[t.tool] ?? WATCH[t.group] ?? ['temp', 'species']), ...(t.before.towns > 0 ? ['towns'] : [])]);
  // what has followed: events that name the experiment among their causes, and the events that name those
  const ev = s.events;
  const followed: number[] = [];
  if (t.eventId >= 0) {
    const first = new Set([t.eventId]);
    for (let i = t.eventId + 1; i < ev.length && followed.length < 8; i++) {
      const e = ev[i];
      if (!e || e.importance < 1) continue;
      if (e.causes.some((c) => first.has(c))) { followed.push(i); first.add(i); }
    }
  }
  return (
    <section class={`${css.panel} ${css.trial}`} aria-label="Your experiment">
      {/* (a span of years is told whole, and a long one in round figures: the card of an experiment made on a young
          world read "35,296,193.75 YEARS AGO" forty million years on) */}
      <div class={css.trialHead}>
        <i aria-hidden="true"><Icon name="experiments" /></i>
        <div><div class={css.feedKick}>{t.natural ? 'Your prediction' : 'Your experiment'} · {since < 1 ? 'JUST NOW' : `${(since >= 1e5 ? `${bigNumber(since)} years` : years(Math.round(since))).toUpperCase()} AGO`}</div><b>{t.natural ? t.name : info.name}</b></div>
        <button class={css.close} aria-label={open ? 'Fold' : 'Unfold'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '–' : '+'}</button>
        <button class={css.close} aria-label="Close" onClick={() => update({ trials: [] })}>✕</button>
      </div>
      {open && (
        <div class={css.trialBody}>
          {trials.length > 1 && (
            <div class={css.chronicleFilter} role="tablist" aria-label="Your experiments">
              {trials.map((x, i) => <button role="tab" key={x.key} aria-selected={i === pick} class={i === pick ? css.active : ''} onClick={() => setPick(i)}>{x.name}</button>)}
            </div>
          )}
          {info.what && !t.natural && <p class={css.trialExpect}><b>What you did.</b> {info.what}</p>}
          {sc && <Verdict t={t} key={t.key} />}
          {sc && <div class={css.learn}><span class={css.learnKick}>The science</span>{sc.why}</div>}
          <table class={css.trialTable}>
            <thead><tr><th scope="col">figure</th><th scope="col">before</th><th scope="col">now</th><th scope="col">change</th></tr></thead>
            <tbody>
              {FIGURES.filter((f) => watch.has(f.key) || Math.abs(now[f.key] - t.before[f.key]) > Math.abs(t.before[f.key]) * 0.05 + 1e-6).map((f) => {
                const d = now[f.key] - t.before[f.key];
                const rel = Math.abs(d) / Math.max(Math.abs(t.before[f.key]), 1e-6);
                const tone = rel < 0.005 ? '' : f.good === 0 ? css.toneFlat : d * f.good > 0 ? css.toneUp : css.toneDown;
                return (
                  <tr key={f.key}>
                    <th scope="row" title={FIGURE_HELP[f.key]}><i style={{ background: f.colour }} aria-hidden="true" />{f.label}</th>
                    <td>{f.fmt(t.before[f.key])}</td>
                    <td>{f.fmt(now[f.key])}</td>
                    <td class={tone}>{rel < 0.005 ? 'steady' : `${d > 0 ? '▲' : '▼'} ${f.diff(d)}`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {FIGURES.filter((f) => watch.has(f.key)).slice(0, 2).map((f) => (
            <div key={f.key} class={css.trialChart}>
              <div class={css.sub}>{f.label} since the change</div>
              <Chart label={f.label} values={[t.before[f.key], ...t.samples.map((x) => x[f.key])]} years={[t.before.year, ...t.samples.map((x) => x.year)]} colour={f.colour} fmt={f.fmt} mark={[t.year]} height={56} />
            </div>
          ))}
          {sc && <div class={css.learn}><span class={css.learnKick}>On earth</span>{sc.earth}</div>}
          <div class={css.sub} style={{ margin: '8px 0 2px' }}>What has followed from it</div>
          {followed.length === 0 && <p class={css.sub}>Nothing on record yet. Planets can take thousands of years to react, so let time run.</p>}
          {followed.map((i) => (
            <button key={i} class={css.entry} onClick={() => update({ whyEvent: i })}>
              <span class={css.when}>{formatYear(ev[i]!.simYear)}</span> {ev[i]!.title}
            </button>
          ))}
          <div class={css.feedActions}>
            {t.eventId >= 0 && <button class={css.link} onClick={() => update({ whyEvent: t.eventId })}>the full chain of causes</button>}
            <button class={css.link} onClick={() => update({ panel: 'graphs' })}>all the graphs</button>
          </div>
        </div>
      )}
    </section>
  );
}
