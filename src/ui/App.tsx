import { BEFORE_HISTORY, HISTORY_SPEED, SPEEDS } from '../shared/protocol';
import { ERAS } from '../sim/history/eras';
import { useEffect, useRef, useState } from 'preact/hooks';
import { actions, togglePanel, update, useStore, type Panel } from './store';
import type { ComponentChildren } from 'preact';
import { FigureCard, type Fig } from './figure';
import { Catastrophe } from './catastrophe';
import { Pointer } from './pointer';
import { Icon, type IconName } from './icons';
import { worldLook } from '../render/gfx/look';
import { GoalMarker, Goals } from './goals';
import { SkyMessage, System } from './system';
import { Microscope, Pulse } from './strange';
import { FilmOverlay, Memory } from './memory';
import { Ground, GroundHud } from './ground';
import { Ages } from './ages';
import { GoToMenu, MoreMenu } from './menus';
import { CHAPTERS } from '../game/campaign';
import { VisitCard } from './visit';
import { EventFeed, GAME_NAME, ModeChooser, ModeSwitch, TrialCard } from './modes';
import { bigNumber, eventYear, exactYear, formatYear } from './format';
import { LEFT_REACH, hueOf, epochOf, narrationPlace } from './layout';
import { Dial, StageSeal } from './emblem';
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
import { NewIdea, Notebook, useUnseenIdeas } from './notebook';
import { TermTip } from './glossary';
import { SkyCard } from './skycard';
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

/** One figure of the strip: a click opens its card (what it means), a second click closes it. */
function Figure({ k, title, children }: { k: Fig; title: string; children: ComponentChildren }) {
  const open = useStore().figure?.key === k;
  return (
    <span role="button" tabIndex={0} data-fig={k} class={open ? css.figOpen : ''} aria-expanded={open} title={`${title} (click: what it means)`}
      onClick={(e) => update({ figure: open ? null : { key: k, x: (e.currentTarget as HTMLElement).getBoundingClientRect().left } })}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); update({ figure: open ? null : { key: k, x: (e.currentTarget as HTMLElement).getBoundingClientRect().left } }); } }}>
      {children}
    </span>
  );
}

/** One thing on the rail: its mark over its name, lit while its panel is open. */
/** The latest value, changed at most once in `ms`: a line of text is left up long enough to be read. */
function useHeld<T>(value: T, ms: number): T {
  const [shown, setShown] = useState(value);
  const at = useRef(-ms);
  useEffect(() => {
    const id = window.setTimeout(() => { at.current = performance.now(); setShown(value); }, Math.max(0, at.current + ms - performance.now()));
    return () => window.clearTimeout(id);
  }, [value]);
  return shown;
}

function RailButton({ panel, icon, label, title, badge = 0 }: { panel: Panel; icon: IconName; label: string; title: string; badge?: number }) {
  const on = useStore().panel === panel;
  return <button data-rail={panel} class={on ? css.active : ''} aria-pressed={on} onClick={() => togglePanel(panel)} title={title}><Icon name={icon} />{label}{badge > 0 && <i class={css.railBadge} aria-label={`${badge} new`}>{badge}</i>}</button>;
}

/** The last stretch of one figure, as a line under its name: read from the samples kept for the graphs, so it is the
 *  world's own record and not an ornament. Nothing is drawn until there are a few samples. */
/** A caption that comes in a word at a time, as a narrator would say it (read whole by a screen reader). */
function Words({ text }: { text: string }) {
  const words = text.split(' ');
  return <span aria-label={text}>{words.map((w, i) => <span key={i} class={css.word} style={{ animationDelay: `${Math.min(i * 45, 1400)}ms` }} aria-hidden="true">{w}{i < words.length - 1 ? ' ' : ''}</span>)}</span>;
}

function Spark({ of }: { of: 'temp' | 'oxygen' | 'species' | 'pop' }) {
  const h = useStore().history;
  const pts = h.slice(-48).map((x) => x[of]);
  const W = 38, H = 9;
  // the room is kept from the start, so that the figures do not move along when the lines first appear
  if (pts.length < 6) return <svg class={css.spark} viewBox={`0 -1 ${W} ${H + 2}`} aria-hidden="true" />;
  let lo = Math.min(...pts), hi = Math.max(...pts);
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${((i / (pts.length - 1)) * W).toFixed(1)} ${(H - ((v - lo) / (hi - lo)) * H).toFixed(1)}`).join('');
  return <svg class={css.spark} viewBox={`0 -1 ${W} ${H + 2}`} aria-hidden="true"><path d={d} /></svg>;
}

export function App() {
  const s = useStore();
  const unseen = useUnseenIdeas();
  const st = s.stats;
  const locked = s.mode === 'play' && !!s.campaign?.locked;
  // the interface size asked for in Settings, as far as the screen has room for it: the layouts are chosen by the
  // screen's own width, and each needs so many pixels across (the bar in one row on a computer needs about 1080)
  const sw = typeof window !== 'undefined' ? window.innerWidth : 1600;
  const zoom = s.uiScale <= 1 ? s.uiScale : sw <= 720 ? 1 : Math.max(1, Math.min(s.uiScale, sw / (sw > 1240 ? 1080 : 760)));
  const tTemp = useTrend(st?.meanTemp, 0.002), tOx = useTrend(st?.oxygen), tIce = useTrend(st?.iceFraction, 0.02);
  const tSp = useTrend(st?.livingSpecies, 0.01), tPop = useTrend(st?.population, 0.01), tTowns = useTrend(st?.settlements, 0.01);
  // (the mission's task "Watch the warming" is a press on the Warming figure, which was on the page only once a
  // world had a bad year or half a degree of warming: a people that came to its last chapter without either had a
  // task that could not be done, and fast time locked behind it. The figure is shown while that task is the next.)
  const warmingAsked = s.mode === 'play' && !!s.campaign && CHAPTERS[s.campaign.chapter]?.id === 'stars' && !(s.campaign.tasksDone ?? []).includes('stars-warming');
  // (and while its own card is open: the press that does the task must not take the figure away under the finger)
  // the narration is set in the room left between whatever stands on the left and the open panel (`narrationPlace`);
  // on a phone, where each of those is a sheet across the bottom, it is shown only with none of them open
  const leftReach = s.whyEvent >= 0 ? LEFT_REACH.why : s.selectedSpecies >= 0 || s.creature || s.skyThing ? LEFT_REACH.card : s.other && s.panel === 'none' ? LEFT_REACH.futures : 0;
  const place = s.mobile ? null : narrationPlace(s.panel, leftReach, typeof window !== 'undefined' ? window.innerWidth : 1600);
  // (and on a phone only where the column at the top left, the mission's card with its fieldwork, ends well above
  // it: on a small phone, 360 by 640, that card reaches down to the speeds, and the narration was written across
  // its second and third tasks, neither to be read, decision 285. Measured on the page as it stands.)
  const column = typeof document !== 'undefined' && !s.uiHidden ? document.querySelector(`.${css.leftCol}`) : null;
  const below = typeof window === 'undefined' ? 999 : window.innerHeight - 180 - (column ? column.getBoundingClientRect().bottom : 0);
  const clear = !s.visit && (s.mobile ? s.panel === 'none' && leftReach === 0 && below >= 100 : !!place);
  const placed = place ? { left: `${place.centre.toFixed(0)}px`, width: `${place.width.toFixed(0)}px` } : undefined;
  const hidden = s.uiHidden || s.postcard || !!s.film || s.walking || s.skyView;
  // the interface takes its colour from this world's own sky
  useEffect(() => { if (s.seed) document.documentElement.style.setProperty('--hue', hueOf(worldLook(s.seed).skyColor).toFixed(0)); }, [s.seed]);
  // and its palette from where the world has got to: rock, mats, the first oxygen, wild life, then the ages of a people
  const epoch = epochOf(st);
  useEffect(() => { document.documentElement.dataset.epoch = epoch; }, [epoch]);
  const topRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = topRow.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); document.documentElement.style.setProperty('--top-bottom', `${Math.round(r.bottom / (zoom || 1))}px`); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [topRow.current, zoom]);
  const last = useHeld(s.chronicle.length ? s.events[s.chronicle[s.chronicle.length - 1]!] : undefined, 5000);
  return (
    <div class={css.root} style={zoom !== 1 ? { zoom, width: `${100 / zoom}vw`, height: `${100 / zoom}vh`, right: 'auto', bottom: 'auto' } : undefined}>
      {!s.opening && s.overlay === 'nations' && !s.film && <NationLabels />}
      {!s.opening && s.overlay === 'none' && s.showCountries && s.nations.length > 1 && !s.walking && !s.film && <NationLabels faint />}
      {!s.opening && s.skyMessage && !hidden && <SkyMessage />}
      {!s.opening && (
        <div class={`${css.fade} ${hidden || s.welcome ? css.hidden : ''}`}>
          <header class={css.strip}>
            <div class={css.title}>{GAME_NAME}</div>
            {st && <StageSeal epoch={epoch} />}
            <div class={css.when2} data-tour="top">
              <div class={css.year}>{st ? (st.history || (s.speedIndex || s.lastSpeedIndex) <= HISTORY_SPEED ? exactYear : formatYear)(st.simYear) : ''}<Pulse /></div>
              <div class={css.sub}>{st ? [st.history && st.settlements > 0 ? ERAS[Math.max(0, Math.min(ERAS.length - 1, st.topEra ?? 0))]!.name : st.settlements > 0 ? 'first fires' : STAGE[st.stage] ?? '', ERA[st.era] ?? ''].filter(Boolean).join(' · ') : ''}</div>
            </div>
            <ModeSwitch /><HelpButton />
            {st && (
              <div class={css.stats} data-tour="stats" role="group" aria-label="The world's figures: click one to see what it means">
                <Figure k="temp" title={FIGURE_HELP.temp}><i class={css.figHead}>Temperature<Spark of="temp" /></i><b><Dial value={st.meanTemp} lo={-30} hi={50} /><Num value={st.meanTemp} format={(n) => `${n.toFixed(1)} °C`} /><Trend dir={tTemp} good={0} /></b></Figure>
                <Figure k="oxygen" title={FIGURE_HELP.oxygen}><i class={css.figHead}>Oxygen<Spark of="oxygen" /></i><b><Dial value={st.oxygen * 100} lo={0} hi={35} /><Num value={st.oxygen * 100} format={(n) => `${n.toFixed(1)}%`} /><Trend dir={tOx} good={0} /></b></Figure>
                <Figure k="ice" title={FIGURE_HELP.ice}>Ice<b><Dial value={st.iceFraction * 100} lo={0} hi={100} /><Num value={st.iceFraction * 100} format={(n) => `${n.toFixed(0)}%`} /><Trend dir={tIce} good={0} /></b></Figure>
                <Figure k="species" title={FIGURE_HELP.species}><i class={css.figHead}>Species<Spark of="species" /></i><b><Num value={st.livingSpecies} format={(n) => n.toFixed(0)} /><Trend dir={tSp} /></b></Figure>
                <Figure k="pop" title={FIGURE_HELP.pop}><i class={css.figHead}>Animals<Spark of="pop" /></i><b><Num value={st.population} format={bigNumber} /><Trend dir={tPop} /></b></Figure>
                {st.settlements > 0 && <Figure k="towns" title={FIGURE_HELP.towns}>Settlements<b><Num value={st.settlements} format={(n) => n.toFixed(0)} /><Trend dir={tTowns} /></b></Figure>}
                {/* the climate and orbit trackers: their headline here, the rest in the graphs */}
                {st.woes && (st.woes.total > 0 || Math.abs(st.woes.warming) > 0.5 || warmingAsked || s.figure?.key === 'warming') && <Figure k="warming" title={FIGURE_HELP.extremes}>Warming<b class={st.woes.warming > 2 ? css.hot : ''}>{st.woes.warming >= 0 ? '+' : '−'}{Math.abs(st.woes.warming).toFixed(1)} °C</b></Figure>}
                {s.industry && s.industry.launchedAt >= 0 && <Figure k="orbit" title="Machines in orbit">In orbit<b>{bigNumber(s.industry.satellites)}</b></Figure>}
              </div>
            )}
          </header>
          <div class={css.leftCol} ref={topRow}>
            {s.mode === 'experiment' && <GoalMarker />}
            {s.mode === 'play' && <CampaignHud />}
            {/* (the card of two futures stands in this column, under the goal or the mission: it used to be set at
                a fixed place of its own, 16 and 120, which is on the goal's card and the card of the present age,
                decision 291) */}
            {s.other && s.panel === 'none' && <Futures />}
            {/* (not over the tour's first words: its second step is the one that points here) */}
            {s.panel === 'none' && !s.mobile && !s.welcome && s.tour !== 0 && s.whyEvent < 0 && !s.skyThing && <NowCard />}
          </div>
          {s.panel === 'chronicle' && <Chronicle />}
          {s.panel === 'notebook' && <Notebook />}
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
          {s.skyThing && !s.creature && s.selectedSpecies < 0 && s.whyEvent < 0 && <SkyCard />}
          {s.selectedSpecies < 0 && !s.creature && !s.skyThing && s.whyEvent < 0 && <TrialCard />}
          <nav class={css.rail} aria-label="Panels">
            <div class={css.railGroup} data-tour="play">
              {s.mode === 'play' && <RailButton panel="goals" icon="mission" label="Mission" title="The mission: chapters, stars and Insight (J)" />}
              {(s.mode === 'experiment' || s.mode === 'play') && <RailButton panel="tools" icon="experiments" label="Lab" title="Experiments: change something, and see what it does (G)" />}
              <RailButton panel="ages" icon="ages" label="Ages" title="Skip to any age of this world, at once (E)" />
              <GoToMenu />
              <RailButton panel="ground" icon="ground" label="Ground" title="On the ground: walk, follow a life, see through an animal's eyes, visit a museum (B)" />
            </div>
            <div class={css.railGroup} data-tour="read">
              <RailButton panel="notebook" icon="notebook" label="Notebook" title="Field notebook: everything you have learned here, and a test of it (L)" badge={unseen} />
              <RailButton panel="chronicle" icon="chronicle" label="Chronicle" title="Everything that has happened, and why (C)" />
              <RailButton panel="graphs" icon="graphs" label="Graphs" title="The world's figures over time" />
              <RailButton panel="tree" icon="tree" label="Tree" title="Tree of life (T)" />
              {st && st.settlements > 0 && <RailButton panel="peoples" icon="peoples" label="Peoples" title="Settlements and peoples" />}
              <MoreMenu />
            </div>
          </nav>
          <footer class={css.clock}>
            <div class={css.speeds} data-tour="time" role="group" aria-label="Time">
              {SPEEDS.map((sp, i) => (
                <button key={sp.label} class={`${i === s.speedIndex ? css.active : ''} ${locked && i > HISTORY_SPEED ? css.speedLocked : ''}`} onClick={() => actions.setSpeed(i)} title={locked && i > HISTORY_SPEED ? 'Locked: finish this chapter\'s fieldwork first (mission card, top left)' : `${sp.label}: ${sp.rate} (${i === 0 ? 'Space' : i})`} aria-label={i === 0 ? 'Pause' : `Speed: ${sp.label}, ${sp.rate}`} aria-pressed={i === s.speedIndex}>
                  {locked && i > HISTORY_SPEED && <svg class={css.lockMark} viewBox="0 0 10 12" width="9" height="11" aria-label="locked"><path d="M2.5 5V3.5a2.5 2.5 0 0 1 5 0V5M1.5 5h7v6h-7z" fill="none" stroke="currentColor" stroke-width="1.4" /></svg>}
                  {i === 0 ? <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M2 1h3v10H2zM7 1h3v10H7z" /></svg> : sp.label.replace(/^(\d+)x$/, '$1×')}
                </button>
              ))}
              {st?.skipTo != null && <button class={css.active} onClick={() => actions.skipTo(-1)} title="Stop skipping ahead">stop skip</button>}
            </div>
            <TimelineStrip />
          </footer>
        </div>
      )}
      {/* (outside the part that fades, so that great events still come in while the controls are put away) */}
      {!s.opening && !s.film && !s.walking && !s.postcard && <EventFeed />}
      {s.welcome && !s.opening && !s.film && <ModeChooser />}
      {s.tour >= 0 && !s.welcome && !s.opening && !s.film && <Tour zoom={zoom} />}
      <TermTip />
      {!s.opening && !s.film && !s.walking && !s.welcome && <><NewIdea /><FigureCard /><Pointer /></>}
      <Catastrophe />
      {!s.opening && !s.film && <ToolCursor zoom={zoom} />}
      {!s.opening && !s.film && <CampaignCards />}
      {s.film && <FilmOverlay />}
      {!s.film && !s.opening && <GroundHud />}
      {!s.film && !s.opening && <VisitCard />}
      {s.notice && <div class={`${css.panel} ${css.notice}`}>{s.notice}</div>}
      {/* on a phone a panel is a sheet over the lower screen, and on a computer a panel may reach the middle of it: the
          narration is shown only in the room they leave (`narrationPlace`) */}
      {s.chronicleLine && !s.catastrophe && !s.welcome && s.tour < 0 && !s.milestone && !s.film && !s.walking && !s.skyView && clear && <div class={css.narration} style={placed} key={s.chronicleLine}><Words text={s.chronicleLine} /></div>}
      {!s.opening && !s.catastrophe && !s.welcome && s.tour < 0 && !s.chronicleLine && !s.milestone && last && !s.feed.some((f) => f.eventId === last.id) && s.panel !== 'chronicle' && clear && !hidden && (st?.simYear ?? 0) - last.simYear < 4e6 && (
        <div class={css.narration} style={placed} key={last.id}><small>{eventYear(last.simYear, st?.historyBegan)}</small><Words text={last.description} /></div>
      )}
      {/* What is said on the screen, said also to a screen reader: one place that is always there and whose words
          change (the lines above are made anew each time, and a reader does not announce what merely appears). It
          holds whichever is showing of a milestone, a notice, or the narration, and is not drawn. */}
      <div class={css.heard} role="status" aria-live="polite">{s.milestone ? `${s.milestone.title}. ${s.milestone.description}` : s.notice ? s.notice : s.film || s.walking ? '' : s.chronicleLine || (!s.opening && last && (st?.simYear ?? 0) - last.simYear < 4e6 ? last.description : '')}</div>
      {s.opening && s.skipVisible && <button class={css.skip} onClick={() => actions.skipOpening()}>Skip</button>}
    </div>
  );
}
