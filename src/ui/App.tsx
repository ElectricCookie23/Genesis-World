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
import { EventFeed, GAME_NAME, ModeChooser, ModeSwitch, TrialCard } from './modes';
import { bigNumber, formatYear } from './format';
import { LEFT_REACH, narrationPlace } from './layout';
import { DynastyPanel } from './dynasty';
import { LanguagesPanel } from './tongues';
import { GalleryPanel } from './gallery';
import { LegendsPanel } from './legends';
import { MarketPanel } from './market';
import { DiplomacyPanel } from './diplomacy';
import { SitePanel } from './site';
import { Chronicle, CreatureCard, CrossSection, FlatMap, Experiments, Graphs, Guide, Futures, Help, NationLabels, NationPanel, Num, Peoples, Settings, SpeciesCard, TimelineStrip, Tree, Why } from './panels';
import { HelpButton, NowCard, Tour } from './tour';
import { ToolCursor } from './toolcursor';
import { CampaignCards, CampaignHud, CampaignPanel } from './campaign';
import { FIGURE_HELP } from './learn';
import css from './ui.module.css';

const STAGE: Record<string, string> = { barren: 'lifeless', microbes: 'microbes', algae: 'algae seas', animals: 'living world' };
const ERA: Record<string, string> = { none: '', ice: 'ice age', warm: 'warm era', winter: 'long winter' };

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
  const topRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = topRow.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); document.documentElement.style.setProperty('--top-bottom', `${Math.round(r.bottom / (zoom || 1))}px`); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [topRow.current, zoom]);
  const last = s.chronicle.length ? s.events[s.chronicle[s.chronicle.length - 1]!] : undefined;
  return (
    <div class={css.root} style={zoom !== 1 ? { zoom, width: `${100 / zoom}vw`, height: `${100 / zoom}vh`, right: 'auto', bottom: 'auto' } : undefined}>
      {!s.opening && s.overlay === 'nations' && <NationLabels />}
      {!s.opening && s.overlay === 'none' && s.showCountries && s.nations.length > 1 && !s.walking && <NationLabels faint />}
      {!s.opening && s.skyMessage && !hidden && <SkyMessage />}
      {!s.opening && (
        <div class={`${css.fade} ${hidden ? css.hidden : ''}`}>
          <div class={css.topRow} ref={topRow}>
          <div class={`${css.panel} ${css.top}`} data-tour="top">
            <div class={css.title}>{GAME_NAME.toUpperCase()} <Pulse /></div>
            <div class={css.year}>{st ? formatYear(st.simYear) : ''}</div>
            <div class={css.sub}>{st ? [st.history && st.settlements > 0 ? ERAS[Math.max(0, Math.min(ERAS.length - 1, st.topEra ?? 0))]!.name : st.settlements > 0 ? 'first fires' : STAGE[st.stage] ?? '', ERA[st.era] ?? ''].filter(Boolean).join(' · ') : ''}</div>
            <div class={css.topTools}><ModeSwitch /><HelpButton /></div>
          </div>
          {s.mode === 'experiment' && <GoalMarker />}
          {s.mode === 'play' && <CampaignHud />}
          {/* (not over the tour's first words: its second step is the one that points here) */}
          {s.panel === 'none' && !s.mobile && !s.welcome && s.tour !== 0 && <NowCard />}
          {/* the side panels open over this corner: the box steps aside for them */}
          {st && s.panel === 'none' && (
            <div class={`${css.panel} ${css.stats}`} data-tour="stats" role="button" tabIndex={0} title="Open the graphs" onClick={() => togglePanel('graphs')} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePanel('graphs'); } }}>
              <span title={FIGURE_HELP.temp}>mean temp</span><b><Num value={st.meanTemp} format={(n) => `${n.toFixed(1)} °C`} /><Trend dir={tTemp} good={0} /></b>
              <span title={FIGURE_HELP.oxygen}>oxygen</span><b><Num value={st.oxygen * 100} format={(n) => `${n.toFixed(1)}%`} /><Trend dir={tOx} good={0} /></b>
              <span title={FIGURE_HELP.ice}>ice</span><b><Num value={st.iceFraction * 100} format={(n) => `${n.toFixed(0)}%`} /><Trend dir={tIce} good={0} /></b>
              <span title={FIGURE_HELP.species}>species</span><b><Num value={st.livingSpecies} format={(n) => n.toFixed(0)} /><Trend dir={tSp} /></b>
              <span title={FIGURE_HELP.pop}>animals</span><b><Num value={st.population} format={bigNumber} /><Trend dir={tPop} /></b>
              {st.settlements > 0 && <><span title={FIGURE_HELP.towns}>settlements</span><b><Num value={st.settlements} format={(n) => n.toFixed(0)} /><Trend dir={tTowns} /></b></>}
              {(() => { document.documentElement.style.setProperty('--feed-drop', `${196 + (s.industry && s.industry.launchedAt >= 0 ? 104 : 0) + (st.woes && (st.woes.total > 0 || Math.abs(st.woes.warming) > 0.5) ? (st.woes.worst ? 104 : 86) : 0)}px`); return null; })()}
              {/* the climate tracker: how far the air has warmed from what this world is used to, and the bad years it brings */}
              {st.woes && (st.woes.total > 0 || Math.abs(st.woes.warming) > 0.5) && <>
                <span class={css.climateHead}>climate</span>
                <span>warming</span><b class={st.woes.warming > 2 ? css.hot : ''}>{st.woes.warming >= 0 ? '+' : '−'}{Math.abs(st.woes.warming).toFixed(1)} °C</b>
                <span>sea level</span><b>{st.woes.seaRise >= 0 ? '+' : '−'}{Math.abs(st.woes.seaRise).toFixed(0)} m</b>
                <span title={FIGURE_HELP.extremes}>bad years</span><b class={st.woes.recent >= 10 ? css.hot : ''}>{st.woes.recent} a century{st.woes.odds > 1.5 ? ` · ×${st.woes.odds.toFixed(0)}` : ''}</b>
                {st.woes.worst && <><span>worst</span><b class={css.worstWoe} title={st.woes.worst.title}>{st.woes.worst.title}</b></>}
              </>}
              {/* the orbit tracker, once this world has launched anything: crashes up there are counted here, not announced */}
              {s.industry && s.industry.launchedAt >= 0 && <>
                <span class={css.orbitHead}>orbit</span>
                <span>machines up</span><b>{bigNumber(s.industry.satellites)}</b>
                <span>crashes</span><b>{bigNumber(s.industry.collisions)}</b>
                <span>wreckage</span><b>{s.industry.debris < 0.35 ? 'light' : s.industry.debris < 0.7 ? 'crowded' : 'dangerous'}</b>
                <span>sky</span><b>{s.industry.skyClosedUntil > st.simYear ? `closed, ${Math.round(s.industry.skyClosedUntil - st.simYear)} yr` : 'open'}{s.industry.cascades > 0 ? ` · shut ${s.industry.cascades}×` : ''}</b>
              </>}
              <span class={css.faint}>{s.backend}</span><b class={css.faint}>{s.fps.toFixed(0)} fps<i class={css.trend} /></b>
              <span class={css.statsMore}>graphs ›</span>
            </div>
          )}
          </div>
          {s.panel === 'chronicle' && <Chronicle />}
          {s.panel === 'tree' && <Tree />}
          {s.panel === 'help' && <Help />}
          {s.panel === 'tools' && <Experiments />}
          {s.panel === 'settings' && <Settings />}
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
          {s.panel === 'goals' && (s.mode === 'play' ? <CampaignPanel /> : <Goals />)}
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
          {s.selectedSpecies < 0 && !s.creature && s.whyEvent < 0 && <TrialCard />}
          {/* The bar, in three groups spread across the bottom (owner, 2026-12-03: "spread apart so it's more obvious
              and easier to use"), as simulators tend to: the clock on the left, the things to do large in the middle,
              the things to read on the right. */}
          <div class={css.bar}>
            <div class={`${css.panel} ${css.dock} ${css.dockTime}`} data-tour="time" role="group" aria-label="Time">
              <span class={css.dockLabel}>time</span>
              {SPEEDS.map((sp, i) => (
                <button class={i === s.speedIndex ? css.active : ''} onClick={() => actions.setSpeed(i)} title={`${sp.label} (${i === 0 ? 'Space' : i})`} aria-label={i === 0 ? 'Pause' : `Speed: ${sp.label}`} aria-pressed={i === s.speedIndex}>
                  {i === 0 ? '❚❚' : sp.label}
                </button>
              ))}
              {st?.skipTo != null && <button class={css.active} onClick={() => actions.skipTo(-1)} title="Stop skipping ahead">stop skip</button>}
            </div>
            <div class={`${css.panel} ${css.dock} ${css.dockPlay}`} data-tour="play" role="group" aria-label="Play">
              {s.mode === 'experiment' && <button class={s.panel === 'tools' ? css.active : ''} onClick={() => togglePanel('tools')} title="Change something and see what follows (G)"><i aria-hidden="true">{"\u2697\uFE0E"}</i>Experiments</button>}
              {s.mode === 'play' && <button class={s.panel === 'goals' ? css.active : ''} onClick={() => togglePanel('goals')} title="The mission: chapters, stars and Insight (J)"><i aria-hidden="true">{"\u2691"}</i>Mission</button>}
              <button class={s.panel === 'ages' ? css.active : ''} onClick={() => togglePanel('ages')} title="Begin in any age, at once (E)"><i aria-hidden="true">{"\u231B\uFE0E"}</i>Ages</button>
              <GoToMenu />
              {s.mode === 'play' && <button class={s.panel === 'tools' ? css.active : ''} onClick={() => togglePanel('tools')} title="Change something and see what follows (G)"><i aria-hidden="true">{"\u2697\uFE0E"}</i>Experiments</button>}
              <button class={s.panel === 'ground' ? css.active : ''} onClick={() => togglePanel('ground')} title="On the ground: a citizen, an anchor, a museum, a battle, an animal's senses, walking (B)"><i aria-hidden="true">⛰</i>Ground</button>
            </div>
            <div class={`${css.panel} ${css.dock} ${css.dockRead}`} data-tour="read" role="group" aria-label="Read">
              <span class={css.dockLabel}>read</span>
              <button class={s.panel === 'chronicle' ? css.active : ''} onClick={() => togglePanel('chronicle')} title="Chronicle (C)">Chronicle</button>
              <button class={s.panel === 'graphs' ? css.active : ''} onClick={() => togglePanel('graphs')} title="Graphs of the world's figures">Graphs</button>
              <button class={s.panel === 'tree' ? css.active : ''} onClick={() => togglePanel('tree')} title="Tree of life (T)">Tree</button>
              {st && st.settlements > 0 && <button class={s.panel === 'peoples' ? css.active : ''} onClick={() => togglePanel('peoples')} title="Settlements and peoples">Peoples</button>}
              <MoreMenu />
            </div>
          </div>
        </div>
      )}
      {/* (outside the part that fades, so that great events still come in while the controls are put away) */}
      {!s.opening && !s.film && !s.walking && !s.postcard && <EventFeed />}
      {s.welcome && !s.opening && !s.film && <ModeChooser />}
      {s.tour >= 0 && !s.welcome && !s.opening && !s.film && <Tour zoom={zoom} />}
      {!s.opening && !s.film && <ToolCursor zoom={zoom} />}
      {!s.opening && !s.film && <CampaignCards />}
      {s.film && <FilmOverlay />}
      {!s.film && !s.opening && <GroundHud />}
      {!s.film && !s.opening && <VisitCard />}
      {s.notice && <div class={`${css.panel} ${css.notice}`}>{s.notice}</div>}
      {/* on a phone a panel is a sheet over the lower screen, and on a computer a panel may reach the middle of it: the
          narration is shown only in the room they leave (`narrationPlace`) */}
      {s.chronicleLine && !s.welcome && s.tour < 0 && !s.milestone && !s.film && !s.walking && !s.skyView && clear && <div class={css.narration} style={placed} key={s.chronicleLine}>{s.chronicleLine}</div>}
      {!s.opening && !s.welcome && s.tour < 0 && !s.chronicleLine && !s.milestone && last && s.panel !== 'chronicle' && clear && !hidden && (st?.simYear ?? 0) - last.simYear < 4e6 && (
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
