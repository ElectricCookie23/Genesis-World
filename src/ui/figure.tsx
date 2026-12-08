// A figure along the top, explained: clicking one opens a small card under it that says what it measures, where it
// stands, which way it has been going, and how Earth compares. The graphs are one click further, for those who want them.
import { useEffect } from 'preact/hooks';
import { togglePanel, update, useStore, type UIState } from './store';

type Sample = UIState['history'][number];
import { FIGURE_HELP } from './learn';
import { bigNumber } from './format';
import { Gloss } from './glossary';
import css from './ui.module.css';

export type Fig = 'temp' | 'oxygen' | 'ice' | 'species' | 'pop' | 'towns' | 'warming' | 'orbit';

interface FigInfo { name: string; now: (s: UIState) => string; help: string; earth: string; series?: (r: Sample) => number; unit?: (n: number) => string }

const FIG: Record<Fig, FigInfo> = {
  temp: { name: 'Temperature', now: (s) => `${s.stats!.meanTemp.toFixed(1)} °C`, help: FIGURE_HELP.temp, earth: 'Earth today averages about 15 °C. At the height of the last ice age, about 20,000 years ago, it was about 6 °C colder.', series: (r) => r.temp, unit: (n) => `${n.toFixed(1)} °C` },
  oxygen: { name: 'Oxygen', now: (s) => `${(s.stats!.oxygen * 100).toFixed(1)}%`, help: FIGURE_HELP.oxygen, earth: 'About 300 million years ago Earth\'s air reached about 30% oxygen, and insects grew to the size of birds.', series: (r) => r.oxygen * 100, unit: (n) => `${n.toFixed(1)}%` },
  ice: { name: 'Ice', now: (s) => `${(s.stats!.iceFraction * 100).toFixed(0)}% of the surface`, help: FIGURE_HELP.ice, earth: 'About a tenth of Earth\'s land is under ice today. In the last ice age it was nearer a third.' },
  species: { name: 'Species', now: (s) => `${s.stats!.livingSpecies} kinds of animal`, help: FIGURE_HELP.species, earth: 'Earth has about 1.5 million named animal species, and probably several times more not yet named.', series: (r) => r.species, unit: (n) => n.toFixed(0) },
  pop: { name: 'Animals', now: (s) => `${bigNumber(s.stats!.population)} alive`, help: FIGURE_HELP.pop, earth: 'Earth has about 20 quadrillion ants alone, by a 2022 count.', series: (r) => r.pop, unit: (n) => bigNumber(n) },
  towns: { name: 'Settlements', now: (s) => `${s.stats!.settlements} settlements`, help: FIGURE_HELP.towns, earth: 'Earth has more than 10,000 cities of over 50,000 people.' },
  warming: { name: 'Warming', now: (s) => { const w = s.stats!.woes!.warming; return `${w >= 0 ? '+' : '−'}${Math.abs(w).toFixed(1)} °C`; }, help: `How much warmer the air is than before this world's people began to burn fuel. ${FIGURE_HELP.extremes}`, earth: 'Earth has warmed about 1.2 °C since 1850, mostly from burning coal, oil and gas.' },
  orbit: { name: 'In orbit', now: (s) => `${bigNumber(s.industry!.satellites)} machines`, help: 'Machines this world\'s people have put in orbit: satellites, stations and their wreckage. If too much wreckage builds up, collisions make more of it, and nothing can be launched safely.', earth: 'Earth has about 10,000 working satellites and more than 30,000 tracked pieces of debris.' },
};

/** Which way a figure has gone over the readings kept for the graphs, in words. */
function course(h: Sample[], f: FigInfo): string {
  if (!f.series || h.length < 4) return '';
  const a = h[Math.max(0, h.length - 12)]!, b = h[h.length - 1]!;
  const va = f.series(a), vb = f.series(b), span = Math.abs(b.year - a.year);
  const rel = (vb - va) / Math.max(Math.abs(va), 1e-6);
  const t = (n: number) => n.toFixed(n < 10 ? 1 : 0).replace(/\.0$/, '');
  const when = span < 1e3 ? `${Math.round(span)} years` : span < 1e6 ? `${t(span / 1e3)} thousand years` : span < 1e9 ? `${t(span / 1e6)} million years` : `${t(span / 1e9)} billion years`;
  if (Math.abs(rel) < 0.01) return `Steady over the last ${when}.`;
  return `${rel > 0 ? 'Up' : 'Down'} from ${f.unit!(va)} over the last ${when}.`;
}

export function FigureCard() {
  const s = useStore();
  const fig = s.figure;
  useEffect(() => {
    if (!fig) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') update({ figure: null }); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [fig]);
  if (!fig || !s.stats) return null;
  if (fig.key === 'warming' && !s.stats.woes) return null;
  if (fig.key === 'orbit' && !s.industry) return null;
  const f = FIG[fig.key];
  const trend = course(s.history, f);
  return (
    <section class={`${css.panel} ${css.figCard}`} style={{ left: `${Math.max(12, Math.min(window.innerWidth - 332, fig.x - 40))}px` }} aria-label={`${f.name}: what it means`}>
      <div class={css.figCardHead}><span class={css.learnKick}>{f.name}</span><button class={css.close} onClick={() => update({ figure: null })} aria-label="Close">×</button></div>
      <b class={css.figCardValue}>{f.now(s)}</b>
      {trend && <p class={css.sub}>{trend}</p>}
      <p><Gloss text={f.help} /></p>
      <p class={css.onEarth}><span>On Earth</span> {f.earth}</p>
      <button class={css.link} onClick={() => { update({ figure: null }); togglePanel('graphs'); }}>See it over time in the graphs</button>
    </section>
  );
}
