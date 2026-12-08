import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import '@fontsource-variable/atkinson-hyperlegible-next/wght-italic.css';
import '@fontsource-variable/jost/wght.css';
import { h, render } from 'preact';
import { GenesisScene, PRESETS, type Preset } from './render/scene';
import { encodeGif } from './util/gif';
import { PdfDoc, wrapText } from './util/pdf';
import { Opening } from './render/opening';
import { buildGrid } from './sim/world';
import { randomSeedCode } from './sim/rng';
import type { SimEvent } from './sim/events';
import { HISTORY_SPEED, SPEEDS, type FromWorker, type SettlementInfo, type ToWorker } from './shared/protocol';
import { App } from './ui/App';
import { closeAll, TOOL_GROUPS } from './ui/panels';
import { describeIndividual } from './render/creatures';
import { placeName } from './sim/names';
import { RNG } from './sim/rng';
import { nearestCell } from './sim/world';
import { GENE_COUNT, G } from './sim/genetics';
import { eventYear, formatYear, bigNumber } from './ui/format';
import { Vector3 } from 'three/webgpu';
import { EYE_HEIGHT, MIN_DIST } from './render/camera';
import { del, get, set } from 'idb-keyval';
import { Music } from './audio/music';
import { believedSpot, describeMap, inventedLands, knownAt } from './sim/history/worldmap';
import { feastOf, festivalOn } from './sim/history/festival';
import { GOOD_COLOUR } from './sim/history/trade';
import { IDEA_COLOUR, IDEA_LABEL, type Idea } from './sim/history/ideology';
import { ERAS, FAR_ERA } from './sim/history/eras';
import { skipStopText } from './sim/skip';
import { newFires } from './game/fires';
import { shareLink } from './game/share';
import { BOOK_REPEATS, bookChapters, bookNations, hueColour } from './game/book';
import type { SlotInfo, UIState } from './ui/store';
import { GOALS, emptyRecord, evaluateGoals, type GoalRecord } from './game/goals';
import { FIELDWORK, TASK_REWARD, tasksLeft, type Seen, type World } from './game/fieldwork';
import { begunAgain, CHAPTERS, CRISES, DISCOVERIES, EARN, INSTRUMENTS, QUESTIONS, REQUESTS, STUCK_HELP, chapterProgress, crisisFrom, insightFromEvents, newCampaign, nextQuestion, nudgePrice, paperPrice, rankOf, scoreOf, starsFor, topUpRequests, upgradeCampaign, type CampaignRecord, type Looking, NUDGE_COST } from './game/campaign';
import { NATURAL, SCIENCE } from './ui/learn';
import { planFilm, shotAt, type Shot } from './game/film';
import { vision } from './sim/senses';
import { READY_SEED, loadReadyAge, readyWorld } from './game/readyworlds';
import { loadModel } from './render/gfx/models';
import { plantFromModel, type Form } from './render/gfx/plantmesh';
import { rewindPoints } from './game/limits';
import { actions, fadeNotice, newest, readingOf, state, togglePanel, uiHooks, update, type CampaignView, type FeedItem, type Mode } from './ui/store';
import { toolInfo } from './ui/modes';
import { signPath, wearAt } from './ui/glyphs';

const bootBar = document.getElementById('boot-bar') as HTMLElement;
const bootEl = document.getElementById('boot') as HTMLElement;
const bootMsg = document.getElementById('boot-msg') as HTMLElement;
const progress = (p: number) => { bootBar.style.width = `${Math.round(p * 100)}%`; };

function fatal(message: string): void {
  bootEl.classList.remove('gone');
  bootEl.style.pointerEvents = 'auto';
  (bootEl.querySelector('.line') as HTMLElement).style.display = 'none';
  bootMsg.textContent = message;
}

const store = {
  get(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, value: string): void { try { localStorage.setItem(key, value); } catch { /* storage may be blocked */ } },
};

/** Experiments whose effect is over within decades, and what to watch for (see the placing of a tool). */
const BRIEF_TOOLS: Record<string, string> = {
  veil: 'the veil lasts forty years, so watch the mean temperature fall and come back',
  comet: 'the comet passes within a year or two, so look for its tail in the sky',
};

async function boot(): Promise<void> {
  const params = new URLSearchParams(location.search);
  // (an age asked for with no seed is an age of the ready-made world: `&age=sails` alone used to start a new random
  // world from nothing and ignore the age)
  const seed = params.get('seed') || (params.get('age') ? READY_SEED : randomSeedCode((Math.random() * 2 ** 32) >>> 0));
  if (!params.get('seed')) {
    params.set('seed', seed);
    history.replaceState(null, '', `${location.pathname}?${params.toString()}`);
  }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 720;
  // (a first visit is welcomed; opening a ready-made age from the address, the visitor knows what they came for)
  update({ seed, mobile, hintStep: store.get('genesis:hints') === '1' ? 99 : 0, welcome: true, mode: (['play', 'experiment', 'watch'].includes(store.get('genesis:mode') ?? '') ? store.get('genesis:mode') : '') as Mode });
  progress(0.1);

  const canvas = document.getElementById('view') as HTMLCanvasElement;
  let scene: GenesisScene;
  try {
    scene = new GenesisScene(canvas, params.has('webgl'));
    // the asset pass: `&noassets` draws everything from generated shapes; `&plantmodel=form:file` tries one file as one form
    if (params.has('noassets')) scene.useAssets = false;
    for (const pair of params.getAll('plantmodel')) { const [form, file] = pair.split(':'); if (form && file) scene.plantModelOverride[form] = pair.slice(form.length + 1); }
    await scene.init();
  } catch (err) {
    console.error(err);
    fatal('Exo Planet Simulator needs WebGPU or WebGL2 to draw its planet. Please open it in a recent version of Chrome, Edge, Firefox or Safari.');
    return;
  }
  // A phone's screen is small and dense: at a pixel ratio of 1 the planet is drawn at a third of the screen's own
  // sharpness and looks blurred beside the text (GPU review, phone shapes). A small screen has few pixels to fill, so
  // it can afford more per pixel: the ratio is raised until the picture is about 0.7 million pixels, never past 2 or
  // past what the screen has. A tablet is already over that and is left alone. Slow frames still step it back down.
  function sharpEnough(ratio: number): number {
    if (!mobile) return ratio;
    return Math.max(ratio, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(700_000 / Math.max(1, innerWidth * innerHeight))));
  }
  // the quality preset decides texture and buffer sizes when the planet is built
  {
    const saved = store.get('genesis:quality') as Preset | null;
    const preset: Preset = saved && PRESETS[saved] ? saved : mobile ? 'low' : 'high';
    scene.presetForBuild(preset);
    scene.setPixelRatio(sharpEnough(PRESETS[preset].ratio));
  }
  if (params.get('dsize')) scene.dataSize = Number(params.get('dsize'));
  if (params.get('esize')) scene.erosionSize = Number(params.get('esize'));
  if (params.get('eiter')) scene.erosionIterations = Number(params.get('eiter'));
  update({ backend: scene.backend });
  progress(0.3);

  const grid = buildGrid();
  progress(0.45);
  let worker: Worker;
  const send = (m: ToWorker) => worker.postMessage(m);
  const music = new Music();
  if (params.has('noassets')) music.useLoops = false;
  let hushUntil = 0;
  let lastRecovery = -Infinity;
  const autoKey = `genesis:auto:${seed}`;
  // a save to load as soon as the world is ready: a named slot (?slot=n) or this seed's autosave
  let pendingLoad: unknown = null;
  /**
   * A ready-made age is being opened: the speed time is to go at there, or -1. A year a second in history (at the
   * pace of history an age is over in a minute or two, and the visitor who chose the Age Beyond found the age after
   * it), the slowest of the fast speeds before it. It is set before the world is loaded: a world loaded at the
   * speed the page starts with lived two thousand years before any later change of speed reached it.
   */
  let arriving = -1;
  /** The same speed, kept for the end of the opening, which sets the speed the page starts at. */
  let arrivedAt = -1;
  /** On arriving in a ready-made age with towns, fly to its greatest city once they are known. */
  let showCityOnArrival = false;
  /** The name of a language the panel was asked to open before the list of languages had arrived. */
  let pendingTongue = '';
  /** A festival asked for from a panel: whose, which, and until when (page clock) its lights are shown whatever the day. */
  let shownFeast: { nation: number; festival: number; until: number } | null = null;
  /** Until when (page clock) a people's music asked for from a panel keeps playing whatever is in view. */
  let listening = 0;
  try {
    const slot = params.get('slot');
    const saved = params.has('fresh') ? null : slot ? await get(`genesis:slot:${slot}`) : await get(autoKey);
    if (saved && (saved as { seed?: string }).seed === seed) pendingLoad = saved;
    // an age of the ready-made world asked for in the address (`&age=engines`): it is loaded in place of any save
    const wanted = params.get('age')?.replace('camps', 'fields'); // (what the first age was called in older links)
    const made = await readyWorld(READY_SEED);
    update({ ready: made });
    const age = wanted && seed === READY_SEED ? made?.ages.find((a) => a.key === wanted) : undefined;
    if (age) { try { pendingLoad = await loadReadyAge(seed, age); } catch { update({ notice: `The ${age.name} could not be fetched: this is a new world from the beginning. Ages (E) can try again.` }); fadeNotice(9000); } } if (age && pendingLoad) { arriving = arrivedAt = age.towns > 0 ? HISTORY_SPEED - 1 : HISTORY_SPEED + 1; showCityOnArrival = age.towns > 0; }
    update({ slots: ((await get('genesis:slots')) as SlotInfo[] | undefined) ?? [] });
  } catch { /* storage unavailable: play without saves */ }
  // the other future: a second simulation started from a fork of this one, running alongside
  let altWorker: Worker | null = null;
  let opening: Opening | null = null;
  let started = false;

  /** In Game mode, the fast speeds wait for the chapter's fieldwork (src/game/fieldwork.ts); set by the campaign below. */
  let fastLocked = (): boolean => false;
  /** The kinds of event the chronicle has an entry of: what a task "find a war in the chronicle" can be done with. */
  const toldKinds = new Set<string>();
  /** `chosen` false: the page setting its own speed (at its start), which lifts no hold on a world in history. */
  const setSpeed = (index: number, chosen = true) => {
    let i = Math.max(0, Math.min(SPEEDS.length - 1, index));
    if (i > HISTORY_SPEED && fastLocked()) {
      i = HISTORY_SPEED;
      const text = 'Fast time opens when this chapter\'s fieldwork is done: see the mission card at the top left.';
      update({ notice: text }); window.setTimeout(() => { if (state.notice === text) update({ notice: '' }); }, 5000);
    }
    if (i > 0) state.lastSpeedIndex = i;
    update({ speedIndex: i });
    const told: ToWorker = chosen ? { type: 'speed', index: i } : { type: 'speed', index: i, keep: true };
    send(told);
    altWorker?.postMessage(told);
  };
  actions.setSpeed = (i) => setSpeed(i);
  // a ship from another world waits three quarters of a minute for an answer, while time goes at a year a second
  // (Ships come every century or so of a people's time in space, and at the pace of history that is one every few
  // seconds: each asked its question, stopped time and covered the lower half of a phone, fifteen times in thirteen
  // minutes of the mission's last chapters. Now the player is asked at most once in three minutes, counted from
  // the last answer; the ships between are seen over their towns and told in the chronicle, and the people keep
  // still, as when a question is let pass. And nobody is asked who is only watching: in Watch mode each ship slowed
  // time to a year a second for three quarters of a minute with no one there to answer.)
  let visitTimer = 0, visitAnsweredAt = -1e9;
  const VISIT_REST = 180000;
  // (And one breath for all of them. A crisis, a field question, an offer of help and a ship each kept their own
  // time, so they came in clumps: a question half a minute after a crisis, a ship on top. In the chapter of the
  // first city a phone's player was stopped thirteen times in twelve minutes. No card of these four kinds comes
  // within a minute and a half of the last one's answer, whatever its kind.)
  let lastCardAt = -1e9;
  const CARD_REST = 90000;
  const rested = (): boolean => performance.now() - lastCardAt > CARD_REST;
  const askVisit = (title: string, kind: string, cell: number): void => {
    if (state.film || state.postcard || state.speedIndex === 0) return;
    if (state.mode === 'watch' || (!state.visit && (performance.now() - visitAnsweredAt < VISIT_REST || !rested()))) return;
    update({ visit: { title, kind, cell, back: state.visit?.back ?? state.speedIndex } });
    // (the page's doing and not the player's: it must not be taken for a choice of speed. Decision 297.)
    if (state.speedIndex > 1) setSpeed(1, false);
    window.clearTimeout(visitTimer);
    visitTimer = window.setTimeout(() => actions.answerVisit(''), 45000);
  };
  actions.answerVisit = (how) => {
    const v = state.visit;
    if (!v) return;
    window.clearTimeout(visitTimer);
    visitAnsweredAt = lastCardAt = performance.now();
    update({ visit: null });
    if (how) send({ type: 'answerVisit', how });
    // (unless the player has chosen another speed, or a pause, since)
    if (state.speedIndex === 1 && v.back > 1) window.setTimeout(() => { if (state.speedIndex === 1 && !state.visit) setSpeed(v.back, false); }, how ? 9000 : 0);
  };
  actions.togglePause = () => setSpeed(state.speedIndex === 0 ? state.lastSpeedIndex : 0);
  actions.skipOpening = () => opening?.skip();
  actions.flyToCell = (cell, dist) => {
    if (cell < 0) return;
    scene.cam.flyTo(grid.lon[cell]!, grid.lat[cell]!, dist ?? Math.min(scene.cam.dist, 1.2));
    scene.cam.idle = 0;
    if (inPress) flewNow = true;
  };
  // On a phone a panel is a sheet over the lower part of the screen, and a flight ends with its place in the middle
  // of the picture: under the sheet. "fly there" on a town in Peoples sent the view to a town nobody could see (the
  // check `flightspage.cjs`, 2026-12-07). The menu "Go to" has always put the panel away for this reason; so now
  // does a press inside a sheet that sends the view somewhere and opens nothing else. A press that opens another
  // card ("about the species", "its story") changes what is shown, and that is left as it is. Decision 300.
  // (`inPress` holds while a press inside a sheet is being answered, so that a flight the page makes by itself in the
  // moment after it, the director's for one, is not taken for the press's)
  let flewNow = false, inPress = false;
  const shownNow = (): string => `${state.panel}|${state.selectedSpecies}|${state.creature?.key ?? ''}|${state.whyEvent}|${state.skyThing}`;
  document.addEventListener('click', (e) => {
    if (window.innerWidth > 720) return;
    const t = e.target instanceof Element ? e.target : null;
    if (!t || !t.closest('[class*="_side_"], [class*="_sideLeft_"], [class*="_card_"], [class*="_short_"]')) return;
    const before = shownNow();
    flewNow = false; inPress = true;
    window.setTimeout(() => {
      inPress = false;
      if (!flewNow || shownNow() !== before) return;
      actions.followCreature(false);
      update({ panel: 'none', selectedSpecies: -1, whyEvent: -1, creature: null, skyThing: '' });
    }, 0);
  }, true);
  window.addEventListener('click', () => { inPress = false; });
  // "Go to: a herd of animals" and a species' "go down to them" end on an animal. The flight goes to the middle of
  // the region where most of the kind live, and the animals of a region are spread over it: on a phone's narrow
  // view the nearest stood two or three hundred points from the middle, under the cards at its edges, and the
  // mission's task "click any animal on the planet" found none to click (the play check, 2026-12-05). Once the view
  // has come down and the animals of the place are drawn, it moves on to the nearest of the kind, or of any kind if
  // none of it is near. Not if the view has been taken elsewhere meanwhile.
  let herdAim = 0;
  actions.goToHerd = (species, cell) => {
    if (cell < 0) return;
    actions.flyToCell(cell, 0.03);
    const mine = ++herdAim, there = new Vector3();
    let lon0 = 0, lat0 = 0, tries = 0, hops = 0;
    const mark = (): void => { [lon0, lat0] = scene.cam.aim; there.set(Math.cos(lat0) * Math.cos(lon0), Math.sin(lat0), Math.cos(lat0) * Math.sin(lon0)); };
    mark();
    const look = (): void => {
      const [lon, lat, dist] = scene.cam.aim;
      // (taken elsewhere: by more than the slow turn an idle view makes by itself)
      if (mine !== herdAim || Math.abs(lon - lon0) > 2e-3 || Math.abs(lat - lat0) > 2e-3 || dist > 0.05) return;
      const f = scene.cam.focusDir(new Vector3());
      const animals = scene.creatures?.individuals ?? [];
      if (scene.cam.dist < 0.045 && f.dot(there) > 1 - 2.5e-7 && animals.length > 0) {
        let best: Vector3 | null = null, bd = -2, own = false;
        for (const a of animals) {
          const mineKind = a.species === species;
          if (own && !mineKind) continue;
          const d = a.pos.dot(f) / (a.pos.length() || 1);
          if ((mineKind && !own) || d > bd) { bd = d; best = a.pos; own = mineKind; }
        }
        // (one is within forty points of the middle of a phone's screen: there. Else on to the nearest, and again if
        // the animals drawn have changed on the way, as they do when the view crosses into another region.)
        if (!best || bd > 1 - 8e-7 || ++hops > 4) return;
        const len = best.length() || 1;
        scene.cam.flyTo(Math.atan2(best.z, best.x), Math.asin(Math.max(-1, Math.min(1, best.y / len))), 0.03);
        scene.cam.idle = 0;
        mark();
      }
      if (++tries < 90) window.setTimeout(look, 400);
    };
    window.setTimeout(look, 800);
  };
  actions.goTo = (what) => {
    const cells = scene.vegetationCells();
    update({ panel: 'none' });
    if (what === 'space') { const f = scene.cam.focusDir(new Vector3()); scene.cam.flyTo(Math.atan2(f.z, f.x), Math.asin(Math.max(-1, Math.min(1, f.y))), 2.6); return; }
    if (what === 'city') {
      const st = [...state.settlements].filter((t) => t.ruined < 0).sort((a, b) => b.pop - a.pop)[0];
      if (st) { actions.flyToCell(st.cell, st.tech > 1 ? 0.05 : 0.02); update({ notice: `${st.name}, the ${st.tech >= 0.6 ? 'greatest city' : 'largest settlement'} on this world.` }); fadeNotice(5000); }
      return;
    }
    if (what === 'herd') {
      const sp = [...state.species.values()].filter((x) => x.extinctYear < 0 && x.land > 0.5).sort((a, b) => b.pop - a.pop)[0] ?? [...state.species.values()].filter((x) => x.extinctYear < 0).sort((a, b) => b.pop - a.pop)[0];
      // (on a phone the species' card is a sheet over the lower half of the screen, which is where the ground under
      // the view is drawn: "a herd of animals" showed a card and no animals. There the card stays shut and the
      // kind is named in the line of notice; a tap on an animal brings its own card.)
      if (sp) {
        const sheet = window.innerWidth <= 720;
        actions.goToHerd(sp.id, sp.homeCell);
        update({ selectedSpecies: sheet ? -1 : sp.id, whyEvent: -1, ...(sheet ? { notice: sp.name } : {}) });
        if (sheet) fadeNotice(5000);
      }
      return;
    }
    if (what === 'event') {
      for (let i = state.chronicle.length - 1; i >= 0; i--) { const ev = state.events[state.chronicle[i]!]; if (ev && ev.cellId >= 0) { actions.flyToCell(ev.cellId, 0.25); update({ whyEvent: ev.id }); return; } }
      return;
    }
    // somewhere wild: the greenest land that no town stands near
    if (!cells) return;
    const towns = state.settlements.filter((t) => t.ruined < 0).map((t) => t.cell);
    let best = -1, bv = -1;
    for (let i = Math.floor(Math.random() * 7); i < grid.count; i += 7) {
      if (cells.elevation[i]! < cells.seaLevel + 0.1) continue;
      if (towns.some((t) => Math.abs(grid.lon[t]! - grid.lon[i]!) + Math.abs(grid.lat[t]! - grid.lat[i]!) < 0.1)) continue;
      const v = cells.vegetation[i]! + Math.random() * 0.3;
      if (v > bv) { bv = v; best = i; }
    }
    if (best >= 0) actions.flyToCell(best, 0.02);
  };
  uiHooks.panelOpened = () => { if (state.uiSounds) music.ui('open'); };
  /** The speed the page was to start at, while it waits for the visitor to choose how to play (-1 when it does not). */
  let heldAt = -1;
  const letGo = () => { if (heldAt > 0 && state.speedIndex === 0) setSpeed(heldAt); heldAt = -1; };
  actions.dismissWelcome = () => { store.set('genesis:welcomed', '1'); update({ welcome: false }); letGo(); };
  // the three ways to play (asked at every start; changed from the button at the top left)
  /** The great steps into space (and beyond), each slowed to be watched. */
  const FAR_STEP = new Set(['space-elevator', 'orbital-ring', 'made-moon', 'star-fleet', 'war-moon', 'war-moon-lit', 'world-broken', 'star-gate', 'world-arrives']);
  /** Whether a way to play has been chosen yet on this visit. */
  let chosen = false;
  actions.setMode = (m) => {
    if (m) store.set('genesis:mode', m);
    const was = state.mode;
    store.set('genesis:welcomed', '1');
    update({ mode: m, welcome: false, handsOff: m === 'watch', tool: '', director: m === 'watch' });
    letGo();
    // (at the pace of history an empty planet waits hours for its first life; and a world in history is not sent on
    // at "1000x" for being watched hands-off: from the History speed that was a choice to skip ahead made by the
    // page, and the history was gone in seconds)
    const pace = state.stats?.history ? HISTORY_SPEED : HISTORY_SPEED + 1;
    if (m === 'watch') { update({ hintStep: 99, panel: state.panel === 'tools' ? 'none' : state.panel }); if (state.stats?.history) { if (state.speedIndex === 0) setSpeed(HISTORY_SPEED); } else if (state.speedIndex < 4) setSpeed(5); }
    else if (m === 'experiment') { update({ panel: 'tools' }); if (state.speedIndex === 0) setSpeed(pace); }
    else if (m === 'play') { if (state.panel === 'tools') update({ panel: 'none' }); if (state.speedIndex === 0) setSpeed(pace); }
    if (was && was !== m) toastNote(`${m === 'play' ? 'Game' : m === 'experiment' ? 'Experiment' : 'Hands-off'} mode`);
    // the guided tour, once, on a first visit (docs/STYLE_GUIDE.md §8): it can be skipped, and Help offers it again
    // (on the first choice of this visit, not only on a first-ever one: the mode is remembered from the last visit, so
    // `was` is already set for anyone who has played before. The mark is versioned, so that a tour rewritten for a new
    // screen is shown once to those who saw the old one.)
    if (!chosen && store.get('genesis:toured') !== TOUR_VERSION && !params.has('skip') && !params.has('notour')) window.setTimeout(() => actions.startTour(), 600);
    chosen = true;
  };
  /** Raised when the tour is rewritten for a changed screen, so that it is offered once more. */
  const TOUR_VERSION = '2';
  /** The speed time ran at before the tour paused it (-1 when the tour is not holding it). */
  let tourHeld = -1;
  actions.startTour = () => {
    if (state.tour < 0 && state.speedIndex > 0) { tourHeld = state.speedIndex; setSpeed(0); }
    update({ tour: 0, panel: 'none', tool: '', hintStep: 99, whyEvent: -1, selectedSpecies: -1, skyThing: '', creature: null, uiHidden: false });
  };
  actions.endTour = () => {
    store.set('genesis:toured', TOUR_VERSION);
    update({ tour: -1 });
    if (tourHeld > 0 && state.speedIndex === 0) setSpeed(tourHeld);
    tourHeld = -1;
    if (state.mode === 'experiment') update({ panel: 'tools' });
  };
  actions.selectSpecies = (id) => {
    const sp = state.species.get(id);
    update({ selectedSpecies: id, whyEvent: -1 });
    if (sp && sp.extinctYear < 0) actions.flyToCell(sp.homeCell, Math.min(scene.cam.dist, 1.4));
  };
  // (kept from one visit to the next, like the other switches of the settings: it used to come back on with
  // every opening of the page, decision 286)
  actions.setSlowOnEvents = (on) => {
    update({ slowOnEvents: on });
    send({ type: 'settings', slowOnEvents: on });
    store.set('genesis:slow', on ? '1' : '0');
  };
  // (only the page's own state here: the simulation's worker is not made yet, and is told as it starts, in
  // `startWorker`. Telling it from here threw, and a page whose visitor had turned the switch off never started:
  // found by keeppage.cjs two hours on, decision 289.)
  if (store.get('genesis:slow') === '0') update({ slowOnEvents: false });
  // optional goals: judged about once a second from what the page already knows; nothing in the simulation depends on them
  const goalRecord: GoalRecord = (() => {
    try { return { ...emptyRecord(), ...(JSON.parse(store.get('genesis:goals') ?? '{}') as Partial<GoalRecord>) }; } catch { return emptyRecord(); }
  })();
  const saveGoals = () => store.set('genesis:goals', JSON.stringify(goalRecord));
  const judgeGoals = () => {
    if (!state.stats || state.opening) return;
    const nations = state.realms.length ? state.realms.filter((r) => r.ended < 0).length : state.nations.length;
    const before = JSON.stringify(goalRecord.memo);
    const { states, fresh } = evaluateGoals({ stats: state.stats, species: state.species, settlements: state.settlements, events: state.events, nations }, goalRecord, seed);
    update({ goals: states, goalsDone: { ...goalRecord.done }, goalTracked: goalRecord.tracked });
    if (fresh.length || before !== JSON.stringify(goalRecord.memo)) saveGoals();
    if (fresh.length) {
      const names = fresh.map((id) => GOALS.find((g) => g.id === id)!.title);
      const text = `Goal reached: ${names.join(', ')}.`;
      update({ notice: text });
      window.setTimeout(() => { if (state.notice === text) update({ notice: '' }); }, 6000);
    }
  };
  window.setInterval(judgeGoals, 1000);
  let campaignPay: (tool: string) => boolean = () => true;
  // ---- game mode, the campaign (src/game/campaign.ts): judged once a second beside the goals
  const campaignKey = `genesis:campaign:${seed}`;
  // (the best time for each chapter on this world: kept through a mission begun again)
  const bestKey = `genesis:campaign-best:${seed}`;
  const bestTimes = (): number[] => { try { const b = JSON.parse(store.get(bestKey) ?? '[]'); return Array.isArray(b) ? b : []; } catch { return []; } };
  /** Not a milestone of any world: a skip to it runs until it is stopped. */
  const NEXT_CHAPTER = 'the-next-chapter';
  let camp: CampaignRecord = (() => {
    try { const c = JSON.parse(store.get(campaignKey) ?? 'null') as CampaignRecord | null; if (c && c.v === 1 && c.seed === seed) return upgradeCampaign(c); } catch { /* (a new one) */ }
    return newCampaign(seed);
  })();
  const saveCamp = () => { camp.best = Math.max(camp.best ?? 0, scoreOf(camp)); store.set(campaignKey, JSON.stringify(camp)); };
  let popKey = 0, lastTick = performance.now(), lastCrisisAt = -1e9, crisisFrom0 = -1, campHeld = -1;
  // (a chapter that has not moved for three minutes of play brings the field team's suggestion; a question every four)
  let bestProg = 0, movedAt = performance.now(), stuckAt = -1e9, lastQuizAt = performance.now();
  let outcome: { at: number; species: number; health: number; title: string } | null = null;
  const crisisKinds = new Set<string>();
  const has = (id: string) => !!camp.instruments?.includes(id);
  const pop = (n: number, why: string) => {
    if (n === 0) return;
    const key = ++popKey;
    update({ pops: [...state.pops.slice(-2), { key, text: `${n > 0 ? '+' : '−'}${Math.abs(n)} ◆ ${why}` }] });
    window.setTimeout(() => update({ pops: state.pops.filter((p) => p.key !== key) }), 3200);
  };
  const gain = (n: number, why: string) => { n = Math.round(n); if (n <= 0) return; camp.insight += n; camp.earned += n; pop(n, why); };
  const spend = (n: number, why: string) => { camp.insight -= n; camp.spent += n; pop(-n, why); };
  const hold = () => { if (campHeld < 0 && state.speedIndex > 0) { campHeld = state.speedIndex; setSpeed(0); } };
  const release = () => { if (campHeld > 0 && state.speedIndex === 0) setSpeed(campHeld); campHeld = -1; };
  const goalMap = () => new Map(state.goals.map((g) => [g.goal.id, g.result]));
  // (the tasks that can be done in the world as it is: one whose subject is gone stands aside, decision 275)
  const worldNow = (): World => ({ animals: state.stats?.stage === 'animals', kinds: state.species.size, towns: state.stats?.settlements ?? 0, nations: state.nations.length, told: toldKinds });
  // (and only once what it needs has been missing for a quarter of a minute: a page just opened has its mission
  // before it has its countries, and a chapter with its objective reached would close without the task)
  const ASIDE_AFTER = 15000, missingSince = new Map<string, number>();
  const fieldLeft = () => {
    if (camp.chapter >= CHAPTERS.length) return [];
    const w = worldNow(), now = performance.now();
    return tasksLeft(CHAPTERS[camp.chapter]!.id, camp.tasks ?? []).filter((x) => {
      if (!x.needs || x.needs(w)) { missingSince.delete(x.id); return true; }
      if (!missingSince.has(x.id)) missingSince.set(x.id, now);
      return now - missingSince.get(x.id)! < ASIDE_AFTER;
    });
  };
  const fieldAside = (): string[] => { if (camp.chapter >= CHAPTERS.length) return []; const open = new Set(fieldLeft().map((x) => x.id)); return tasksLeft(CHAPTERS[camp.chapter]!.id, camp.tasks ?? []).filter((x) => !open.has(x.id)).map((x) => x.id); };
  fastLocked = () => state.mode === 'play' && !camp.failed && fieldLeft().length > 0;
  const showCamp = (extra: Partial<CampaignView> = {}) => {
    const ch = CHAPTERS[Math.min(camp.chapter, CHAPTERS.length - 1)]!;
    const p = state.stats ? chapterProgress(ch, state.stats, goalMap()) : { progress: 0, done: false, note: '' };
    const banked = !!camp.banked?.includes(camp.chapter);
    const score = scoreOf(camp);
    update({ campaign: {
      chapter: camp.chapter, insight: camp.insight, earned: camp.earned, stars: [...camp.stars], progress: camp.chapter >= CHAPTERS.length || banked ? 1 : p.progress, note: banked ? 'already reached: the world got here first' : p.note,
      minHealth: camp.minHealth, studiedHere: camp.studiedHere, failed: camp.failed, briefed: camp.briefed, lastStars: state.campaign?.lastStars ?? 0, lastReward: state.campaign?.lastReward ?? 0,
      lastHealthy: state.campaign?.lastHealthy, lastStudied: state.campaign?.lastStudied, instruments: [...(camp.instruments ?? [])], requests: [...(camp.requests ?? [])], requestsDone: camp.requestsDone?.length ?? 0,
      tasksDone: [...(camp.tasks ?? [])], tasksAside: fieldAside(), locked: fastLocked(),
      right: camp.right ?? 0, asked: camp.asked?.length ?? 0, discount: camp.discount ?? '', score, best: Math.max(camp.best ?? 0, score), rank: rankOf(score), banked: [...(camp.banked ?? [])], papers: [...(camp.papers ?? [])], paperPrice: paperPrice(camp), seedbankUsed: !!camp.seedbankUsed, found: [...(camp.found ?? [])], times: [...(camp.times ?? [])], bestTimes: bestTimes(), lastTime: state.campaign?.lastTime, lastBest: state.campaign?.lastBest, ...extra,
    } });
  };
  const campaignTick = () => {
    if (state.mode !== 'play' || !state.stats || state.opening) return;
    // (shown during the tour too, which points at it)
    if (state.welcome || state.tour >= 0) { showCamp(); return; }
    const st = state.stats;
    if (begunAgain(camp, st)) { camp = newCampaign(seed); crisisFrom0 = -1; crisisKinds.clear(); update({ campaignCard: '', crisis: null }); }
    camp.year = st.simYear;
    if (camp.failed || camp.chapter >= CHAPTERS.length) { showCamp(); return; }
    // the briefing of a chapter not yet read comes first, with time held
    if (camp.briefed < camp.chapter) { if (!state.campaignCard) { hold(); update({ campaignCard: 'brief' }); } showCamp(); return; }
    if (state.campaignCard || state.crisis || state.quiz || state.stuck) { showCamp(); return; }
    // the chapter's clock runs while time does (a pause to read or look is not counted)
    if (state.speedIndex > 0 || st.skipTo != null) camp.secs = (camp.secs ?? 0) + 1;
    topUpRequests(camp);
    const now = performance.now();
    // what the world has done: new kinds, great events, milestones (half as much again with the orbital survey)
    const ev = insightFromEvents(state.events, camp.lastEvent);
    if (crisisFrom0 < 0) crisisFrom0 = ev.last;
    camp.lastEvent = ev.last;
    gain(ev.gain * (has('survey') ? 1.5 : 1), ev.why.length > 34 ? ev.why.slice(0, 32) + '…' : ev.why);
    if (now - lastTick > 15000) { lastTick = now; if (state.speedIndex > 0) { camp.insight += EARN.tick; camp.earned += EARN.tick; } }
    // studying: tracing why something happened, once for each event (twice the Insight with a field laboratory)
    if (state.whyEvent >= 0 && !camp.studied.includes(state.whyEvent)) { camp.studied.push(state.whyEvent); if (camp.studied.length > 400) camp.studied.shift(); camp.studiedHere++; gain(EARN.study * (has('lab') ? 2 : 1), 'studied a cause'); }
    // research requests: small tasks that show what the world can be looked at with
    const why = state.whyEvent >= 0 ? state.events[state.whyEvent] : undefined;
    const looking: Looking = { panel: state.panel, whyType: why ? why.type : '', species: state.selectedSpecies >= 0, creature: !!state.creature, predicted: !!state.predict || state.trials.some((t) => t.predicted !== undefined), towns: st.settlements, nations: state.nations.length, overlay: state.overlay };
    for (const id of [...(camp.requests ?? [])]) {
      const r = REQUESTS.find((x) => x.id === id);
      if (r && r.check(looking)) { camp.requestsDone!.push(id); gain(r.reward * (has('lab') ? 2 : 1), `request: ${r.title.toLowerCase()}`); topUpRequests(camp); }
    }
    // fieldwork: the chapter's tasks, in order, each ticked when the player is seen doing it
    const left = fieldLeft();
    if (left[0]) {
      const seen: Seen = { panel: state.panel, figure: state.figure?.key ?? '', whyType: why ? why.type : '', tried: state.trials.filter((t) => t.year >= (camp.chapterYear ?? 0)).map((t) => ({ tool: t.tool, predicted: t.predicted !== undefined })), species: state.selectedSpecies >= 0, creature: !!state.creature, sky: state.skyThing, overlay: state.overlay };
      const t = left[0];
      if (t.check(seen)) {
        (camp.tasks ??= []).push(t.id);
        gain(TASK_REWARD, `fieldwork: ${t.title.toLowerCase()}`);
        if (state.pointAt) update({ pointAt: null });
        const text = left.length === 1 ? 'Fieldwork done. Fast time is open: run the world on to this chapter\'s objective.' : `Fieldwork: ${t.title}. Next: ${left[1]!.title}.`;
        update({ notice: text }); window.setTimeout(() => { if (state.notice === text) update({ notice: '' }); }, 6000);
      }
    }
    // predictions judged once the experiment has had time to show
    for (const t of state.trials) {
      if (t.predicted === undefined || t.samples.length < 3 || camp.rewarded.includes(t.key)) continue;
      const sc = SCIENCE[t.tool]; if (!sc) continue;
      const a = t.before[sc.predict], b = t.samples[t.samples.length - 1]![sc.predict];
      const seen = Math.abs(b - a) / Math.max(Math.abs(a), 1e-6) < 0.01 ? 0 : b > a ? 1 : -1;
      camp.rewarded.push(t.key);
      gain(seen === t.predicted ? EARN.right : EARN.wrong, seen === t.predicted ? 'prediction right' : 'prediction tested');
    }
    // the follow-up report on a crisis, a minute and a half after it was answered
    if (outcome && now > outcome.at) {
      const o = outcome; outcome = null;
      const held = st.livingSpecies >= o.species * 0.9 && (st.health ?? 1) >= o.health - 0.05;
      const bonus = held ? (has('forecast') ? 20 : 10) : 3;
      const text = `After "${o.title}": ${o.species} kinds then, ${st.livingSpecies} now. ${held ? 'Life came through.' : 'Life lost ground. It may get it back.'}`;
      update({ notice: text }); window.setTimeout(() => { if (state.notice === text) update({ notice: '' }); }, 7000);
      gain(bonus, held ? 'life came through' : 'crisis report');
    }
    // life, kept and lost
    if (st.stage !== 'barren') camp.lifeEver = true;
    camp.minHealth = Math.min(camp.minHealth, st.health ?? 1);
    if (camp.lifeEver && st.stage === 'barren' && has('seedbank') && !camp.seedbankUsed) {
      // the seed bank brings life back once
      // (the seeds take with the world's next step, which at the pace of ages is fifteen thousand years long: for
      // two such steps after the seeding the world may still be bare and is not judged. It was: the seed bank
      // opened and the mission failed a moment after, which no play could find while no world ever went bare
      // again. A year and not a flag: a flag waits to be cleared by a mission that may be looking away)
      camp.seedbankUsed = true; camp.seeding = st.simYear; send({ type: 'tool', tool: 'life', cell: 0, power: 0.8 });
      const text = 'Every living thing died, so the seed bank was opened, and life is seeded again. The mission goes on.';
      update({ notice: text }); window.setTimeout(() => { if (state.notice === text) update({ notice: '' }); }, 9000);
      saveCamp(); showCamp(); return;
    }
    if (camp.lifeEver && st.stage === 'barren' && !(typeof camp.seeding === 'number' && st.simYear <= camp.seeding + 30000)) { camp.failed = true; if (st.skipTo === NEXT_CHAPTER) send({ type: 'warp', stop: true }); hold(); update({ campaignCard: 'fail' }); saveCamp(); showCamp(); return; }
    // objectives the world meets ahead of the mission are kept for when the mission gets there
    const goals = goalMap();
    // bonus discoveries, once each
    camp.found ??= [];
    for (const d of DISCOVERIES) {
      if (camp.found!.includes(d.id) || !goals.get(d.id)?.done) continue;
      camp.found!.push(d.id); gain(d.reward, `discovery: ${d.title.toLowerCase()}`);
      const text = `Discovery: ${d.title}. +${d.reward} ◆`;
      update({ notice: text }); window.setTimeout(() => { if (state.notice === text) update({ notice: '' }); }, 6000);
    }
    for (let i = camp.chapter + 1; i < CHAPTERS.length; i++) if (!camp.banked!.includes(i) && chapterProgress(CHAPTERS[i]!, st, goals).done) camp.banked!.push(i);
    // the chapter reached
    const ch = CHAPTERS[camp.chapter]!;
    const p = chapterProgress(ch, st, goals);
    if ((p.done || camp.banked!.includes(camp.chapter)) && !fieldLeft().length) {
      const stars = starsFor(camp.minHealth, camp.studiedHere);
      const lastHealthy = camp.minHealth >= 0.5, lastStudied = camp.studiedHere >= 2;
      const reward = EARN.chapter + EARN.star * stars;
      camp.stars[camp.chapter] = stars; camp.insight += reward; camp.earned += reward;
      // the time it took, and the best on this world (a chapter the world had already reached sets no record)
      const took = camp.secs ?? 0, best = bestTimes(), was = best[camp.chapter];
      (camp.times ??= [])[camp.chapter] = took; camp.secs = 0;
      const record = !camp.banked!.includes(camp.chapter) && took > 0 && (was == null || took < was);
      if (record) { best[camp.chapter] = took; store.set(bestKey, JSON.stringify(best)); }
      crisisKinds.clear();
      if (st.skipTo === NEXT_CHAPTER) send({ type: 'warp', stop: true });
      camp.chapter++; camp.chapterYear = st.simYear; camp.minHealth = 1; camp.studiedHere = 0; camp.nudges = 0; camp.discount = undefined;
      bestProg = 0; movedAt = now; stuckAt = -1e9;
      hold(); saveCamp();
      showCamp({ lastStars: stars, lastReward: reward, lastHealthy, lastStudied, lastTime: took, lastBest: record ? -1 : was });
      update({ campaignCard: camp.chapter >= CHAPTERS.length ? 'end' : 'done' });
      return;
    }
    // a chapter that has stalled: the field team suggests a nudge, at half price
    if (p.progress > bestProg + 0.02) { bestProg = p.progress; movedAt = now; }
    const help = STUCK_HELP[ch.id];
    // (not while the air is still too thin for an ozone layer: no nudge makes land plants grow before it forms)
    const useless = ch.id === 'green' && (st.oxygen ?? 0) < 0.07;
    // (nor when the world has already done what the chapter asks and only the player's fieldwork is left: "This
    // chapter has stalled" was said three minutes into the fieldwork of every chapter the world was ahead of, with
    // an offer to hurry what had already happened, decision 279)
    const met = p.done || camp.banked!.includes(camp.chapter);
    if (help && !useless && !met && st.skipTo == null && now - stuckAt > 300000 && now - movedAt > 180000 && state.speedIndex > 0 && rested()) {
      stuckAt = now; camp.discount = help.tool; hold();
      update({ stuck: { tool: help.tool, says: help.says, price: nudgePrice(camp, help.tool) } });
      saveCamp(); showCamp(); return;
    }
    // a field question now and then
    if (now - lastQuizAt > 240000 && now - lastCrisisAt > 30000 && st.skipTo == null && rested()) {
      const q = nextQuestion(camp);
      lastQuizAt = now;
      if (q) { camp.asked!.push(q.id); hold(); update({ quiz: { q, picked: -1 } }); saveCamp(); showCamp(); return; }
    }
    // a crisis, at most one a minute and a quarter after the last was answered, never during a skip
    if (now - lastCrisisAt > 75000 && st.skipTo == null && rested()) {
      // (each kind once a chapter, nothing older than a few seconds of play, and no plague in crowded towns before there are towns)
      const c = crisisFrom(state.events, crisisFrom0, camp.crisesSeen, new Set([...crisisKinds, ...(st.history ? [] : ['plague'])]), st.simYear - Math.max(50, 5 * st.yearsPerSecond));
      if (c) {
        crisisKinds.add(c.key);
        if (has('beacon')) gain(5, 'early warning');
        lastCrisisAt = now; camp.crisesSeen.push(c.eventId); if (camp.crisesSeen.length > 200) camp.crisesSeen.shift(); hold();
        update({ crisis: { ...c, options: c.options.map((o) => (o.tool ? { ...o, cost: nudgePrice(camp, o.tool, true) } : { ...o, gain: o.gain * (has('forecast') ? 2 : 1) })) } });
      }
    }
    saveCamp(); showCamp();
  };
  window.setInterval(campaignTick, 1000);
  actions.campaignBegin = () => { camp.briefed = camp.chapter; lastCrisisAt = performance.now() - 30000; lastCardAt = performance.now() - (CARD_REST - 45000); movedAt = performance.now(); if (camp.chapter === 0) lastQuizAt = performance.now(); saveCamp(); update({ campaignCard: '' }); release(); showCamp(); };
  /** Runs time on until the chapter's objective is met (`campaignTick` stops it), or history begins. */
  actions.campaignSkip = () => fastLocked() ? setSpeed(SPEEDS.length - 1) : send({ type: 'warp', years: 1.5e9, untilMark: ['first-life', 'first-algae'][camp.chapter] ?? NEXT_CHAPTER });
  actions.campaignNext = () => { update({ campaignCard: '' }); if (camp.chapter >= CHAPTERS.length) release(); showCamp(); };
  const tryOut = (tool: string, cell: number) => {
    send({ type: 'tool', tool, cell, power: 0.8 });
    camp.nudges++;
    if (state.stats) { const before = readingOf(state.stats), info = toolInfo(tool); update({ trials: [{ key: performance.now(), tool, name: info.name, group: info.group, year: before.year, eventId: -1, before, samples: [] }, ...state.trials].slice(0, 4) }); }
  };
  actions.campaignChoose = (i) => {
    const c = state.crisis; if (!c) return;
    const o = c.options[i]; if (!o) return;
    if (o.cost > camp.insight) return;
    if (o.tool) { const e = state.events[c.eventId]; spend(o.cost, toolInfo(o.tool).name); tryOut(o.tool, e && e.cellId >= 0 ? e.cellId : 0); }
    // a closer look: the causes of the event, or the map or panel that shows it
    if (o.look === 'why') update({ whyEvent: c.eventId });
    else if (o.look === 'greatwars') actions.openGreatWars();
    else if (o.look === 'plagues') actions.openPlagues();
    else if (o.look === 'market') actions.openMarket();
    else if (o.look === 'chronicle') update({ panel: 'chronicle' });
    gain(o.gain, o.look ? 'looked closer' : 'watched and learned');
    if (state.stats) outcome = { at: performance.now() + 90000, species: state.stats.livingSpecies, health: state.stats.health ?? 1, title: c.title };
    // (the minute and a quarter before the next crisis is counted from this answer, not from when the card came up:
    // a player who read a card for longer than that had the next one the moment this one closed, and in the age of
    // nations the cards came one upon another)
    lastCrisisAt = lastCardAt = performance.now();
    saveCamp(); update({ crisis: null, notice: o.says }); window.setTimeout(() => { if (state.notice === o.says) update({ notice: '' }); }, 9000); release(); showCamp();
  };
  actions.campaignAnswer = (i) => {
    const z = state.quiz; if (!z || z.picked >= 0) return;
    const right = i === z.q.answer;
    if (right) camp.right = (camp.right ?? 0) + 1;
    gain(right ? 15 : 3, right ? 'right answer' : 'a thing learned');
    update({ quiz: { ...z, picked: i } }); saveCamp(); showCamp();
  };
  actions.campaignDismiss = () => { lastCardAt = performance.now(); update({ quiz: null, stuck: null }); release(); showCamp(); };
  actions.campaignEscape = () => {
    if (state.quiz || state.stuck) { actions.campaignDismiss(); return; }
    const k = state.crisis;
    if (k) {
      let i = k.options.findIndex((o) => !o.cost && !o.tool && !o.look);
      if (i < 0) i = k.options.findIndex((o) => !o.cost);
      if (i >= 0) { actions.campaignChoose(i); return; }
      lastCrisisAt = lastCardAt = performance.now(); update({ crisis: null }); release(); showCamp(); return;
    }
    const card = state.campaignCard;
    if (card === 'brief') actions.campaignBegin();
    else if (card === 'done' || card === 'end') actions.campaignNext();
    else if (card === 'fail') { update({ campaignCard: '' }); release(); showCamp(); }
  };
  actions.campaignHelp = () => {
    const k = state.stuck; if (!k) return;
    lastCardAt = performance.now(); update({ stuck: null, panel: 'tools', tool: k.tool }); release(); showCamp();
  };
  actions.campaignBuy = (id) => {
    const it = INSTRUMENTS.find((x) => x.id === id);
    if (!it || has(id) || it.cost > camp.insight || it.chapter > camp.chapter) return;
    spend(it.cost, it.name); camp.instruments!.push(id); saveCamp(); showCamp();
  };
  actions.campaignPublish = () => {
    const price = paperPrice(camp);
    if (camp.insight < price) return;
    spend(price, 'paper published'); camp.papers = [...(camp.papers ?? []), Math.min(camp.chapter, CHAPTERS.length - 1)]; saveCamp(); showCamp();
  };
  actions.campaignRestart = () => { camp = newCampaign(seed); saveCamp(); crisisFrom0 = -1; outcome = null; update({ campaignCard: '', crisis: null, quiz: null, stuck: null }); release(); showCamp(); };
  /** Spend Insight on a nudge placed by hand in game mode (false when it cannot be paid for). */
  const payNudge = (tool: string): boolean => {
    if (state.mode !== 'play') return true;
    const cost = nudgePrice(camp, tool);
    if (cost > camp.insight) { toastNote(`Not enough Insight: ${toolInfo(tool).name} costs ${cost} ◆`); return false; }
    spend(cost, toolInfo(tool).name); camp.nudges++;
    if (camp.discount === tool) camp.discount = undefined;
    saveCamp(); showCamp();
    return true;
  };
  campaignPay = payNudge;
  // the planet's pulse, heard: two soft thuds a beat, louder the worse things are, silent when all is well
  update({ pulseSound: store.get('genesis:pulse') !== '0' });
  actions.setPulseSound = (on) => { update({ pulseSound: on }); store.set('genesis:pulse', on ? '1' : '0'); };
  const heartbeat = () => {
    const st = state.stats;
    const rate = st?.pulseRate ?? 60, health = st?.health ?? 1;
    if (state.pulseSound && st && !state.opening && health < 0.8 && st.yearsPerSecond > 0) music.beat(Math.min(1, (0.8 - health) * 2.2));
    window.setTimeout(heartbeat, 60000 / Math.max(30, Math.min(160, rate)));
  };
  window.setTimeout(heartbeat, 2000);
  actions.trackGoal = (id) => { goalRecord.tracked = id; saveGoals(); judgeGoals(); update({ goalTracked: id }); };
  actions.resetGoals = () => { goalRecord.done = {}; goalRecord.memo = {}; saveGoals(); judgeGoals(); };
  actions.copySeedLink = () => {
    const linked = params.get('neighbor');
    const url = `${location.origin}${location.pathname}?seed=${encodeURIComponent(seed)}${linked ? `&neighbor=${encodeURIComponent(linked)}` : ''}`;
    // (where the browser will not give its clipboard, the link is put up to be copied by hand)
    void shareLink(url, navigator.clipboard, (link) => { window.prompt('Copy this link. Anyone who opens it gets this same world.', link); }).then((how) => {
      if (how !== 'copied') return;
      update({ notice: 'Link copied. Anyone who opens it gets this same world.' });
      fadeNotice(3500);
    });
  };
  actions.newWorld = (s) => {
    location.href = `${location.pathname}?seed=${encodeURIComponent(s ?? randomSeedCode((Math.random() * 2 ** 32) >>> 0))}`;
  };

  // quality presets, and automatic step-downs when the frame rate sags
  const QUALITY = PRESETS;
  let adaptive = 0;
  const applyQuality = () => {
    const q = PRESETS[state.quality];
    // Step-downs in the order that costs the picture least. Measured on a real GPU (docs/GPU_REVIEW.md): the cloud
    // march is over half the frame above Low, and at a pixel ratio of 2 everything else alone misses the target, so
    // the first steps thin the march and take half a step of resolution, and anti-aliasing is the last thing to go.
    //   1 fewer cloud and aurora steps   2 resolution down half a step   3 fewer steps still, half the plants and animals
    //   4 no bloom or ambient occlusion   5 no anti-aliasing, resolution down again
    const march = adaptive >= 3 ? 0.45 : adaptive >= 1 ? 0.65 : 1;
    const cut = adaptive >= 3 ? 0.5 : 1;
    // start from what the screen can show: a preset that asks for more than the display has must still step down
    const ratio = Math.min(window.devicePixelRatio || 1, sharpEnough(q.ratio));
    scene.setPixelRatio(Math.max(0.75, ratio - (adaptive >= 2 ? 0.5 : 0) - (adaptive >= 5 ? 0.5 : 0)));
    scene.presetLive(state.quality, cut, false, march);
    // the lens fringe goes with anti-aliasing: on hard, aliased edges it reads as red and blue outlines
    scene.post.set({ bloom: q.bloom && adaptive < 4, taa: q.taa && adaptive < 5, ao: q.ao && adaptive < 4, fringe: q.fringe && adaptive < 5 });
    scene.post.allowDof = state.quality !== 'low' && adaptive < 4;
    // blurred glass panels are costly on weak GPUs: use plain dark panels below the high preset
    document.documentElement.classList.toggle('lite', state.quality === 'low' || state.quality === 'medium' || adaptive >= 4);
  };
  // The step this machine settled on is remembered for each preset, so the next visit starts there instead of
  // running slowly for several seconds while it finds the same answer again.
  const stepKey = () => `genesis:steps:${state.quality}`;
  const rememberSteps = () => store.set(stepKey(), String(adaptive));
  actions.setQuality = (q) => {
    // choosing a preset by hand asks for all of it: start again from the top
    adaptive = 0;
    update({ quality: q });
    store.set('genesis:quality', q);
    rememberSteps();
    applyQuality();
    // texture sizes were fixed when the planet was built: say so if the new preset wants different ones
    if (q !== scene.builtWith) { update({ notice: 'Some of this preset (texture detail, wave and cloud resolution) takes effect after a reload.' }); fadeNotice(6000); }
  };
  actions.setMusicVolume = (v) => {
    update({ musicVolume: v });
    store.set('genesis:music', String(v));
    music.setVolume(v);
    void music.start();
  };
  actions.setSoundVolume = (v) => { update({ soundVolume: v }); store.set('genesis:sound', String(v)); music.sfx = v; void music.start(); };
  actions.setReducedMotion = (on) => {
    update({ reducedMotion: on });
    store.set('genesis:motion', on ? '1' : '0');
    scene.cam.autoOrbit = on ? 0 : 0.012;
  };
  const savedQuality = store.get('genesis:quality') as UIState['quality'] | null;
  update({
    quality: savedQuality && QUALITY[savedQuality] ? savedQuality : mobile ? 'low' : 'high',
    musicVolume: Number(store.get('genesis:music') ?? 0.6),
    reducedMotion: store.get('genesis:motion') ? store.get('genesis:motion') === '1' : reducedMotion,
  });
  adaptive = Math.max(0, Math.min(5, Math.round(Number(store.get(stepKey()) ?? 0)) || 0));
  if (params.has('noadapt')) adaptive = 0;
  update({ soundVolume: Number(store.get('genesis:sound') ?? 0.7) });
  music.sfx = state.soundVolume;
  music.setVolume(state.musicVolume);
  const startMusic = () => { void music.start(); window.removeEventListener('pointerdown', startMusic); window.removeEventListener('keydown', startMusic); };
  window.addEventListener('pointerdown', startMusic);
  window.addEventListener('keydown', startMusic);

  // saved planets: ten named slots plus an autosave for each seed
  const writeSlots = (slots: SlotInfo[]) => { update({ slots }); void set('genesis:slots', slots).catch(() => {}); };
  actions.saveSlot = (name) => {
    const used = new Set(state.slots.map((x) => x.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    if (slot >= 10) return;
    send({ type: 'save', name, slot: String(slot) });
    writeSlots([...state.slots, { slot, name, seed, simYear: state.stats?.simYear ?? 0, savedAt: Date.now() }]);
    update({ notice: 'Planet saved.' });
    fadeNotice(2500);
  };
  actions.loadSlot = (slot) => {
    const info = state.slots.find((x) => x.slot === slot);
    if (!info) return;
    if (info.seed !== seed) { location.href = `${location.pathname}?seed=${encodeURIComponent(info.seed)}&slot=${slot}`; return; }
    void get(`genesis:slot:${slot}`).then((saved) => { if (saved) send({ type: 'load', save: saved }); });
  };
  actions.deleteSlot = (slot) => {
    void del(`genesis:slot:${slot}`).catch(() => {});
    writeSlots(state.slots.filter((x) => x.slot !== slot));
  };
  // The world is kept every two minutes, if it has moved since it was last kept (it used to be: if time is running
  // at that moment, and in Game mode a card holds time often and for long, so that turn after turn was missed), and
  // when the page is put away: a phone that takes a hidden page out of memory gave back a world up to two minutes
  // old, or none at all, beside a mission's record that is kept at once.
  let keptYear = -1;
  const keep = (): void => {
    const y = state.stats?.simYear ?? -1;
    if (state.opening || y < 0 || y === keptYear) return;
    keptYear = y;
    send({ type: 'save', name: 'autosave', slot: 'auto' });
  };
  window.setInterval(keep, 120000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keep(); });
  window.addEventListener('pagehide', keep);

  const fossilCells = () => [...state.species.values()].filter((x) => x.extinctYear >= 0 && x.peakPop > 2e4).map((x) => x.homeCell);
  scene.onNations = (nations) => { update({ nations }); countryMap(); };
  actions.project = (x, y, z) => scene.projectDir(x, y, z);
  actions.disc = () => scene.discOnScreen();
  actions.construction = (id) => scene.construction(id);
  actions.architecture = (st) => scene.architecture(st);
  actions.cellDir = (cell) => { const p = grid.pos; return [p[cell * 3]!, p[cell * 3 + 1]!, p[cell * 3 + 2]!]; };
  actions.timelapse = (id, cell) => { actions.flyToCell(cell, 0.045); update({ panel: 'none' }); window.setTimeout(() => scene.timelapse(id), 1800); };
  actions.openSite = (id) => { update({ panel: 'site', siteDetail: state.siteDetail?.id === id ? state.siteDetail : null }); send({ type: 'requestSite', id }); };
  actions.listen = (id) => { const r = state.realms.find((x) => x.id === id); if (!r || !r.music) return; void music.start().then(() => { music.setTownMusic(r.music!.tradition, r.era, 1); listening = performance.now() + 30000; }); };
  // festival nights (system E30): the towns of a country keeping one of its days are lit differently. Days go by
  // too fast to see above a day a second, so yearly festivals show only at that pace or slower; the comet's whole
  // year shows up to a few years a second; one asked for from a panel shows for a while at any pace. (On the page's
  // own clock, not when figures arrive from the simulation: a paused world sends few, and a festival asked for
  // while paused must still light up.)
  // (system E31) while the map panel shows the trade view, the same routes are drawn on the globe: from each seller's
  // capital to its buyer's, in the colour of what is carried
  /** Where each army in the field was last camped, by its war (system E33): a change is a march. */
  const armyAt = new Map<number, number>();
  let armiesSeen = false;
  const firesSeen = new Map<number, number>();
  const tradeColour = new Map<string, [number, number, number]>();
  window.setInterval(() => {
    if (state.panel !== 'map' || state.mapOf !== -2) { scene.setTradeRoutes(null); return; }
    const capOf = (id: number) => { const r = state.realms.find((x) => x.id === id); return r ? state.settlements.find((t) => t.id === r.capital) : undefined; };
    const at = (cell: number): [number, number, number] => [grid.pos[cell * 3]!, grid.pos[cell * 3 + 1]!, grid.pos[cell * 3 + 2]!];
    const routes: { from: [number, number, number]; to: [number, number, number]; colour: [number, number, number] }[] = [];
    for (const r of state.realms) {
      if (r.ended >= 0 || !r.trade) continue;
      const a = capOf(r.id), b = capOf(r.trade.to);
      if (!a || !b) continue;
      const hex = GOOD_COLOUR[r.trade.good as keyof typeof GOOD_COLOUR] ?? '#ffffff';
      let c = tradeColour.get(hex);
      if (!c) { const lin = (k: number): number => Math.pow(parseInt(hex.slice(1 + k * 2, 3 + k * 2), 16) / 255, 2.2); c = [lin(0), lin(1), lin(2)]; tradeColour.set(hex, c); }
      routes.push({ from: at(a.cell), to: at(b.cell), colour: c });
    }
    scene.setTradeRoutes(routes);
  }, 700);
  window.setInterval(() => {
    const stats = state.stats;
    if (!stats || !scene.civ) return;
    const feasts = new Map<number, ReturnType<typeof feastOf>>();
    const pace = stats.yearsPerSecond, year = stats.simYear, now = performance.now();
    for (const r of state.realms) {
      if (r.ended >= 0 || !r.festivals) continue;
      const on = r.festivals.find((f) => shownFeast && shownFeast.nation === r.id && shownFeast.festival === f.id && now < shownFeast.until) ?? r.festivals.find((f) => festivalOn(f, year) && pace <= (f.every > 1 ? 3 : 0.02));
      if (on) feasts.set(r.id, feastOf(on.light, r.hue));
    }
    scene.civ.setFeasts(feasts);
    scene.towns?.setFeasts(feasts);
  }, 500);
  actions.showFestival = (nation, festival) => { shownFeast = { nation, festival, until: performance.now() + 20000 }; const r = state.realms.find((x) => x.id === nation); const cap = r ? state.settlements.find((t) => t.id === r.capital) : undefined; if (cap) { update({ panel: 'none' }); scene.cam.flyTo(grid.lon[cap.cell]!, grid.lat[cap.cell]!, 1.1); } };
  actions.openDiplomacy = () => { update({ panel: 'diplomacy' }); send({ type: 'requestDiplomacy' }); };
  actions.openWars = () => { update({ panel: 'map', mapOf: -3 }); send({ type: 'requestWars' }); };
  actions.openGreatWars = () => { update({ panel: 'map', mapOf: -7 }); send({ type: 'requestGreatWars' }); };
  actions.openPlagues = () => { update({ panel: 'map', mapOf: -6 }); send({ type: 'requestPlagues' }); };
  actions.openMarket = () => { update({ panel: 'market' }); send({ type: 'requestMarket' }); };
  actions.openLegends = () => { update({ panel: 'legends' }); send({ type: 'requestLegends' }); };
  actions.openGallery = () => { update({ panel: 'gallery' }); send({ type: 'requestGallery' }); };
  actions.openLanguages = (name) => {
    const known = name ? state.languages?.list.find((l) => l.name === name) : undefined;
    pendingTongue = known || !name ? '' : name;
    update({ panel: 'tongues', tongue: known ? known.id : name ? state.tongue : -1 });
    send({ type: 'requestLanguages' });
  };
  actions.openDynasty = (id) => { update({ panel: 'dynasty', dynastyDetail: state.dynastyDetail?.id === id ? state.dynastyDetail : null }); send({ type: 'requestDynasty', id }); };
  // the record (expansion Section 6)
  actions.askMemory = (ask) => send({ type: 'requestMemory', ask });
  actions.openArticle = (ref) => {
    const trail = state.memTrail.length && state.memTrail[state.memTrail.length - 1]!.kind === ref.kind && state.memTrail[state.memTrail.length - 1]!.id === ref.id ? state.memTrail : [...state.memTrail, ref].slice(-40);
    update({ panel: 'archive', memTab: 'archive', memTrail: trail, whyEvent: -1 });
    send({ type: 'requestMemory', ask: { what: 'article', kind: ref.kind, id: ref.id } });
  };
  /** The towns as the scene should draw them: the one under the chronoscope as it stood in the year on the dial. */
  const withPast = (list: SettlementInfo[]): SettlementInfo[] => {
    const c = state.chrono, p = state.memPlace;
    if (!c || !p || p.id !== c.id || p.year >= p.until) return list;
    return list.map((st) => (st.id === p.id ? { ...st, tech: p.tech, pop: p.pop, peak: p.pop, ruined: p.standing ? -1 : st.ruined, walls: undefined, wonders: undefined, monuments: 0, links: undefined, dam: false, mine: false, relic: undefined } : st));
  };
  actions.setChrono = (id, year) => {
    if (year === null) { update({ chrono: null, memPlace: null }); scene.setSettlements(state.settlements, state.realms); return; }
    update({ chrono: { id, year } });
    send({ type: 'requestMemory', ask: { what: 'place', id, year } });
  };
  actions.openNation = (id) => { update({ panel: 'nation', nationDetail: state.nationDetail?.id === id ? state.nationDetail : null }); send({ type: 'requestNation', id }); };
  /** The countries on the map: full strength with the nations overlay, faint by default once there are countries. */
  function countryMap(): void { scene.setNightMap(state.overlay === 'nations' ? 1 : state.showCountries && state.overlay === 'none' && state.nations.length > 0 ? 0.45 : 0); }
  actions.countryMap = countryMap;
  actions.setOverlay = (o) => {
    update({ overlay: o });
    countryMap();
    scene.setOverlay(o === 'fossils' || o === 'nations' || o === 'fungal' || o === 'diversity' || o === 'oxygen' ? 'none' : o, state.colorblind);
    scene.setFungalView(o === 'fungal', state.plants);
    if (o === 'diversity' || o === 'oxygen') send({ type: 'requestLayer', kind: o }); else scene.setLayerOverlay(null);
    scene.setFossils(fossilCells(), o === 'fossils');
  };
  actions.setColorblind = (on) => { update({ colorblind: on }); store.set('genesis:cb', on ? '1' : '0'); scene.setOverlay(['fossils', 'nations', 'fungal', 'diversity', 'oxygen'].includes(state.overlay) ? 'none' : (state.overlay as 'none' | 'temp' | 'rain' | 'life' | 'people'), on); };
  actions.fork = () => {
    send({ type: 'fork' });
    if (mobile) { update({ notice: 'Fork point saved. Rewind to it from this panel.' }); fadeNotice(3000); return; }
    // on a desktop the fork really runs: this world is copied and the copy sets off on its own
    send({ type: 'save', name: 'fork', slot: 'fork' });
    update({ notice: 'The timeline forks here. A second future is now running beside this one.' });
    fadeNotice(5000);
  };
  const startOtherFuture = (save: unknown) => {
    altWorker?.terminate();
    const forkedAt = state.stats?.simYear ?? 0;
    update({ other: { stats: null, events: [], forkedAt } });
    const w = new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' });
    altWorker = w;
    w.onmessage = (e: MessageEvent<FromWorker>) => {
      const m = e.data;
      if (altWorker !== w || !state.other) return;
      if (m.type === 'ready') { w.postMessage({ type: 'load', save, diverge: true }); w.postMessage({ type: 'speed', index: state.speedIndex, keep: !!state.stats?.historyHeld }); w.postMessage({ type: 'settings', slowOnEvents: false }); }
      else if (m.type === 'stats') { if (performance.now() - lastOther > 400) { lastOther = performance.now(); update({ other: { ...state.other, stats: m.stats } }); } else state.other.stats = m.stats; }
      else if (m.type === 'events') { const fresh = m.events.filter((ev) => ev.importance >= 2 && ev.simYear >= state.other!.forkedAt); if (fresh.length) update({ other: { ...state.other, events: [...state.other.events, ...fresh].slice(-6) } }); }
      else if (m.type === 'saved' && m.slot === 'cross') { crossSaves.theirs = m.save; finishCross(); }
    };
    w.onerror = () => { actions.endOtherFuture(); };
    w.postMessage({ type: 'init', seed });
  };
  let lastOther = 0;
  const crossSaves: { mine: unknown; theirs: unknown } = { mine: null, theirs: null };
  // crossing over: each simulation takes the other's world, so the planet on screen becomes the other future
  actions.crossOver = () => {
    if (!altWorker || !state.other) return;
    crossSaves.mine = null; crossSaves.theirs = null;
    send({ type: 'save', name: 'cross', slot: 'cross' });
    altWorker.postMessage({ type: 'save', name: 'cross', slot: 'cross' });
  };
  const finishCross = () => {
    if (!crossSaves.mine || !crossSaves.theirs || !altWorker || !state.other) return;
    send({ type: 'load', save: crossSaves.theirs });
    altWorker.postMessage({ type: 'load', save: crossSaves.mine });
    update({ other: { ...state.other, events: [], stats: null }, notice: 'You have crossed into the other future.' });
    fadeNotice(4000);
    crossSaves.mine = null; crossSaves.theirs = null;
  };
  actions.endOtherFuture = () => { altWorker?.terminate(); altWorker = null; update({ other: null }); };
  // a small invented family for an individual, stable for as long as it is on screen
  actions.familyOf = (key) => {
    const r = new RNG((key * 40503) >>> 0);
    const mother = placeName(r), father = placeName(r);
    return [`mother ${mother}, father ${father}`, `grandmothers ${placeName(r)} and ${placeName(r)}`, `${1 + r.int(5)} siblings, ${r.int(4)} young`];
  };
  // a family tree that holds together: herd-mates share parents, and the young seen following an animal are its own
  actions.familyTree = (key) => {
    const inds = scene.creatures?.individuals ?? [];
    const me = inds.find((x) => x.key === key);
    if (!me) return null;
    const info = state.species.get(me.species);
    const nameOf = (k: number) => { const ind = inds.find((x) => x.key === k); return ind && info ? describeIndividual(ind, info).name : placeName(new RNG((k * 40503) >>> 0)); };
    const root = me.parent ?? me;
    // one family per herd: the herd number seeds the names of the elders
    const herd = ((root.key / 16) | 0) * 977 + root.species;
    const r = new RNG((herd * 2654435761) >>> 0);
    const mother = placeName(r), father = placeName(r);
    const grand: [string, string, string, string] = [placeName(r), placeName(r), placeName(r), placeName(r)];
    if (me.parent) {
      // a young one: its parent is the animal it follows; its siblings are the other young behind the same parent
      const sibs = inds.filter((x) => x.parent === me.parent && x.key !== key).map((x) => ({ name: nameOf(x.key), key: x.key }));
      return { self: nameOf(key), parents: [nameOf(me.parent.key), placeName(new RNG((me.parent.key * 7919) >>> 0))], grandparents: [mother, father, grand[0], grand[1]], siblings: sibs, young: [] };
    }
    const sibs = inds.filter((x) => !x.parent && x.key !== key && x.species === me.species && (((x.key / 16) | 0) * 977 + x.species) === herd).slice(0, 5).map((x) => ({ name: nameOf(x.key), key: x.key }));
    const young = inds.filter((x) => x.parent === me).map((x) => ({ name: nameOf(x.key), key: x.key }));
    return { self: nameOf(key), parents: [mother, father], grandparents: grand, siblings: sibs, young };
  };
  actions.selectCreatureKey = (key) => {
    const ind = scene.creatures?.byKey(key);
    const info = ind ? state.species.get(ind.species) : undefined;
    if (!ind || !info) return;
    update({ creature: { key: ind.key, species: ind.species, ...describeIndividual(ind, info), following: false }, selectedSpecies: -1, whyEvent: -1 });
    scene.follow(null);
  };
  // cross-section: a west-to-east slice through the ground under the centre of the view
  actions.drawSection = (cv) => {
    const cells = scene.vegetationCells();
    const ctx = cv.getContext('2d');
    if (!cells || !ctx) return;
    const W = cv.width, H = cv.height;
    scene.cam.focusDir(focusVec);
    const east = new Vector3(-focusVec.z, 0, focusVec.x).normalize();
    const span = Math.min(0.5, 0.06 + scene.cam.dist * 0.25);
    const yOf = (km: number) => H * 0.52 - km * (H / 16);
    ctx.fillStyle = '#0b0e16'; ctx.fillRect(0, 0, W, H);
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, yOf(0)); sky.addColorStop(0, '#10182c'); sky.addColorStop(1, '#3b5f8f');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, yOf(cells.seaLevel));
    let c = scene.cellAt(focusVec.x, focusVec.y, focusVec.z);
    const p = new Vector3();
    const col: { e: number; veg: number; snow: number; canopy: number; lava: number }[] = [];
    for (let x = 0; x < W; x += 2) {
      p.copy(focusVec).addScaledVector(east, (x / W - 0.5) * 2 * span).normalize();
      c = nearestCell(grid, p.x, p.y, p.z, c);
      col.push({ e: cells.elevation[c]!, veg: cells.vegetation[c]!, snow: cells.snow[c]!, canopy: cells.canopy[c]!, lava: cells.lava[c]! });
    }
    // water
    ctx.fillStyle = '#1b4f7a'; ctx.fillRect(0, yOf(cells.seaLevel), W, H);
    col.forEach((k, i) => {
      const x = i * 2, top = yOf(k.e);
      // rock strata: bands that follow the surface loosely, darker with depth
      const layers = ['#8b7355', '#6f5d4a', '#5a4b40', '#463c36', '#352e2c', '#5b2a1c'];
      layers.forEach((color, li) => { ctx.fillStyle = color; const y0 = top + li * 22 + Math.sin(i * 0.05 + li) * 5 * li; ctx.fillRect(x, li === 0 ? top : y0, 2, H); });
      // caves: hollows in the second layer
      if (k.e > cells.seaLevel && Math.sin(i * 0.37) * Math.sin(i * 0.11 + 2) > 0.72) { ctx.fillStyle = '#14100e'; ctx.fillRect(x, top + 30 + Math.sin(i * 0.2) * 6, 2, 7); }
      if (k.lava > 0.3) { ctx.fillStyle = '#ff7a2a'; ctx.fillRect(x, top, 2, 40); }
      if (k.e > cells.seaLevel) {
        // soil, roots and what grows on top
        if (k.veg > 0.05) { ctx.fillStyle = '#3d2f22'; ctx.fillRect(x, top, 2, 3 + k.veg * 4); ctx.fillStyle = '#6d5a3a'; if (i % 5 === 0) ctx.fillRect(x, top + 2, 1, 4 + k.canopy * 18); }
        if (k.veg > 0.1) { ctx.fillStyle = k.canopy > 0.45 ? '#2f7a3c' : '#7fae4a'; ctx.fillRect(x, top - 2 - k.canopy * 16 * k.veg, 2, 2 + k.canopy * 16 * k.veg); }
        if (k.snow > 1) { ctx.fillStyle = '#eef4fb'; ctx.fillRect(x, top - Math.min(14, k.snow * 0.5), 2, Math.min(14, k.snow * 0.5)); }
      }
    });
    ctx.fillStyle = '#ece7dbaa'; ctx.font = "11px 'Atkinson Hyperlegible Next Variable', sans-serif";
    ctx.fillText('west', 8, 16); ctx.fillText('east', W - 38, 16); ctx.fillText('sea level', 8, yOf(cells.seaLevel) - 4);
  };
  actions.rewind = (index) => send({ type: 'rewind', index });
  // far enough for any world to get there if it ever will; the worker stops at the age asked for
  actions.beginIn = (key) => {
    const age = state.ready?.ages.find((a) => a.key === key);
    if (!age || !state.ready) return;
    // another world than the one on screen: the page is opened again on that world, in that age
    if (seed !== state.ready.seed) { const q = new URLSearchParams(location.search); q.set('seed', state.ready.seed); q.set('age', key); q.delete('slot'); q.delete('fresh'); location.search = q.toString(); return; }
    update({ readyBusy: `Opening the ${age.name}…` });
    void loadReadyAge(seed, age, (share) => update({ readyBusy: `Opening the ${age.name}… ${Math.round(share * 100)}%` }))
      .then((save) => { setSpeed(age.towns > 0 ? HISTORY_SPEED - 1 : HISTORY_SPEED + 1); showCityOnArrival = age.towns > 0; send({ type: 'load', save }); update({ readyBusy: '', panel: 'none', notice: `${age.name}: the world as it stood in the first year of that age.` }); fadeNotice(6000); })
      .catch((err) => { update({ readyBusy: '', notice: `That age could not be opened: ${err instanceof Error ? err.message : String(err)}` }); fadeNotice(8000); });
  };
  actions.skipTo = (to) => send(typeof to === 'string' ? { type: 'warp', years: 1.5e9, untilMark: to, through: true } : to < 0 ? { type: 'warp', stop: true } : { type: 'warp', years: 1.5e9, untilEra: to });
  update({ colorblind: store.get('genesis:cb') === '1', earthNotes: store.get('genesis:earth') === '1' });
  actions.setEarthNotes = (on) => { update({ earthNotes: on }); store.set('genesis:earth', on ? '1' : '0'); };

  // flat map: an equirectangular picture of the planet as it is painted right now
  let mapCells: Int32Array | null = null;
  // ---- their map of the world (system E29): what one country knows of the world, and how wrongly it draws it
  let believed: { key: string; known: Float32Array; share: number; shift: number } | null = null;
  /** What each canvas last had drawn on it as a country's own map (see `drawBelievedOn`); cleared when anything else is drawn there. */
  const drawnBelieved = new WeakMap<HTMLCanvasElement, string>();
  const BELIEVED_REDRAW_YEARS = 40;
  const drawBelievedOn = (cv: HTMLCanvasElement, realm: (typeof state.realms)[number]): void => {
    const colors = scene.planet?.cellColors, ctx = cv.getContext('2d'), chart = realm.charting;
    if (!colors || !ctx || !chart) return;
    const W = cv.width, H = cv.height;
    const cells = lookupFor(W, H);
    const elev = scene.planet!.elevation, sea = state.stats?.seaLevel ?? 0, pos = grid.pos;
    const capital = state.settlements.find((t) => t.id === realm.capital);
    // their own country is in the middle of their map
    const shift = capital ? grid.lon[capital.cell]! : 0;
    const mine = state.settlements.filter((t) => t.ruined < 0 && t.nation === realm.id).slice(0, 160);
    const touch = new Set(realm.contacts ?? []);
    const theirs = state.settlements.filter((t) => t.ruined < 0 && t.nation !== undefined && touch.has(t.nation)).slice(0, 160);
    const ports = mine.filter((t) => { for (let j = 0; j < grid.ncount[t.cell]!; j++) if (elev[grid.neighbors[t.cell * 6 + j]!]! <= sea) return true; return false; });
    // what they know of each place: worked out on a coarser grid, and only when their towns or their knowledge change
    const w = W >> 1, h = H >> 1;
    const key = `${realm.id}|${mine.length}|${theirs.length}|${ports.length}|${chart.reach.toFixed(2)}|${chart.sea.toFixed(2)}|${chart.skill.toFixed(2)}|${w}`;
    // The panel asks for the map again every second and a half, to follow the world. A country's own map changes
    // when its towns or its knowledge do, not with the seasons: drawn afresh each time it cost seventy thousandths of
    // a second on a fast machine, every time, for a picture that was the same. It is now drawn when what it shows
    // has changed (its towns, its neighbours', its charting, the sea, its sea monsters), and once in forty years
    // besides for the slow wear of its own writing.
    const sig = `${key}|${W}x${H}|${capital?.cell ?? -1}|${sea.toFixed(2)}|${(realm.monsters ?? []).length}|${realm.name}|${Math.floor((state.stats?.simYear ?? 0) / BELIEVED_REDRAW_YEARS)}`;
    if (drawnBelieved.get(cv) === sig) return;
    drawnBelieved.set(cv, sig);
    if (!believed || believed.key !== key) {
      const known = new Float32Array(w * h);
      const nearest = (list: typeof mine, x: number, y: number, z: number): number => { let best = -2; for (const t of list) { const d = pos[t.cell * 3]! * x + pos[t.cell * 3 + 1]! * y + pos[t.cell * 3 + 2]! * z; if (d > best) best = d; } return best < -1 ? Infinity : Math.acos(Math.min(1, best)); };
      let sum = 0, weight = 0;
      for (let y = 0; y < h; y++) {
        const lat = (0.5 - (y + 0.5) / h) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
        for (let x = 0; x < w; x++) {
          const lon = ((x + 0.5) / w) * Math.PI * 2 - Math.PI + shift;
          const px = cl * Math.cos(lon), pz = cl * Math.sin(lon);
          const k = chart.skill >= 1 ? 1 : knownAt(nearest(mine, px, sl, pz), nearest(ports, px, sl, pz), nearest(theirs, px, sl, pz), chart);
          known[y * w + x] = k;
          sum += (k > 0.12 ? 1 : 0) * cl; weight += cl;
        }
      }
      believed = { key, known, share: weight ? sum / weight : 0, shift };
    }
    const known = believed.known;
    const img = ctx.createImageData(W, H);
    const paper = [217, 201, 163], spot: [number, number, number] = [0, 0, 0];
    const wetAt = new Uint8Array(W * H), seen = new Uint8Array(W * H);
    // how they colour what they know: ink and a wash early, the true colours once they can print them
    const wash = Math.min(1, chart.skill * 1.3);
    for (let y = 0; y < H; y++) {
      const lat = (0.5 - (y + 0.5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
      for (let x = 0; x < W; x++) {
        const i = y * W + x, k = known[Math.min(h - 1, y >> 1) * w + Math.min(w - 1, x >> 1)]!;
        let r = paper[0]!, g = paper[1]!, b = paper[2]!;
        if (k > 0.12) {
          const lon = ((x + 0.5) / W) * Math.PI * 2 - Math.PI + shift;
          believedSpot(cl * Math.cos(lon), sl, cl * Math.sin(lon), k, chart, realm.id * 7919 + 13, spot);
          // (which cell of the true world their map shows here)
          const tl = Math.atan2(spot[2], spot[0]), tb = Math.asin(Math.max(-1, Math.min(1, spot[1])));
          const tx = Math.min(W - 1, Math.max(0, Math.floor(((tl + Math.PI) / (Math.PI * 2)) * W))), ty = Math.min(H - 1, Math.max(0, Math.floor((0.5 - tb / Math.PI) * H)));
          const c = cells[ty * W + tx]!;
          const wet = elev[c]! <= sea;
          wetAt[i] = wet ? 1 : 2; seen[i] = 1;
          const strength = Math.min(1, (k - 0.12) / 0.4);
          const tr = wet ? 150 : Math.pow(Math.min(1, colors[c * 3]!), 0.45) * 255, tg = wet ? 176 : Math.pow(Math.min(1, colors[c * 3 + 1]!), 0.45) * 255, tb2 = wet ? 186 : Math.pow(Math.min(1, colors[c * 3 + 2]!), 0.45) * 255;
          // (an early map is one ochre for land and a pale wash for water)
          const lr = wet ? 176 : 172 + (tr - 172) * wash, lg = wet ? 190 : 150 + (tg - 150) * wash, lb = wet ? 184 : 104 + (tb2 - 104) * wash;
          r += (lr - r) * strength; g += (lg - g) * strength; b += (lb - b) * strength;
        }
        img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
      }
    }
    // coasts in ink, and the edge of what is known as a dotted line
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const i = y * W + x;
      if (seen[i] && ((seen[i + 1] && wetAt[i] !== wetAt[i + 1]) || (seen[i + W] && wetAt[i] !== wetAt[i + W]))) { img.data[i * 4] = 74; img.data[i * 4 + 1] = 52; img.data[i * 4 + 2] = 34; }
      else if ((seen[i] !== seen[i + 1] || seen[i] !== seen[i + W]) && (x + y) % 3 === 0) { img.data[i * 4] = 128; img.data[i * 4 + 1] = 104; img.data[i * 4 + 2] = 78; }
    }
    ctx.putImageData(img, 0, 0);
    // lands that are on the map and not in the world (system E29): drawn beyond the edge of what they know, in a
    // lighter hand than what they have seen, and rubbed out as they learn better
    const tales = inventedLands((realm.id + 1) * 7919, believed.share, chart, (u, v) => { const x = Math.floor(u * W), y = Math.floor(v * H); return x >= 0 && y >= 0 && x < W && y < H && !seen[y * W + x]; });
    if (tales.length) {
      ctx.save();
      ctx.strokeStyle = 'rgba(74, 52, 34, 0.5)'; ctx.fillStyle = 'rgba(186, 160, 110, 0.4)'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]);
      for (const land of tales) {
        ctx.beginPath();
        land.outline.forEach(([u, v], k) => { if (k) ctx.lineTo(u * W, v * H); else ctx.moveTo(u * W, v * H); });
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(74, 52, 34, 0.7)'; ctx.font = 'italic 9px Georgia, serif';
      ctx.fillText('said to lie here', Math.min(W - 70, tales[0]!.u * W - 26), Math.min(H - 4, (tales[0]!.v + tales[0]!.r * 2) * H + 12));
      ctx.restore();
    }
    const place = (cell: number): [number, number] => { let u = (grid.lon[cell]! - shift + Math.PI) / (Math.PI * 2); u -= Math.floor(u); return [u * W, (0.5 - grid.lat[cell]! / Math.PI) * H]; };
    // towns: their own filled, those they have heard of hollow
    ctx.lineWidth = 1;
    for (const t of theirs) { const [x, y] = place(t.cell); ctx.strokeStyle = '#4a3422'; ctx.strokeRect(x - 1.5, y - 1.5, 3, 3); }
    for (const t of mine) { const [x, y] = place(t.cell); ctx.fillStyle = t.id === realm.capital ? '#8a1c10' : '#4a3422'; ctx.fillRect(x - 1.5, y - 1.5, t.id === realm.capital ? 4 : 3, t.id === realm.capital ? 4 : 3); }
    // the great animals of the sea their sailors have met, drawn where they were met (or as near as the map allows)
    ctx.strokeStyle = '#4a3422'; ctx.fillStyle = '#4a3422'; ctx.font = 'italic 10px Georgia, serif';
    for (const m of realm.monsters ?? []) {
      const [x, y] = place(m.cell);
      const s = 7 + 9 * m.size;
      ctx.beginPath();
      // a long back out of the water in three humps, a head at one end and a fluke at the other
      for (let k = 0; k < 3; k++) ctx.arc(x - s + k * s, y, s * 0.5, Math.PI, 0);
      ctx.moveTo(x + s * 1.5, y); ctx.quadraticCurveTo(x + s * 2.1, y - s * 0.9, x + s * 2.5, y - s * 0.5);
      ctx.moveTo(x - s * 1.5, y); ctx.lineTo(x - s * 2.1, y - s * 0.6); ctx.moveTo(x - s * 1.5, y); ctx.lineTo(x - s * 2.2, y + s * 0.1);
      ctx.stroke();
      ctx.fillText(m.name, Math.min(W - 90, Math.max(4, x - s)), Math.min(H - 4, y + s * 0.9 + 9));
    }
    // (system E29 with E23) a people that writes puts names on its map in its own signs: its own name under the
    // title, and beside the chief town of each country it knows, that country's name as this people writes it
    if (realm.script && typeof Path2D !== 'undefined') {
      const script = realm.script, wear = wearAt(script, state.stats?.simYear ?? script.born);
      const ink = (meanings: string[], x: number, y: number, size: number): void => {
        ctx.save();
        ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = Math.max(1, size / 14); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        meanings.forEach((m, k) => { ctx.save(); ctx.translate(x + k * (size + 2), y); ctx.stroke(new Path2D(signPath(m, script, wear, size))); ctx.restore(); });
        ctx.restore();
      };
      let named = 0;
      for (const other of state.realms) {
        if (named >= 14 || other.id === realm.id || other.ended >= 0 || !touch.has(other.id) || !other.signs || !other.signs.length) continue;
        const cap = theirs.find((t) => t.id === other.capital);
        if (!cap) continue;
        const [x, y] = place(cap.cell), signs = other.signs.slice(0, 3);
        ink(signs, Math.min(W - signs.length * 12 - 4, x + 4), Math.max(2, Math.min(H - 12, y - 5)), 10);
        named++;
      }
      if (realm.signs && realm.signs.length) {
        const signs = realm.signs.slice(0, 5), wide = signs.length * 19 + 10;
        ctx.fillStyle = 'rgba(217, 201, 163, 0.88)'; ctx.fillRect(8, 40, wide, 24); ctx.strokeStyle = '#4a3422'; ctx.lineWidth = 1; ctx.strokeRect(8.5, 40.5, wide, 24);
        ink(signs, 14, 44, 17);
      }
    }
    // the title, in a box in the corner
    ctx.fillStyle = 'rgba(217, 201, 163, 0.88)'; ctx.fillRect(8, 8, 190, 30); ctx.strokeStyle = '#4a3422'; ctx.strokeRect(8.5, 8.5, 190, 30);
    ctx.fillStyle = '#3a2a1c'; ctx.font = '600 12px Georgia, serif'; ctx.fillText(`The world, by ${realm.name}`, 14, 22);
    ctx.font = '10px Georgia, serif'; ctx.fillText(`${Math.round(believed.share * 100)}% of it known to them`, 14, 34);
    update({ mapNote: `${describeMap(believed.share, chart)}${tales.length ? ` Beyond the edge of what they know they have drawn ${tales.length === 1 ? 'a land' : `${tales.length} lands`} that travellers tell of and no one has seen.` : ''}` });
  };
  const drawMapOn = (cv: HTMLCanvasElement, bare: boolean): void => {
    const mapRealm = !bare && state.mapOf >= 0 ? state.realms.find((r) => r.id === state.mapOf && r.ended < 0 && r.charting) : undefined;
    if (mapRealm) { drawBelievedOn(cv, mapRealm); return; }
    drawnBelieved.delete(cv);
    const colors = scene.planet?.cellColors;
    const ctx = cv.getContext('2d');
    if (!colors || !ctx) return;
    const W = cv.width, H = cv.height;
    if (!mapCells) {
      mapCells = new Int32Array(W * H);
      let c = 0;
      for (let y = 0; y < H; y++) {
        const lat = (0.5 - (y + 0.5) / H) * Math.PI;
        for (let x = 0; x < W; x++) {
          const lon = ((x + 0.5) / W) * Math.PI * 2 - Math.PI;
          c = nearestCell(grid, Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon), c);
          mapCells[y * W + x] = c;
        }
      }
    }
    const img = ctx.createImageData(W, H);
    const sea = state.stats?.seaLevel ?? 0;
    const elev = scene.planet!.elevation;
    // (the colour of one cell on a flat map, written into an image at pixel i)
    const paint = (data: Uint8ClampedArray, i: number, c: number): void => {
      const wet = elev[c]! <= sea && state.overlay === 'none';
      // linear to display, with the sea drawn in blue by depth
      const r = wet ? 0.02 : colors[c * 3]!, g = wet ? 0.1 + Math.max(0, 0.25 + elev[c]! * 0.06) : colors[c * 3 + 1]!, b = wet ? 0.3 + Math.max(0, 0.3 + elev[c]! * 0.06) : colors[c * 3 + 2]!;
      data[i * 4] = Math.pow(Math.min(1, r), 0.45) * 255;
      data[i * 4 + 1] = Math.pow(Math.min(1, g), 0.45) * 255;
      data[i * 4 + 2] = Math.pow(Math.min(1, b), 0.45) * 255;
      data[i * 4 + 3] = 255;
    };
    for (let i = 0; i < W * H; i++) paint(img.data, i, mapCells[i]!);
    ctx.putImageData(img, 0, 0);
    if (bare) return;
    /**
     * A close look at one part of the world, drawn in a box on the map: the land within `radius` radians of the middle
     * of the given cells, with the towns there as dots. Returns where a cell falls in the box (or null if outside), so
     * that whatever the view is about can be drawn on it.
     */
    const closeLook = (cells: number[], radius: number, bx: number, by: number, bw: number, bh: number): ((cell: number) => [number, number] | null) => {
      let cx = 0, cy = 0, cz = 0;
      for (const c of cells) { cx += grid.pos[c * 3]!; cy += grid.pos[c * 3 + 1]!; cz += grid.pos[c * 3 + 2]!; }
      const cl = Math.hypot(cx, cy, cz) || 1; cx /= cl; cy /= cl; cz /= cl;
      // east and north at the middle
      let ex = -cz, ey = 0, ez = cx; const el = Math.hypot(ex, ey, ez) || 1; ex /= el; ey /= el; ez /= el;
      const nx = cy * ez - cz * ey, ny = cz * ex - cx * ez, nz = cx * ey - cy * ex;
      const k = Math.tan(radius), half = bw / 2;
      const box = ctx.createImageData(bw, bh);
      let hint = cells[0] ?? 0;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const u = ((x + 0.5 - half) / half) * k, v = ((bh / 2 - y - 0.5) / half) * k;
        const dx = cx + u * ex + v * nx, dy = cy + u * ey + v * ny, dz = cz + u * ez + v * nz, dl = Math.hypot(dx, dy, dz);
        hint = nearestCell(grid, dx / dl, dy / dl, dz / dl, hint);
        paint(box.data, y * bw + x, hint);
      }
      ctx.putImageData(box, bx, by);
      ctx.fillStyle = 'rgba(6, 8, 14, 0.35)'; ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      const project = (cell: number): [number, number] | null => {
        const px = grid.pos[cell * 3]!, py = grid.pos[cell * 3 + 1]!, pz = grid.pos[cell * 3 + 2]!;
        const d = px * cx + py * cy + pz * cz;
        if (d <= 0.2) return null;
        const u = (px * ex + py * ey + pz * ez) / d / k, v = (px * nx + py * ny + pz * nz) / d / k;
        const x = bx + half + u * half, y = by + bh / 2 - v * half;
        return x < bx + 3 || x > bx + bw - 3 || y < by + 3 || y > by + bh - 3 ? null : [x, y];
      };
      ctx.fillStyle = '#ffd27a';
      for (const st of state.settlements) { if (st.ruined >= 0) continue; const q = project(st.cell); if (q) ctx.fillRect(q[0] - 1.5, q[1] - 1.5, 3, 3); }
      return project;
    };
    // ---- trade routes, coloured by what they carry (system E31): from each country's capital to its buyer's
    if (state.mapOf === -2) {
      ctx.fillStyle = 'rgba(6, 8, 14, 0.45)'; ctx.fillRect(0, 0, W, H);
      const capOf = (id: number) => { const r = state.realms.find((x) => x.id === id); return r ? state.settlements.find((t) => t.id === r.capital) : undefined; };
      ctx.lineCap = 'round';
      const used = new Set<string>();
      for (const r of state.realms) {
        if (r.ended >= 0 || !r.trade) continue;
        const a = capOf(r.id), b = capOf(r.trade.to);
        if (!a || !b) continue;
        used.add(r.trade.good);
        // the short way round the globe, as a curve of a dozen steps (a route that crosses the edge of the map is drawn in two pieces)
        const pa = [grid.pos[a.cell * 3]!, grid.pos[a.cell * 3 + 1]!, grid.pos[a.cell * 3 + 2]!], pb = [grid.pos[b.cell * 3]!, grid.pos[b.cell * 3 + 1]!, grid.pos[b.cell * 3 + 2]!];
        ctx.strokeStyle = GOOD_COLOUR[r.trade.good as keyof typeof GOOD_COLOUR] ?? '#fff'; ctx.lineWidth = 2.2;
        ctx.beginPath();
        let last = -1;
        for (let k = 0; k <= 14; k++) {
          const t = k / 14, x = pa[0]! + (pb[0]! - pa[0]!) * t, y = pa[1]! + (pb[1]! - pa[1]!) * t, z = pa[2]! + (pb[2]! - pa[2]!) * t, l = Math.hypot(x, y, z) || 1;
          const u = ((Math.atan2(z / l, x / l) + Math.PI) / (Math.PI * 2)) * W, v = (0.5 - Math.asin(y / l) / Math.PI) * H;
          if (last < 0 || Math.abs(u - last) > W / 2) ctx.moveTo(u, v); else ctx.lineTo(u, v);
          last = u;
        }
        ctx.stroke();
        // an arrowhead at the buyer's end
        const ux = ((grid.lon[b.cell]! + Math.PI) / (Math.PI * 2)) * W, uy = (0.5 - grid.lat[b.cell]! / Math.PI) * H;
        ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(ux, uy, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      // the key: one swatch for each good being carried
      let kx = 10;
      ctx.font = '11px system-ui, sans-serif';
      for (const good of used) { ctx.fillStyle = GOOD_COLOUR[good as keyof typeof GOOD_COLOUR] ?? '#fff'; ctx.fillRect(kx, H - 18, 12, 8); ctx.fillStyle = '#ece7db'; ctx.fillText(good, kx + 16, H - 10); kx += 22 + ctx.measureText(good).width + 10; }
      update({ mapNote: used.size ? `${state.realms.filter((r) => r.ended < 0 && r.trade).length} countries have a chief trade. Each line runs from the seller's capital to the buyer's, in the colour of what is carried.` : 'No country is selling anything to another yet.' });
    }
    // ---- a war, battle by battle (system E33): each meeting numbered where it was fought, joined in order
    if (state.mapOf === -3) {
      ctx.fillStyle = 'rgba(6, 8, 14, 0.45)'; ctx.fillRect(0, 0, W, H);
      const war = (state.wars ?? []).find((w) => w.id === state.warShown);
      if (war) {
        const fought = war.battles.filter((b) => b.cell >= 0);
        // how far apart the meetings lie: at the size of a real world a whole war is often one dot on the map of everything
        let spread = 0;
        for (const a of fought) for (const b of fought) { const d = Math.acos(Math.max(-1, Math.min(1, grid.pos[a.cell * 3]! * grid.pos[b.cell * 3]! + grid.pos[a.cell * 3 + 1]! * grid.pos[b.cell * 3 + 1]! + grid.pos[a.cell * 3 + 2]! * grid.pos[b.cell * 3 + 2]!))); if (d > spread) spread = d; }
        const marks = (place: (cell: number) => [number, number] | null, wrap: boolean): void => {
          const at = fought.map((b) => ({ b, p: place(b.cell) })).filter((x): x is { b: typeof x.b; p: [number, number] } => !!x.p).map(({ b, p }) => ({ b, x: p[0], y: p[1] }));
          // (meetings at the same town are fanned out a little so that each number can be read)
          const seen = new Map<number, number>();
          for (const p of at) { const k = seen.get(p.b.cell) ?? 0; seen.set(p.b.cell, k + 1); p.x += k * 9; p.y -= k * 5; }
          ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 3]); ctx.beginPath();
          at.forEach((p, i) => { if (i === 0 || (wrap && Math.abs(p.x - at[i - 1]!.x) > W / 2)) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
          ctx.stroke(); ctx.setLineDash([]);
          ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          at.forEach((p) => {
            ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
            ctx.fillStyle = p.b.winner === 0 ? '#e0563a' : '#4f8fe0'; ctx.fill();
            ctx.strokeStyle = p.b.taken ? '#fff' : '#00000088'; ctx.lineWidth = p.b.taken ? 1.8 : 1; ctx.stroke();
            ctx.fillStyle = '#fff'; ctx.fillText(String(war.battles.indexOf(p.b) + 1), p.x, p.y + 0.5);
          });
          ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
        };
        const world = (cell: number): [number, number] => [((grid.lon[cell]! + Math.PI) / (Math.PI * 2)) * W, (0.5 - grid.lat[cell]! / Math.PI) * H];
        if (fought.length && spread < 0.9) {
          // one ring on the map of the world where it was fought, and a close look beside it
          const [wx, wy] = world(fought[0]!.cell);
          const bw = Math.round(W * 0.42), bh = Math.round(H * 0.62), bx = wx < W / 2 ? W - bw - 8 : 8, by = 8;
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(wx, wy, 9, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(wx + (bx > wx ? 9 : -9), wy); ctx.lineTo(bx > wx ? bx : bx + bw, by + bh / 2); ctx.stroke();
          marks(closeLook(fought.map((b) => b.cell), Math.max(0.05, spread * 0.7 + 0.03), bx, by, bw, bh), false);
        } else marks(world, true);
        ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
      }
    }
    // ---- ideas of how to rule (system E35): a filled disc on every town of a country governed by an idea, a ring
    // (wider as more of its people hold it) where one is gaining ground
    if (state.mapOf === -4) {
      ctx.fillStyle = 'rgba(6, 8, 14, 0.45)'; ctx.fillRect(0, 0, W, H);
      const used = new Set<Idea>();
      let ruled = 0, rising = 0;
      // (in a world of many countries every town of every one is a blur: each country is then marked at its capital alone)
      const crowded = state.realms.filter((r) => r.ended < 0).length > 40;
      for (const r of state.realms) {
        if (r.ended >= 0 || (!r.idea && !r.creed)) continue;
        if (r.creed) ruled++;
        if (r.idea) rising++;
        for (const st of state.settlements) {
          if (st.nation !== r.id || st.ruined >= 0 || (crowded && st.id !== r.capital)) continue;
          const x = ((grid.lon[st.cell]! + Math.PI) / (Math.PI * 2)) * W, y = (0.5 - grid.lat[st.cell]! / Math.PI) * H;
          if (r.creed) { used.add(r.creed.kind as Idea); ctx.globalAlpha = 0.6; ctx.fillStyle = IDEA_COLOUR[r.creed.kind as Idea] ?? '#fff'; ctx.beginPath(); ctx.arc(x, y, st.id === r.capital ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
          if (r.idea) { used.add(r.idea.kind as Idea); ctx.strokeStyle = IDEA_COLOUR[r.idea.kind as Idea] ?? '#fff'; ctx.lineWidth = crowded ? 1.3 : 1.8; ctx.beginPath(); ctx.arc(x, y, (crowded ? 3.5 : 4) + (crowded ? 5 : 9) * r.idea.share, 0, Math.PI * 2); ctx.stroke(); }
        }
      }
      let kx = 10;
      ctx.font = '11px system-ui, sans-serif';
      for (const k of used) { ctx.fillStyle = IDEA_COLOUR[k]; ctx.fillRect(kx, H - 18, 12, 8); ctx.fillStyle = '#ece7db'; ctx.fillText(IDEA_LABEL[k], kx + 16, H - 10); kx += 22 + ctx.measureText(IDEA_LABEL[k]).width + 10; }
      update({ mapNote: ruled + rising ? `${ruled} ${ruled === 1 ? 'country is' : 'countries are'} governed by an idea its people rose for (filled). In ${rising} an idea is gaining ground (a ring, wider as more hold it). The colour is what the idea wants: who should rule.` : 'No one has had an idea yet about how a country should be run, other than the way it is.' });
    }
    // ---- a great war (system E40): the towns of one side in red and of the other in blue, as they stand now, and the
    // seat of what the peace set up ringed in white
    if (state.mapOf === -7) {
      ctx.fillStyle = 'rgba(6, 8, 14, 0.5)'; ctx.fillRect(0, 0, W, H);
      const great = (state.greatWars ?? []).find((g) => g.id === state.greatShown);
      if (great) {
        const dot = (cell: number, colour: string, r: number): void => { const x = ((grid.lon[cell]! + Math.PI) / (Math.PI * 2)) * W, y = (0.5 - grid.lat[cell]! / Math.PI) * H; ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
        great.sides.forEach((side, k) => { for (const c of side.cells) dot(c, k === 0 ? '#e0563a' : '#4f8fe0', 4); });
        // the map as the peace left it: every town that has a new flag because of this war, squared in white
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
        for (const t of great.taken ?? []) { const x = ((grid.lon[t.cell]! + Math.PI) / (Math.PI * 2)) * W, y = (0.5 - grid.lat[t.cell]! / Math.PI) * H; ctx.strokeRect(x - 6.5, y - 6.5, 13, 13); }
        for (const i of great.institutions.slice(0, 1)) if (i.cell >= 0) { const x = ((grid.lon[i.cell]! + Math.PI) / (Math.PI * 2)) * W, y = (0.5 - grid.lat[i.cell]! / Math.PI) * H; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke(); }
        let kx = 10;
        ctx.font = '11px system-ui, sans-serif';
        for (const [c, label] of [['#e0563a', 'those who began it, and their friends'], ['#4f8fe0', 'those it was begun against, and theirs']] as const) { ctx.fillStyle = c; ctx.fillRect(kx, H - 18, 12, 8); ctx.fillStyle = '#ece7db'; ctx.fillText(label, kx + 16, H - 10); kx += 22 + ctx.measureText(label).width + 10; }
        if (great.institutions.length) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(kx + 5, H - 14, 5, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#ece7db'; ctx.fillText('where the peace was made', kx + 15, H - 10); kx += 22 + ctx.measureText('where the peace was made').width + 10; }
        if ((great.taken ?? []).length) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.strokeRect(kx, H - 19, 10, 10); ctx.fillStyle = '#ece7db'; ctx.fillText('a new flag', kx + 15, H - 10); }
      }
    }
    // ---- a plague, town by town (system E37): the ways trade travels drawn faintly, and over them the way the sickness
    // went, from each town to the next, redder the earlier it was reached
    if (state.mapOf === -6) {
      ctx.fillStyle = 'rgba(6, 8, 14, 0.5)'; ctx.fillRect(0, 0, W, H);
      const at = (cell: number): [number, number] => [((grid.lon[cell]! + Math.PI) / (Math.PI * 2)) * W, (0.5 - grid.lat[cell]! / Math.PI) * H];
      const seg = (a: number, b: number): void => {
        const pa = [grid.pos[a * 3]!, grid.pos[a * 3 + 1]!, grid.pos[a * 3 + 2]!], pb = [grid.pos[b * 3]!, grid.pos[b * 3 + 1]!, grid.pos[b * 3 + 2]!];
        ctx.beginPath();
        let last = -1;
        for (let k = 0; k <= 10; k++) {
          const t = k / 10, x = pa[0]! + (pb[0]! - pa[0]!) * t, y = pa[1]! + (pb[1]! - pa[1]!) * t, z = pa[2]! + (pb[2]! - pa[2]!) * t, l = Math.hypot(x, y, z) || 1;
          const u = ((Math.atan2(z / l, x / l) + Math.PI) / (Math.PI * 2)) * W, v = (0.5 - Math.asin(y / l) / Math.PI) * H;
          if (last < 0 || Math.abs(u - last) > W / 2) ctx.moveTo(u, v); else ctx.lineTo(u, v);
          last = u;
        }
        ctx.stroke();
      };
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(236, 231, 219, 0.28)'; ctx.lineWidth = 1;
      for (const w of state.plagueWays) seg(w.a, w.b);
      const plague = (state.plagues ?? []).find((p) => p.id === state.plagueShown);
      if (plague && plague.steps.length) {
        const y0 = plague.began, y1 = Math.max(y0 + 1, ...plague.steps.map((x) => x.year));
        const colour = (year: number): string => { const t = (year - y0) / (y1 - y0); return `rgb(${Math.round(232 - 30 * t)}, ${Math.round(70 + 130 * t)}, ${Math.round(58 + 110 * t)})`; };
        for (const st of plague.steps) {
          if (st.from < 0) continue;
          ctx.strokeStyle = colour(st.year); ctx.lineWidth = st.via === 'foot' ? 1 : 2.2; ctx.setLineDash(st.via === 'foot' ? [2, 3] : []);
          seg(st.from, st.cell);
        }
        ctx.setLineDash([]);
        for (const st of plague.steps) {
          const [x, y] = at(st.cell);
          ctx.fillStyle = colour(st.year); ctx.beginPath(); ctx.arc(x, y, st.from < 0 ? 6 : 2.5 + 6 * st.dead, 0, Math.PI * 2); ctx.fill();
          if (st.shut) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.strokeRect(x - 6, y - 6, 12, 12); }
          if (st.from < 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 8.5, 0, Math.PI * 2); ctx.stroke(); }
        }
        let kx = 10;
        ctx.font = '11px system-ui, sans-serif';
        for (const [c, label] of [[colour(y0), 'reached first'], [colour(y1), 'reached last'], ['rgba(236, 231, 219, 0.5)', 'a way trade travels']] as const) { ctx.fillStyle = c; ctx.fillRect(kx, H - 18, 12, 8); ctx.fillStyle = '#ece7db'; ctx.fillText(label, kx + 16, H - 10); kx += 22 + ctx.measureText(label).width + 10; }
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.strokeRect(kx, H - 19, 10, 10); ctx.fillStyle = '#ece7db'; ctx.fillText('gates shut', kx + 15, H - 10);
      }
    }
    // ---- colonies overseas, and the countries born of them (system E36): a line from the mother country's capital to
    // each colony's chief town, dashed while it is held, red while it is fought over, solid once it is a country
    if (state.mapOf === -5) {
      ctx.fillStyle = 'rgba(6, 8, 14, 0.45)'; ctx.fillRect(0, 0, W, H);
      const townOf = (id: number) => state.settlements.find((t) => t.id === id);
      const capOf = (id: number) => { const r = state.realms.find((x) => x.id === id); return r ? townOf(r.capital) : undefined; };
      const line = (a: number, b: number, colour: string, dash: number[], width: number): void => {
        const pa = [grid.pos[a * 3]!, grid.pos[a * 3 + 1]!, grid.pos[a * 3 + 2]!], pb = [grid.pos[b * 3]!, grid.pos[b * 3 + 1]!, grid.pos[b * 3 + 2]!];
        ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.lineCap = 'round';
        ctx.beginPath();
        let last = -1;
        for (let k = 0; k <= 14; k++) {
          const t = k / 14, x = pa[0]! + (pb[0]! - pa[0]!) * t, y = pa[1]! + (pb[1]! - pa[1]!) * t, z = pa[2]! + (pb[2]! - pa[2]!) * t, l = Math.hypot(x, y, z) || 1;
          const u = ((Math.atan2(z / l, x / l) + Math.PI) / (Math.PI * 2)) * W, v = (0.5 - Math.asin(y / l) / Math.PI) * H;
          if (last < 0 || Math.abs(u - last) > W / 2) ctx.moveTo(u, v); else ctx.lineTo(u, v);
          last = u;
        }
        ctx.stroke(); ctx.setLineDash([]);
        const ux = ((grid.lon[b]! + Math.PI) / (Math.PI * 2)) * W, uy = (0.5 - grid.lat[b]! / Math.PI) * H;
        ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(ux, uy, 3.6, 0, Math.PI * 2); ctx.fill();
      };
      let held = 0, fighting = 0, free = 0;
      for (const r of state.realms) {
        if (r.ended >= 0) continue;
        const home = townOf(r.capital);
        if (home) for (const c of r.colonies ?? []) { const seat = townOf(c.seat); if (seat) { line(home.cell, seat.cell, '#f0c060', [5, 4], 1.4 + 1.6 * Math.min(1, c.identity)); held++; } }
        if (r.colonyOf && home) {
          const from = capOf(r.colonyOf.mother), alive = state.realms.some((x) => x.id === r.colonyOf!.mother && x.ended < 0);
          if (r.colonyOf.freed < 0) fighting++; else free++;
          if (from && alive) line(from.cell, home.cell, r.colonyOf.freed < 0 ? '#e0563a' : '#62c98a', r.colonyOf.freed < 0 ? [2, 4] : [], 2.2);
          else { const ux = ((grid.lon[home.cell]! + Math.PI) / (Math.PI * 2)) * W, uy = (0.5 - grid.lat[home.cell]! / Math.PI) * H; ctx.fillStyle = '#62c98a'; ctx.beginPath(); ctx.arc(ux, uy, 3.6, 0, Math.PI * 2); ctx.fill(); }
        }
      }
      let kx = 10;
      ctx.font = '11px system-ui, sans-serif';
      for (const [colour, label] of [['#f0c060', 'a colony (thicker as its people grow apart)'], ['#e0563a', 'fighting to be free'], ['#62c98a', 'a country born of a colony']] as const) { ctx.fillStyle = colour; ctx.fillRect(kx, H - 18, 12, 8); ctx.fillStyle = '#ece7db'; ctx.fillText(label, kx + 16, H - 10); kx += 22 + ctx.measureText(label).width + 10; }
      update({ mapNote: held + fighting + free ? `${held} ${held === 1 ? 'colony is' : 'colonies are'} held from across the water. ${fighting ? `${fighting} ${fighting === 1 ? 'is' : 'are'} fighting to be free. ` : ''}${free} living ${free === 1 ? 'country was' : 'countries were'} born of a colony. Each line runs from the mother country's capital.` : 'No country has yet planted a town across an ocean and kept it.' });
    }
    // settlements as warm dots
    ctx.fillStyle = '#ffd27a';
    for (const st of state.settlements) {
      if (st.ruined >= 0) continue;
      const x = ((grid.lon[st.cell]! + Math.PI) / (Math.PI * 2)) * W, y = (0.5 - grid.lat[st.cell]! / Math.PI) * H;
      ctx.fillRect(x - 1, y - 1, st.tech > 0.6 ? 3 : 2, st.tech > 0.6 ? 3 : 2);
    }
  };
  // one byte a cell, as a flat map of any size: a surface by biome (255 is open water), and over it, if given, how
  // different two worlds are there (the butterfly tracker)
  const lookups = new Map<string, Int32Array>();
  const lookupFor = (W: number, H: number): Int32Array => {
    const key = `${W}x${H}`;
    let m = lookups.get(key);
    if (!m) {
      m = new Int32Array(W * H);
      let c = 0;
      for (let y = 0; y < H; y++) {
        const lat = (0.5 - (y + 0.5) / H) * Math.PI;
        for (let x = 0; x < W; x++) { const lon = ((x + 0.5) / W) * Math.PI * 2 - Math.PI; c = nearestCell(grid, Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon), c); m[y * W + x] = c; }
      }
      lookups.set(key, m);
    }
    return m;
  };
  const BIOME_RGB = [[12, 44, 92], [18, 62, 120], [44, 112, 150], [214, 200, 150], [236, 240, 245], [150, 150, 130], [62, 96, 72], [62, 122, 62], [142, 162, 82], [152, 142, 92], [214, 186, 130], [182, 172, 92], [32, 102, 52], [72, 112, 92], [132, 132, 132], [84, 62, 60], [222, 232, 242], [230, 226, 212]];
  actions.drawCellBytes = (cv, bytes, over) => {
    const ctx = cv.getContext('2d');
    if (!ctx || bytes.length !== grid.count) return;
    const W = cv.width, H = cv.height, m = lookupFor(W, H);
    const img = ctx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      const c = m[i]!, b = bytes[c]!;
      let [r, g, bl] = b === 255 ? [20, 58, 112] : (BIOME_RGB[b] ?? [120, 120, 120]) as [number, number, number];
      if (over) {
        // the surface goes grey and dim; the difference glows over it
        const grey = (r + g + bl) / 3 * 0.45, d = over[c]! / 255;
        r = grey + (255 - grey) * d; g = grey + (150 - grey) * d * 0.9; bl = grey + (40 - grey) * d;
      }
      img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = bl; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  };
  // ---- the documentary maker (expansion E59): the plan is made in game/film.ts; here it is shown, and filmed
  let film: { shots: Shot[]; started: number; index: number; speedWas: number; recorder: MediaRecorder | null; board: HTMLCanvasElement | null } | null = null;
  const wrap = (ctx: CanvasRenderingContext2D, text: string, width: number): string[] => {
    const lines: string[] = [];
    let line = '';
    for (const w of text.split(' ')) { const next = line ? `${line} ${w}` : w; if (ctx.measureText(next).width > width && line) { lines.push(line); line = w; } else line = next; }
    if (line) lines.push(line);
    return lines;
  };
  actions.playFilm = (minutes, record) => {
    if (film) return;
    const shots = planFilm(state.events, minutes);
    if (!shots.length) { update({ notice: 'Nothing has happened yet to make a film of.' }); fadeNotice(3500); return; }
    film = { shots, started: performance.now(), index: -1, speedWas: state.speedIndex, recorder: null, board: null };
    setSpeed(0);
    if (record) {
      try {
        const board = document.createElement('canvas');
        board.width = 1280; board.height = 720;
        const chunks: Blob[] = [];
        const rec = new MediaRecorder(board.captureStream(30), { mimeType: 'video/webm' });
        rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        rec.onstop = () => download(URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })), `exo-planet-${seed}-documentary.webm`);
        rec.start();
        film.board = board; film.recorder = rec;
      } catch { update({ notice: 'This browser cannot record video here. The film will play without being saved.' }); fadeNotice(4000); }
    }
    update({ film: { shots, index: 0, minutes, recording: !!film.recorder }, panel: 'none', whyEvent: -1, selectedSpecies: -1, skyThing: '', creature: null });
  };
  actions.stopFilm = () => {
    if (!film) return;
    if (film.recorder && film.recorder.state !== 'inactive') film.recorder.stop();
    setSpeed(film.speedWas);
    film = null;
    scene.cam.idle = 0;
    update({ film: null });
  };
  /** One frame of the film: move to the next shot when its time comes, and paint the frame for the recording. */
  const filmFrame = (now: number): void => {
    if (!film) return;
    const seconds = (now - film.started) / 1000;
    const i = shotAt(film.shots, seconds);
    if (i < 0) { actions.stopFilm(); return; }
    const shot = film.shots[i]!;
    if (i !== film.index) {
      film.index = i;
      const e = state.events[shot.eventId];
      // near for what peoples did in one place, wide for what happened to the land and its life, the whole planet for the rest
      const lon = shot.cell >= 0 ? grid.lon[shot.cell]! : scene.cam.lon + 0.9;
      // (no two shots in a row from the same height: on a GPU the first four were all the whole planet from one distance)
      const wide = [1.0, 0.55, 1.4, 0.75][i % 4]!, whole = [2.3, 1.7, 2.9][i % 3]!;
      if (shot.cell >= 0) scene.cam.flyTo(lon, grid.lat[shot.cell]!, e && e.data && typeof e.data.nation === 'number' ? 0.3 : wide);
      else scene.cam.flyTo(lon, 0.25 * Math.sin(i * 1.7), whole);
      // a film is shot in daylight, with the sun well to one side: straight on, its glare sat in the middle of the picture
      scene.dayAngle = lon - 0.95;
      update({ film: state.film ? { ...state.film, index: i } : null });
    }
    scene.cam.idle = 100;
    const board = film.board;
    if (!board) return;
    const ctx = board.getContext('2d');
    if (!ctx) return;
    const W = board.width, H = board.height;
    // the picture, filling the frame
    const k = Math.max(W / canvas.width, H / canvas.height), w = canvas.width * k, h = canvas.height * k;
    ctx.drawImage(canvas, (W - w) / 2, (H - h) / 2, w, h);
    const shade = ctx.createLinearGradient(0, H * 0.52, 0, H);
    shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(0.45, 'rgba(0,0,0,0.6)'); shade.addColorStop(1, 'rgba(0,0,0,0.9)');
    ctx.fillStyle = shade; ctx.fillRect(0, H * 0.52, W, H * 0.48);
    // the words fade in at the start of a shot and out at its end
    const into = seconds - shot.at, left = shot.at + shot.seconds - seconds;
    ctx.globalAlpha = Math.max(0, Math.min(1, into / 0.6, left / 0.3));
    // (a dark edge round the letters: over bright cloud, half faded, they could not be read)
    ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 10;
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff6dc';
    ctx.font = "500 15px ui-monospace, monospace";
    ctx.fillText(formatYear(shot.year).toUpperCase().split('').join('\u200a'), W / 2, H - 196);
    ctx.font = "600 36px 'Atkinson Hyperlegible Next Variable', sans-serif";
    ctx.fillText(shot.title, W / 2, H - 150);
    ctx.font = "italic 400 19px 'Atkinson Hyperlegible Next Variable', sans-serif"; ctx.fillStyle = '#ece7db';
    wrap(ctx, shot.text, W * 0.78).slice(0, 4).forEach((line, n) => ctx.fillText(line, W / 2, H - 110 + n * 29));
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  };
  // ---- on the ground (expansion Section 5)
  const underView = (): number => { const hit = scene.pick(innerWidth / 2, innerHeight / 2); return hit ? scene.cellAt(hit.x, hit.y, hit.z) : -1; };
  actions.dropAnchor = (cell) => {
    const c = cell ?? underView();
    if (c < 0) { update({ notice: 'Point the view at the planet first: the anchor drops under the centre of the screen.' }); fadeNotice(3500); return; }
    update({ panel: 'ground', groundTab: 'anchor', gAnchor: null });
    send({ type: 'requestMemory', ask: { what: 'anchor', cell: c } });
  };
  actions.eyewitness = (eventId) => { update({ panel: 'ground', groundTab: 'witness', gWitness: null, whyEvent: -1 }); send({ type: 'requestMemory', ask: { what: 'witness', eventId } }); };
  actions.openMuseum = (nation) => { update({ panel: 'ground', groundTab: 'museum', gMuseum: null }); send({ type: 'requestMemory', ask: { what: 'museum', id: nation } }); };
  actions.openBattle = (eventId) => { update({ panel: 'ground', groundTab: 'battle', gBattle: null, whyEvent: -1 }); send({ type: 'requestMemory', ask: { what: 'battle', eventId } }); };
  actions.seeAs = (species) => {
    const sp = state.species.get(species);
    if (!sp) { scene.post.setVision(null); update({ seeingAs: null }); return; }
    const v = vision(sp.genes);
    scene.post.setVision(v);
    update({ seeingAs: { ...v, species } });
  };
  // walking: the keys are read each frame so that held keys move smoothly
  const held = new Set<string>();
  let pad: [number, number] = [0, 0];
  const walkAt = new Vector3();
  /** The town the view is over, of those drawn (its id, or -1). */
  const townUnder = (margin = 0): number => (scene.towns ? scene.towns.townAt(scene.cam.focusDir(walkAt), margin) : -1);
  /** Is the land under the view dry? (There is no standing on the sea.) */
  const onLand = (): boolean => { const f = scene.cam.focusDir(walkAt); return scene.isDry(f.x, f.y, f.z); };
  /** Give the mouse to the view, so that moving it looks around. (Refused without a click or a key first: a click on the picture asks again.) */
  const lockMouse = (): void => { if (!state.mobile) void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {}); };
  canvas.addEventListener('click', () => { if (state.walking && !document.pointerLockElement) lockMouse(); });
  /** Stand where the view is: in the street of a town, or on open ground. */
  const standHere = (): void => { if (townUnder() >= 0) setDown(); else if (onLand()) { scene.cam.stand(EYE_HEIGHT); scene.setAfoot(EYE_HEIGHT); } };
  /** Set the walker down in the town the view is over: on the nearest stretch of street, facing along the view. */
  const setDown = (): void => {
    const here = scene.cam.focusDir(walkAt), street = new Vector3();
    if (scene.towns && scene.towns.streetNear(here, street, (x, y, z) => scene.isDry(x, y, z))) scene.cam.flyTo(Math.atan2(street.z, street.x), Math.asin(Math.max(-1, Math.min(1, street.y))));
    scene.cam.stand(EYE_HEIGHT);
    scene.setAfoot(EYE_HEIGHT);
  };
  actions.setWalking = (on) => {
    held.clear(); pad = [0, 0];
    if (on) {
      scene.cam.zoomTo(Math.min(scene.cam.dist, 0.02)); scene.cam.tiltTo(-0.95); if (state.skyView) actions.setSkyView(false);
      // (walking is at eye height: in a town's streets, or on open ground among its plants and animals; over the
      // sea it is the low view it always was)
      standHere();
      lockMouse();
    } else { scene.cam.stand(0); scene.setAfoot(0); scene.cam.tiltTo(0); if (document.pointerLockElement) document.exitPointerLock(); }
    update({ walking: on, panel: on ? 'none' : state.panel });
  };
  actions.walkInput = (forward, right) => { pad = [forward, right]; };
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());
  const walkFrame = (dt: number): void => {
    if (!state.walking) return;
    // (a panel needs the mouse back)
    if (state.panel !== 'none' && document.pointerLockElement) document.exitPointerLock();
    const f = (held.has('w') || held.has('arrowup') ? 1 : 0) - (held.has('s') || held.has('arrowdown') ? 1 : 0) + pad[0];
    const r = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0) + pad[1];
    // a stride that fits the height: you cross what you can see in a second or two, whether on foot or high up
    const stride = scene.cam.dist * 0.75 * Math.min(0.05, dt);
    if (scene.cam.standing) {
      // in a street: round the houses, not through them; and past the last of them the view rises again
      const towns = scene.towns;
      // (someone who finds themselves inside a wall, set down there or built round, may always walk out of it)
      const inside = !!towns && towns.solidAt(scene.cam.focusDir(walkAt), 0);
      const inTown = townUnder(0.15) >= 0;
      // (on open ground the sea stops a walker as a wall does; one the sea has come up round may walk out of it)
      const wet = !onLand();
      if (f || r) scene.cam.walkWhere(f * stride, r * stride, (place) => (inTown ? inside || !towns || !towns.solidAt(place, EYE_HEIGHT * 0.6) : wet || scene.isDry(place.x, place.y, place.z)));
      if (!inTown && !onLand()) { scene.cam.stand(0); scene.setAfoot(0); }
    } else if (f || r) scene.cam.walk(f * stride, r * stride);
    // (said outright, not left to zoomBy: on a fast screen a frame's step is too small for it to take as leaving or coming down)
    if (held.has('r')) { if (scene.cam.standing) scene.cam.stand(0); else scene.cam.zoomBy(1 + 1.2 * dt); }
    if (held.has('f')) { scene.cam.zoomBy(1 - 1.2 * dt); if (scene.cam.dist <= MIN_DIST * 1.02) scene.cam.askedDown = true; }
    // (sinking further than the low view goes, over a town, sets the walker down in its streets)
    if (scene.cam.askedDown) { scene.cam.askedDown = false; if (!scene.cam.standing) standHere(); }
    if (!scene.cam.standing) scene.setAfoot(0);
    scene.cam.idle = 0;
  };
  actions.setSkyView = (on) => {
    if (!on) { scene.cam.sky = 0; scene.cam.tiltTo(0); update({ skyView: false }); return; }
    const c = underView();
    if (c < 0) { update({ notice: 'Point the view at the planet first: you stand under the centre of the screen.' }); fadeNotice(3500); return; }
    if (state.walking) actions.setWalking(false);
    const lon = grid.lon[c]!, lat = grid.lat[c]!;
    scene.cam.flyTo(lon, lat, 0.012);
    scene.cam.tiltTo(0.5);
    scene.cam.sky = 2.4;
    // face north, where the pole star would be and where a comet is hung
    scene.cam.faceToward(lon, Math.min(1.5, lat + 0.3));
    // midnight here
    scene.dayAngle = lon + Math.PI;
    scene.cometOver(lon, lat);
    update({ skyView: true, panel: 'none' });
  };
  actions.skyLabels = () => {
    const f = scene.skyFacts(), out: { text: string; x: number; y: number }[] = [];
    const put = (text: string, p: [number, number, number] | null) => { if (!p) return; const [x, y, vis] = scene.projectSky(p[0], p[1], p[2]); if (vis > 0) out.push({ text, x, y }); };
    const phase = f.moonLit > 0.95 ? 'full' : f.moonLit > 0.6 ? 'gibbous' : f.moonLit > 0.4 ? 'half' : f.moonLit > 0.08 ? 'a crescent' : 'new';
    put(`the moon, ${phase} (${Math.round(f.moonLit * 100)}% lit)`, f.moon);
    put('the comet', f.comet);
    // the figures peoples have named among the stars: each hangs where its naming put it, and turns with the sky
    const named = newest(state.events, 6, (e) => e.type === 'constellation').reverse();
    for (const e of named) {
      const a = ((e.id * 0.6180339887) % 1) * Math.PI * 2 - scene.dayAngle, b = (((e.id * 0.7548776662) % 1) - 0.5) * 1.6;
      put(e.title.replace(/^The /, 'the '), [Math.cos(b) * Math.cos(a) * 300, Math.sin(b) * 300, Math.cos(b) * Math.sin(a) * 300]);
    }
    return out;
  };
  actions.whatIf = (eventId) => {
    if (eventId < 0) { send({ type: 'whatif', stop: true }); return; }
    update({ panel: 'archive', memTab: 'whatif', whatIf: null, whatIfMaps: null, whatIfProblem: '', whyEvent: -1 });
    send({ type: 'whatif', eventId });
  };
  actions.whatIfHerd = () => {
    const hit = scene.pick(innerWidth / 2, innerHeight / 2);
    if (!hit) { update({ whatIfProblem: 'Point the view at the planet first: the herd is spared under the centre of the screen.' }); return; }
    update({ whatIf: null, whatIfMaps: null, whatIfProblem: '' });
    send({ type: 'whatif', herdAt: scene.cellAt(hit.x, hit.y, hit.z) });
  };
  actions.drawMap = (cv) => drawMapOn(cv, false);
  actions.drawBareMap = (cv) => drawMapOn(cv, true);
  actions.mapPoint = (cell) => [(grid.lon[cell]! + Math.PI) / (Math.PI * 2), 0.5 - grid.lat[cell]! / Math.PI];
  actions.mapClick = (u, v) => {
    // (on a country's own map its capital is in the middle)
    const turn = state.mapOf >= 0 && believed ? believed.shift : 0;
    scene.cam.flyTo(u * Math.PI * 2 - Math.PI + turn, (0.5 - v) * Math.PI, Math.min(scene.cam.dist, 1.4));
    scene.cam.idle = 0;
  };

  // photo mode, video recording and the history book
  const FILTERS: Record<string, string> = { none: 'none', vivid: 'saturate(1.45) contrast(1.08)', faded: 'saturate(0.6) contrast(0.9) brightness(1.08)', sepia: 'sepia(0.75) contrast(1.05)', noir: 'grayscale(1) contrast(1.25)' };
  const download = (url: string, name: string) => { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); };
  const snapshot = (): string => {
    scene.frame(0);
    const out = document.createElement('canvas');
    out.width = canvas.width; out.height = canvas.height;
    const ctx = out.getContext('2d')!;
    ctx.filter = FILTERS[state.photoFilter] ?? 'none';
    ctx.drawImage(canvas, 0, 0);
    return out.toDataURL('image/png');
  };
  actions.setPhotoFilter = (f) => { update({ photoFilter: f }); canvas.style.filter = FILTERS[f] ?? 'none'; };
  actions.savePhoto = () => download(snapshot(), `exo-planet-${seed}-${Math.round((state.stats?.simYear ?? 0) / 1e6)}My.png`);
  let lastWalk = performance.now();
  let recorder: MediaRecorder | null = null;
  actions.toggleRecording = () => {
    if (recorder) { recorder.stop(); return; }
    try {
      const chunks: Blob[] = [];
      recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' });
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => { download(URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })), `exo-planet-${seed}.webm`); recorder = null; update({ recording: false }); };
      recorder.start();
      update({ recording: true });
    } catch { update({ notice: 'This browser cannot record video here.' }); fadeNotice(3500); }
  };
  // a short looping GIF: three seconds at ten frames a second, about 480 pixels wide
  let gifBusy = false;
  actions.saveGif = () => {
    if (gifBusy) return;
    gifBusy = true;
    const w = 480, h = Math.max(2, Math.round((w * canvas.height) / Math.max(1, canvas.width) / 2) * 2);
    const small = document.createElement('canvas');
    small.width = w; small.height = h;
    const ctx = small.getContext('2d', { willReadFrequently: true })!;
    const frames: Uint8ClampedArray[] = [];
    update({ notice: 'Recording a three second GIF...' });
    const timer = window.setInterval(() => {
      scene.frame(0);
      ctx.filter = FILTERS[state.photoFilter] ?? 'none';
      ctx.drawImage(canvas, 0, 0, w, h);
      frames.push(ctx.getImageData(0, 0, w, h).data);
      if (frames.length >= 30) {
        window.clearInterval(timer);
        const bytes = encodeGif(frames, w, h, 10);
        download(URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/gif' })), `exo-planet-${seed}.gif`);
        gifBusy = false;
        update({ notice: 'GIF saved.' });
        fadeNotice(2500);
      }
    }, 100);
  };
  // the history of the planet as a real PDF: a cover with its portrait, then every great event in order
  actions.exportBook = () => {
    const doc = new PdfDoc();
    const W = doc.width, margin = 62;
    const ink: [number, number, number] = [0.11, 0.1, 0.09], soft: [number, number, number] = [0.42, 0.4, 0.36];
    const paper = () => doc.background(0.965, 0.945, 0.9);
    const jpegOf = (source: HTMLCanvasElement, maxW: number): { data: Uint8Array; w: number; h: number } => {
      const sc = Math.min(1, maxW / source.width);
      const c = document.createElement('canvas');
      c.width = Math.round(source.width * sc); c.height = Math.round(source.height * sc);
      c.getContext('2d')!.drawImage(source, 0, 0, c.width, c.height);
      const b64 = c.toDataURL('image/jpeg', 0.86).split(',')[1]!;
      const bin = atob(b64);
      const data = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
      return { data, w: c.width, h: c.height };
    };
    scene.frame(0);
    const portrait = jpegOf(canvas, 1400);
    // (every great event, and the lesser ones kind by kind, at most twenty of a kind: `bookChapters`)
    const chapters = bookChapters(state.chronicle.map((id) => state.events[id]!));
    const living = [...state.species.values()].filter((x) => x.extinctYear < 0).length;
    // (the countries are the simulation's own, `state.realms`. The book used to count and list `state.nations`,
    // which is what the map colours: at most twenty-four groups of neighbouring towns, each under the name of one
    // country. In a world of 238 countries its cover said "24 nations", and its last page gave one of them 102
    // settlements and nine million people, decision 287.)
    const realms = bookNations(state.realms);
    const countries = state.realms.length ? state.realms.filter((r) => r.ended < 0).length : state.nations.length;
    // cover
    paper();
    doc.text('EXO PLANET SIMULATOR', W / 2, 150, 30, 'serif', ink, 'centre');
    doc.text(`A history of the world called ${seed}`, W / 2, 182, 15, 'italic', soft, 'centre');
    const iw = W - margin * 2, ih = (iw * portrait.h) / portrait.w;
    doc.jpeg(portrait.data, portrait.w, portrait.h, margin, 220, iw, ih);
    let y = 220 + ih + 34;
    y = doc.paragraph(`From its forming to ${formatYear(state.stats?.simYear ?? 0).toLowerCase()}. ${state.species.size} kinds of animal are named in these pages; ${living} are still alive. ${countries ? `${countries === 1 ? 'One nation lights' : `${countries} nations light`} its night side.` : ''}`, margin, y, 13, iw, 'serif', ink);
    doc.paragraph(`Every event in this book happened by itself. Nobody wrote it in advance, and nobody could have. Where the same kind of thing happened more than ${BOOK_REPEATS} times, ${BOOK_REPEATS} are told here, spread over the years; the chronicle keeps the rest.`, margin, y + 8, 12, iw, 'italic', soft);
    // chapters
    doc.addPage(); paper();
    y = 84;
    const bottom = doc.height - 70;
    for (const e of chapters) {
      const big = e.importance >= 3;
      const titleSize = big ? 19 : 14;
      const bodyLines = wrapText(e.description, 11.5, iw).length;
      const need = 14 + titleSize * 1.3 + bodyLines * 11.5 * 1.35 + 20;
      if (y + need > bottom) { doc.text(String(doc.pageCount), W / 2, doc.height - 40, 9, 'sans', soft, 'centre'); doc.addPage(); paper(); y = 84; }
      doc.text(eventYear(e.simYear, state.stats?.historyBegan).toUpperCase(), margin, y, 8, 'sans', soft);
      y += 8 + titleSize;
      doc.text(e.title, margin, y, titleSize, big ? 'bold' : 'serif', ink);
      y += 6 + 11.5;
      y = doc.paragraph(e.description, margin, y, 11.5, iw, 'serif', ink) + 14;
    }
    doc.text(String(doc.pageCount), W / 2, doc.height - 40, 9, 'sans', soft, 'centre');
    // the nations, if any
    const lin = (v: number) => Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2);
    const row = (colour: readonly [number, number, number], name: string, towns: number, people: number, capital: number): void => {
      doc.rect(margin, y - 9, 16, 11, colour[0], colour[1], colour[2]);
      doc.text(name, margin + 24, y, 13, 'serif', ink);
      const cap = state.settlements.find((x) => x.id === capital);
      doc.text(`${towns} ${towns === 1 ? 'settlement' : 'settlements'}, about ${bigNumber(people * 1000)} people${cap ? `. Capital: ${cap.name}` : ''}`, margin + 24, y + 14, 10, 'italic', soft);
      y += 36;
      if (y > bottom) { doc.addPage(); paper(); y = 84; }
    };
    if (realms.length || state.nations.length) {
      doc.addPage(); paper();
      doc.text('The nations', margin, 96, 22, 'serif', ink);
      y = 130;
      if (realms.length) for (const r of realms) row(hueColour(r.hue), r.name, r.towns, r.pop, r.capital);
      // (a page that has not yet been told of the countries: the map's groups, as before)
      else for (const n of [...state.nations].sort((p1, p2) => p2.pop - p1.pop).slice(0, 24)) row([lin(n.signature[0] * 0.85), lin(n.signature[1] * 0.85), lin(n.signature[2] * 0.85)], n.name, n.members.length, n.pop, n.capital);
    }
    download(URL.createObjectURL(doc.save()), `exo-planet-${seed}-history.pdf`);
  };

  // milestone pop-ups play one after another
  const toasts: SimEvent[] = [];
  let toastUntil = 0;
  let trialSampled = 0;
  // great events come in as cards down the side, a few at a time, each staying about twenty seconds (owner,
  // 2026-12-03: no black bars, "the event could come on the side")
  let lastClimateCard = -1e9, lastAsked = -1e9;
  const feedIn = (item: Omit<FeedItem, 'until'>, now = performance.now()) => {
    const feed = [{ ...item, until: now + 20000 }, ...state.feed.filter((f) => f.key !== item.key)].slice(0, 4);
    update({ feed });
  };
  const toastNote = (text: string) => { update({ notice: text }); window.setTimeout(() => { if (state.notice === text) update({ notice: '' }); }, 2500); };
  const pumpToasts = (now: number) => {
    if (state.milestone && now > toastUntil) update({ milestone: null });
    if (state.feed.some((f) => f.until < now)) update({ feed: state.feed.filter((f) => f.until >= now) });
    // a title is dropped if the world has since moved a long way past it (the rest are in the chronicle anyway)
    const year = state.stats?.simYear ?? 0, yps = state.stats?.yearsPerSecond ?? 0;
    while (toasts.length && year - toasts[0]!.simYear > Math.max(2e5, yps * 20)) toasts.shift();
    if (toasts.length && !state.opening) {
      const ev = toasts.shift()!;
      // (kept for the screen reader's line, which reads the latest great event)
      update({ milestone: ev });
      feedIn({ key: `e${ev.id}`, kind: 'moment', title: ev.title, text: ev.description, year: ev.simYear, eventId: ev.id }, now);
      if (state.uiSounds) music.ui('moment');
      toastUntil = now + 6000;
    }
  };

  const openedKey = `genesis:opened:${seed}`;
  const finishOpening = () => {
    if (!state.opening) return;
    store.set(openedKey, '1');
    scene.ownsFlash = true;
    update({ opening: false, skipVisible: false });
    // (the page starts at 100x, except when it opens on a ready-made age: see `arriving`)
    // (its own speed, not the player's choice: a kept world in history comes back held at history's pace)
    setSpeed(arrivedAt >= 0 ? arrivedAt : 4, false);
    // time waits for the choice of how to play: the first life on the planet came and went behind the card that asks
    if (state.welcome && arrivedAt < 0 && !params.has('skip')) { heldAt = state.speedIndex; setSpeed(0); }
    window.setTimeout(() => update({ chronicleLine: '' }), 7000);
    // (the three short hints of old are replaced by the guided tour)
    if (false as boolean) {
      const next = () => {
        if (state.welcome) { window.setTimeout(next, 6500); return; }
        update({ hintStep: state.hintStep + 1 });
        if (state.hintStep < 3) window.setTimeout(next, 6500);
        else store.set('genesis:hints', '1');
      };
      window.setTimeout(next, 6500);
    }
  };

  let lastHud = 0;
  let heldNoted = false, sawBefore = false;
  let bannerTimer = 0;
  const resetHistory = () => {
    state.events = [];
    state.chronicle = [];
    toldKinds.clear();
    state.hiddenIds = [];
    state.revealed = [];
    state.species = new Map();
    state.plants = new Map();
    toasts.length = 0;
    state.history = [];
    update({ whyEvent: -1, selectedSpecies: -1, skyThing: '', creature: null, milestone: null, settlements: [] });
    scene.creatures?.clear();
  };
  const takeEvents = (events: SimEvent[], live: boolean) => {
    for (const ev of events) {
      state.events[ev.id] = ev;
      // a comet the chronicle reports hangs in the sky for a while (E47)
      if (live && (ev.type === 'comet' || ev.type === 'tool-comet')) { scene.showComet(90, ev.id); if (ev.type === 'tool-comet') scene.cometInView(); }
      // keep effect links current on the events we already hold
      for (const c of ev.causes) {
        const cause = state.events[c];
        if (cause && !cause.effects.includes(ev.id)) cause.effects.push(ev.id);
      }
      if (ev.importance >= 1 && ev.id > 0) { state.chronicle.push(ev.id); toldKinds.add(ev.type); }
      // what was kept secret, and what has since come out (system E39)
      if (ev.hidden) state.hiddenIds.push(ev.id);
      if (ev.type === 'secret-revealed' && ev.data) state.revealed.push(Number(ev.data.secret));
      if (!live) continue;
      // the first change made by hand after an experiment is that experiment's own event: what follows is traced from it
      if ((ev.data?.byHand === 1 || ev.type.startsWith('tool-')) && state.trials.length) {
        const t = state.trials.find((x) => x.eventId < 0 && ev.simYear >= x.year - 1);
        if (t) t.eventId = ev.id;
      }
      // a mass extinction stops the world and is told full screen (not as a banner); not while skipping to an age
      // (and not one long past: the events of a skip arrive together when it ends, and a dying of fifty million years
      // before stopped the world on arrival at an age, with the counts of the day beside it, 2026-12-05. The same
      // measure of "long past" as a milestone's)
      const longPast = (state.stats?.simYear ?? ev.simYear) - ev.simYear > Math.max(2e5, (state.stats?.yearsPerSecond ?? 0) * 20);
      // (nor one that had nothing to kill: the experiment "Mass extinction" made on a world of microbes stopped
      // the world to say "alive as it began 0, alive now 0". It is still in the chronicle.)
      const nothingToLose = typeof ev.data?.before === 'number' && ev.data.before <= 0;
      if (ev.type === 'mass-extinction' && !longPast && !nothingToLose && state.stats?.skipTo == null && !state.opening && !state.film && !state.catastrophe) {
        update({ catastrophe: { id: ev.id, resume: state.speedIndex, alive: state.stats?.livingSpecies ?? 0 } });
        setSpeed(0);
        if (ev.cellId >= 0) actions.flyToCell(ev.cellId, 1.1);
      } else if (ev.importance >= 3) toasts.push(ev);
      // a lesser one gets a card too if the visitor can be asked what will follow from it, at most one every forty seconds
      else if (NATURAL[ev.type] && ev.importance >= 2 && ev.data?.byHand !== 1 && performance.now() - lastAsked > 40_000) { lastAsked = performance.now(); toasts.push(ev); }
      // a notable bad year (a record, a hard one) gets a card too, but at most one every ten seconds: a warm world has many
      else if (ev.type.startsWith('climate-') && ev.importance >= 2 && performance.now() - lastClimateCard > 10_000) {
        lastClimateCard = performance.now();
        feedIn({ key: `c${ev.id}`, kind: 'moment', title: ev.title, text: ev.description, year: ev.simYear, eventId: ev.id, tone: 'climate' });
      }
      // each great step into space slows time to the pace of history, so it is seen and not passed in a blur (owner:
      // "the transition to space stations ... happens too quickly"); not while skipping to a chosen age
      if (FAR_STEP.has(ev.type) && state.speedIndex > HISTORY_SPEED && state.stats?.skipTo == null) setSpeed(HISTORY_SPEED);
      // a new age somewhere in the world: a banner, for a few seconds
      if (ev.type === 'era' && ev.importance >= 2 && ev.data) {
        const d = ev.data;
        feedIn({ key: `a${ev.id}`, kind: 'age', title: ev.title, text: [String(d.name ?? ''), String(d.own ?? ''), state.earthNotes ? String(d.earth ?? '') : ''].filter(Boolean).join(' · '), year: ev.simYear, eventId: ev.id });
      }
      // documentary director: cut to wherever something notable just happened
      if ((state.director || state.postcard) && ev.importance >= 2 && ev.cellId >= 0 && scene.following === null) actions.flyToCell(ev.cellId, 0.9);
      if ((ev.type === 'war' || ev.type === 'plague') && ev.cellId >= 0) scene.civUnrest(ev.cellId, ev.type);
      // every battle flickers where it is fought, and a world war flickers in every town of every country in it (system E40)
      if (ev.type === 'battle' && ev.cellId >= 0) scene.civUnrest(ev.cellId, 'war');
      // (a fire in a town is seen burning for a few seconds before it is the black quarter it leaves: system E20)
      if (ev.type === 'city-fire' && ev.cellId >= 0) scene.townFire(ev.cellId);
      if (ev.type === 'world-war' && ev.data) { const ids = new Set(String(ev.data.sides ?? '').split(/[,|]/).map(Number)); for (const st of state.settlements) if (st.ruined < 0 && st.nation !== undefined && ids.has(st.nation)) scene.civUnrest(st.cell, 'war'); }
      // a fallen capital goes dark; a civil war flickers like any other
      if (ev.type === 'nation-collapse' && ev.cellId >= 0) scene.civUnrest(ev.cellId, 'plague');
      if (ev.type === 'civil-war' && ev.cellId >= 0) scene.civUnrest(ev.cellId, 'war');
      if (ev.type === 'hatching' && ev.cellId >= 0) scene.hatchAt(ev.cellId);
      // departure: the light rises from the greatest city
      if (ev.title === 'Departure') { const home = [...state.settlements].filter((x) => x.ruined < 0).sort((p1, p2) => p2.tech - p1.tech)[0]; if (home) scene.launchAt(home.cell); }
      if (ev.type === 'impact') { scene.flash(0.9); scene.impactAt(ev.cellId); }
      else if (ev.type === 'earthquake' && ev.importance >= 1) scene.quakeAt(ev.cellId, !state.reducedMotion);
      else if (ev.type === 'tsunami') scene.tsunamiAt(ev.cellId);
      // (its forty years can be over in a second: the haze stays long enough to be seen)
      else if (ev.type === 'tool-veil') scene.veil = 60;
      // (the experiment's own card does not say which animal fell ill)
      else if (ev.type === 'plague' && ev.data?.byHand === 1) { scene.sicknessAt(ev.cellId); feedIn({ key: `p${ev.id}`, kind: 'moment', title: ev.title, text: ev.description, year: ev.simYear, eventId: ev.id }); }
      else if ((ev.type === 'tool-drought' || ev.type === 'tool-bloom') && ev.cellId >= 0) scene.markAt(ev.cellId, ev.type === 'tool-bloom');
      else if (ev.type === 'super-eruption') scene.flash(0.35);
      // (only the flare made by hand lights the sky: in a fit they come so fast that the screen would flicker)
      else if (ev.type === 'flare') { scene.flareGlow = 40; if (ev.data?.byHand === 1) scene.flash(0.6, 0.2, 1); }
      else if (ev.type === 'gamma-burst') scene.flash(1, 0.6, 0.8);
      // the dark world is seen to pass; a rock turned aside is seen going by, and the light of what was sent up to meet it
      else if (ev.type === 'rogue-planet') scene.showRogue(70);
      else if (ev.type === 'star-battle') scene.showFar('battle');
      else if (ev.type === 'world-broken') scene.showFar('break');
      // a ship from another world stays in sight for a while however fast the years go by
      else if (ev.type === 'visitors' && ev.cellId >= 0) { const kind = String(ev.data?.kind ?? 'watchers') as 'watchers' | 'traders' | 'raiders' | 'settlers'; scene.showVisitors(ev.cellId, kind); askVisit(ev.title, kind, ev.cellId); if (kind === 'raiders') { scene.civUnrest(ev.cellId, 'war'); scene.townFire(ev.cellId); } }
      else if (ev.type === 'meteor-deflected') { if (ev.cellId >= 0) scene.launchAt(ev.cellId); scene.showComet(14, ev.id); }
      else if (ev.type === 'mass-extinction') hushUntil = performance.now() + 45000;
    }
    // After a fast-forward, or at the fastest speeds, hundreds of thousands of years of milestones arrive at once.
    // Shown one after another for seven seconds each they covered the planet for minutes, so only the latest few
    // are announced; the rest are still in the chronicle.
    if (toasts.length > 3) toasts.splice(0, toasts.length - 3);
    update({});
  };

  const onMessage = (e: MessageEvent<FromWorker>) => {
    const msg = e.data;
    switch (msg.type) {
      case 'ready': {
        progress(0.9);
        if (!scene.planet) { scene.setGrid(grid, msg.seed); applyQuality(); }
        scene.applyCells(msg.cells, true);
        scene.applyStats(msg.stats);
        update({ stats: msg.stats });
        if (recovering) {
          // the scene already exists: just reload state and carry on at the same speed
          recovering = false;
          // with no autosave to fall back on, the world starts over: clear the old history from the panels
          if (!pendingLoad) { resetHistory(); scene.applyCells(msg.cells, true); }
          if (pendingLoad && arriving >= 0) { setSpeed(arriving); arriving = -1; }
          if (pendingLoad) send({ type: 'load', save: pendingLoad });
          pendingLoad = null;
          send({ type: 'speed', index: state.speedIndex, keep: true });
          break;
        }
        opening = new Opening(scene, reducedMotion);
        opening.onChronicle = () => update({ chronicleLine: 'Year 0. It is quiet. The water is warm.' });
        if (store.get(openedKey) === '1' || params.has('skip') || pendingLoad) opening.skip();
        if (pendingLoad) {
          if (arriving >= 0) { setSpeed(arriving); arriving = -1; }
          send({ type: 'load', save: pendingLoad });
          pendingLoad = null;
        }
        started = true;
        progress(1);
        window.setTimeout(() => bootEl.classList.add('gone'), 250);
        // once faded, take the overlay out of the page entirely so it costs nothing to composite
        window.setTimeout(() => { bootEl.style.display = 'none'; }, 2200);
        window.setTimeout(() => update({ skipVisible: true }), 2000);
        break;
      }
      case 'cells':
        scene.applyCells(msg.cells);
        // (the worker sends the next when this one has been taken in and a frame drawn with it: see `cellsOut` there)
        requestAnimationFrame(() => send({ type: 'got', what: 'cells' }));
        break;
      case 'stats':
        scene.applyStats(msg.stats);
        if (msg.stats.historyHeld && !heldNoted) {
          heldNoted = true;
          update({ notice: `${sawBefore ? 'History has begun.' : 'History is under way.'} Time now runs at 25 years a second so you can follow it. Pick a faster speed to skip ahead.` });
          fadeNotice(9000);
        } else if (!msg.stats.history) { heldNoted = false; sawBefore = true; }
        // the HUD refreshes four times a second; the scene gets every update
        if (performance.now() - lastHud > 250) { lastHud = performance.now(); update({ stats: msg.stats, fps: scene.fpsAvg }); } else state.stats = msg.stats;
        {
          const st = msg.stats, h = state.history;
          // each experiment's figures since, about once a second (thinned to keep the graph light)
          if (state.trials.length && performance.now() - trialSampled > 1000) {
            trialSampled = performance.now();
            const r = readingOf(st);
            // (an experiment whose own event has not been matched yet looks for it among the latest events)
            for (const t of state.trials) if (t.eventId < 0) {
              const claimed = new Set(state.trials.map((x) => x.eventId));
              for (let i = state.events.length - 1; i >= 0 && i > state.events.length - 400; i--) {
                const e = state.events[i];
                if (e && !claimed.has(i) && (e.data?.byHand === 1 || e.type.startsWith('tool-')) && e.simYear >= t.year - 50000) { t.eventId = i; break; }
              }
            }
            for (const t of state.trials.slice(0, 3)) {
              const lastT = t.samples[t.samples.length - 1];
              if (!lastT || r.year > lastT.year) { t.samples.push(r); if (t.samples.length > 240) t.samples = t.samples.filter((_, i) => i % 2 === 0 || i === t.samples.length - 1); }
            }
          }
          const lastYear = h.length ? h[h.length - 1]!.year : -1;
          if (st.simYear - lastYear > Math.max(2e5, st.simYear / 240)) {
            h.push({ year: st.simYear, temp: st.meanTemp, oxygen: st.oxygen, species: st.livingSpecies, pop: st.population, land: st.landCover, toxin: st.plantToxin, resist: st.toxinResist });
            if (h.length > 480) h.splice(0, h.length - 480);
          }
        }
        music.setCivMusic(msg.stats.civMusic && msg.stats.settlements > 0, seed.length * 7919 + seed.charCodeAt(0));
        music.civEra = msg.stats.topEra ?? 0;
        // the music of whoever's town is in view (system E27): louder the closer the view
        {
          let heard: (typeof state.realms)[number] | undefined, level = 0;
          if (scene.cam.dist < 0.3 && state.settlements.length) {
            scene.cam.focusDir(focusVec);
            let best = 0.9992, town: (typeof state.settlements)[number] | undefined;
            for (const st of state.settlements) {
              if (st.ruined >= 0 || (st.nation ?? -1) < 0) continue;
              const d = grid.pos[st.cell * 3]! * focusVec.x + grid.pos[st.cell * 3 + 1]! * focusVec.y + grid.pos[st.cell * 3 + 2]! * focusVec.z;
              if (d > best) { best = d; town = st; }
            }
            if (town) { heard = state.realms.find((r) => r.id === town!.nation); level = Math.min(1, (0.3 - scene.cam.dist) / 0.22) * Math.min(1, (best - 0.9992) / 0.0005); }
          }
          if (performance.now() > listening) music.setTownMusic(heard && heard.music ? heard.music.tradition : null, heard ? heard.era : 0, level);
        }
        music.setMood({ stage: msg.stats.stage, era: msg.stats.era, life: Math.min(1, msg.stats.livingSpecies / 30), hush: performance.now() < hushUntil });
        break;
      case 'events':
        takeEvents(msg.events, true);
        break;
      case 'species':
        for (const sp of msg.species) state.species.set(sp.id, sp);
        scene.setSpecies(state.species);
        scene.setFossils(fossilCells(), state.overlay === 'fossils');
        update({});
        break;
      case 'cosmos': {
        // a message that has just been sent to the stars is held over the globe for a while (not the ones a loaded world already had)
        const fresh = state.cosmos && msg.messages.length > state.skyMessages.length ? { id: msg.messages.length - 1, until: performance.now() + 60000 } : state.skyMessage;
        scene.setMimics(msg.strange.mimics);
        // the sky: the system's other worlds as lights, the collectors round the star, the wreckage of a closed sky
        scene.setMachineCities(msg.future.machineCities);
        scene.setSkyWorks(msg.cosmos.au, msg.cosmos.bodies, !!msg.link, msg.future.shade, msg.industry.debris, msg.industry.skyClosedUntil > (state.stats?.simYear ?? 0), msg.future.far);
        update({ cosmos: msg.cosmos, strange: msg.strange, future: msg.future, industry: msg.industry, link: msg.link ?? null, skyMessages: msg.messages, archives: msg.archives, skyMessage: fresh && fresh.until > performance.now() ? fresh : null });
        break;
      }
      case 'settlements':
        scene.setSettlements(withPast(msg.settlements), msg.nations);
        // (a fire that came to a town from outside, set on its land by hand or thrown from the sky, is seen burning too)
        for (const cell of newFires(msg.settlements, firesSeen, state.stats?.simYear ?? 0)) scene.townFire(cell);
        // (armies in the field show as camp fires on the night side: system E33)
        scene.civ?.setCamps(msg.armies ?? []);
        // (and when one moves, a streak of light goes from its old camp to its new one; a new army sets out from its capital)
        {
          const at = (cell: number): [number, number, number] => [grid.pos[cell * 3]!, grid.pos[cell * 3 + 1]!, grid.pos[cell * 3 + 2]!];
          const now = new Set<number>();
          for (const a of msg.armies ?? []) {
            if (a.war === undefined) continue;
            now.add(a.war);
            // (the armies already in the field when the page first hears of them are where they are: no march is shown for those)
            const was = armyAt.get(a.war) ?? (armiesSeen ? a.from ?? -1 : -1);
            if (was >= 0 && was !== a.cell) scene.marchArmy(at(was), at(a.cell), a.size);
            armyAt.set(a.war, a.cell);
          }
          for (const id of [...armyAt.keys()]) if (!now.has(id)) armyAt.delete(id);
          armiesSeen = true;
        }
        update({ settlements: msg.settlements, realms: msg.nations ?? state.realms });
        // (tell the worker this list is in: it sends the next only then, so lists cannot pile up behind a busy page)
        send({ type: 'got' });
        break;
      case 'timeline':
        update({ timeline: msg.points });
        break;
      case 'herds':
        scene.setHerds(msg.herds);
        requestAnimationFrame(() => send({ type: 'got', what: 'herds' }));
        break;
      case 'plants':
        for (const pl of msg.plants) state.plants.set(pl.id, pl);
        scene.setPlants(state.plants);
        break;
      case 'site':
        update({ siteDetail: msg.detail });
        break;
      case 'whatif':
        update({ whatIf: msg.state, whatIfMaps: msg.maps ?? (msg.state ? state.whatIfMaps : null), whatIfProblem: msg.problem ?? '' });
        break;
      case 'memory': {
        const a = msg.answer;
        if (a.what === 'index') update({ memIndex: a.data });
        else if (a.what === 'article') update({ memArticle: a.data });
        else if (a.what === 'atlas') update({ memAtlas: a.data });
        else if (a.what === 'braid') update({ memBraid: a.data });
        else if (a.what === 'records') update({ memRecords: a.data });
        else if (a.what === 'ancestry') update({ memAncestry: a.data });
        else if (a.what === 'forecasts') update({ memForecasts: a.data });
        else if (a.what === 'anchor') update({ gAnchor: a.data });
        else if (a.what === 'museum') update({ gMuseum: { asked: a.asked, data: a.data } });
        else if (a.what === 'battle') update({ gBattle: a.data });
        else if (a.what === 'witness') {
          update({ gWitness: a.data });
          // stand where they stood, low, and turn to face it
          if (a.data) {
            const w = a.data;
            scene.cam.flyTo(grid.lon[w.cell]!, grid.lat[w.cell]!, 0.014);
            scene.cam.faceToward(grid.lon[w.target]!, grid.lat[w.target]!, w.cell === w.target ? -0.5 : -1.0);
            scene.cam.idle = 0;
          }
        } else if (a.what === 'place' && state.chrono && a.data && a.data.id === state.chrono.id) { update({ memPlace: a.data }); scene.setSettlements(withPast(state.settlements), state.realms); }
        break;
      }
      case 'diplomacy':
        update({ diplomacy: msg.web });
        break;
      case 'greatWars':
        update({ greatWars: msg.list, greatShown: msg.list.some((g) => g.id === state.greatShown) ? state.greatShown : msg.list[0]?.id ?? -1 });
        break;
      case 'plagues':
        update({ plagues: msg.list, plagueWays: msg.ways, plagueShown: msg.list.some((p) => p.id === state.plagueShown) ? state.plagueShown : msg.list[0]?.id ?? -1 });
        break;
      case 'wars':
        update({ wars: msg.list, warShown: msg.list.some((w) => w.id === state.warShown) ? state.warShown : msg.list[0]?.id ?? -1 });
        break;
      case 'market':
        update({ market: msg.market });
        break;
      case 'legends':
        update({ legends: msg.list });
        break;
      case 'gallery':
        update({ gallery: { paintings: msg.paintings, movements: msg.movements } });
        break;
      case 'languages': {
        const want = pendingTongue ? msg.list.find((l) => l.name === pendingTongue) : undefined;
        pendingTongue = '';
        update(want ? { languages: { lexicon: msg.lexicon, sayings: msg.sayings, list: msg.list }, tongue: want.id } : { languages: { lexicon: msg.lexicon, sayings: msg.sayings, list: msg.list } });
        break;
      }
      case 'dynasty':
        update({ dynastyDetail: msg.detail });
        break;
      case 'nation':
        update({ nationDetail: msg.detail });
        break;
      case 'layer':
        if (state.overlay === msg.kind) scene.setLayerOverlay(msg.values, msg.kind === 'oxygen' ? [0.25, 0.85, 1.0] : [0.2, 1.0, 0.55]);
        break;
      case 'saved': {
        if (msg.slot === 'fork') { startOtherFuture(msg.save); break; }
        if (msg.slot === 'cross') { crossSaves.mine = msg.save; finishCross(); break; }
        const key = msg.slot === 'auto' ? autoKey : `genesis:slot:${msg.slot}`;
        void set(key, msg.save).catch(() => update({ notice: 'Could not save: browser storage is full or blocked.' }));
        break;
      }
      case 'loaded':
        resetHistory();
        takeEvents(msg.events.filter(Boolean), false);
        scene.applyCells(msg.cells, true);
        scene.applyStats(msg.stats);
        update({ stats: msg.stats });
        // arriving in a ready-made age with towns, the view goes to its greatest city as soon as the towns are known
        // (in the far ages there is most to see in the sky)
        if (showCityOnArrival) { showCityOnArrival = false; const tryCity = (n: number) => { if (state.settlements.some((t) => t.ruined < 0)) actions.goTo((state.stats?.topEra ?? 0) >= FAR_ERA ? 'space' : 'city'); else if (n > 0) window.setTimeout(() => tryCity(n - 1), 700); }; window.setTimeout(() => tryCity(12), 900); }
        break;
      case 'skipStopped': {
        const to = ERAS[msg.era]?.name ?? 'that age', got = ERAS[msg.reached]?.name ?? 'where they were';
        const text = skipStopText(msg.why, to, got);
        update({ notice: text });
        window.setTimeout(() => { if (state.notice === text) update({ notice: '' }); }, 9000);
        break;
      }
      case 'resync': {
        // the world has gone back to where it was before a closer look: what was recorded during the look did not happen
        const n = msg.events;
        const lost = state.events.length - n;
        // (a new list, not the old one cut short: what the page keeps as it reads the events (the notebook's ideas,
        // the year of each milestone) starts again with a new list)
        state.events = state.events.slice(0, n);
        for (const e of state.events) if (e && e.effects.some((x) => x >= n)) e.effects = e.effects.filter((x) => x < n);
        state.chronicle = state.chronicle.filter((id) => id < n);
        toldKinds.clear(); for (const id of state.chronicle) { const e = state.events[id]; if (e) toldKinds.add(e.type); }
        state.hiddenIds = state.hiddenIds.filter((id) => id < n);
        state.revealed = state.revealed.filter((id) => id < n);
        state.species = new Map();
        state.plants = new Map();
        for (let i = toasts.length - 1; i >= 0; i--) if (toasts[i]!.id >= n) toasts.splice(i, 1);
        update({ whyEvent: state.whyEvent >= n ? -1 : state.whyEvent, milestone: null });
        // (decision 198 keeps one seed one world; said, the undo stops looking like a fault)
        if (lost > 0) { update({ notice: 'That was a closer look. Before history this world keeps to one path, so it carries on from where you slowed down, and what you watched is not part of it.' }); fadeNotice(9000); }
        break;
      }
      case 'error':
        console.error('sim worker:', msg.message);
        recover();
        break;
    }
  };
  const startWorker = () => {
    worker = new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = onMessage;
    worker.onerror = (e) => { console.error('worker error', e.message); recover(); };
    send({ type: 'init', seed, neighbor: params.get('neighbor') || undefined });
    // (a worker begins with time slowed round great events: one made for a visitor who turned that off, at the
    // start or after a crash, is told so)
    if (!state.slowOnEvents) send({ type: 'settings', slowOnEvents: false });
    // each rewind point is a copy of the world (about twelve megabytes, measured, now that copies share what has not
    // changed): fewer where memory is short, more where the browser says there is plenty
    send({ type: 'rewindLimit', count: rewindPoints(mobile, (navigator as Navigator & { deviceMemory?: number }).deviceMemory) });
  };
  // if the simulation crashes, restart it from the last autosave rather than leave a frozen planet
  const recover = () => {
    const now = performance.now();
    if (now - lastRecovery < 30000) {
      update({ notice: 'The simulation keeps failing. Reload the page to restart it.' });
      return;
    }
    lastRecovery = now;
    worker.terminate();
    void get(autoKey).catch(() => null).then((saved) => {
      pendingLoad = saved ?? null;
      recovering = true;
      startWorker();
      update({ notice: saved ? 'The simulation stumbled. It is back, from the last autosave.' : 'The simulation stumbled and was restarted.' });
      fadeNotice(6000);
    });
  };
  let recovering = false;
  startWorker();
  progress(0.6);

  render(h(App, {}), document.getElementById('ui') as HTMLElement);
  scene.cam.attach(canvas);
  let lastLayer = 0;
  const refreshCreature = (following?: boolean) => {
    const c = state.creature;
    if (!c) return;
    const ind = scene.creatures?.byKey(c.key);
    const info = state.species.get(c.species);
    // (an animal that is no longer among those around the view cannot be followed, and its card must not go on
    // saying that it is: "stop following" stayed there however often it was pressed. Decision 298.)
    if (!ind || !info) { if (c.following) { scene.follow(null); update({ creature: { ...c, following: false } }); } return; }
    const d = describeIndividual(ind, info);
    if (d.action !== c.action || following !== undefined) update({ creature: { ...c, ...d, following: following ?? c.following } });
  };
  actions.followCreature = (on) => {
    const c = state.creature;
    scene.follow(on && c && scene.creatures?.byKey(c.key) ? c.key : null);
    if (c) refreshCreature(on);
  };
  actions.skyThings = () => [...new Set(scene.skyThings().map((t) => t.id.replace(/^fleet:.*/, 'fleet:0')))];
  scene.cam.onTap = (x, y, double) => {
    if (!state.tool) {
      // A country's name on the planet opens the country. (The mission's fieldwork asks for it, "click a country
      // name on the map or the planet", and until 2026-12-05 nothing answered: the names take no pointer of their
      // own, so that the planet can be turned from anywhere on it, and a tap looked only for animals and the sky.
      // The tap is looked up among the names that are showing. And before anything else: the name is drawn over
      // the planet and the sky, and a moon, a ship or the ring of works behind it took one press in eleven meant
      // for the name, 5 of 55 in a late world, decision 284.)
      const named = [...document.querySelectorAll<HTMLElement>('[data-capital]')].find((el) => {
        if (!(Number(el.style.opacity) > 0.3)) return false;
        const r = el.getBoundingClientRect();
        return x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4;
      });
      if (named) {
        const capital = Number(named.dataset.capital);
        // (The names are drawn from the towns as the scene last grouped them, and the countries are listed by the
        // simulation: for a moment, or for minutes where time runs slowly, a name is drawn whose country has
        // just ended, or over a town whose new country the scene has not yet been told the name of: 40 of 1,536
        // names looked at in a world of 298 countries had no living country by their capital or their name, and
        // a press on such a name does nothing. It opens the country that the town under the name belongs to
        // now, decision 284.)
        const live = state.realms.filter((r) => r.ended < 0);
        const holder = state.settlements.find((t) => t.id === capital)?.nation ?? -1;
        const realm = live.find((r) => r.capital === capital) ?? live.find((r) => r.id === holder) ?? live.find((r) => r.name === named.dataset.name);
        if (realm) { actions.openNation(realm.id); return; }
      }
      const ind = scene.pickCreature(x, y);
      const info = ind ? state.species.get(ind.species) : undefined;
      if (ind && info) {
        const d = describeIndividual(ind, info);
        update({ creature: { key: ind.key, species: ind.species, ...d, following: double }, selectedSpecies: -1, whyEvent: -1, skyThing: '' });
        music.call(info.genes);
        if (double) scene.follow(ind.key);
        return;
      }
      const thing = scene.pickSky(x, y);
      if (thing) { update({ skyThing: thing, creature: null, selectedSpecies: -1, whyEvent: -1, panel: 'none' }); return; }
    }
    if (state.tool && !state.handsOff) {
      const hit = scene.pick(x, y);
      if (hit && campaignPay(state.tool)) {
        const genes = state.tool === 'species' ? Array.from({ length: GENE_COUNT }, (_, i) => state.design[i] ?? 0.3) : undefined;
        send({ type: 'tool', tool: state.tool, cell: scene.cellAt(hit.x, hit.y, hit.z), power: 0.8, genes });
        if (state.stats) {
          const before = readingOf(state.stats), info = toolInfo(state.tool);
          const predicted = state.predict && state.predict.tool === state.tool ? state.predict.dir : undefined;
          const trial = { key: performance.now(), tool: state.tool, name: info.name, group: info.group, year: before.year, eventId: -1, before, samples: [], predicted };
          update({ trials: [trial, ...state.trials].slice(0, 4) });
        }
        // (an experiment over in a few decades cannot be seen at a fast speed, where forty years pass in a blink:
        // time is slowed to 10x, a year a second, and the page says so)
        const brief = BRIEF_TOOLS[state.tool];
        if (brief && state.speedIndex > 2 && !state.stats?.skipTo) {
          setSpeed(2);
          const text = `Time slowed to 10x, a year a second: ${brief}. Speed up again whenever you like.`;
          update({ notice: text }); window.setTimeout(() => { if (state.notice === text) update({ notice: '' }); }, 9000);
        }
        update({ tool: '', panel: 'none', predict: null });
      }
    }
  };
  scene.cam.onLongPress = () => update({ panel: 'tools' });

  // the UI hides itself after 4 seconds without input
  let lastActivity = performance.now();
  const activity = () => {
    lastActivity = performance.now();
    if (state.uiHidden) update({ uiHidden: false });
  };
  scene.cam.onActivity = activity;
  window.addEventListener('pointermove', activity);
  window.addEventListener('pointerdown', activity);
  window.addEventListener('keydown', activity);
  // A button pressed with the mouse or a finger does not keep the keyboard's attention afterwards. It used to: Enter
  // then pressed it again (open the Tree with the mouse, press Enter, and the Tree shut), and the next shortcut key
  // drew the keyboard's ring round it. A button reached with Tab keeps its place, so the keyboard still works.
  /** The button the keyboard opened the present panel from (for a choice in a list, the button the list hangs
   *  from): closed from the keyboard, the panel gives the keyboard back to it. It used to be left on nothing, and the
   *  next Tab began again from the top of the page (2026-12-05). */
  let opener: HTMLElement | null = null;
  const backToOpener = (): void => {
    window.setTimeout(() => {
      if (state.panel !== 'none') return;
      const at = document.activeElement;
      if (opener?.isConnected && (!at || at === document.body || !at.isConnected)) opener.focus();
      opener = null;
    }, 60);
  };
  window.addEventListener('click', (e) => {
    if (e.detail === 0) {
      // A press made from the keyboard: the keyboard goes with what it opened. Left on the bar, it was a long way by
      // Tab from the panel it had just opened; and a link inside a panel that opens another left it nowhere at all.
      const pressed = e.target instanceof Element ? e.target.closest('button') : null;
      // (where it was pressed from, noted now: a list's own buttons are gone a moment later)
      const from = pressed && !pressed.closest('[class*="side"], [class*="card"]') ? pressed.closest('[class*="railItem"]')?.querySelector<HTMLElement>('button') ?? pressed : null;
      const hadPanel = state.panel !== 'none';
      window.setTimeout(() => {
        const at = document.activeElement;
        const adrift = !at || at === document.body || !at.isConnected || (at === pressed && !pressed.closest('[class*="side"], [class*="card"]'));
        if (state.panel !== 'none' && adrift) { document.querySelector<HTMLElement>('#ui button[aria-label="Close"]')?.focus(); if (from) opener = from; }
        else if (state.panel === 'none' && hadPanel) backToOpener();
      }, 150);
      return;
    }
    // (and whoever takes up the mouse has left the keyboard's place behind)
    opener = null;
    const b = e.target instanceof Element ? e.target.closest('button') : null;
    if (b && document.activeElement === b) b.blur();
  });

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.metaKey || e.ctrlKey) return;
    const k = e.key.toLowerCase();
    // while walking, the movement keys are movement keys and nothing else
    if (state.walking) {
      if (k === 'escape') { actions.setWalking(false); return; }
      if (['w', 'a', 's', 'd', 'r', 'f', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { held.add(k); e.preventDefault(); return; }
    }
    if (state.skyView && k === 'escape') { actions.setSkyView(false); return; }
    if (e.code === 'Space') { e.preventDefault(); actions.togglePause(); }
    // (the planet from the keyboard: the arrows turn it and plus and minus come closer and draw back. Until these
    // there was no way to move the view without a mouse or a finger.)
    else if (k === 'arrowleft' || k === 'arrowright' || k === 'arrowup' || k === 'arrowdown') { e.preventDefault(); scene.cam.nudge(k === 'arrowright' ? 1 : k === 'arrowleft' ? -1 : 0, k === 'arrowdown' ? 1 : k === 'arrowup' ? -1 : 0, canvas.clientHeight); }
    else if (e.key === '+' || e.key === '=') scene.cam.zoomBy(0.94);
    else if (e.key === '-' || e.key === '_') scene.cam.zoomBy(1 / 0.94);
    else if (e.key >= '1' && e.key <= '7') setSpeed(Number(e.key) - 1);
    else if (k === 'h') update({ uiHidden: !state.uiHidden });
    else if (k === 'c') togglePanel('chronicle');
    else if (k === 'l') togglePanel('notebook');
    else if (k === 't') togglePanel('tree');
    else if (k === 'g') togglePanel('tools');
    else if (k === 'e') togglePanel('ages');
    else if (k === 'j') togglePanel('goals');
    else if (k === 's') togglePanel('system');
    else if (k === 'n') togglePanel('microscope');
    else if (k === 'a') togglePanel('archive');
    else if (k === 'b') togglePanel('ground');
    else if (e.key === '?' || k === '/') togglePanel('help');
    else if (k === 'p') { update({ postcard: !state.postcard }); scene.cam.idle = state.postcard ? 100 : 0; }
    else if (k === 'm') togglePanel('map');
    else if (k === 'x') togglePanel('section');
    else if (k === 'u') { scene.underwater = !scene.underwater; update({ notice: scene.underwater ? 'Diving allowed: zoom in over the sea to go under.' : '' }); fadeNotice(2500); }
    else if (k === 'v') scene.firstPerson = !scene.firstPerson;
    else if (k === 'd' && e.shiftKey) {
      // a black-box report of everything the picture is drawn from, for bug reports
      const report = { ...scene.diagnose(), seed, url: location.search, stats: state.stats, quality: state.quality, overlay: state.overlay, speed: state.speedIndex };
      download(URL.createObjectURL(new Blob([JSON.stringify(report, null, 1)], { type: 'application/json' })), `exo-planet-${seed}-diagnostic.json`);
    }
    else if (k === 'o') { const order = ['none', 'temp', 'rain', 'life', 'people', 'fossils', 'nations', 'fungal', 'diversity', 'oxygen'] as const; actions.setOverlay(order[(order.indexOf(state.overlay) + 1) % order.length]!); }
    else if (k === 'f') { if (state.creature) actions.followCreature(!state.creature.following); }
    else if (k === 'escape' && scene.following !== null) actions.followCreature(false);
    else if (k === 'escape') { if (state.postcard) update({ postcard: false }); else { closeAll(); backToOpener(); } }
  });
  window.addEventListener('resize', () => scene.resize());

  let lastFocus = 0;
  let slowFor = 0, fastFor = 0, steppedUpAt = 0, retryAfter = 0, retryWait = 300000, quietUntil = Infinity;
  let postcardBase = 0;
  const focusVec = new Vector3();
  let last = performance.now(), skySeen = '';
  const loop = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (started) {
      if (opening && !opening.done) {
        opening.update(dt);
        if (opening.done) finishOpening();
      } else if (state.opening) finishOpening();
      if (state.skyThing !== skySeen) scene.lookAtSky((skySeen = state.skyThing));
      // The camera follows an animal only while that animal's card is up. The tour, the film, a thing in the sky looked
      // at and a world loaded all put the card away without letting the animal go, and the camera stayed on it: the
      // tour and the film could not move the view. Whatever puts the card away lets the animal go. Decision 298.
      if (!state.creature && scene.following !== null) scene.follow(null);
      scene.frame(dt);
      pumpToasts(now);
      // tell the worker where we are looking, twice a second
      if (now - lastFocus > 500) {
        lastFocus = now;
        scene.cam.focusDir(focusVec);
        send({ type: 'focus', x: focusVec.x, y: focusVec.y, z: focusVec.z, altitude: scene.cam.dist });
        refreshCreature();
        // ambient sound: wind aloft, surf near water, rain under storm cloud
        const here = scene.cellAt(focusVec.x, focusVec.y, focusVec.z);
        const cellsNow = scene.vegetationCells();
        const near = Math.max(0, 1 - scene.cam.dist / 0.5);
        const wet = cellsNow ? cellsNow.elevation[here]! <= cellsNow.seaLevel + 0.05 : false;
        const rain = cellsNow ? Math.max(0, cellsNow.cloud[here]! - 0.75) * 4 : 0;
        const snd = scene.soundscape();
        music.ambience(Math.min(1, scene.cam.dist) * 0.5 + 0.1, Math.max(snd.surf, wet ? near : near * 0.2), Math.max(snd.rain, Math.min(1, rain) * near), scene.submerged);
        music.place(snd.surfPan, snd.rainPan, snd.lava, snd.lavaPan);
        // the living overlays follow the world as it changes
        if ((state.overlay === 'diversity' || state.overlay === 'oxygen') && now - lastLayer > 4000) { lastLayer = now; send({ type: 'requestLayer', kind: state.overlay }); }
        if (rain > 0.2 && near > 0.2 && Math.random() < 0.12) music.thunder(rain > 0.7 && near > 0.7);
        // living land close by: the animals that are there and awake call, and a river runs
        if (cellsNow) {
          const close = near * near, dark = focusVec.dot(scene.sunDirection()) < -0.05;
          const river = wet ? 0 : Math.max(0, Math.min(1, (cellsNow.flow[here]! - 2) / 4));
          music.river(close * river);
          const kinds = scene.cam.dist < 0.12 ? scene.kindsNear(0.03 + scene.cam.dist).map((id) => state.species.get(id)?.genes).filter((g): g is Float32Array => !!g && (g[G.Nocturnal]! > 0.5) === dark) : [];
          music.listenTo(kinds, Math.max(0, 1 - scene.cam.dist / 0.12));
        }
      }
      // adaptive quality: two seconds under target takes the next step down (the order is in applyQuality)
      // With room to spare for a good while it tries one step back up; if that fails it waits much longer before
      // trying again, so a machine on the edge is not made to stutter every few minutes.
      const target = mobile ? 26 : 50;
      // (`&noadapt` in the address keeps the preset as chosen: software rendering in checks is always "too slow")
      // Loading is not the picture: while the erosion bake runs and the first shaders compile, frames are slow for
      // reasons that have nothing to do with the preset. Counting them stepped Ultra down before it had drawn a
      // single normal frame, and then remembered that. The watch starts a few seconds after the bake is done.
      if (!scene.erosion?.finished) quietUntil = now + 5000;
      const watching = !state.opening && !params.has('noadapt') && document.visibilityState === 'visible' && now > quietUntil;
      if (watching && scene.fpsAvg < target) {
        slowFor += dt; fastFor = 0;
        if (slowFor > 2 && adaptive < 5) {
          adaptive++; slowFor = 0; applyQuality(); rememberSteps();
          if (steppedUpAt > 0 && now - steppedUpAt < 20000) { retryWait = Math.min(retryWait * 4, 3600000); retryAfter = now + retryWait; }
        }
      } else {
        slowFor = 0;
        if (watching && adaptive > 0 && scene.fpsAvg > target * 1.14 && now > retryAfter) {
          fastFor += dt;
          if (fastFor > 15) { adaptive--; fastFor = 0; steppedUpAt = now; retryAfter = now + 20000; applyQuality(); rememberSteps(); }
        } else fastFor = 0;
      }
      scene.cam.autoOrbit = state.reducedMotion ? 0 : state.postcard ? 0.035 : 0.012;
      // postcard mode: a slow cinematic drift in and out, with depth of field up close
      scene.cinematic = state.postcard;
      if (state.postcard && !state.reducedMotion && scene.following === null) {
        if (postcardBase === 0) postcardBase = scene.cam.dist;
        scene.cam.zoomTo(postcardBase * (1 + 0.28 * Math.sin(now / 9000)));
        scene.cam.idle = 100;
      } else postcardBase = 0;
      const busy = state.panel !== 'none' || state.whyEvent >= 0 || state.selectedSpecies >= 0 || !!state.film;
      // (only when watching hands-off: in the other modes the controls stay where they are, so nothing has to be found again)
      if (state.mode === 'watch' && !state.uiHidden && !state.opening && !busy && now - lastActivity > 6000) update({ uiHidden: true });
    }
    filmFrame(now);
    // (coming nearer than the low view goes, over a town, is walking into it: the view sinks into its streets)
    if (scene.cam.askedDown && !state.walking) { scene.cam.askedDown = false; if (!state.film && !state.opening && !state.skyView && (townUnder() >= 0 || onLand())) actions.setWalking(true); }
    walkFrame(Math.min(0.1, (now - lastWalk) / 1000));
    if (state.seeingAs) scene.post.setReach(scene.cam.dist);
    lastWalk = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  // hooks for automated visual checks
  // grab the 3D canvas straight after a render (cheap way to capture frames in automated checks)
  const grab = () => { scene.frame(0); return canvas.toDataURL('image/jpeg', 0.9); };
  // for checks: a made model as the game would turn it into a plant (positions, colours, parts, triangles)
  const plantPreview = async (file: string, form: string, how?: { wood?: 'brown' | 'purple' | 'dark' | 'none'; foliage?: 'mass' | 'bulb' }) => {
    const m = await loadModel(file);
    if (!m) return null;
    const g = plantFromModel(m, form as Form, 1.2, how);
    const p = g.getAttribute('position'), c = g.getAttribute('color'), card = g.getAttribute('card'), n = g.getAttribute('normal');
    const out = { pos: [] as number[], nrm: [] as number[], col: [] as number[], part: [] as number[], idx: Array.from(g.getIndex()!.array as ArrayLike<number>), triangles: m.triangles };
    for (let i = 0; i < p.count; i++) { out.pos.push(p.getX(i), p.getY(i), p.getZ(i)); out.nrm.push(n.getX(i), n.getY(i), n.getZ(i)); out.col.push(c.getX(i), c.getY(i), c.getZ(i)); out.part.push(card.getZ(i)); }
    return out;
  };
  (window as unknown as { __genesis: unknown }).__genesis = { plantPreview, scene, state, setSpeed, update, actions, send, grab, music, toast: (ev: SimEvent) => { toasts.push(ev); }, diagnose: () => scene.diagnose(), skip: () => opening?.skip(), opening: () => opening, bank: { CHAPTERS, CRISES, QUESTIONS, STUCK_HELP, FIELDWORK, TOOL_GROUPS, NUDGE_COST, INSTRUMENTS } };
}

boot().catch((err) => {
  console.error(err);
  fatal('Something went wrong while starting Exo Planet Simulator. Reloading the page usually fixes it.');
});
