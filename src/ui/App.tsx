import { BEFORE_HISTORY, SPEEDS } from '../shared/protocol';
import { ERAS } from '../sim/history/eras';
import { useEffect, useRef, useState } from 'preact/hooks';
import { actions, togglePanel, useStore } from './store';
import { GoalMarker, Goals } from './goals';
import { SkyMessage, System } from './system';
import { Microscope, Pulse } from './strange';
import { FilmOverlay, Memory } from './memory';
import { Ground, GroundHud } from './ground';
import { Ages } from './ages';
import { GoToMenu, MoreMenu } from './menus';
import { VisitCard } from './visit';
import { Welcome } from './welcome';
import { bigNumber, formatYear } from './format';
import { LEFT_REACH, narrationPlace } from './layout';
import { DynastyPanel } from './dynasty';
import { LanguagesPanel } from './tongues';
import { GalleryPanel } from './gallery';
import { LegendsPanel } from './legends';
import { MarketPanel } from './market';
import { DiplomacyPanel } from './diplomacy';
import { SitePanel } from './site';
import { Chronicle, CreatureCard, CrossSection, Designer, FlatMap, Experiments, Graphs, Guide, Futures, Help, NationLabels, NationPanel, Num, Peoples, Settings, SpeciesCard, TimelineStrip, Tree, Why } from './panels';
import css from './ui.module.css';

const STAGE: Record<string, string> = { barren: 'lifeless', microbes: 'microbes', algae: 'algae seas', animals: 'living world' };
const ERA: Record<string, string> = { none: '', ice: 'ice age', warm: 'warm era', winter: 'long winter' };
const HINTS = [
  ['Look around', 'Drag to orbit. Scroll or pinch to fly from space down to the ground.'],
  ['Follow the story', 'Open the chronicle and click any line to see what caused it.'],
  ['Change the pace', 'Keys 1 to 7 set the speed. Epoch runs a whole history in half an hour.'],
];

/** Which way a figure is heading: its value now against its value some ten seconds ago (1 up, -1 down, 0 steady). */
function useTrend(value: number | undefined, steady = 0.004): number {
  const past = useRef<number[]>([]);
  const [dir, setDir] = useState(0);
  const now = useRef(value);
  now.current = value;
  useEffect(() => {
    const t = window.setInterval(() => {
      const v = now.current;
      if (v === undefined) return;
      past.current.push(v);
      if (past.current.length > 5) past.current.shift();
      const then = past.current[0]!;
      const change = (v - then) / Math.max(Math.abs(then), 1e-6);
      setDir(Math.abs(change) < steady ? 0 : change > 0 ? 1 : -1);
    }, 2000);
    return () => window.clearInterval(t);
  }, []);
  return dir;
}

function Trend({ dir, good = 1 }: { dir: number; good?: number }) {
  if (!dir) return <i class={css.trend} aria-hidden="true" />;
  const tone = good === 0 ? '' : dir * good > 0 ? css.trendUp : css.trendDown;
  return <i class={`${css.trend} ${tone}`} aria-hidden="true">{dir > 0 ? '▲' : '▼'}</i>;
}

export function App() {
  const s = useStore();
  const st = s.stats;
  // the interface size asked for in Settings, as far as the screen has room for it: the layouts are chosen by the
  // screen's own width, and each needs so many pixels across (the bar in one row on a computer needs about 1080)
  const sw = typeof window !== 'undefined' ? window.innerWidth : 1600;
  const zoom = s.uiScale <= 1 ? s.uiScale : sw <= 720 ? 1 : Math.max(1, Math.min(s.uiScale, sw / (sw > 1240 ? 1080 : 760)));
  const tTemp = useTrend(st?.meanTemp, 0.002), tOx = useTrend(st?.oxygen), tIce = useTrend(st?.iceFraction, 0.02);
  const tSp = useTrend(st?.livingSpecies, 0.01), tPop = useTrend(st?.population, 0.01), tTowns = useTrend(st?.settlements, 0.01);
  // the narration is set in the room left between whatever stands on the left and the open panel (`narrationPlace`);
  // on a phone, where each of those is a sheet across the bottom, it is shown only with none of them open
  const leftReach = s.whyEvent >= 0 ? LEFT_REACH.why : s.selectedSpecies >= 0 || s.creature ? LEFT_REACH.card : s.other && s.panel === 'none' ? LEFT_REACH.futures : 0;
  const place = s.mobile ? null : narrationPlace(s.panel, leftReach, typeof window !== 'undefined' ? window.innerWidth : 1600);
  const clear = s.mobile ? s.panel === 'none' && leftReach === 0 : !!place;
  const placed = place ? { left: `${place.centre.toFixed(0)}px`, width: `${place.width.toFixed(0)}px` } : undefined;
  const hidden = s.uiHidden || s.postcard || !!s.film || s.walking || s.skyView;
  const last = s.chronicle.length ? s.events[s.chronicle[s.chronicle.length - 1]!] : undefined;
  return (
    <div class={css.root} style={zoom !== 1 ? { zoom, width: `${100 / zoom}vw`, height: `${100 / zoom}vh`, right: 'auto', bottom: 'auto' } : undefined}>
      {/* a great moment is framed as a film frames one: black bars come in from above and below while it is told, and go */}
      {s.milestone && !s.opening && <div class={css.letterbox} key={`lb${s.milestone.id}`} aria-hidden="true"><i /><i /></div>}
      {!s.opening && s.overlay === 'nations' && <NationLabels />}
      {!s.opening && s.skyMessage && !hidden && <SkyMessage />}
      {!s.opening && (
        <div class={`${css.fade} ${hidden ? css.hidden : ''}`}>
          <div class={css.topRow}>
          <div class={`${css.panel} ${css.top}`}>
            <div class={css.title}>GENESIS <Pulse /></div>
            <div class={css.year}>{st ? formatYear(st.simYear) : ''}</div>
            <div class={css.sub}>{st ? [st.history && st.settlements > 0 ? ERAS[Math.max(0, Math.min(ERAS.length - 1, st.topEra ?? 0))]!.name : st.settlements > 0 ? 'first fires' : STAGE[st.stage] ?? '', ERA[st.era] ?? ''].filter(Boolean).join(' · ') : ''}</div>
          </div>
          <GoalMarker />
          {/* the side panels open over this corner: the box steps aside for them */}
          {st && s.panel === 'none' && (
            <div class={`${css.panel} ${css.stats}`}>
              <span>mean temp</span><b><Num value={st.meanTemp} format={(n) => `${n.toFixed(1)} °C`} /><Trend dir={tTemp} good={0} /></b>
              <span>oxygen</span><b><Num value={st.oxygen * 100} format={(n) => `${n.toFixed(1)}%`} /><Trend dir={tOx} good={0} /></b>
              <span>ice</span><b><Num value={st.iceFraction * 100} format={(n) => `${n.toFixed(0)}%`} /><Trend dir={tIce} good={0} /></b>
              <span>species</span><b><Num value={st.livingSpecies} format={(n) => n.toFixed(0)} /><Trend dir={tSp} /></b>
              <span>animals</span><b><Num value={st.population} format={bigNumber} /><Trend dir={tPop} /></b>
              {st.settlements > 0 && <><span>settlements</span><b><Num value={st.settlements} format={(n) => n.toFixed(0)} /><Trend dir={tTowns} /></b></>}
              <span class={css.faint}>{s.backend}</span><b class={css.faint}>{s.fps.toFixed(0)} fps<i class={css.trend} /></b>
            </div>
          )}
          </div>
          {s.panel === 'chronicle' && <Chronicle />}
          {s.panel === 'tree' && <Tree />}
          {s.panel === 'help' && <Help />}
          {s.panel === 'tools' && <Experiments />}
          {s.panel === 'settings' && <Settings />}
          {s.panel === 'designer' && <Designer />}
          {s.panel === 'map' && <FlatMap />}
          {s.panel === 'section' && <CrossSection />}
          {s.panel === 'guide' && <Guide />}
          {s.panel === 'peoples' && <Peoples />}
          {s.panel === 'nation' && <NationPanel />}
          {s.panel === 'dynasty' && <DynastyPanel />}
          {s.panel === 'tongues' && <LanguagesPanel />}
          {s.panel === 'gallery' && <GalleryPanel />}
          {s.panel === 'legends' && <LegendsPanel />}
          {s.panel === 'market' && <MarketPanel />}
          {s.panel === 'diplomacy' && <DiplomacyPanel />}
          {s.panel === 'site' && <SitePanel />}
          {s.panel === 'graphs' && <Graphs />}
          {s.panel === 'goals' && <Goals />}
          {s.panel === 'system' && <System />}
          {s.panel === 'microscope' && <Microscope />}
          {s.panel === 'archive' && <Memory />}
          {s.panel === 'ground' && <Ground />}
          {s.panel === 'ages' && <Ages />}
          {s.whyEvent >= 0 && <Why />}
          {s.selectedSpecies >= 0 && s.whyEvent < 0 && <SpeciesCard />}
          {s.creature && s.selectedSpecies < 0 && s.whyEvent < 0 && <CreatureCard />}
          {s.other && s.panel === 'none' && <Futures />}
          {s.panel === 'none' && !s.mobile && <TimelineStrip />}
          {s.hintStep < HINTS.length && s.panel === 'none' && !s.milestone && !s.eraBanner && (
            <div class={`${css.panel} ${css.hint}`} key={s.hintStep}><b>{HINTS[s.hintStep]![0]}</b>{HINTS[s.hintStep]![1]}</div>
          )}
          {/* The bar, in three groups spread across the bottom (owner, 2026-12-03: "spread apart so it's more obvious
              and easier to use"), as simulators tend to: the clock on the left, the things to do large in the middle,
              the things to read on the right. */}
          <div class={css.bar}>
            <div class={`${css.panel} ${css.dock} ${css.dockTime}`} role="group" aria-label="Time">
              <span class={css.dockLabel}>time</span>
              {SPEEDS.map((sp, i) => (
                <button class={i === s.speedIndex ? css.active : ''} onClick={() => actions.setSpeed(i)} title={`${sp.label} (${i === 0 ? 'Space' : i})`} aria-label={i === 0 ? 'Pause' : `Speed: ${sp.label}`} aria-pressed={i === s.speedIndex}>
                  {i === 0 ? '❚❚' : sp.label}
                </button>
              ))}
              {st?.skipTo != null && <button class={css.active} onClick={() => actions.skipTo(-1)} title="Stop skipping ahead">stop skip</button>}
            </div>
            <div class={`${css.panel} ${css.dock} ${css.dockPlay}`} role="group" aria-label="Play">
              <button class={s.panel === 'ages' ? css.active : ''} onClick={() => togglePanel('ages')} title="Begin in any age, at once (E)"><i aria-hidden="true">{"\u231B\uFE0E"}</i>Ages</button>
              <GoToMenu />
              <button class={s.panel === 'tools' ? css.active : ''} onClick={() => togglePanel('tools')} title="Change something and see what follows (G)"><i aria-hidden="true">{"\u2697\uFE0E"}</i>Experiments</button>
              <button class={s.panel === 'ground' ? css.active : ''} onClick={() => togglePanel('ground')} title="On the ground: a citizen, an anchor, a museum, a battle, an animal's senses, walking (B)"><i aria-hidden="true">⛰</i>Ground</button>
            </div>
            <div class={`${css.panel} ${css.dock} ${css.dockRead}`} role="group" aria-label="Read">
              <span class={css.dockLabel}>read</span>
              <button class={s.panel === 'chronicle' ? css.active : ''} onClick={() => togglePanel('chronicle')} title="Chronicle (C)">Chronicle</button>
              <button class={s.panel === 'tree' ? css.active : ''} onClick={() => togglePanel('tree')} title="Tree of life (T)">Tree</button>
              {st && st.settlements > 0 && <button class={s.panel === 'peoples' ? css.active : ''} onClick={() => togglePanel('peoples')} title="Settlements and peoples">Peoples</button>}
              <MoreMenu />
            </div>
          </div>
        </div>
      )}
      {s.welcome && !s.opening && !s.film && <Welcome />}
      {s.film && <FilmOverlay />}
      {!s.film && !s.opening && <GroundHud />}
      {!s.film && !s.opening && <VisitCard />}
      {s.notice && <div class={`${css.panel} ${css.notice}`}>{s.notice}</div>}
      {s.eraBanner && !s.milestone && !s.opening && (
        <div key={`${s.eraBanner.title}${s.eraBanner.year}`} style={{ position: 'fixed', left: '50%', top: '13%', transform: 'translateX(-50%)', textAlign: 'center', pointerEvents: 'none', maxWidth: '92vw', textShadow: '0 2px 18px #000c' }}>
          <div style={{ font: '500 11px/1 system-ui, sans-serif', letterSpacing: '0.32em', opacity: 0.7 }}>{s.eraBanner.nation.toUpperCase()}</div>
          <div style={{ font: "500 clamp(26px, 4.4vw, 46px)/1.15 'Cormorant Garamond', serif", margin: '8px 0 6px', borderTop: '1px solid #fff5', borderBottom: '1px solid #fff5', padding: '8px 22px' }}>{s.eraBanner.title}</div>
          <div style={{ font: "italic 400 16px/1.3 'Cormorant Garamond', serif", opacity: 0.85 }}>{s.eraBanner.own}{s.earthNotes ? `, ${s.eraBanner.earth}` : ''}</div>
        </div>
      )}
      {s.milestone && (
        <div class={css.toast} key={s.milestone.id}>
          <div class={css.toastGlow} aria-hidden="true" />
          <div class={css.k}>{formatYear(s.milestone.simYear).toUpperCase()}</div>
          <h1>{s.milestone.title}</h1>
          <p>{s.milestone.description}</p>
        </div>
      )}
      {/* on a phone a panel is a sheet over the lower screen, and on a computer a panel may reach the middle of it: the
          narration is shown only in the room they leave (`narrationPlace`) */}
      {s.chronicleLine && !s.milestone && !s.film && !s.walking && !s.skyView && clear && <div class={css.narration} style={placed} key={s.chronicleLine}>{s.chronicleLine}</div>}
      {!s.opening && !s.chronicleLine && !s.milestone && last && s.panel !== 'chronicle' && clear && !hidden && (st?.simYear ?? 0) - last.simYear < 4e6 && (
        <div class={css.narration} style={placed} key={last.id}><small>{formatYear(last.simYear).toUpperCase()}</small>{last.description}</div>
      )}
      {/* What is said on the screen, said also to a screen reader: one place that is always there and whose words
          change (the lines above are made anew each time, and a reader does not announce what merely appears). It
          holds whichever is showing of a milestone, a notice, or the narration, and is not drawn. */}
      <div class={css.heard} role="status" aria-live="polite">{s.milestone ? `${s.milestone.title}. ${s.milestone.description}` : s.notice ? s.notice : s.film || s.walking ? '' : s.chronicleLine || (!s.opening && last && (st?.simYear ?? 0) - last.simYear < 4e6 ? last.description : '')}</div>
      {s.opening && s.skipVisible && <button class={css.skip} onClick={() => actions.skipOpening()}>SKIP</button>}
    </div>
  );
}
