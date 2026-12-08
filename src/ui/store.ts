// Tiny observable store shared by the Preact UI and the app.
import { useEffect, useState } from 'preact/hooks';
import type { SimEvent } from '../sim/events';
import type { DynastyDetail, DiplomacyInfo, LanguageInfo, LegendInfo, MarketInfo, WarInfo, PlagueInfo, GreatWarInfo, MovementInfo, PaintingInfo, SiteDetail, NationDetail, NationInfo, PlantInfo, SettlementInfo, SpeciesInfo, TimelinePoint, WorldStats } from '../shared/protocol';
import type { Nation } from '../render/gfx/nations';
import type { GoalRecord, GoalState } from '../game/goals';
import type { CosmosInfo } from '../sim/cosmos';
import type { Archive, StarMessage } from '../sim/legacy';
import type { LinkInfo } from '../sim/link';
import type { StrangeInfo } from '../sim/strange';
import type { Fig } from './figure';
import type { FutureInfo } from '../sim/future';
import type { IndustryInfo } from '../sim/industry';
import type { Article, Atlas, IndexGroup, Lane, PastPlace, Records, Ref, Step } from '../sim/memory';
import type { MemoryAsk } from '../shared/protocol';
import type { ForecastInfo } from '../sim/forecast';
import type { Shot } from '../game/film';
import type { AnchorState, Battle, Museum, Witness } from '../sim/ground';
import type { Vision } from '../sim/senses';
import type { WhatIfMaps, WhatIfState } from '../sim/whatif';

export type Panel = 'none' | 'ages' | 'chronicle' | 'tree' | 'help' | 'tools' | 'settings' | 'guide' | 'peoples' | 'graphs' | 'designer' | 'map' | 'section' | 'nation' | 'dynasty' | 'site' | 'tongues' | 'gallery' | 'legends' | 'market' | 'diplomacy' | 'goals' | 'system' | 'microscope' | 'archive' | 'ground' | 'notebook';
export type GroundTab = 'anchor' | 'witness' | 'museum' | 'battle' | 'senses' | 'explore';
export type MemoryTab = 'archive' | 'atlas' | 'braid' | 'records' | 'ancestry' | 'chronoscope' | 'forecasts' | 'whatif' | 'film';
export type Overlay = 'none' | 'temp' | 'rain' | 'life' | 'people' | 'fossils' | 'nations' | 'fungal' | 'diversity' | 'oxygen';

/** One person in an individual's family tree; key is set when that relative is drawn in the world and can be selected. */
export interface Relative { name: string; key: number | null; }
export interface FamilyTree { self: string; parents: [string, string]; grandparents: [string, string, string, string]; siblings: Relative[]; young: Relative[]; }
/** The other future, when the timeline has been forked and both are running. */
export interface OtherFuture { stats: WorldStats | null; events: SimEvent[]; forkedAt: number; }

export type Mode = '' | 'play' | 'experiment' | 'watch';
/** The figures an experiment is judged by. */
export interface Reading { year: number; temp: number; oxygen: number; ice: number; species: number; pop: number; towns: number; land: number; tide: number; moons: number; extremes: number }
export interface FeedItem { key: string; kind: 'moment' | 'age' | 'trial'; title: string; text: string; year: number; eventId: number; until: number; tone?: string }
export interface CampaignView {
  chapter: number; insight: number; earned: number; stars: number[]; progress: number; note: string;
  minHealth: number; studiedHere: number; failed: boolean; briefed: number; lastStars: number; lastReward: number; lastHealthy?: boolean; lastStudied?: boolean;
  instruments?: string[]; requests?: string[]; requestsDone?: number; right?: number; asked?: number; discount?: string; score?: number; best?: number; rank?: string; banked?: number[]; papers?: number[]; paperPrice?: number; seedbankUsed?: boolean; found?: string[]; times?: number[]; bestTimes?: number[]; lastTime?: number; lastBest?: number;
  /** Fieldwork done, and whether fast time waits for the rest. */
  tasksDone?: string[]; /** tasks that cannot be done in the world as it is, and stand aside */ tasksAside?: string[]; locked?: boolean;
}
export interface Trial { key: number; tool: string; name: string; group: string; year: number; eventId: number; before: Reading; samples: Reading[]; predicted?: -1 | 0 | 1;
  /** A prediction about something the world did by itself. */
  natural?: boolean }
export const readingOf = (st: WorldStats): Reading => ({ year: st.simYear, temp: st.meanTemp, oxygen: st.oxygen, ice: st.iceFraction, species: st.livingSpecies, pop: st.population, towns: st.settlements, land: st.landCover, tide: (st.sky?.tide ?? 1.46) / 1.46, moons: st.moons, extremes: st.woes?.recent ?? 0 });

export interface UIState {
  stats: WorldStats | null;
  speedIndex: number;
  lastSpeedIndex: number;
  seed: string;
  backend: string;
  fps: number;
  opening: boolean;
  skipVisible: boolean;
  uiHidden: boolean;
  postcard: boolean;
  chronicleLine: string;
  /** All events by id (sparse until received). */
  events: SimEvent[];
  /** Ids of events worth narrating, oldest first. */
  chronicle: number[];
  species: Map<number, SpeciesInfo>;
  plants: Map<number, PlantInfo>;
  panel: Panel;
  /** Event shown in the "Why did this happen?" panel. */
  whyEvent: number;
  /** The Truth switch (system E39): show what was kept secret when it happened. And the hidden events on hand, and those that have since come out. */
  truth: boolean;
  hiddenIds: number[];
  revealed: number[];
  selectedSpecies: number;
  /** The individual creature selected or followed. */
  creature: { key: number; species: number; name: string; age: string; action: string; following: boolean } | null;
  /** What is being looked at in the sky ('' for nothing): the names `skyThings` in scene.ts gives. */
  skyThing: string;
  milestone: SimEvent | null;
  notice: string;
  /** The ready-made world and its ages (null if there is none), and what is being fetched just now. */
  ready: import('../game/readyworlds').ReadyWorld | null;
  /** The welcome card is showing (first visit, or asked for from Controls). */
  welcome: boolean;
  /** How many ideas the field notebook held when it was last open (the rest are counted on its rail button). */
  notebookSeen: number;
  /** How large the interface is drawn, 0.85..1.4 (Settings; kept in this browser). */
  uiScale: number;
  /** The interface's own small sounds (a tick as a panel opens, a chord for a great moment). */
  uiSounds: boolean;
  /** Countries shown on the map without the nations overlay: faint borders and colour, and their names from afar. */
  showCountries: boolean;
  readyBusy: string;
  tool: string;
  slowOnEvents: boolean;
  hintStep: number;
  /** The guided tour: the step showing, or -1 when it is not. */
  tour: number;
  /** Game mode's campaign (src/game/campaign.ts), the crisis put to the player, the card showing, and Insight just earned. */
  campaign: CampaignView | null;
  crisis: import('../game/campaign').Crisis | null;
  campaignCard: '' | 'brief' | 'done' | 'fail' | 'end';
  quiz: { q: import('../game/campaign').Question; picked: number } | null;
  stuck: { tool: string; says: string; price: number } | null;
  pops: { key: number; text: string }[];
  /** The prediction made for the chosen experiment before it is placed (docs/STYLE_GUIDE.md §3). */
  predict: { tool: string; dir: -1 | 0 | 1 } | null;
  /** The "what is happening now" card is unfolded. */
  nowOpen: boolean;
  /** The figure along the top whose card is open, and where it was clicked. */
  figure: { key: Fig; x: number } | null;
  /** A mass extinction that has stopped time: its event, and the speed to go on at. */
  catastrophe: { id: number; resume: number; alive: number } | null;
  /** "Show me": a place on the screen to point at, and what to say there. */
  pointAt: { sel: string; say: string } | null;
  mobile: boolean;
  quality: 'low' | 'medium' | 'high' | 'ultra';
  musicVolume: number;
  soundVolume: number;
  reducedMotion: boolean;
  slots: SlotInfo[];
  settlements: SettlementInfo[];
  /** Nations derived from the settlements (name, colours, emblem), for the Night Map and the Peoples panel. */
  nations: Nation[];
  /** Nations as the simulation keeps them: rulers, houses, eras. */
  realms: NationInfo[];
  /** The nation whose knowledge and rulers are being looked at, when it has arrived. */
  nationDetail: NationDetail | null;
  /** The record (expansion Section 6): which view is open, and what the simulation has answered for each. */
  memTab: MemoryTab;
  memIndex: IndexGroup[] | null;
  memArticle: Article | null;
  /** Articles opened on the way here, oldest first: the last one is the one being read. */
  memTrail: Ref[];
  memAtlas: Atlas | null;
  memBraid: { from: number; to: number; lanes: Lane[] } | null;
  memRecords: Records | null;
  memAncestry: { name: string; town: string; steps: Step[] } | null;
  /** The chronoscope: the town being looked at and the year its dial is set to; and that town as it then stood. */
  chrono: { id: number; year: number } | null;
  memPlace: PastPlace | null;
  memForecasts: ForecastInfo | null;
  /** A what-if: how far the two re-runs have got, their pictures once they are done, and why one could not be started. */
  whatIf: WhatIfState | null;
  whatIfMaps: WhatIfMaps | null;
  whatIfProblem: string;
  /** On the ground (expansion Section 5): which view is open and what the simulation has answered for each. */
  groundTab: GroundTab;
  gAnchor: { cell: number; states: AnchorState[] } | null;
  gWitness: Witness | null;
  /** The museum asked for: the nation, and what came back (null if that nation keeps none). */
  gMuseum: { asked: number; data: Museum | null } | null;
  gBattle: Battle | null;
  /** The animal whose senses the picture is being shown through, or null for our own eyes. */
  seeingAs: (Vision & { species: number }) | null;
  /** Walking or flying over the ground with the keys (E44); looking up at the night sky from the surface (E47). */
  walking: boolean;
  skyView: boolean;
  /** A documentary being shown (expansion E59): its shots, the one on screen, and whether it is being recorded to a file. */
  film: { shots: Shot[]; index: number; minutes: number; recording: boolean } | null;
  /** The town site whose layers are open (system E17). */
  siteDetail: SiteDetail | null;
  /** The ruling house whose family tree is open. */
  dynastyDetail: DynastyDetail | null;
  /** The languages of the world, when they have arrived (system E21), and the one being looked at (its id, or -1 for the most spoken). */
  languages: { lexicon: string[]; sayings: string[]; list: LanguageInfo[] } | null;
  tongue: number;
  /** The gallery, when it has arrived (system E26), and the painting being looked at (its id, or -1 for the newest). */
  gallery: { paintings: PaintingInfo[]; movements: MovementInfo[] } | null;
  painting: number;
  /** The web of diplomacy, when it has arrived (system E34). */
  diplomacy: DiplomacyInfo | null;
  /** The wars on record, when they have arrived (system E33), and the one shown on the map (its id). */
  wars: WarInfo[] | null;
  warShown: number;
  /** The plagues on record, when they have arrived (system E37), the ways trade travels, and the plague shown on the map (its id). */
  /** The great wars on record, when they have arrived (system E40), and the one shown on the map (its id). */
  greatWars: GreatWarInfo[] | null;
  greatShown: number;
  plagues: PlagueInfo[] | null;
  plagueWays: { a: number; b: number; via: string }[];
  plagueShown: number;
  /** The world's market, when it has arrived (system E32). */
  market: MarketInfo | null;
  /** The stories told about old bones, when they have arrived (system E28). */
  legends: LegendInfo[] | null;
  /** Whose map of the world the map panel shows (system E29): a nation's id, or -1 for the true world; and that map in a sentence. */
  mapOf: number;
  mapNote: string;
  /** The Rosetta (system E23): when on, writing in the peoples' own scripts is shown with what each sign means. */
  rosetta: boolean;
  timeline: TimelinePoint[];
  /** Set while two futures run side by side. */
  other: OtherFuture | null;
  overlay: Overlay;
  colorblind: boolean;
  /** Show "comparable to Earth around ..." beside the names of ages. */
  earthNotes: boolean;
  /** An age has just begun somewhere for the first time: shown as a banner for a few seconds. */
  /** A ship from another world is waiting for an answer; `back` is the speed to go on at afterwards. */
  visit: { title: string; kind: string; cell: number; back: number } | null;
  eraBanner: { title: string; nation: string; own: string; earth: string; year: number } | null;
  /** When on, the experiment tools are locked and the world runs untouched. */
  handsOff: boolean;
  /** How the visitor chose to play: guided goals, free experiments, or hands off (asked at every start). */
  mode: Mode;
  /** Great events as cards down the side of the screen, newest first; each goes after `until` (ms, page clock). */
  feed: FeedItem[];
  /** Experiments made, newest first, each with the world's readings before it and since. */
  trials: Trial[];
  /** Documentary director: the camera flies to whatever just happened. */
  director: boolean;
  /** Samples of world history for the graphs. */
  history: { year: number; temp: number; oxygen: number; species: number; pop: number; land: number; toxin: number; resist: number }[];
  /** Genes of the species being designed (index -> value), merged over defaults. */
  design: Record<number, number>;
  photoFilter: string;
  recording: boolean;
  /** Optional goals: how each stands in this world, what has been reached on any world, and the one kept on screen. */
  goals: GoalState[];
  goalsDone: GoalRecord['done'];
  goalTracked: string;
  /** The star system and what has come from or gone beyond it. */
  cosmos: CosmosInfo | null;
  /** What peoples have sent to the stars, the archives they left, and the message being shown over the globe just now. */
  skyMessages: StarMessage[];
  archives: Archive[];
  skyMessage: { id: number; until: number } | null;
  /** The linked second world, if there is one. */
  link: LinkInfo | null;
  /** Strata, the magnetic field, microbes under the camera, the hive mind, the swarm (expansion section 9). */
  strange: StrangeInfo | null;
  /** What a people has done beyond the space age (expansion section 8). */
  future: FutureInfo | null;
  /** Fuel fields and what an industrial people has done (expansion section 7). */
  industry: IndustryInfo | null;
  /** The heartbeat is heard as well as seen. */
  pulseSound: boolean;
}

export interface SlotInfo { slot: number; name: string; seed: string; simYear: number; savedAt: number; }

export const state: UIState = {
  stats: null,
  speedIndex: 0,
  lastSpeedIndex: 3,
  seed: '',
  backend: '',
  fps: 60,
  opening: true,
  skipVisible: false,
  uiHidden: false,
  postcard: false,
  chronicleLine: '',
  events: [],
  chronicle: [],
  species: new Map(),
  plants: new Map(),
  panel: 'none',
  whyEvent: -1,
  truth: false,
  hiddenIds: [],
  revealed: [],
  selectedSpecies: -1,
  creature: null,
  skyThing: '',
  milestone: null,
  notice: '',
  ready: null,
  welcome: false,
  notebookSeen: 0,
  showCountries: (() => { try { return localStorage.getItem('genesis:countries') !== '0'; } catch { return true; } })(),
  uiSounds: (() => { try { return localStorage.getItem('genesis:uisounds') !== '0'; } catch { return true; } })(),
  uiScale: (() => { try { const v = Number(localStorage.getItem('genesis:uiscale')); return v >= 0.85 && v <= 1.4 ? v : 1; } catch { return 1; } })(),
  readyBusy: '',
  tool: '',
  slowOnEvents: true,
  hintStep: 0,
  tour: -1,
  campaign: null,
  crisis: null,
  campaignCard: '',
  quiz: null,
  stuck: null,
  pops: [],
  predict: null,
  figure: null,
  catastrophe: null,
  pointAt: null,
  nowOpen: (() => { try { return localStorage.getItem('genesis:now') === '1'; } catch { return true; } })(),
  mobile: false,
  quality: 'high',
  musicVolume: 0.6,
  soundVolume: 0.7,
  reducedMotion: false,
  slots: [],
  settlements: [],
  nations: [],
  realms: [],
  nationDetail: null,
  dynastyDetail: null,
  languages: null,
  tongue: -1,
  rosetta: true,
  mapOf: -1,
  mapNote: '',
  legends: null,
  market: null,
  wars: null,
  diplomacy: null,
  warShown: -1,
  greatWars: null,
  greatShown: -1,
  plagues: null,
  plagueWays: [],
  plagueShown: -1,
  gallery: null,
  painting: -1,
  siteDetail: null,
  memTab: 'archive',
  memIndex: null,
  memArticle: null,
  memTrail: [],
  memAtlas: null,
  memBraid: null,
  memRecords: null,
  memAncestry: null,
  chrono: null,
  memPlace: null,
  memForecasts: null,
  whatIf: null,
  whatIfMaps: null,
  whatIfProblem: '',
  film: null,
  groundTab: 'anchor',
  gAnchor: null,
  gWitness: null,
  gMuseum: null,
  gBattle: null,
  seeingAs: null,
  walking: false,
  skyView: false,
  timeline: [],
  other: null,
  overlay: 'none',
  colorblind: false,
  earthNotes: false,
  visit: null,
  eraBanner: null,
  handsOff: false,
  mode: '',
  feed: [],
  trials: [],
  director: false,
  history: [],
  design: {},
  photoFilter: 'none',
  recording: false,
  goals: [],
  goalsDone: {},
  goalTracked: '',
  cosmos: null,
  skyMessages: [],
  archives: [],
  skyMessage: null,
  link: null,
  strange: null,
  future: null,
  industry: null,
  pulseSound: true,
};

const listeners = new Set<() => void>();
let scheduled = false;

/** Told when a panel opens (main.ts gives it the interface's tick). */
export const uiHooks = { panelOpened: (): void => {} };

export function update(patch: Partial<UIState>): void {
  if (patch.panel && patch.panel !== 'none' && patch.panel !== state.panel) uiHooks.panelOpened();
  Object.assign(state, patch);
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    for (const l of listeners) l();
  });
}

/** Takes the notice down after `ms`, but only if it is still the one showing when this was called:
 *  a timer set for an earlier notice must never wipe a later one (the skip's stop notice was lost this way). */
export function fadeNotice(ms: number): void {
  const mine = state.notice;
  if (!mine) return;
  window.setTimeout(() => { if (state.notice === mine) update({ notice: '' }); }, ms);
}

export function useStore(): UIState {
  const [, set] = useState(0);
  useEffect(() => {
    const l = () => set((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return state;
}

/** Actions the UI can call; filled in by main.ts. */
export const actions = {
  setSpeed: (_index: number) => {},
  togglePause: () => {},
  skipOpening: () => {},
  flyToCell: (_cell: number, _dist?: number) => {},
  /** Down to the ground where most of a kind of animal live, ending on one of them (the page's main sets it). */
  goToHerd: (_species: number, _cell: number) => {},
  selectSpecies: (_id: number) => {},
  setSlowOnEvents: (_on: boolean) => {},
  copySeedLink: () => {},
  newWorld: (_seed?: string) => {},
  followCreature: (_on: boolean) => {},
  /** What can be seen in the sky now, each once. */
  skyThings: (): string[] => [],
  setQuality: (_q: UIState['quality']) => {},
  setMusicVolume: (_v: number) => {},
  setSoundVolume: (_v: number) => {},
  setReducedMotion: (_on: boolean) => {},
  saveSlot: (_name: string) => {},
  loadSlot: (_slot: number) => {},
  deleteSlot: (_slot: number) => {},
  setOverlay: (_o: Overlay) => {},
  /** Show or hide the faint country map as the setting and the countries change. */
  countryMap: () => {},
  setColorblind: (_on: boolean) => {},
  rewind: (_index: number) => {},
  /** Skip ahead until some nation reaches this age (0 is the dawn of history), or to a moment before history (a key of BEFORE_HISTORY); -1 stops a skip under way. */
  skipTo: (_to: number | string) => {},
  /** Begin in an age of the ready-made world (its key in the list). */
  beginIn: (_key: string) => {},
  /** Fly to something worth seeing: the greatest city, a herd, the latest great event, somewhere wild, or out to space. */
  goTo: (_what: 'city' | 'herd' | 'event' | 'wild' | 'space') => {},
  /** Close the welcome card for good (it does not come back on this browser unless asked for). */
  dismissWelcome: () => {},
  /** Start the guided tour from its first step, or end it (and remember that it has been seen). */
  startTour: () => {},
  /** The campaign: begin the chapter just briefed, go on after one is done, answer a crisis, start again. */
  campaignBegin: () => {},
  campaignSkip: () => {},
  campaignNext: () => {},
  campaignChoose: (_i: number) => {},
  campaignRestart: () => {},
  campaignAnswer: (_i: number) => {},
  campaignDismiss: () => {},
  /** Esc or the cross on any Game-mode card: the way out that changes least (begin, continue, skip, let it recover, close). */
  campaignEscape: () => {},
  campaignHelp: () => {},
  campaignBuy: (_id: string) => {},
  campaignPublish: () => {},
  endTour: () => {},
  /** Play in a mode: 'play' (goals), 'experiment' (the tools and what they do) or 'watch' (hands off). */
  setMode: (_m: Mode) => {},
  drawMap: (_canvas: HTMLCanvasElement) => {},
  mapClick: (_u: number, _v: number) => {},
  /** Where a cell lies on the flat map, as fractions of its width and height. */
  mapPoint: (_cell: number): [number, number] => [0, 0],
  setPhotoFilter: (_f: string) => {},
  savePhoto: () => {},
  toggleRecording: () => {},
  saveGif: () => {},
  exportBook: () => {},
  drawSection: (_canvas: HTMLCanvasElement) => {},
  familyOf: (_key: number): string[] => [],
  familyTree: (_key: number): FamilyTree | null => null,
  /** Open the knowledge and rulers of a nation (by the simulation's nation id). */
  openNation: (_id: number) => {},
  openDynasty: (_id: number) => {},
  /** Put a question to the record; the answer arrives in the store. */
  askMemory: (_ask: MemoryAsk) => {},
  /** Open the archive at an article, remembering the way back. */
  openArticle: (_ref: Ref) => {},
  /** Set the chronoscope's dial for a town (null puts the town back in the present). */
  setChrono: (_id: number, _year: number | null) => {},
  /** Meet a citizen of a town (E41); drop an anchor at a cell, or under the centre of the view (E45); find who saw an event and stand where they stood (E46). */
  dropAnchor: (_cell?: number) => {},
  eyewitness: (_eventId: number) => {},
  openMuseum: (_nation: number) => {},
  openBattle: (_eventId: number) => {},
  /** Show the picture as a species senses it (-1 for our own eyes) (E50). */
  seeAs: (_species: number) => {},
  /** Walk over the ground with the keys or the pad (E44); `walkInput` is the pad: forward and right, each -1..1. */
  /** Answer the ship overhead ('welcome', 'trade' or 'fight'), or let it pass (''). */
  answerVisit: (_how: '' | 'welcome' | 'trade' | 'fight') => {},
  setWalking: (_on: boolean) => {},
  walkInput: (_forward: number, _right: number) => {},
  /** Stand on the ground under the centre of the view at night and look up (E47). */
  setSkyView: (_on: boolean) => {},
  /** What is in the sky just now, with where each thing falls on screen. */
  skyLabels: (): { text: string; x: number; y: number }[] => [],
  /** Make and show a documentary of this world's story, of so many minutes; `record` also saves it as a video file. */
  playFilm: (_minutes: number, _record: boolean) => {},
  stopFilm: () => {},
  /** Ask what the world would be had an event not happened (-1 stops the run in hand); or spare one small herd under the view and watch the difference spread. */
  whatIf: (_eventId: number) => {},
  whatIfHerd: () => {},
  /** Draw one byte a cell as a flat map: a surface (biome, 255 for sea), or how different two worlds are over a dim surface. */
  drawCellBytes: (_canvas: HTMLCanvasElement, _bytes: Uint8Array, _over?: Uint8Array) => {},
  /** The flat map of the present with no towns marked, for drawing the past over. */
  drawBareMap: (_canvas: HTMLCanvasElement) => {},
  /** Play a nation's music for half a minute (by the simulation's nation id). */
  listen: (_id: number) => {},
  /** Fly out to a nation and show the lights of one of its festivals for a while, whatever the day (by nation id and festival id). */
  showFestival: (_nation: number, _festival: number) => {},
  /** Open the web of diplomacy. */
  openDiplomacy: () => {},
  /** Open the map on the wars, battle by battle. */
  openWars: () => {},
  /** Open the map on the plagues, town by town. */
  openPlagues: () => {},
  /** Open the map on the great wars: who stood with whom, and what the peace set up. */
  openGreatWars: () => {},
  /** Open the world's market: prices and panics. */
  openMarket: () => {},
  /** Open the stories told about old bones. */
  openLegends: () => {},
  /** Open the gallery of paintings. */
  openGallery: () => {},
  /** Open the languages of the world, at one of them if its name is given. */
  openLanguages: (_name?: string) => {},
  /** Open the dig view of a town's site. */
  openSite: (_id: number) => {},
  /** How a town's builders build and of what, in a sentence. */
  architecture: (_st: SettlementInfo): string => '',
  /** What is being built in a town just now, if it is in view from close by. */
  construction: (_id: number): { what: string; progress: number; years: number; stage: string }[] => [],
  /** Fly to a town and replay its growth. */
  timelapse: (_id: number, _cell: number) => {},
  setEarthNotes: (_on: boolean) => {},
  selectCreatureKey: (_key: number) => {},
  /** Swap places with the other future, or stop running it. */
  /** Keep one goal on screen while playing ('' for none), or forget every goal reached. */
  setPulseSound: (_on: boolean) => {},
  trackGoal: (_id: string) => {},
  resetGoals: () => {},
  crossOver: () => {},
  endOtherFuture: () => {},
  fork: () => {},
  /** Screen position of a direction on the globe: [x, y, visible 0..1]. */
  project: (_x: number, _y: number, _z: number): [number, number, number] => [0, 0, 0],
  /** Direction of a cell on the globe. */
  cellDir: (_cell: number): [number, number, number] => [0, 1, 0],
  /** The planet's disc on screen: centre x, y and radius in pixels. */
  disc: (): [number, number, number] => [0, 0, 1e9],
};

/**
 * The newest events that pass a test, newest first, at most `n` of them: read from the end of the list and stopped
 * when there are enough. (A late world holds tens of thousands of events and writes forty a year; a panel that asks
 * for "the last twelve wars" by filtering the whole list pays for all of them at every reading of the world.)
 */
export function newest(events: readonly (SimEvent | undefined)[], n: number, test: (e: SimEvent) => boolean): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = events.length - 1; i >= 0 && out.length < n; i--) { const e = events[i]; if (e && test(e)) out.push(e); }
  return out;
}

export function togglePanel(p: Panel): void {
  update({ panel: state.panel === p ? 'none' : p });
}
