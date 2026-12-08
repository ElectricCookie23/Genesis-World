import { Fragment, type ComponentChildren, type VNode } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Nation } from '../render/gfx/nations';
import { CreatureSketch } from './sketch';
import { ART_NAMES, Portrait, artStyle } from './portrait';
import { G, GENE_NAMES, HUNTER_DIET } from '../sim/genetics';
import { inSentence, type SimEvent } from '../sim/events';
import type { NationDetail, NationInfo, PersonInfo, SettlementInfo, SpeciesInfo, WonderInfo } from '../shared/protocol';
import { dateIn } from '../sim/history/calendar';
import { describeRuin } from '../sim/history/decay';
import { CALAMITIES, REBUILDS, describeScar } from '../sim/history/calamity';
import { Written, wearAt } from './glyphs';
import { describeFestival } from '../sim/history/festival';
import { IDEA_SAYS, governedAs, type Idea } from '../sim/history/ideology';
import { drive } from '../sim/history/arms';
import { actions, state, update, useStore, type Relative, type UIState } from './store';
import { ERAS } from '../sim/history/eras';
import { bigNumber, eventColor, eventGlyph, eventYear, formatYear, hsl, metres, shortYear, exactYear } from './format';
import { Strata } from './strange';
import { canUndo } from './memory';
import { SCIENCE } from './learn';
import { nudgePrice, unlockedGroups } from '../game/campaign';
import { Gloss } from './glossary';
import css from './ui.module.css';
import { Chart } from './modes';
import { years, yearsAgo } from './words';

/** The date of an event in the count of years of the nation it belongs to, when the page knows that nation (system E8). */
/** What a town has done to its own land beyond clearing it (system E16), in a sentence. */
export function landWorks(st: { terraced?: boolean; irrigated?: boolean; drained?: boolean }): string {
  const done = [st.terraced ? 'cut the hills above it into terraces' : '', st.irrigated ? 'led its river out over dry fields' : '', st.drained ? 'drained the marsh beside it and ploughed it' : ''].filter(Boolean);
  return done.length ? `It has ${done.length === 1 ? done[0] : `${done.slice(0, -1).join(', ')} and ${done[done.length - 1]}`}.` : '';
}

function localDate(realms: NationInfo[], e: SimEvent): string {
  const id = e.data?.nation;
  if (typeof id !== 'number') return '';
  const r = realms.find((x) => x.id === id);
  return r && r.calendar ? dateIn({ name: r.calendar, epoch: r.calendarEpoch }, e.simYear) : '';
}

/** A number that glides to its new value. */
export function Num({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const cur = useRef(value);
  const target = useRef(value);
  const raf = useRef(0);
  target.current = value;
  useEffect(() => {
    if (raf.current) return;
    let last = performance.now();
    const tick = (now: number) => {
      const k = 1 - Math.exp(-(now - last) / 140);
      last = now;
      const diff = target.current - cur.current;
      cur.current = Math.abs(diff) < Math.abs(target.current) * 1e-4 + 1e-6 ? target.current : cur.current + diff * k;
      setShown(cur.current);
      raf.current = cur.current === target.current ? 0 : requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [value]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return <>{format(shown)}</>;
}

/** The chronicle's chapters: the year each age was first reached anywhere, newest last ("The Age of Kilns begins"). */
function chapters(events: SimEvent[], ids: number[]): { year: number; name: string }[] {
  const out: { year: number; name: string }[] = [];
  for (const id of ids) {
    const e = events[id];
    if (e && e.type === 'era' && / begins$/.test(e.title) && !e.data?.again) out.push({ year: e.simYear, name: e.title.replace(/^The /, '').replace(/ begins$/, '') });
  }
  return out.sort((x, y) => x.year - y.year);
}

export function Chronicle() {
  const s = useStore();
  // what to list: everything, only the great events, or one country's story
  const [show, setShowNow] = useState<'all' | 'great' | number>('all');
  // How far back the list reaches. It holds the newest 160 entries (220 of the great ones, or of a country's), and
  // that was all of a world's record that could be read: in a world some thousand years past the end of its
  // history the wars, and everything else its peoples did, lay behind entries about ships and weather, and the
  // mission's "find a war in the chronicle" could not be done (found by the play check, 2026-12-06). The button at
  // the list's foot takes it twice as far back each time.
  const [back, setBack] = useState(0);
  // The list holds still while it is read (decision 274). In a world of twenty nations something is told several
  // times a second, and every entry came in at the head of the list at once: the row under a finger was another
  // row by the time the finger came down, and the mission's "find a war and click it" traced a lost ship instead
  // (found by the play check, 2026-12-06). New entries now come in together, at most every two and a half seconds,
  // and not at all for twenty seconds after the list was touched, scrolled or pointed at, nor while it is read
  // further down: `seen` is how much of the record the list shows. (Twenty seconds: six, and fifteen for a mouse,
  // were too few for someone reading the entries at the head of the list without touching it again.)
  const [seen, setSeen] = useState({ n: s.chronicle.length, h: s.hiddenIds.length });
  const list = useRef<HTMLDivElement>(null);
  const reading = useRef(-1e9), letIn = useRef(-1e9);
  const read = (): void => { reading.current = performance.now() + 20000; };
  const setShow = (v: 'all' | 'great' | number): void => { setShowNow(v); setBack(0); setSeen({ n: s.chronicle.length, h: s.hiddenIds.length }); };
  const nNow = s.chronicle.length, hNow = s.hiddenIds.length;
  useEffect(() => {
    if (nNow === seen.n && hNow === seen.h) return;
    // (a world begun again or taken back in time has a shorter record: shown at once)
    if (nNow < seen.n || hNow < seen.h) { setSeen({ n: nNow, h: hNow }); return; }
    let timer = 0;
    const look = (): void => {
      const now = performance.now(), wait = Math.max(reading.current, letIn.current + 2500) - now;
      if (list.current && list.current.scrollTop > 8) timer = window.setTimeout(look, 1000);
      else if (wait > 0) timer = window.setTimeout(look, wait + 30);
      else { letIn.current = now; setSeen({ n: nNow, h: hNow }); }
    };
    look();
    return () => window.clearTimeout(timer);
  }, [nNow, hNow, seen.n, seen.h]);
  // what was kept secret is listed only with the Truth switch on, or once it has come out (system E39)
  const out = new Set(s.revealed);
  const secret = s.hiddenIds.slice(0, seen.h).filter((id) => s.truth || out.has(id)).slice(-80);
  const nation = typeof show === 'number' ? s.realms.find((r) => r.id === show) : undefined;
  const about = (e: SimEvent) => !!nation && (e.data?.nation === nation.id || e.title.includes(nation.name) || e.description.includes(nation.name));
  // (the list and the ages are worked out again only when an entry has come in or the choice has changed, not at
  // every reading of the world: a late world has tens of thousands of entries, and this panel was copying,
  // filtering and sorting all of them ten times a second while it stood open)
  const [ids, further] = useMemo((): [number[], boolean] => {
    // (twice as far each time: six presses reach the first entry of a record of ten thousand)
    const reach = 160 * 2 ** back, most = 220 * 2 ** back;
    const pool = show === 'all' ? s.chronicle.slice(Math.max(0, seen.n - reach), seen.n) : s.chronicle.slice(0, seen.n);
    const all = [...pool, ...secret]
      .filter((id) => { const e = s.events[id]; return !!e && (show === 'all' || (show === 'great' ? e.importance >= 2 : about(e))); })
      .sort((a, b) => b - a);
    return [all.slice(0, most), all.length > most || (show === 'all' && seen.n > reach)];
  }, [show, back, s.chronicle, seen.n, s.events, secret.length, secret[secret.length - 1], s.revealed.length, s.truth, nation?.id, nation?.name]);
  const parts = useMemo(() => chapters(s.events, s.chronicle), [s.events, s.chronicle, seen.n]);
  const chapterOf = (year: number) => { let name = parts.length ? 'Before history' : ''; for (const c of parts) if (c.year <= year) name = c.name; return name; };
  // the countries there have been, the living first, then the largest
  const countries = [...s.realms].sort((a, b) => (a.ended < 0 ? 0 : 1) - (b.ended < 0 ? 0 : 1) || b.pop - a.pop);
  // (the rows are made again only when the list or what it shows of an entry changes: a list read far back has
  // thousands of rows, and the panel is drawn at every reading of the world)
  // (and a row once made is kept, all but the newest 160, whose dates may still change as their countries come
  // in: a record read all the way back is ten thousand rows and more, and making them all again each time the
  // list took new entries held the page for three seconds in every two and a half, measured 2026-12-06)
  // (a world begun again or taken back in time gives its entries' numbers out anew: nothing is kept across that,
  // which shows as another list, the page's record being added to in place otherwise)
  const kept = useRef<{ sig: string; of: number[]; rows: Map<string, VNode> }>({ sig: '', of: s.chronicle, rows: new Map() });
  const rows = useMemo(() => {
    const sig = `${s.revealed.length}|${s.truth}`;
    if (kept.current.sig !== sig || kept.current.of !== s.chronicle || kept.current.rows.size > ids.length + 4000) kept.current = { sig, of: s.chronicle, rows: new Map() };
    const made = kept.current.rows;
    let lastChapter = '';
    return ids.map((id, i) => {
      const e = s.events[id]!;
      const ch = chapterOf(e.simYear);
      const head = ch && ch !== lastChapter;
      lastChapter = ch;
      const key = `${id}|${head ? ch : ''}`;
      const old = i >= 160 ? made.get(key) : undefined;
      if (old) return old;
      const row = (
        <Fragment key={id}>
          {head && <div class={css.chapter}>{ch}</div>}
          <button class={`${css.entry} ${css.logRow}`} data-kind={e.type} data-id={id} onClick={() => update({ whyEvent: id })} style={{ color: eventColor(e.type) }}>
            <i class={css.dot} />
            <div class={css.when} style={{ color: 'var(--ink)' }}>{eventYear(e.simYear, s.stats?.historyBegan)}{(() => { const own = localDate(s.realms, e); return own ? ` · ${own}` : ''; })()}</div>
            <div class={`${css.what} ${e.importance >= 3 ? css.big : ''}`} style={{ color: e.hidden ? 'var(--secret)' : 'var(--ink)' }}>{e.hidden && <span style={{ color: 'var(--secret)' }}>{out.has(e.id) ? 'kept secret, and since come out: ' : 'kept secret: '}</span>}{e.importance >= 3 ? e.title : <Gloss text={e.description} focus={false} />}</div>
          </button>
        </Fragment>
      );
      if (i >= 160) made.set(key, row);
      return row;
    });
  }, [ids, parts, s.realms.length, s.revealed.length, s.truth]);
  return (
    <div class={`${css.panel} ${css.side}`}>
      <div class={css.head} data-tag="CHR-10"><h2>Chronicle</h2>{s.hiddenIds.length > 0 && <button class={css.link} style={{ marginRight: 0, color: s.truth ? 'var(--secret)' : undefined }} title="Show what was kept secret when it happened: thefts, killings and unread treaties" onClick={() => update({ truth: !s.truth })}>◈ Truth: {s.truth ? 'on' : 'off'}</button>}<button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div class={css.chronicleFilter} role="group" aria-label="What to list">
        <button class={show === 'all' ? css.active : ''} aria-pressed={show === 'all'} onClick={() => setShow('all')}>Everything</button>
        <button class={show === 'great' ? css.active : ''} aria-pressed={show === 'great'} onClick={() => setShow('great')}>Great events</button>
        {countries.length > 0 && (
          <select aria-label="Follow one country" value={typeof show === 'number' ? String(show) : ''} onChange={(e) => { const v = (e.target as HTMLSelectElement).value; setShow(v === '' ? 'all' : Number(v)); }}>
            <option value="">One country…</option>
            {countries.slice(0, 60).map((r) => <option key={r.id} value={String(r.id)}>{r.name}{r.ended >= 0 ? ' (gone)' : ''}</option>)}
          </select>
        )}
      </div>
      {nation && (
        <div class={css.sub} style={{ padding: '0 16px 6px' }}>
          The story of {nation.name}: founded {eventYear(nation.founded, s.stats?.historyBegan).toLowerCase()}{nation.ended >= 0 ? `, gone ${eventYear(nation.ended, s.stats?.historyBegan).toLowerCase()}` : `, ${nation.towns} towns now`}.{' '}
          {nation.capital >= 0 && <button class={css.link} onClick={() => actions.openNation(nation.id)}>about it</button>}
        </div>
      )}
      <div class={css.scroll} ref={list} onPointerDown={read} onPointerMove={read} onTouchMove={read} onWheel={read} onKeyDown={read}>
        {ids.length === 0 && <p class={css.sub}>{show === 'all' ? 'Nothing has happened yet. Give it time.' : 'Nothing of that kind yet.'}</p>}
        {rows}
        {/* (its word is the menu's: no new wording while the texts are being rewritten) */}
        {further && <button class={css.link} data-more="chronicle" style={{ display: 'block', margin: '6px 16px 14px', padding: '10px 0', minHeight: '40px' }} onClick={() => setBack(back + 1)}>More</button>}
      </div>
    </div>
  );
}

/** Walk the cause graph backward from an event: strongest cause first at each level. */
function causeChain(events: SimEvent[], id: number, max = 14, known: (e: SimEvent) => boolean = () => true): { e: SimEvent; depth: number }[] {
  const out: { e: SimEvent; depth: number }[] = [];
  const seen = new Set<number>();
  const visit = (eid: number, depth: number) => {
    const e = events[eid];
    // (what was kept secret is no part of the answer, unless it is what was asked about: system E39)
    if (!e || seen.has(eid) || out.length >= max || (depth > 0 && !known(e))) return;
    seen.add(eid);
    out.push({ e, depth });
    const order = e.causes.map((c, i) => ({ c, w: e.causeWeights[i] ?? 1 })).sort((a, b) => b.w - a.w);
    for (const o of order) visit(o.c, depth + 1);
  };
  visit(id, 0);
  return out;
}

export function Why() {
  const s = useStore();
  const root = s.events[s.whyEvent];
  if (!root) return null;
  const out = new Set(s.revealed);
  const chain = causeChain(s.events, root.id, 14, (e) => !e.hidden || s.truth || out.has(e.id));
  // (is there something behind this that the public record does not have?)
  const behind = !s.truth && chain.some(({ e }) => e.causes.some((c) => s.events[c]?.hidden && !out.has(c)));
  return (
    <div class={`${css.panel} ${css.side} ${css.sideLeft}`}>
      <div class={css.head}><h2>Why did this happen?</h2>{(s.truth || behind) && <button class={css.link} style={{ marginRight: 0, color: s.truth ? 'var(--secret)' : undefined }} title="Show what was kept secret when it happened" onClick={() => update({ truth: !s.truth })}>◈ Truth: {s.truth ? 'on' : 'off'}</button>}<button class={css.close} aria-label="Close" onClick={() => update({ whyEvent: -1 })}>✕</button></div>
      <div class={css.scroll}>
        {chain.map(({ e }, i) => (
          <>
            {i === 1 && <div class={css.because}>because</div>}
            {i > 1 && <div class={css.because}>and before that</div>}
            <div class={css.step} key={e.id} style={{ color: eventColor(e.type) }}>
              <div class={css.thumb}>{eventGlyph(e.type)}</div>
              <div style={{ color: 'var(--ink)' }}>
                <div class={css.when}>{eventYear(e.simYear, s.stats?.historyBegan)}{(() => { const own = localDate(s.realms, e); return own ? ` · ${own}` : ''; })()}</div>
                <h3 style={e.hidden ? { color: 'var(--secret)' } : undefined}>{e.title}</h3>
                {e.hidden && <div class={css.when} style={{ color: 'var(--secret)' }}>{out.has(e.id) ? 'kept secret when it happened; it has since come out' : 'kept secret: the public record does not have this'}</div>}
                <p>{e.description}</p>
                {e.cellId >= 0 && <button class={css.link} onClick={() => actions.flyToCell(e.cellId)}>show place</button>}
                {canUndo(e.type) && <button class={css.link} onClick={() => actions.whatIf(e.id)}>what if this had not happened?</button>}
                {e.cellId >= 0 && e.importance >= 1 && <button class={css.link} onClick={() => actions.eyewitness(e.id)}>see it from the ground</button>}
                {(e.type === 'war' || e.type === 'civil-war') && <button class={css.link} onClick={() => actions.openBattle(e.id)}>the battle</button>}
                {(e.speciesIds ?? []).slice(0, 1).map((id) => s.species.has(id) && (
                  <button class={css.link} onClick={() => actions.selectSpecies(id)}>{s.species.get(id)!.name}</button>
                ))}
                {e.effects.length > 0 && i === 0 && <span class={css.sub}>led to {e.effects.length} later event{e.effects.length > 1 ? 's' : ''}</span>}
              </div>
            </div>
          </>
        ))}
        {chain.length === 1 && <p class={css.sub} style={{ marginLeft: '46px' }}>Nothing caused this. Stories have to start somewhere.</p>}
      </div>
    </div>
  );
}

export function describe(sp: SpeciesInfo): string {
  const g = sp.genes;
  const size = sp.metres < 0.15 ? 'tiny' : sp.metres < 0.6 ? 'small' : sp.metres < 2 ? 'mid-sized' : sp.metres < 4.5 ? 'large' : 'giant';
  const diet = g[G.Diet]! > HUNTER_DIET ? 'hunter' : g[G.Diet]! < 0.3 ? 'grazer' : 'forager';
  const where = sp.fly > 0.45 ? 'flying' : sp.land > 0.6 ? 'land' : sp.land > 0.25 ? 'shore' : 'sea';
  const extra: string[] = [];
  if (g[G.WarmBlood]! > 0.5) extra.push('warm-blooded');
  if (g[G.Nocturnal]! > 0.65) extra.push('active at night');
  if (g[G.Sociality]! > 0.6) extra.push(diet === 'hunter' ? 'hunts in packs' : 'lives in herds');
  if (g[G.Glow]! > 0.55) extra.push('glows in the dark');
  if (g[G.Armor]! > 0.55) extra.push('armoured');
  if (g[G.Venom]! > 0.55) extra.push('venomous');
  if (g[G.Intelligence]! > 0.5) extra.push('clever');
  return `A ${size} ${where} ${diet}${extra.length ? ', ' + extra.join(', ') : ''}.`;
}

const SHOWN_GENES = [G.Size, G.Diet, G.Intelligence, G.Sociality, G.Aggression, G.Armor, G.Sight, G.Insulation, G.Nocturnal, G.Water, G.Offspring, G.Care];

/** What a kind of animal is, at a glance: a few words read from its genes (only the marked ones). */
export function traitsOf(genes: ArrayLike<number>): string[] {
  const g = (i: number) => genes[i] ?? 0;
  const out: string[] = [];
  out.push(g(G.Diet) >= HUNTER_DIET ? 'hunter' : g(G.Diet) < 0.2 ? 'plant-eater' : 'eats anything');
  out.push(g(G.Water) > 0.65 ? 'lives in water' : g(G.Water) < 0.35 ? 'lives on land' : 'shore and shallows');
  if (g(G.Sociality) > 0.6) out.push('in herds'); else if (g(G.Sociality) < 0.25) out.push('alone');
  if (g(G.Nocturnal) > 0.6) out.push('by night');
  if (g(G.Armor) > 0.6) out.push('armoured');
  if (g(G.Venom) > 0.6) out.push('venomous');
  if (g(G.Toxicity) > 0.6) out.push('poisonous');
  if (g(G.Glow) > 0.6) out.push('glows');
  if (g(G.Burrow) > 0.6) out.push('burrows');
  if (g(G.Migration) > 0.6) out.push('migrates');
  if (g(G.WarmBlood) > 0.6) out.push('warm-blooded');
  if (g(G.Intelligence) > 0.6) out.push('clever');
  return out;
}

function Traits({ genes }: { genes: ArrayLike<number> }) {
  return <div class={css.traits}>{traitsOf(genes).map((t) => <span key={t}>{t}</span>)}</div>;
}

function GeneBars({ genes, shown }: { genes: ArrayLike<number>; shown: number[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button class={css.link} style={{ margin: '10px 0 4px' }} onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'hide the genes' : 'all its genes'}</button>
      {open && shown.map((gi) => (
        <div class={css.gene} key={gi}><span>{GENE_NAMES[gi]}</span><i><b style={{ width: `${(genes[gi] ?? 0) * 100}%` }} /></i></div>
      ))}
    </>
  );
}

export function SpeciesCard() {
  const s = useStore();
  const sp = s.species.get(s.selectedSpecies);
  if (!sp) return null;
  const lineage: SpeciesInfo[] = [];
  for (let p = s.species.get(sp.parent); p && lineage.length < 6; p = s.species.get(p.parent)) lineage.push(p);
  const now = s.stats?.simYear ?? 0;
  return (
    <div class={`${css.panel} ${css.card}`}>
      <div class={css.head} style={{ padding: 0 }}>
        <h2><i class={css.swatch} style={{ color: hsl(sp.genes[G.Hue]!) }} />{sp.name}</h2>
        <button class={css.close} aria-label="Close" onClick={() => update({ selectedSpecies: -1 })}>✕</button>
      </div>
      <Traits genes={sp.genes} />
      {sp.extinctYear < 0 && (
        <div class={css.cardActions}>
          <button class={css.btn} title="Go down to the ground where most of them live" onClick={() => actions.goToHerd(sp.id, sp.homeCell)}>go down to them</button>
          <button class={css.btn} onClick={() => actions.flyToCell(sp.homeCell, 0.5)}>show where</button>
        </div>
      )}
      <div class={css.kv}>
        <span>status</span><b style={{ fontWeight: 400 }}>{sp.extinctYear >= 0 ? `extinct, ${formatYear(sp.extinctYear).toLowerCase()}` : 'living'}</b>
        {s.future?.origins[sp.id] && <><span>origin</span><b style={{ fontWeight: 400 }}>{s.future.origins[sp.id] === 'engineered' ? 'made by a people, not evolved' : s.future.origins[sp.id] === 'revived' ? 'brought back from extinction' : s.future.origins[sp.id] === 'arrived' ? 'came from another world' : 'raised to a mind by another people'}</b></>}
        <span>length</span><b style={{ fontWeight: 400 }}>{metres(sp.metres)}</b>
        {sp.extinctYear < 0 && <><span>population</span><b style={{ fontWeight: 400 }}><Num value={sp.pop} format={bigNumber} /></b></>}
        {sp.extinctYear < 0 && <><span>range</span><b style={{ fontWeight: 400 }}>{sp.regions} regions</b></>}
        <span>appeared</span><b style={{ fontWeight: 400 }}>{formatYear(sp.bornYear).toLowerCase()}</b>
        <span>lasted</span><b style={{ fontWeight: 400 }}>{shortYear((sp.extinctYear >= 0 ? sp.extinctYear : now) - sp.bornYear)}</b>
      </div>
      <div class={css.desc} style={{ marginTop: '10px' }}>{describe(sp)}</div>
      {lineage.length > 0 && (
        <div class={css.sub} style={{ marginTop: '8px' }}>descended from {lineage.map((p, i) => <span key={p.id}>{i > 0 ? ' ← ' : ''}<button class={css.link} style={{ marginRight: 0 }} onClick={() => actions.selectSpecies(p.id)}>{p.name}</button></span>)}</div>
      )}
      <GeneBars genes={sp.genes} shown={SHOWN_GENES} />
      {sp.eventId >= 0 && <div style={{ marginTop: '6px' }}><button class={css.link} onClick={() => update({ whyEvent: sp.eventId })}>why did it appear?</button></div>}
    </div>
  );
}

/** Info card for one individual creature (follow mode). */
export function CreatureCard() {
  const s = useStore();
  const c = s.creature;
  if (!c) return null;
  const sp = s.species.get(c.species);
  if (!sp) return null;
  const lineage: SpeciesInfo[] = [];
  for (let p = s.species.get(sp.parent); p && lineage.length < 4; p = s.species.get(p.parent)) lineage.push(p);
  // On a phone the card is a sheet over the lower half of the screen, and the animal that is followed is kept in the
  // middle of the picture: under the sheet. While it is followed the sheet holds only its name, what it is doing and
  // the two buttons, and the animal is seen above it. Letting it go brings the whole card back. Decision 299.
  const brief = s.mobile && c.following;
  return (
    <div class={`${css.panel} ${css.card}`}>
      <div class={css.head} style={{ padding: 0 }}>
        <h2><i class={css.swatch} style={{ color: hsl(sp.genes[G.Hue]!) }} />{c.name}</h2>
        <button class={css.close} aria-label="Close" onClick={() => { actions.followCreature(false); update({ creature: null }); }}>✕</button>
      </div>
      {!brief && <Traits genes={sp.genes} />}
      {!brief && <div class={css.desc} style={{ marginTop: '8px' }}><i>{sp.name}</i>. {describe(sp)}</div>}
      <div class={css.kv} style={brief ? { marginTop: '8px' } : undefined}>
        <span>doing</span><b style={{ fontWeight: 400 }}>{c.action}</b>
        <span>age</span><b style={{ fontWeight: 400 }}>{c.age}</b>
        <span>length</span><b style={{ fontWeight: 400 }}>{metres(sp.metres)}</b>
        <span>its kind</span><b style={{ fontWeight: 400 }}><Num value={sp.pop} format={bigNumber} /></b>
      </div>
      {!brief && <GeneBars genes={sp.genes} shown={SHOWN_GENES} />}
      {!brief && <div style={{ margin: '10px 0 2px' }} class={css.sub}>Family</div>}
      {!brief && <FamilyTreeView creature={c.key} />}
      {!brief && lineage.length > 0 && <div style={{ margin: '10px 0 2px' }} class={css.sub}>Lineage</div>}
      {!brief && lineage.map((p) => <div key={p.id}><button class={css.link} onClick={() => actions.selectSpecies(p.id)}>{p.name}</button></div>)}
      <div style={{ marginTop: '12px' }}>
        <button class={css.link} onClick={() => actions.followCreature(!c.following)}>{c.following ? 'stop following' : 'follow (F)'}</button>
        <button class={css.link} onClick={() => actions.selectSpecies(sp.id)}>about the species</button>
      </div>
    </div>
  );
}

/** The tree of life: time runs left to right, every species is a glowing branch. */
export function Tree() {
  const s = useStore();
  // the tree is costly to lay out: redraw it about once a second, not on every stats tick
  const cache = useRef<{ at: number; species: number; node: any }>({ at: 0, species: -1, node: null });
  const nowMs = performance.now();
  if (cache.current.node && nowMs - cache.current.at < 1000 && cache.current.species === s.species.size) return cache.current.node;
  const node = renderTree(s);
  cache.current = { at: nowMs, species: s.species.size, node };
  return node;
}

function renderTree(s: UIState) {
  const all = [...s.species.values()].sort((a, b) => a.bornYear - b.bornYear || a.id - b.id);
  const now = s.stats?.simYear ?? 1;
  const children = new Map<number, SpeciesInfo[]>();
  for (const sp of all) {
    const list = children.get(sp.parent) ?? [];
    list.push(sp);
    children.set(sp.parent, list);
  }
  // only keep branches that mattered, so the tree stays readable
  const keep = (sp: SpeciesInfo): boolean => sp.extinctYear < 0 || sp.peakPop > 5e4 || (children.get(sp.id) ?? []).some(keep);
  const rows = new Map<number, number>();
  let row = 0;
  const place = (sp: SpeciesInfo) => {
    if (!keep(sp)) return;
    rows.set(sp.id, row++);
    for (const c of children.get(sp.id) ?? []) place(c);
  };
  for (const sp of all) if (!s.species.has(sp.parent)) place(sp);
  const first = all.length ? all[0]!.bornYear : 0;
  const W = 680, rowH = 17, left = 8, right = 190;
  const x = (y: number) => left + ((y - first) / Math.max(1, now - first)) * (W - left - right);
  const H = Math.max(60, row * rowH + 16);
  return (
    // (wide only once there is a tree to draw: empty, it was a great dark pane over half the planet)
    <div class={`${css.panel} ${css.side} ${all.length ? css.wide : ''}`} style={all.length ? undefined : { bottom: 'auto' }}>
      <div class={css.head}>
        <h2>Tree of life</h2>
        <span class={css.sub}>{s.stats?.livingSpecies ?? 0} living · {all.length} named</span>
        <button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button>
      </div>
      <div class={css.scroll}>
        {all.length === 0 && <p class={css.sub}>No animals yet. The tree grows from the first one, and each branch is a new <Gloss text="species" />, each fork a split by <Gloss text="evolution" />, and each branch that stops an <Gloss text="extinction" />.</p>}
        <svg class={css.tree} viewBox={`0 0 ${W} ${H}`} style={{ height: `${H}px` }}>
          {all.map((sp) => {
            const r = rows.get(sp.id);
            if (r === undefined) return null;
            const y = 10 + r * rowH;
            const alive = sp.extinctYear < 0;
            const x0 = x(sp.bornYear), x1 = x(alive ? now : sp.extinctYear);
            const pr = rows.get(sp.parent);
            const col = hsl(sp.genes[G.Hue]!, alive ? 75 : 25, alive ? 66 : 52);
            return (
              <g key={sp.id} onClick={() => actions.selectSpecies(sp.id)} style={{ color: col }} opacity={alive ? 1 : 0.55}>
                {pr !== undefined && <path d={`M${x0} ${10 + pr * rowH} C${x0} ${y - 6}, ${x0} ${y}, ${x0 + 5} ${y}`} stroke={col} class={alive ? css.alive : ''} />}
                <path d={`M${x0 + (pr !== undefined ? 5 : 0)} ${y} L${Math.max(x0 + 6, x1)} ${y}`} stroke={col} class={alive ? css.alive : ''} />
                {alive && <circle cx={Math.max(x0 + 6, x1)} cy={y} r={2.6} fill={col} class={css.tip} />}
                <text x={Math.max(x0 + 6, x1) + 7} y={y + 4} opacity={alive ? 1 : 0.6} font-style="italic">{sp.name}{alive ? '' : ' †'}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function Help() {
  const keys: [string, string][] = [
    ['drag', 'orbit the planet'], ['scroll / pinch', 'zoom, from deep space to the ground'], ['right-drag', 'turn and tilt near the surface'], ['← ↑ → ↓', 'turn the planet from the keyboard'], ['+  −', 'come closer, draw back'], ['Tab', 'move through the buttons; Enter presses one'],
    ['Space', 'pause or play'], ['1 – 7', 'time speed'], ['C', 'chronicle'], ['T', 'tree of life'], ['E', 'begin in any age'], ['G', 'experiments'], ['J', 'the mission in Game mode; goals in Experiment mode'], ['S', 'the star system'], ['N', 'the microscope'], ['A', 'the record'], ['B', 'on the ground'],
    ['M', 'flat map'], ['X', 'cross-section'], ['U', 'dive under water'], ['V', 'first-person view while following'], ['O', 'overlays'], ['F', 'follow the selected creature'], ['P', 'postcard mode'], ['H', 'hide the interface'], ['Esc', 'close panels'], ['?', 'this list'],
  ];
  return (
    <div class={`${css.panel} ${css.side}`}>
      <div class={css.head} data-tag="CON-11"><h2>Controls</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div class={css.scroll}>
        <button class={css.tourStart} onClick={() => actions.startTour()}><b>Show me around</b><span class={css.sub}>A short tour of the screen: what each part is for, and how to run an experiment.</span></button>
        <div class={css.help}>{keys.map(([k, v]) => <><kbd>{k}</kbd><span>{v}</span></>)}</div>
        <p class={css.sub} style={{ marginTop: '14px' }}>Click any line in the chronicle to find out what caused it. Click a branch of the tree to meet that species.</p>
      </div>
    </div>
  );
}

/**
 * The experiment tools, by the kind of thing each one changes. Each is one change made to the world by hand, so that
 * what follows from it can be watched: [id, name, what it does].
 */
export const TOOL_GROUPS: [string, string, [string, string, string][]][] = [
  ['Astronomical', 'the sky and the orbit', [
    ['meteor', 'Meteor', 'Shockwave, crater, impact winter.'],
    ['comet', 'Send a comet', 'Send a comet past. It does no harm, and everyone will remember it.'],
    ['shatter', 'Break up the moon', 'Break the largest moon. What happens next depends on how close the pieces pass: a ring with a cold shadow under it, a new moon, or rock falling for years. Either way the tides drop and the nights go dark.'],
    ['rogue', 'Rogue planet', 'A world with no star wanders through. The orbit shifts, the axis rocks, comets fall.'],
    ['burst', 'Gamma-ray burst', "Point a dying star's beam at the side of the world you click."],
    ['tilt', 'Tilt the axis', 'Change the seasons for good.'],
  ]],
  ['Cosmic', 'the star, the orbit, the moons and the core', [
    ['flare', 'Make the star flare', '400,000 years of bad temper from the star. Open land is scorched and the young are born changed. The sea and the burrows barely notice.'],
    ['orbit', 'Stretch the orbit', 'Stretch the orbit. The world swings between bright ages and dim ones, every 400,000 years.'],
    ['moon', 'Catch a moon', 'Hang a new moon: steadier seasons, stronger tides. (With no moon at all, the axis wanders, and a world can lie down on its side.)'],
    ['core', 'Still the core', "Stop the core turning. With no magnetic field, the star's wind takes the air away, very slowly. Choose again to start it."],
    ['companion', 'Light a second sun', 'Light a companion star. Two suns, two shadows, warmer weather.'],
  ]],
  ['Geological', 'the rock and what lies under it', [
    ['mountain', 'Raise mountains', 'Lift the land where you click. The winds and the rivers will have to go round.'],
    ['flip', 'Flip the magnetic poles', 'Turn the magnetic field over. Auroras wander, travellers get lost, and more young are born changed.'],
    ['volcano', 'Wake a volcano', 'Wake the volcano nearest to where you click: ash, lava, a cold year, and new land where it meets the sea.'],
    ['quake', 'Earthquake', 'Shake the ground. Near the sea, stand back.'],
    ['sink', 'Sink the land', 'Lower the land where you click. Below sea level, the sea takes an interest.'],
  ]],
  ['Environmental', 'climate, sea and fire', [
    ['iceage', 'Cool the world', 'Take nine degrees out of the air. Ice spreads and the sea drops.'],
    ['heat', 'Warm the world', 'Put nine degrees into the air. The ice goes and the sea comes up.'],
    ['flood', 'Raise the sea', 'Raise the sea. The low ground goes first, and the low ground is where everyone lives.'],
    ['drain', 'Lower the sea', 'Lower the sea. Islands join the mainland, and what used to swim there can walk.'],
    ['carbon', 'Pour carbon into the air', "Burn an age's worth of carbon at once. Heatwaves, droughts and floods come more often for centuries. The climate tracker keeps count."],
    ['scrub', 'Draw carbon out', 'Take most of the carbon out of the air. The world cools, the ice spreads and the sea drops.'],
    ['veil', 'Veil the sky', 'Forty years of fine dust, high up. The sunlight is turned back and the world cools. Then the dust falls out, and the heat is waiting.'],
    ['current', 'Stall the ocean currents', 'For three thousand years the sea stops carrying warmth toward the poles. The mild coasts find out what latitude they are at.'],
    ['lightning', 'Wildfire', 'One bolt, on dry land. See what grows back.'],
    ['shield', 'Sheltered region', 'Keep disasters out of one region for three million years. This is your control: without one, you are only breaking things.'],
  ]],
  ['Ecological', 'what lives where', [
    ['dying', 'Mass extinction', 'Lava floods, a suffocated sea or a sudden ice age, whichever comes up. Most kinds will die, and many towns will be left as ruins.'],
    ['plague', 'Disease outbreak', 'Sickness among whichever animals are most crowded.'],
    ['life', 'Stir the vent chemistry', 'Feed the hot vents on the sea floor what the first cells need, and life starts early: Earth\'s probably began at vents like these. On a world that has plants already, every kind is scattered across the land.'],
    ['bloom', 'Make it bloom', 'Kind rains on one region, and food for everyone. See who gets fat on it.'],
    ['drought', 'Drought', 'Stop the rain in one region. The plants go first, then whatever ate them.'],
  ]],
];

/** A short name for each group of tools (the tabs along the top of the panel). */
const GROUP_TAB: Record<string, [string, string]> = {
  Astronomical: ['Sky', ''], Cosmic: ['Cosmos', ''], Geological: ['Rock', ''], Environmental: ['Climate', ''], Ecological: ['Ecosystems', ''],
};

const DESIGN_GENES: [number, string, number][] = [
  [G.Size, 'size', 0.4], [G.LimbType, 'fins · legs · wings', 0.6], [G.LimbPairs, 'limb pairs', 0.5], [G.LimbLength, 'limb length', 0.5],
  [G.Neck, 'neck', 0.2], [G.Tail, 'tail', 0.4], [G.Horn, 'horns', 0.1], [G.Armor, 'armour', 0.1], [G.Water, 'water or land', 0.05],
  [G.Diet, 'plants or meat', 0.1], [G.Sociality, 'herding', 0.6], [G.Intelligence, 'intelligence', 0.15], [G.WarmBlood, 'warm blood', 0.3],
  [G.Hue, 'colour', 0.5], [G.Hue2, 'second colour', 0.1], [G.PatternType, 'pattern', 0.4], [G.Glow, 'glow', 0.1], [G.EyeCount, 'eyes', 0.34],
  // traits evolution seldom reaches by itself: here they can be chosen directly
  [G.Ornament, 'ornaments', 0.1], [G.ColorChange, 'colour change', 0.1], [G.Echo, 'echolocation', 0.1], [G.Electric, 'electric sense', 0.1],
  [G.Metamorphosis, 'larval stage', 0.1], [G.Metabolism, 'slow or fast metabolism', 0.3], [G.Nocturnal, 'day or night', 0.2], [G.Burrow, 'burrowing', 0.1],
];

/** Design a species by hand, then click the planet to release it. */
export function Designer() {
  const s = useStore();
  const value = (gi: number, def: number) => s.design[gi] ?? def;
  return (
    <div class={`${css.panel} ${css.side}`}>
      <div class={css.head} data-tag="DES-12"><h2>Design a species</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'tools', tool: '' })}>✕</button></div>
      <div class={css.scroll}>
        {DESIGN_GENES.map(([gi, label, def]) => (
          <div class={css.row} key={gi} style={{ padding: '3px 0' }}>
            <span>{label}</span>
            <input type="range" min="0" max="1" step="0.01" value={value(gi, def)} onInput={(e) => update({ design: { ...s.design, [gi]: Number((e.target as HTMLInputElement).value) } })} />
          </div>
        ))}
        <div class={css.row}>
          <span class={css.sub}>{s.tool === 'species' ? 'Now click the planet where it should live.' : 'There are no animals yet, so it would have nothing to live with.'}</span>
          <button class={css.btn} onClick={() => {
            const design: Record<number, number> = {};
            for (const [gi, , def] of DESIGN_GENES) design[gi] = value(gi, def);
            update({ design, tool: s.tool === 'species' ? '' : 'species' });
          }}>{s.tool === 'species' ? 'cancel' : 'release'}</button>
        </div>
      </div>
    </div>
  );
}

/** A slice through the world under the camera: rock layers, sea, ice, roots and caves. */
export function CrossSection() {
  const s = useStore();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draw = () => { if (ref.current) actions.drawSection(ref.current); };
    draw();
    const t = window.setInterval(draw, 700);
    return () => window.clearInterval(t);
  }, []);
  void s;
  return (
    <div class={`${css.panel} ${css.side} ${css.wide} ${css.short}`}>
      <div class={css.head}><h2>Cross-section</h2><span class={css.sub}>the ground under the centre of the view, west to east</span><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div style={{ padding: '0 14px 10px' }}><canvas ref={ref} width={720} height={300} style={{ width: '100%', borderRadius: 'var(--r-button)', display: 'block' }} /></div>
      <Strata />
    </div>
  );
}

/** Flat map of the whole world. Click anywhere to fly there. */
const MOVE_COLOUR: Record<string, string> = { ice: '#bfe6ff', sea: '#5fe0d0', famine: '#ffc56b' };

/** The latest migrations of peoples in the chronicle (system E9), newest last. */
export function recentMigrations(events: SimEvent[], limit = 8): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = events.length - 1; i >= 0 && out.length < limit && events.length - i < 6000; i--) {
    const e = events[i];
    if (e && e.type === 'migration' && typeof e.data?.from === 'number' && typeof e.data?.to === 'number') out.push(e);
  }
  return out.reverse();
}

/** The path of an arrow on the flat map between two points given as fractions of its size: a shallow arc, the short way round. */
export function arrowPath(a: [number, number], b: [number, number], W = 720, H = 360): string {
  let bu = b[0];
  if (bu - a[0] > 0.5) bu -= 1; else if (a[0] - bu > 0.5) bu += 1;
  const x0 = a[0] * W, y0 = a[1] * H, x1 = bu * W, y1 = b[1] * H;
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
  // bow the line to one side so that two arrows between neighbours do not hide each other
  const bow = Math.min(40, len * 0.22);
  const cx = (x0 + x1) / 2 - (dy / len) * bow, cy = (y0 + y1) / 2 + (dx / len) * bow;
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

/** Marching arrows over the flat map, one for each recent migration: from the land a people left to where it settled. */
function MigrationArrows() {
  const s = useStore();
  const moves = recentMigrations(s.events);
  if (!moves.length) return null;
  return (
    <svg viewBox="0 0 720 360" preserveAspectRatio="none" style={{ position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none', overflow: 'hidden', borderRadius: 'var(--r-button)' }}>
      <defs>
        {Object.entries(MOVE_COLOUR).map(([k, c]) => <marker key={k} id={`mv-${k}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill={c} /></marker>)}
      </defs>
      {moves.map((e, i) => {
        const why = String(e.data!.cause ?? 'famine');
        const d = arrowPath(actions.mapPoint(Number(e.data!.from)), actions.mapPoint(Number(e.data!.to)));
        const colour = MOVE_COLOUR[why] ?? MOVE_COLOUR.famine!;
        return (
          <g key={e.id} style={{ pointerEvents: 'auto', cursor: 'pointer' }} opacity={0.45 + 0.55 * ((i + 1) / moves.length)} onClick={() => update({ whyEvent: e.id })}>
            <title>{`${e.title}: ${e.description}`}</title>
            <path d={d} fill="none" stroke="#000" stroke-width="5" opacity="0.4" />
            <path d={d} fill="none" stroke={colour} stroke-width="2.6" class={s.quality === 'low' ? undefined : css.march} marker-end={`url(#mv-${MOVE_COLOUR[why] ? why : 'famine'})`} />
          </g>
        );
      })}
    </svg>
  );
}

export function FlatMap() {
  const s = useStore();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draw = () => { if (ref.current) actions.drawMap(ref.current); };
    draw();
    const t = window.setInterval(draw, 1500);
    return () => window.clearInterval(t);
  }, [s.overlay, s.mapOf, s.warShown, s.wars, s.plagueShown, s.plagues, s.greatShown, s.greatWars]);
  const war = s.mapOf === -3 ? (s.wars ?? []).find((w) => w.id === s.warShown) : undefined;
  // the countries whose own map can be shown: the living ones that have begun to farm, largest first
  const makers = s.realms.filter((r) => r.ended < 0 && r.charting).sort((a, b) => b.pop - a.pop).slice(0, 40);
  const whose = makers.find((r) => r.id === s.mapOf);
  return (
    <div class={`${css.panel} ${css.side} ${css.wide} ${css.short}`}>
      <div class={css.head}><h2>{whose ? `The world as ${whose.name} believes it to be` : 'Map of the world'}</h2><span class={css.sub}>click to fly there</span><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div style={{ padding: '0 14px 14px' }}>
        {(makers.length > 0 || s.mapOf < -1 || s.realms.some((r) => r.ended < 0 && r.trade)) && (
          <div class={css.sub} style={{ margin: '0 0 8px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span>Show</span>
            <select value={String(whose ? whose.id : s.mapOf < -1 ? s.mapOf : -1)} onChange={(e) => { const v = Number((e.target as HTMLSelectElement).value); if (v === -3) actions.openWars(); else if (v === -6) actions.openPlagues(); else if (v === -7) actions.openGreatWars(); else update({ mapOf: v, mapNote: '' }); }} style={{ background: 'var(--well)', color: 'var(--ink)', border: '1px solid #ffffff2a', borderRadius: '5px', padding: '3px 6px', font: '400 12.5px system-ui, sans-serif' }}>
              <option value="-1">the true world</option>
              <option value="-2">trade routes, coloured by what they carry</option>
              <option value="-3">the wars, battle by battle</option>
              <option value="-4">ideas of how to rule, and where they hold</option>
              <option value="-5">colonies overseas, and the countries born of them</option>
              <option value="-6">the plagues, town by town</option>
              <option value="-7">the great wars: who stood with whom</option>
              {makers.map((r) => <option key={r.id} value={String(r.id)}>the world as {r.name} believes it to be ({r.eraName})</option>)}
            </select>
          </div>
        )}
        <div style={{ position: 'relative' }}>
          <canvas ref={ref} width={720} height={360} style={{ width: '100%', borderRadius: 'var(--r-button)', cursor: 'crosshair', display: 'block' }}
            onClick={(e) => { const r = (e.target as HTMLCanvasElement).getBoundingClientRect(); actions.mapClick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }} />
          {!whose && s.mapOf >= -1 && <MigrationArrows />}
        </div>
        {(s.mapOf === -2 || s.mapOf === -4 || s.mapOf === -5) && <div class={css.when} style={{ color: 'var(--ink)', margin: '8px 0 0' }}>{s.mapNote}</div>}
        {s.mapOf === -7 && (
          <div style={{ margin: '8px 0 0', maxHeight: '38vh', overflowY: 'auto' }}>
            {!s.greatWars && <p class={css.sub}>Asking the chroniclers.</p>}
            {s.greatWars && s.greatWars.length === 0 && <p class={css.sub}>No war has dragged in anybody's friends yet. Alliances are followed into war while time runs at the pace of history or slower.</p>}
            {s.greatWars && s.greatWars.length > 0 && (
              <div class={css.sub} style={{ margin: '0 0 6px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <span>War</span>
                <select value={String(s.greatShown)} onChange={(e) => update({ greatShown: Number((e.target as HTMLSelectElement).value) })} style={{ background: 'var(--well)', color: 'var(--ink)', border: '1px solid #ffffff2a', borderRadius: '5px', padding: '3px 6px', font: '400 12.5px system-ui, sans-serif' }}>
                  {s.greatWars.map((g) => <option key={g.id} value={String(g.id)}>{g.name}{g.world ? ' (a world war)' : ''}, {yearsAgo(Math.max(0, Math.round((s.stats?.simYear ?? 0) - g.began)))}{g.ended < 0 ? ' (still being fought)' : ''}</option>)}
                </select>
              </div>
            )}
            {(() => {
              const g = (s.greatWars ?? []).find((x) => x.id === s.greatShown);
              if (!g) return null;
              return (
                <>
                  <div class={css.when} style={{ color: 'var(--ink)', margin: '0 0 6px' }}>{g.world && <>{g.own}, {g.name}. </>}{g.text} {g.eventId >= 0 && <button class={css.link} style={{ marginRight: 0 }} title="How it began" onClick={() => update({ whyEvent: g.eventId })}>how it began</button>}{g.endEvent >= 0 && <> <button class={css.link} style={{ marginRight: 0 }} title="The peace" onClick={() => update({ whyEvent: g.endEvent })}>the peace</button></>}</div>
                  {(g.taken ?? []).length > 0 && <div class={css.when} style={{ color: 'var(--ink)', margin: '0 0 6px' }}>Under a new flag since: {g.taken.slice(0, 8).map((t, i) => <span key={i}>{i > 0 ? ', ' : ''}<button class={css.link} style={{ marginRight: 0 }} onClick={() => actions.flyToCell(t.cell)}>{t.town}</button></span>)}{g.taken.length > 8 ? ` and ${g.taken.length - 8} more` : ''}.</div>}
                  {g.institutions.length > 0 && <div class={css.sub} style={{ margin: '8px 0 4px',  }}>What the peace set up{g.holds ? '' : ' (IT HAS SINCE FAILED)'}</div>}
                  {g.institutions.map((i) => (
                    <div key={i.kind} class={css.when} style={{ color: 'var(--ink)', margin: '0 0 3px' }}>
                      {i.own}, {i.name}. {i.eventId >= 0 && <button class={css.link} style={{ marginRight: 0 }} onClick={() => update({ whyEvent: i.eventId })}>what it is for</button>} {i.cell >= 0 && <button class={css.link} style={{ marginRight: 0 }} onClick={() => actions.flyToCell(i.cell)}>show place</button>}
                    </div>
                  ))}
                </>
              );
            })()}
          </div>
        )}
        {s.mapOf === -6 && (
          <div style={{ margin: '8px 0 0', maxHeight: '38vh', overflowY: 'auto' }}>
            {!s.plagues && <p class={css.sub}>Asking the chroniclers.</p>}
            {s.plagues && s.plagues.length === 0 && <p class={css.sub}>No sickness has travelled from town to town yet. Plagues are followed while time runs at the pace of history or slower.</p>}
            {s.plagues && s.plagues.length > 0 && (
              <div class={css.sub} style={{ margin: '0 0 6px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <span>Plague</span>
                <select value={String(s.plagueShown)} onChange={(e) => update({ plagueShown: Number((e.target as HTMLSelectElement).value) })} style={{ background: 'var(--well)', color: 'var(--ink)', border: '1px solid #ffffff2a', borderRadius: '5px', padding: '3px 6px', font: '400 12.5px system-ui, sans-serif' }}>
                  {s.plagues.map((p) => <option key={p.id} value={String(p.id)}>{p.name} ({p.own}), {yearsAgo(Math.max(0, Math.round((s.stats?.simYear ?? 0) - p.began)))}{p.ended < 0 ? ' (still abroad)' : ''}</option>)}
                </select>
              </div>
            )}
            {(() => {
              const p = (s.plagues ?? []).find((x) => x.id === s.plagueShown);
              if (!p) return null;
              return (
                <>
                  <div class={css.when} style={{ color: 'var(--ink)', margin: '0 0 6px' }}>{p.text} {p.eventId >= 0 && <button class={css.link} style={{ marginRight: 0 }} title="Why this plague" onClick={() => update({ whyEvent: p.eventId })}>why</button>}</div>
                  {p.steps.map((st, i) => (
                    <div key={i} class={css.when} style={{ color: 'var(--ink)', margin: '0 0 3px' }}>
                      <span style={{ color: '#9aa3b5' }}>{st.from < 0 ? 'year 1' : `year ${Math.max(1, Math.round(st.year - p.began) + 1)}`}</span> {st.town}: {st.via === 'origin' ? 'it began here' : st.via === 'road' ? 'along the made road' : st.via === 'sea' ? 'by the sea lane' : st.via === 'trade' ? 'with the merchants' : 'on foot from the next valley'}{st.shut ? '; the gates were shut' : ''}; about {Math.max(1, Math.round(st.dead * 100))} in a hundred died. {st.eventId >= 0 && <button class={css.link} style={{ marginRight: 0 }} onClick={() => update({ whyEvent: st.eventId })}>why</button>}
                    </div>
                  ))}
                </>
              );
            })()}
          </div>
        )}
        {s.mapOf === -3 && (
          <div style={{ margin: '8px 0 0', maxHeight: '38vh', overflowY: 'auto' }}>
            {!s.wars && <p class={css.sub}>Asking the chroniclers.</p>}
            {s.wars && s.wars.length === 0 && <p class={css.sub}>No war has been followed yet. Campaigns are recorded while time runs at the pace of history or slower.</p>}
            {s.wars && s.wars.length > 0 && (
              <div class={css.sub} style={{ margin: '0 0 6px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <span>War</span>
                <select value={String(s.warShown)} onChange={(e) => update({ warShown: Number((e.target as HTMLSelectElement).value) })} style={{ background: 'var(--well)', color: 'var(--ink)', border: '1px solid #ffffff2a', borderRadius: '5px', padding: '3px 6px', font: '400 12.5px system-ui, sans-serif' }}>
                  {s.wars.map((w) => <option key={w.id} value={String(w.id)}>{w.attacker} against {w.defender}, {yearsAgo(Math.max(0, Math.round((s.stats?.simYear ?? 0) - w.year)))}{w.ended < 0 ? ' (still being fought)' : ''}</option>)}
                </select>
                <span><span style={{ color: '#e0563a' }}>●</span> the attacker won <span style={{ color: '#4f8fe0' }}>●</span> the defender won; a white ring: the town changed hands</span>
              </div>
            )}
            {war && war.battles.map((b, i) => (
              <div key={i} class={css.when} style={{ color: 'var(--ink)', margin: '0 0 4px' }}>
                <b style={{ fontWeight: 600 }}>{i + 1}.</b> {b.text || `${b.kind} at ${b.town}`}{' '}
                <button class={css.link} style={{ marginRight: '8px' }} onClick={() => update({ whyEvent: b.eventId })}>its place in the story</button>
                {b.cell >= 0 && <button class={css.link} style={{ marginRight: 0 }} onClick={() => actions.flyToCell(b.cell, 0.4)}>go there</button>}
              </div>
            ))}
            {war && <div class={css.when} style={{ color: 'var(--ink-soft)' }}>{war.ended < 0 ? 'It is still being fought.' : war.outcome === 'attacker' ? `${war.attacker} had what it came for.` : war.outcome === 'defender' ? `${war.defender} threw the invaders back.` : 'Neither side could end it.'}{war.peaceEvent >= 0 && <> <button class={css.link} style={{ marginRight: 0 }} onClick={() => update({ whyEvent: war.peaceEvent })}>the peace</button></>}</div>}
          </div>
        )}
        {whose && <div class={css.when} style={{ color: 'var(--ink)', margin: '8px 0 0' }}>{s.mapNote} Their own country is in the middle, as it is on everybody's first map. Filled marks are their towns, hollow ones are towns they have heard of, and blank paper is where nobody has been{(whose.monsters ?? []).length ? `; in the sea are the great animals their sailors have met (${(whose.monsters ?? []).map((m) => m.name).join(', ')})` : ''}.</div>}
        {!whose && s.mapOf >= -1 && recentMigrations(s.events).length > 0 && <div class={css.sub} style={{ margin: '6px 0 0' }}>Arrows: peoples on the move (<span style={{ color: MOVE_COLOUR.ice }}>driven by ice</span>, <span style={{ color: MOVE_COLOUR.sea }}>by the sea</span>, <span style={{ color: MOVE_COLOUR.famine }}>by hunger</span>). Click one to see why.</div>}
      </div>
    </div>
  );
}


export function Experiments() {
  const s = useStore();
  // one group of tools at a time, chosen by the tabs along the top ('' for all of them, one after another)
  const [group, setGroup] = useState('');
  // in game mode every nudge has a price in Insight, and the kinds of nudge open chapter by chapter
  const game = s.mode === 'play' && !!s.campaign;
  const open = game ? unlockedGroups(s.campaign!.chapter) : null;
  // (the groups that can be used come first, so that the one open group of chapter 1 is not at the bottom)
  const shown = TOOL_GROUPS.filter(([g]) => !group || g === group).sort(([a], [b]) => (open ? Number(!open.has(a)) - Number(!open.has(b)) : 0));
  // the chosen change: its group, id, name and what it does
  const picked = (() => { for (const [g, , tools] of TOOL_GROUPS) for (const [id, name, what] of tools) if (id === s.tool) return [g, id, name, what] as const; return null; })();
  // The chosen change's card stands at the head of the list. On a tall screen it stays there while the tiles are
  // scrolled under it; on a low one it would be taller than the list's window and its lower part (the answers to
  // "what will happen") out of reach, so there it scrolls with the list, and the list is brought to its head when
  // a change is chosen (decision 281).
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = body.current, card = el?.querySelector(`.${css.labPick}`);
    if (s.tool && el && card && getComputedStyle(card).position !== 'sticky') el.scrollTop = 0;
  }, [s.tool]);
  return (
    <div class={`${css.panel} ${css.side} ${css.lab}`}>
      <div class={css.head} data-tag="EXP-13"><h2>Experiments</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none', tool: '' })}>✕</button></div>
      {!s.handsOff && (
        <div class={css.chronicleFilter} role="tablist" aria-label="Kinds of change">
          <button role="tab" aria-selected={!group} class={!group ? css.active : ''} onClick={() => setGroup('')}>All</button>
          {TOOL_GROUPS.map(([g]) => (
            <button role="tab" key={g} aria-selected={group === g} class={group === g ? css.active : ''} onClick={() => setGroup(g)} title={open && !open.has(g) ? `${g}: opens later in the mission` : g} style={open && !open.has(g) ? { opacity: 0.5 } : undefined}>
              {GROUP_TAB[g]?.[0] ?? g}
            </button>
          ))}
        </div>
      )}
      <div class={css.scroll} ref={body}>
        {s.handsOff && <p class={css.sub}>Hands-off mode: the world runs untouched, and you may only watch. Choose Experiment mode at the top left to interfere.</p>}
        {game && <div class={css.campBank}><span class={css.insight}>◆ {s.campaign!.insight}</span><span class={css.sub}>Insight to spend. Each nudge shows its price, and more kinds open as the mission goes on.</span></div>}
        {/* the chosen change, in full, above the tiles: what it does, the question to answer first, and where to put it */}
        {!s.handsOff && picked && (
          <div class={css.labPick}>
            <div class={css.labPickHead}><span class={css.learnKick}>{GROUP_TAB[picked[0]]?.[0] ?? picked[0]} · chosen</span><button class={css.close} onClick={() => update({ tool: '', predict: null })} aria-label="Cancel this change">×</button></div>
            <b>{picked[2]}</b>
            <p><Gloss text={picked[3]} /></p>
            <Predict tool={picked[1]} />
          </div>
        )}
        {!s.handsOff && !picked && <p class={css.labLead}>Change one thing and watch what follows. Choose a change, then click the planet where it should happen.</p>}
        {!s.handsOff && shown.map(([g, about, tools]) => (
          <section key={g} class={css.labGroup} data-group={g}>
            <div class={css.labGroupHead}><span class={css.labGlyph} aria-hidden="true">{GROUP_GLYPH[g]}</span><b>{GROUP_TAB[g]?.[0] ?? g}</b><span class={css.sub}>{about}</span>{open && !open.has(g) && <span class={css.campLocked}>opens later in the mission</span>}</div>
            <div class={css.labGrid}>
              {tools.map(([id, name, what], i) => {
                const locked = !!open && !open.has(g), dear = !!open && !locked && nudgePrice(s.campaign!, id) > s.campaign!.insight;
                return (
                  <button key={id} class={`${css.labTile} ${s.tool === id ? css.labTileOn : ''}`} aria-pressed={s.tool === id} disabled={(locked || dear) && s.tool !== id} title={what}
                    onClick={() => update({ tool: s.tool === id ? '' : id, predict: null })}>
                    <span class={css.labCode}>{(GROUP_TAB[g]?.[0] ?? g).slice(0, 3).toUpperCase()}-{String(i + 1).padStart(2, '0')}</span>
                    <b>{name}</b>
                    <span class={css.labShort}>{shortOf(what)}</span>
                    <em>{s.tool === id ? 'now click the planet' : open ? (locked ? 'locked' : `${nudgePrice(s.campaign!, id)} ◆${s.campaign!.discount === id ? ' · half price' : ''}`) : ''}</em>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** A tile's line: the first sentence of what a change does, cut short if it runs on. */
function shortOf(what: string): string {
  const first = what.split(/(?<=[.:])\s/)[0]!.replace(/[.:]$/, '');
  return first.length > 70 ? `${first.slice(0, first.lastIndexOf(' ', 66))}…` : first;
}

/** A drawn mark for each kind of change, at the head of its tiles. */
const GROUP_GLYPH: Record<string, preact.JSX.Element> = {
  Astronomical: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></svg>,
  Cosmic: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="5" /><ellipse cx="12" cy="12" rx="10" ry="3.5" transform="rotate(-20 12 12)" /></svg>,
  Geological: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2.5 20l6.5-11 4 6 2.5-3.5L21.5 20z" /><path d="M7.4 11.7l1.6 1.3 1.4-1.6" /></svg>,
  Environmental: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z" /><path d="M12 9v7" /></svg>,
  Ecological: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-8 5-13 14-14 0 9-5 14-14 14z" /><path d="M5 19l8-8" /></svg>,
};

/** Before an experiment is placed: one question to answer first, and the science to read (docs/STYLE_GUIDE.md §3). */
function Predict({ tool }: { tool: string }) {
  const s = useStore();
  const sc = SCIENCE[tool];
  if (!sc) return null;
  const said = s.predict && s.predict.tool === tool ? s.predict.dir : null;
  const label = FIGURE_LABEL[sc.predict] ?? sc.predict;
  return (
    <div class={css.predict}>
      <div class={css.learnKick}>1 · PREDICT</div>
      <p>What will happen to <b>{label}</b>?</p>
      <div class={css.predictChoices} role="radiogroup" aria-label={`Your prediction for ${label}`}>
        {([[1, '▲ rises'], [0, '– stays about the same'], [-1, '▼ falls']] as const).map(([d, t]) => (
          <button key={d} role="radio" aria-checked={said === d} class={said === d ? css.active : ''} onClick={() => update({ predict: { tool, dir: d } })}>{t}</button>
        ))}
      </div>
      <div class={css.learnKick} style={{ marginTop: '8px' }}>2 · PLACE IT</div>
      <p class={css.sub}>{said === null ? 'Choose an answer, or skip it,' : 'Noted.'} then click the planet where it should happen. The card that follows shows what changed, and why.</p>
    </div>
  );
}
const FIGURE_LABEL: Record<string, string> = { temp: 'the mean temperature', ice: 'the ice cover', oxygen: 'the oxygen in the air', land: 'the plants on land', species: 'the number of animal species', pop: 'the number of animals alive', tide: 'the tides', extremes: 'the bad years a century', moons: 'the moons', towns: 'the settlements' };

/** Field guide: a card for every living species, and a memorial for those that are gone. */
export function Guide() {
  const s = useStore();
  const all = [...s.species.values()];
  const living = all.filter((x) => x.extinctYear < 0).sort((a, b) => b.pop - a.pop);
  const gone = all.filter((x) => x.extinctYear >= 0 && x.peakPop > 2e4).sort((a, b) => b.extinctYear - a.extinctYear).slice(0, 80);
  // (the dying of each kind, found by one reading of the chronicle when an entry comes in: this was a reading of the
  // whole chronicle for each of the eighty in the memorial, at every reading of the world)
  const dyings = useMemo(() => {
    const by = new Map<number, SimEvent>();
    for (const id of s.chronicle) { const e = s.events[id]; if (e && e.type === 'extinction' && e.speciesIds?.[0] !== undefined) by.set(e.speciesIds[0], e); }
    return by;
  }, [s.events, s.chronicle, s.chronicle.length]);
  const lastWords = (id: number) => dyings.get(id);
  return (
    <div class={`${css.panel} ${css.side}`}>
      <div class={css.head} data-tag="FIE-14"><h2>Field guide</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div class={css.scroll}>
        {living.length === 0 && <p class={css.sub}>No animals yet.</p>}
        {living.map((sp) => (
          <button key={sp.id} onClick={() => actions.selectSpecies(sp.id)} style={{ display: 'block', width: '100%', textAlign: 'left', margin: '0 0 12px', padding: '10px 12px 9px', border: 'none', borderRadius: '5px', cursor: 'pointer', background: '#efe6d2', color: '#3a2e24', boxShadow: '0 1px 6px rgba(0,0,0,0.35)', fontFamily: 'var(--face)' }}>
            <CreatureSketch genes={sp.genes} width={236} />
            <div style={{ fontStyle: 'italic', fontSize: '17px', marginTop: '6px', borderTop: '1px solid rgba(58,46,36,0.3)', paddingTop: '5px' }}>{sp.name}</div>
            <div style={{ fontSize: '13px', lineHeight: 1.3 }}>{describe(sp)} {metres(sp.metres)}, {bigNumber(sp.pop)} alive.</div>
          </button>
        ))}
        {gone.length > 0 && <div class={css.sub} style={{ margin: '14px 0 4px' }}>In memory</div>}
        {gone.map((sp) => {
          const e = lastWords(sp.id);
          return (
            <button class={css.entry} key={sp.id} onClick={() => (e ? update({ whyEvent: e.id }) : actions.selectSpecies(sp.id))} style={{ color: '#8f8a9a' }}>
              <i class={css.dot} />
              <div class={css.what} style={{ color: 'var(--ink-soft)', fontStyle: 'italic' }}>{sp.name} †</div>
              <div class={css.when} style={{ color: 'var(--ink)' }}>{shortYear(sp.bornYear)} to {shortYear(sp.extinctYear)}. Lasted {shortYear(sp.extinctYear - sp.bornYear)}.</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The peoples of the world: every settlement, its size, and the story it tells. */
const css3 = (c: [number, number, number], k = 1): string => `rgb(${c.map((v) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, v * k)), 1 / 2.2))).join(',')})`;

/** A nation's flag: a simple geometric design in its two colours. */
export function EmblemSvg({ nation, size = 22 }: { nation: Nation; size?: number }) {
  const a = css3(nation.signature, 0.85), b = css3(nation.accent, 0.8), ink = '#f4efe2';
  const e = nation.emblem;
  const W = 30, H = 20;
  const star = (cx: number, cy: number, r: number, n: number) => Array.from({ length: n * 2 }, (_, i) => { const rr = i % 2 ? r * 0.45 : r, t = (i * Math.PI) / n - Math.PI / 2; return `${cx + Math.cos(t) * rr},${cy + Math.sin(t) * rr}`; }).join(' ');
  return (
    <svg width={size * 1.5} height={size} viewBox={`0 0 ${W} ${H}`} style={{ borderRadius: '2px', boxShadow: '0 0 0 1px rgba(255,255,255,0.25)', flex: 'none' }}>
      <rect width={W} height={H} fill={a} />
      {e.division === 1 && <rect x={W / 2} width={W / 2} height={H} fill={b} />}
      {e.division === 2 && <rect y={H / 2} width={W} height={H / 2} fill={b} />}
      {e.division === 3 && <polygon points={`0,${H} ${W},0 ${W},${H}`} fill={b} />}
      {e.division === 4 && <><rect x={W / 2} width={W / 2} height={H / 2} fill={b} /><rect y={H / 2} width={W / 2} height={H / 2} fill={b} /></>}
      {e.division === 5 && <rect x={2.5} y={2.5} width={W - 5} height={H - 5} fill="none" stroke={b} stroke-width={2.5} />}
      {e.charge === 0 && <circle cx={W / 2} cy={H / 2} r={4.5} fill={ink} />}
      {e.charge === 1 && <circle cx={W / 2} cy={H / 2} r={4.5} fill="none" stroke={ink} stroke-width={1.8} />}
      {e.charge === 2 && <polygon points={star(W / 2, H / 2, 6, e.points)} fill={ink} />}
      {e.charge === 3 && <polygon points={`${W / 2},4 ${W / 2 + 6},15 ${W / 2 - 6},15`} fill={ink} />}
      {e.charge === 4 && <polygon points={`${W / 2},3.5 ${W / 2 + 5.5},10 ${W / 2},16.5 ${W / 2 - 5.5},10`} fill={ink} />}
      {e.charge === 5 && <path d={`M ${W / 2 + 2} 4 A 6 6 0 1 0 ${W / 2 + 2} 16 A 4.6 4.6 0 1 1 ${W / 2 + 2} 4`} fill={ink} />}
      {e.charge === 6 && <>{[-6, 0, 6].map((dx) => <circle cx={W / 2 + dx} cy={H / 2} r={1.9} fill={ink} />)}</>}
      {e.charge === 7 && <rect x={5} y={H / 2 - 1.6} width={W - 10} height={3.2} fill={ink} />}
    </svg>
  );
}

/** Names and emblems of nations floating over their capitals while the Night Map is on. */
/** Where a name may sit relative to its capital, in order of preference: above, below, right, left (in half-widths and heights). */
const SPOTS: [number, number][] = [[0, -1], [0, 1], [1, 0], [-1, 0]];

export function NationLabels({ faint = false }: { faint?: boolean }) {
  const s = useStore();
  const ref = useRef<HTMLDivElement>(null);
  // Every sizeable nation is a candidate; how many names show is decided each frame from what faces the viewer.
  // (With a fixed top fourteen, a world of ninety-five nations showed five names: the rest were on the far side.)
  const top = [...s.nations].sort((a, b) => b.pop - a.pop).slice(0, 72);
  useEffect(() => {
    let raf = 0;
    // Sizes are measured once per render, not every frame. Labels are placed largest nation first, and one that
    // would lie over a label already placed is left out: names used to pile on top of each other where capitals
    // stand close together.
    const sizes: [number, number][] = [];
    if (ref.current) for (let i = 0; i < ref.current.children.length; i++) { const el = ref.current.children[i] as HTMLElement; sizes.push([el.offsetWidth, el.offsetHeight]); }
    const placed: [number, number, number, number][] = [];
    const tick = () => {
      const host = ref.current;
      if (host) {
        placed.length = 0;
        const [discX, discY, discR] = actions.disc();
        for (let i = 0; i < host.children.length; i++) {
          const el = host.children[i] as HTMLElement;
          const n = top[i];
          if (!n) continue;
          const [x, y, vis] = actions.project(n.dir[0], n.dir[1], n.dir[2]);
          const [w, h] = sizes[i] ?? [120, 22];
          // A name may sit above its capital, below it, or to either side: whichever is free. With one fixed place, a
          // crowded archipelago of small countries showed a single name (2 names for 104 countries on a real GPU).
          let free = false, shift = SPOTS[0]!;
          if (vis > 0.02 && placed.length < 22) {
            for (const spot of SPOTS) {
              const cx = x + spot[0] * (w / 2 + 10), cy = y + spot[1] * h * 0.85;
              const x0 = cx - w / 2 - 5, y0 = cy - h / 2 - 2, x1 = cx + w / 2 + 5, y1 = cy + h / 2 + 2;
              // the whole name must lie on the planet: names hung in space beside the limb, pointing at ground seen edge-on
              if (discR < 4000 && Math.max(Math.hypot(x0 - discX, y0 - discY), Math.hypot(x1 - discX, y0 - discY), Math.hypot(x0 - discX, y1 - discY), Math.hypot(x1 - discX, y1 - discY)) > discR * 0.98) continue;
              let clear = true;
              for (const r of placed) if (x0 < r[2] && x1 > r[0] && y0 < r[3] && y1 > r[1]) { clear = false; break; }
              if (!clear) continue;
              placed.push([x0, y0, x1, y1]); free = true; shift = spot;
              break;
            }
          }
          // (shown by default, the names give way as the camera comes down to the towns themselves)
          const away = faint ? Math.max(0, Math.min(1, (window.innerHeight * 1.5 - discR) / (window.innerHeight * 0.7))) * 0.85 : 1;
          el.style.opacity = free ? String(vis * away) : '0';
          el.style.transform = `translate(${(x + shift[0] * (w / 2 + 10)).toFixed(1)}px, ${(y + shift[1] * h * 0.85).toFixed(1)}px) translate(-50%, -50%)`;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
      {top.map((n) => (
        <div key={n.capital} data-capital={n.capital} data-name={n.name} style={{ position: 'absolute', left: 0, top: 0, opacity: 0, display: 'flex', alignItems: 'center', gap: '7px', whiteSpace: 'nowrap', fontFamily: 'var(--face)', fontSize: `${Math.round(15 + Math.min(9, Math.log10(1 + n.pop) * 2.2))}px`, color: '#f4efe2', textShadow: '0 1px 6px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.9)', transition: 'opacity 0.4s' }}>
          <EmblemSvg nation={n} size={15} />
          <span>{n.name}</span>
        </div>
      ))}
    </div>
  );
}

/** An individual's family as a small tree: grandparents, parents, itself among its siblings, and its young. Relatives that are out there in the world can be clicked. */
function FamilyTreeView({ creature }: { creature: number }) {
  const t = actions.familyTree(creature);
  if (!t) return <div class={css.sub}>out of sight</div>;
  const person = (r: Relative, strong = false) => (
    r.key !== null
      ? <button key={`${r.name}${r.key}`} class={css.link} style={{ margin: '0 3px', fontWeight: strong ? 700 : 400 }} onClick={() => actions.selectCreatureKey(r.key!)}>{r.name}</button>
      : <span key={r.name} style={{ margin: '0 4px', opacity: 0.75, fontWeight: strong ? 700 : 400 }}>{r.name}</span>
  );
  const row = (label: string, people: preact.JSX.Element[]) => (
    <div style={{ display: 'flex', gap: '6px', alignItems: 'baseline', margin: '1px 0' }}><span class={css.sub} style={{ width: '5.2em', flex: 'none' }}>{label}</span><span style={{ lineHeight: 1.35 }}>{people}</span></div>
  );
  return (
    <div>
      {row('grandparents', t.grandparents.map((n) => person({ name: n, key: null })))}
      {row('parents', t.parents.map((n) => person({ name: n, key: null })))}
      {row('this one', [<b key="self" style={{ margin: '0 4px' }}>{t.self}</b>])}
      {t.siblings.length > 0 && row('siblings', t.siblings.map((r) => person(r)))}
      {t.young.length > 0 && row('young', t.young.map((r) => person(r)))}
    </div>
  );
}

/** The whole history as a thin strip: great events as ticks, rewind points as diamonds you can jump back to. */
/** The stages of a world's story, each begun by a milestone (by its key): the bands along the timeline. */
const BANDS: [string, string, string][] = [['', 'Lifeless', '#7d6f63'], ['first-life', 'Microbes', '#4f8f8a'], ['first-algae', 'Green seas', '#3f9a62'], ['first-animal', 'Animals', '#b49a3c'], ['first-fire', 'People', '#c4703c'], ['space-age', 'Space', '#5f86c8']];

/** A short label for a year on the timeline's ruler. */
function rulerYear(y: number): string {
  const t = (n: number) => n.toFixed(n < 10 && n % 1 ? 1 : 0);
  return y >= 1e9 ? `${t(y / 1e9)} bn` : y >= 1e6 ? `${t(y / 1e6)} m` : y >= 1e3 ? `${t(y / 1e3)} k` : `${Math.round(y)}`;
}
/** A round step for about `n` marks over `span` years. */
function niceStep(span: number, n: number): number {
  const raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 2, 5, 10].map((m) => m * mag).find((x) => x >= raw) ?? 10 * mag;
}

// (the year each milestone was first reached, kept as the events come in: the strip asked for each stage's year by
// reading the events from the first, and for a stage not yet reached that was every event there is, at every reading
// of the world. Only the events not yet read are read; a new world has a new list and starts again.)
let milestonesRead: { events: SimEvent[]; upto: number; by: Map<string, number> } | null = null;
function milestoneYears(events: SimEvent[]): Map<string, number> {
  if (!milestonesRead || milestonesRead.events !== events || events.length < milestonesRead.upto) milestonesRead = { events, upto: 0, by: new Map() };
  const m = milestonesRead;
  for (let i = m.upto; i < events.length; i++) {
    const e = events[i];
    if (e && e.type === 'milestone' && typeof e.data?.key === 'string' && !m.by.has(e.data.key)) m.by.set(e.data.key, e.simYear);
  }
  m.upto = events.length;
  return m.by;
}

/**
 * The whole story of this world, from its first year to now, with where you are marked. Its stages are bands under
 * their names. Once there are people, their short history gets the right third of the strip to itself (a second scale,
 * shown by a break), or it would be a hair's width at the end of billions of years.
 */
export function TimelineStrip() {
  const s = useStore();
  const now = Math.max(1, s.stats?.simYear ?? 0);
  const reached = milestoneYears(s.events);
  const at = (key: string) => (key ? reached.get(key) ?? -1 : 0);
  const starts = BANDS.map(([k]) => at(k));
  // the split: deep time on the left two thirds, the time since the first fire on the right third, if that is short
  const fire = starts[4]!, split = fire > 0 && fire < now && now - fire < now * 0.2 ? fire : -1, SPLIT = 66;
  const pos = (y: number): number => {
    const v = Math.max(0, Math.min(now, y));
    if (split < 0) return (v / now) * 100;
    return v <= split ? (v / split) * SPLIT : SPLIT + ((v - split) / Math.max(1, now - split)) * (100 - SPLIT);
  };
  const x = (y: number) => `${pos(y).toFixed(2)}%`;
  const bands = BANDS.map(([, name, colour], i) => ({ name, colour, from: starts[i]!, to: starts.slice(i + 1).find((v) => v >= 0) ?? now })).filter((b) => b.from >= 0 && b.from <= now);
  const here = bands[bands.length - 1];
  // the ruler: round years along each scale
  const marks: number[] = [];
  const deepEnd = split < 0 ? now : split, step = niceStep(deepEnd, 6);
  for (let y = step; y < deepEnd * 0.97; y += step) marks.push(y);
  if (split >= 0) { const st2 = niceStep(now - split, 3); for (let y = Math.ceil(split / st2) * st2 + st2; y < now - (now - split) * 0.12; y += st2) marks.push(y); }
  // keep the strip readable: at most a hundred ticks, the most important first (chosen again only when an entry has
  // come into the chronicle: the strip is always on the screen, and a late world's chronicle is tens of thousands long)
  const shown = useMemo(() => {
    const events = s.chronicle.map((id) => s.events[id]!).filter((e) => e && e.importance >= 2);
    return events.length > 100 ? [...events].sort((a, b) => b.importance - a.importance || b.simYear - a.simYear).slice(0, 100) : events;
  }, [s.events, s.chronicle, s.chronicle.length]);
  return (
    <div class={css.timeline} aria-label={`Timeline: now ${formatYear(now).toLowerCase()}${here ? `, in the age of ${here.name.toLowerCase()}` : ''}`}>
      <div class={css.tlBands}>
        {bands.map((b) => (
          <div key={b.name} class={`${css.tlBand} ${b === here ? css.tlBandHere : ''}`} style={{ left: x(b.from), width: `${Math.max(0, pos(b.to) - pos(b.from)).toFixed(2)}%`, ['--band' as string]: b.colour }} title={`${b.name}: from ${formatYear(b.from).toLowerCase()}`}>
            <span>{b.name}</span>
          </div>
        ))}
      </div>
      {split >= 0 && <div class={css.tlBreak} style={{ left: `${SPLIT}%` }} title={`From here the scale is stretched: the last ${rulerYear(now - split)} years`} />}
      {marks.map((y) => <span key={y} class={css.tlMark} style={{ left: x(y) }}>{rulerYear(y)}</span>)}
      {shown.map((e) => (
        <button key={e.id} class={css.tlEvent} title={`${formatYear(e.simYear)}: ${e.title}`} aria-label={`${formatYear(e.simYear)}: ${e.title}`} onClick={() => update({ whyEvent: e.id })}
          style={{ left: x(e.simYear), height: e.importance >= 3 ? '16px' : '9px', background: eventColor(e.type), opacity: e.importance >= 3 ? 1 : 0.75 }} />
      ))}
      {s.timeline.map((t) => (
        <button key={`r${t.index}`} title={`Rewind to ${formatYear(t.simYear).toLowerCase()}: ${t.title}`} aria-label={`Rewind to ${formatYear(t.simYear).toLowerCase()}: ${t.title}`} onClick={() => { if (confirm(`Rewind to ${formatYear(t.simYear).toLowerCase()} (${t.title})? Everything after it will be lost.`)) actions.rewind(t.index); }}
          class={css.rewind} style={{ left: x(t.simYear) }} />
      ))}
      {s.other && <div title="The timeline forked here" style={{ position: 'absolute', left: x(s.other.forkedAt), top: '10px', bottom: '10px', width: '1px', background: '#9fd0ff' }} />}
      <div class={css.tlNow}><b>You are here</b><span>{formatYear(now)}</span></div>
    </div>
  );
}

/** Two futures from one fork, side by side: this world and the one that took another road. */
export function Futures() {
  const s = useStore();
  const o = s.other;
  if (!o) return null;
  const a = s.stats, b = o.stats;
  const cell = (v: string) => <b style={{ fontWeight: 400 }}>{v}</b>;
  const line = (label: string, f: (w: NonNullable<typeof a>) => string) => (<><span class={css.sub}>{label}</span>{cell(a ? f(a) : '')}{cell(b ? f(b) : '...')}</>);
  return (
    <div class={css.panel} style={{ padding: '12px 14px', pointerEvents: 'auto', boxSizing: 'border-box' }}>
      <div class={css.sub} style={{ marginBottom: '6px' }}>Two futures, forked {formatYear(o.forkedAt).toLowerCase()}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '6.2em 1fr 1fr', gap: '2px 8px', fontSize: '13px' }}>
        <span /><span class={css.sub}>this one</span><span class={css.sub}>the other</span>
        {line('year', (w) => shortYear(w.simYear))}
        {line('species', (w) => String(w.livingSpecies))}
        {line('animals', (w) => bigNumber(w.population))}
        {line('mean temp', (w) => `${w.meanTemp.toFixed(1)} °C`)}
        {line('ice', (w) => `${(w.iceFraction * 100).toFixed(0)}%`)}
        {line('settlements', (w) => String(w.settlements))}
      </div>
      {o.events.length > 0 && <div class={css.sub} style={{ margin: '8px 0 2px' }}>In the other future</div>}
      {o.events.slice(-4).map((e) => <div key={e.id} style={{ fontSize: '13px', lineHeight: 1.3, margin: '2px 0' }}><span class={css.sub}>{shortYear(e.simYear)}</span> {e.title}</div>)}
      <div style={{ marginTop: '9px' }}>
        <button class={css.link} onClick={() => actions.crossOver()}>cross over to it</button>
        <button class={css.link} onClick={() => actions.endOtherFuture()}>end the other future</button>
      </div>
    </div>
  );
}

const FIELD_COLOUR: Record<string, string> = {
  food: '#b8d77a', craft: '#e6b56a', build: '#cfc2a8', war: '#e2806f', trade: '#e9d36b', mind: '#9fc4f0', power: '#f0a04a', life: '#8fd9b6', sea: '#6fc7dc', sky: '#c3a6f2',
};
const ERA_NAMES = ['Age of Camps', 'Age of Fields', 'Age of Kilns', 'Age of Walls', 'Age of Sails', 'Age of Presses', 'Age of Engines', 'Age of Signals', 'Age of Orbit', 'Age Beyond'];

/** One nation's knowledge: the tech web era by era, and its rulers on record (expansion system E1). */
/** The kinds of network between towns (system E15), in the order of `NETWORKS` in the simulation. */
const NETWORK_NAMES = ['made roads', 'aqueducts', 'canals', 'railways', 'telegraph wires', 'pipelines', 'power lines'];
const listOf = (words: string[]): string => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0] ?? '');

const ROLE_LABEL: Record<string, string> = { ruler: 'Ruler', founder: 'Founder', inventor: 'Inventor', teller: 'Storyteller', reformer: 'Reformer', general: 'General', explorer: 'Explorer', artist: 'Artist', scholar: 'Scholar', consort: 'Consort', claimant: 'Claimant' };

/** The two strongest sides of a temperament, in plain words. */
function temperament(p: PersonInfo): string {
  const sides: [number, string][] = [
    [p.bold - 0.5, p.bold > 0.5 ? 'bold' : 'cautious'], [p.wise - 0.5, p.wise > 0.5 ? 'wise' : 'rash'],
    [p.cruel - 0.5, p.cruel > 0.5 ? 'cruel' : 'gentle'], [p.open - 0.5, p.open > 0.5 ? 'open to counsel' : 'stubborn'],
  ];
  return sides.filter((x) => Math.abs(x[0]) > 0.15).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 2).map((x) => x[1]).join(' and ');
}

/** One person on record: a portrait in the manner of their age, and what is known of the life. */
function PersonCard({ p, genes, year }: { p: PersonInfo; genes: Float32Array | undefined; year: number }) {
  const age = Math.max(1, Math.round((p.died >= 0 ? p.died : year) - p.born));
  const nature = temperament(p);
  return (
    <div style={{ display: 'flex', gap: '8px', padding: '6px', border: '1px solid var(--line)', borderRadius: 'var(--r-panel)', background: 'var(--raised)', minWidth: 0 }}>
      {genes && <Portrait genes={genes} era={p.era} role={p.role} seed={p.id} bold={p.bold} cruel={p.cruel} width={70} />}
      <div style={{ minWidth: 0, font: '400 11.5px/1.35 system-ui, sans-serif', color: 'var(--ink-soft)' }}>
        <div style={{ font: '600 13px/1.2 system-ui, sans-serif', color: 'var(--ink-strong)', overflowWrap: 'anywhere' }}>{p.name}</div>
        <div style={{ color: 'var(--ink-soft)', margin: '1px 0 3px' }}>{ROLE_LABEL[p.role] ?? p.role}{p.house ? `, ${p.house}` : ''}</div>
        <div>{p.died >= 0 ? `Lived ${age} ${age === 1 ? 'year' : 'years'}; ${p.fate || 'died'}.` : `Living, ${age} ${age === 1 ? 'year' : 'years'} old.`}</div>
        {p.deed && <div style={{ overflowWrap: 'anywhere' }}>Remembered for: {p.deed}.</div>}
        {nature && <div>By nature {nature}.</div>}
        {(p.patron || p.rival) && <div style={{ overflowWrap: 'anywhere' }}>{p.patron ? `Served ${p.patron}` : ''}{p.patron && p.rival ? '; ' : ''}{p.rival ? `${p.patron ? 'r' : 'R'}ival of ${p.rival}` : ''}.</div>}
        <div style={{ color: 'var(--ink-soft)' }}>{capitalise(ART_NAMES[artStyle(p.era)]!)}</div>
      </div>
    </div>
  );
}

const capitalise = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

export function NationPanel() {
  const s = useStore();
  const d = s.nationDetail;
  const realm = d ? s.realms.find((r) => r.id === d.id) : undefined;
  const year = s.stats?.simYear ?? 0;
  const ago = (y: number) => `${yearsAgo(Math.max(0, Math.round(year - y)))}`;
  return (
    <div class={`${css.panel} ${css.side}`} style={{ width: 'min(560px, 96vw)' }}>
      <div class={css.head}><h2>{d ? d.name : 'A nation'}</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'peoples' })}>✕</button></div>
      <div class={css.scroll}>
        {!d && <p class={css.sub}>Asking the archives.</p>}
        {d && realm && (
          <div style={{ margin: '0 0 10px' }}>
            <Fact label="Age">
            {realm.eraName} ({realm.eraOwn}{s.earthNotes ? `; ${realm.earth}` : ''}){realm.ended >= 0 ? ' (the nation is gone)' : ''}. {realm.calendar && realm.ended < 0 ? `${dateIn({ name: realm.calendar, epoch: realm.calendarEpoch }, year)} (sim year ${Math.floor(year).toLocaleString('en-US')}). ` : ''}{d.tech.filter((t) => t.state === 1).length} of {d.tech.filter((t) => t.state !== 2).length} things its land allows are known.
            </Fact>
            <Fact label="Land">
            {' '}Its land offers {d.land.some((x) => x !== 'moon') ? d.land.filter((x) => x !== 'moon').join(', ') : 'little'}{d.land.includes('ore') ? '' : '; no ore, so no metal'}.
            </Fact>
            <Fact label="People">
            {' '}Its people are the {realm.culture} and speak <button class={css.link} style={{ marginRight: 0 }} onClick={() => actions.openLanguages(realm.language)}>{realm.language}</button>.
            {realm.script && realm.signs && <>{' '}In the {realm.script.name} its name is written <Written meanings={realm.signs} script={realm.script} wear={wearAt(realm.script, year)} size={20} rosetta={s.rosetta} />.</>}
            {realm.music && <>{' '}Their music: {realm.music.about.charAt(0).toLowerCase()}{realm.music.about.slice(1)} <button class={css.link} style={{ marginRight: 0 }} title="Play half a minute of it" onClick={() => actions.listen(realm.id)}>listen</button></>}
            </Fact>
            <Fact label="Rule">
            {realm.ended < 0 && <>{' '}It is {governedAs(realm.government)}{realm.creed ? <>, and has been since the revolution of {ago(realm.creed.since)} in the name of {realm.creed.own}, {realm.creed.name}</> : ''}.</>}
            {realm.ended < 0 && realm.idea && <>{' '}About {Math.max(1, Math.round(realm.idea.share * 100))} in a hundred of its people hold with {realm.idea.own}, {realm.idea.name}: {IDEA_SAYS[realm.idea.kind as Idea]}. <button class={css.link} style={{ marginRight: 0 }} title="Why this idea" onClick={() => update({ whyEvent: realm.idea!.eventId })}>why</button> <button class={css.link} style={{ marginRight: 0 }} onClick={() => update({ panel: 'map', mapOf: -4, mapNote: '' })}>on the map</button></>}
            </Fact>
            {(realm.league || realm.race || realm.colonyOf || (realm.colonies && realm.colonies.length > 0)) && (
            <Fact label="Abroad">
            {realm.ended < 0 && realm.league && <>{' '}It belongs to {realm.league.own}, {realm.league.name}, founded {ago(realm.league.since)} after a world war. {realm.league.eventId >= 0 && <button class={css.link} style={{ marginRight: 0 }} title="Why this league" onClick={() => update({ whyEvent: realm.league!.eventId })}>why</button>}</>}
            {realm.ended < 0 && realm.race && <>{' '}It is in an arms race with <button class={css.link} style={{ marginRight: 0 }} onClick={() => actions.openNation(realm.race!.with)}>{realm.race.withName}</button>, {years(Math.max(1, Math.round(year - realm.race.since)))} now{drive(realm.race.pressed) >= 1.1 ? <>: pressed as it is, its workshops work about {drive(realm.race.pressed).toFixed(1)} times as fast as in peace</> : <>: the watching has slackened</>}{realm.race.found > 0 ? <>, and {realm.race.arms} of the {realm.race.found} things it has learned since were arms</> : ''}. {realm.race.eventId >= 0 && <button class={css.link} style={{ marginRight: 0 }} title="Why this race" onClick={() => update({ whyEvent: realm.race!.eventId })}>why</button>}</>}
            {realm.colonyOf && <>{' '}It began as a colony of <button class={css.link} style={{ marginRight: 0 }} onClick={() => actions.openNation(realm.colonyOf!.mother)}>{realm.colonyOf.motherName}</button>, planted {ago(realm.colonyOf.founded)}; it declared itself free {ago(realm.colonyOf.declared)}{realm.colonyOf.freed < 0 && realm.ended < 0 ? ' and is fighting for that now' : realm.colonyOf.freed >= 0 ? `, and its mother country gave up the fight ${ago(realm.colonyOf.freed)}` : ''}. {realm.colonyOf.warEvent >= 0 && <button class={css.link} style={{ marginRight: 0 }} title="Why this war" onClick={() => update({ whyEvent: realm.colonyOf!.warEvent })}>why</button>}</>}
            {realm.ended < 0 && realm.colonies && realm.colonies.map((c) => (
              <span key={c.id} style={{ display: 'block', margin: '3px 0 0' }}>
                It holds a colony overseas at {c.name} ({c.towns === 1 ? 'one town' : `${c.towns} towns`}, planted {ago(c.founded)}): {c.note}. {c.eventId >= 0 && <button class={css.link} style={{ marginRight: 0 }} title="Why this colony" onClick={() => update({ whyEvent: c.eventId })}>why</button>} <button class={css.link} style={{ marginRight: 0 }} onClick={() => update({ panel: 'map', mapOf: -5, mapNote: '' })}>on the map</button>
              </span>
            ))}
            </Fact>
            )}
            {(realm.market || realm.trade) && (
            <Fact label="Trade">
            {realm.market && <>{' '}{realm.market}</>}
            {realm.trade && <>{' '}Its merchants carry {realm.trade.good} to <button class={css.link} style={{ marginRight: 0 }} onClick={() => actions.openNation(realm.trade!.to)}>{realm.trade.toName}</button>, and have for {years(Math.max(1, Math.round(year - realm.trade.since)))}. <button class={css.link} style={{ marginRight: 0 }} title="Why this trade" onClick={() => update({ whyEvent: realm.trade!.eventId })}>why</button></>}
            </Fact>
            )}
            {realm.festivals && realm.festivals.length > 0 && (
            <Fact label="Festivals">
            {realm.festivals && realm.festivals.map((f) => (
              <span key={f.id} style={{ display: 'block', margin: '3px 0 0' }}>
                {describeFestival(f, year)}{' '}
                <button class={css.link} style={{ marginRight: '8px' }} title="What it remembers" onClick={() => update({ whyEvent: f.eventId })}>why</button>
                <button class={css.link} style={{ marginRight: 0 }} title="Fly out and see its towns lit as on that night" onClick={() => actions.showFestival(realm.id, f.id)}>see its lights</button>
              </span>
            ))}
            </Fact>
            )}
          </div>
        )}
        {d && <Pace d={d} year={year} />}
        {d && ERA_NAMES.map((era, e) => {
          const cells = d.tech.filter((t) => t.era === e);
          if (!cells.length) return null;
          return (
            <div key={era} style={{ margin: '0 0 10px' }}>
              <div class={css.sub} style={{ margin: '0 0 4px',  }}>{era}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {cells.map((t) => (
                  <span
                    key={t.slot}
                    title={t.state === 1 ? `${t.name}: "${t.own.toLowerCase()}" in their tongue, discovered ${ago(t.year)}` : t.state === 2 ? `${t.name}: nothing in their land makes this possible` : `${t.name}: not yet discovered`}
                    style={{
                      font: '500 11px/1.2 system-ui, sans-serif', padding: '3px 7px', borderRadius: 'var(--r-button)', whiteSpace: 'nowrap',
                      border: `1px solid ${t.state === 1 ? FIELD_COLOUR[t.field] : 'var(--line)'}`,
                      background: t.state === 1 ? `${FIELD_COLOUR[t.field]}2e` : 'transparent',
                      color: t.state === 1 ? 'var(--ink-strong)' : '#ffffff66', textDecoration: t.state === 2 ? 'line-through' : 'none', fontWeight: t.key ? 700 : 500,
                    }}
                  >{t.name}</span>
                ))}
              </div>
            </div>
          );
        })}
        {d && (
          <div class={css.sub} style={{ margin: '2px 0 10px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {Object.entries(FIELD_COLOUR).map(([f, c]) => <span key={f}><span style={{ color: c }}>●</span> {f}</span>)}
          </div>
        )}
        {d && d.people.length > 0 && <div class={css.sub} style={{ margin: '8px 0 6px',  }}>People on record</div>}
        {d && d.people.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(236px, 1fr))', gap: '8px', margin: '0 0 10px' }}>
            {d.people.slice(0, s.quality === 'low' ? 8 : 24).map((p) => <PersonCard key={p.id} p={p} genes={s.species.get(d.species)?.genes} year={year} />)}
          </div>
        )}
        {d && d.people.length <= 2 && d.rulers.length > 1 && <p class={css.sub}>Generals, reformers, storytellers, explorers, artists and scholars are recorded only while time runs at the pace of history or slower.</p>}
        {d && d.houses.length > 0 && <div class={css.sub} style={{ margin: '8px 0 4px',  }}>Ruling houses</div>}
        {d && d.houses.slice(0, 12).map((x) => (
          <div key={x.id} class={css.when} style={{ color: 'var(--ink-soft)', margin: '0 0 3px' }}>
            <button class={css.link} style={{ marginRight: '6px', fontSize: '12.5px' }} onClick={() => actions.openDynasty(x.id)}>{x.name}</button>
            {x.generations} {x.generations === 1 ? 'generation' : 'generations'}, {x.reigns} {x.reigns === 1 ? 'reign' : 'reigns'}{x.ended < 0 ? ', on the throne now' : `, lost the throne ${ago(x.ended)}`}
          </div>
        ))}
        {d && d.rulers.length > 0 && <div class={css.sub} style={{ margin: '8px 0 4px',  }}>Rulers on record</div>}
        {d && [...d.rulers].reverse().slice(0, 30).map((r) => (
          <div key={`${r.name}${r.from}`} class={css.when} style={{ color: 'var(--ink-soft)', margin: '0 0 3px' }}>
            {r.name}, {r.house}: {r.to < 0 ? `reigning, came to power ${ago(r.from)}` : `ruled ${years(Math.max(1, Math.round(r.to - r.from)))}, ${r.fate}`}
          </div>
        ))}
        {d && d.rulers.length <= 1 && <p class={css.sub}>Rulers are recorded one by one only while time runs at the pace of history or slower.</p>}
      </div>
    </div>
  );
}

export function Peoples() {
  const s = useStore();
  const live = s.settlements.filter((x) => x.ruined < 0).sort((a, b) => b.tech * 10 + Math.log(b.pop + 1) - (a.tech * 10 + Math.log(a.pop + 1))).slice(0, 60);
  const fallen = s.settlements.filter((x) => x.ruined >= 0);
  // (the last twenty left, and before them any older ruin a wonder still stands in)
  const ruins = [...fallen.slice(-20).reverse(), ...fallen.slice(0, -20).filter((x) => x.wonders && x.wonders.length).reverse()];
  const wonders = s.settlements.flatMap((st) => (st.wonders ?? []).map((w) => ({ w, st }))).sort((a, b) => a.w.year - b.w.year);
  const kind = (t: number) => (t >= 0.9 ? 'great city' : t >= 0.6 ? 'city' : t >= 0.3 ? 'village' : 'camp');
  return (
    <div class={`${css.panel} ${css.side}`}>
      <div class={css.head} data-tag="PEO-15"><h2>Peoples</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div class={css.scroll}>
        {s.settlements.length === 0 && <p class={css.sub}>No one has lit a fire yet. On some worlds, no one ever does.</p>}
        {(s.stats?.longPeace ?? -1) >= 0 && s.nations.length > 0 && (
          <p class={css.sub} style={{ margin: '0 0 8px' }}>The long peace, {years(Math.max(0, Math.round((s.stats?.simYear ?? 0) - (s.stats?.longPeace ?? 0))))} old. History has stopped here: these countries and their towns go on as they are, by habit, until the planet disturbs them.</p>
        )}
        {s.realms.some((r) => r.ended < 0) && <div class={css.chronicleFilter} style={{ padding: '0 0 8px' }}><button title="The family tree of the languages spoken now, and their words side by side" onClick={() => actions.openLanguages()}>the languages they speak</button><button title="Pictures of things that happened, painted the way each age painted" onClick={() => actions.openGallery()}>what they have painted</button><button title="What people made of very old bones, before anyone worked out what they were" onClick={() => actions.openLegends()}>old bones</button><button title="What each good has cost over the years, and the panics" onClick={() => actions.openMarket()}>markets</button><button title="Each war on the map, battle by battle" onClick={() => actions.openWars()}>wars</button><button title="Each plague on the map, town by town, over the ways trade travels" onClick={() => actions.openPlagues()}>plagues</button><button title="The wars that drew in the allies of those who began them, and what the peace set up" onClick={() => actions.openGreatWars()}>great wars</button><button title="Who is allied with whom, who trades, who is at war, and what is remembered" onClick={() => actions.openDiplomacy()}>diplomacy</button></div>}
        {s.nations.length > 0 && <div class={css.sub} style={{ margin: '4px 0 6px' }}>Nations</div>}
        {/* (a nation here is one of the map's groups, at most twenty-four: each is a country of the simulation
            with its lights and its emblem, and where there are more countries than that, the towns of the
            others are coloured with the nearest of the twenty-four. The towns and people told are the country's
            own, from the simulation: the group's were told, and in a world of 238 countries the first of the
            list had "102 settlements" where the country had 31, decision 288.) */}
        {[...s.nations].map((n) => ({ n, own: s.realms.find((r) => r.ended < 0 && r.capital === n.capital) ?? s.realms.find((r) => r.ended < 0 && r.name === n.name) })).sort((a, b) => (b.own ? b.own.pop : b.n.pop) - (a.own ? a.own.pop : a.n.pop)).slice(0, 24).map(({ n, own }) => {
          const cap = s.settlements.find((x) => x.id === n.capital);
          const sp = s.species.get(n.species);
          const towns = own ? own.towns : n.members.length, people = own ? own.pop : n.pop;
          return (
            <div key={`n${n.capital}`} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', flexWrap: 'wrap', rowGap: '2px', margin: '0 0 14px' }}>
              <EmblemSvg nation={n} size={24} />
              <div style={{ minWidth: 0, flex: '1 1 0' }}>
                <div class={css.what} style={{ color: 'var(--ink)' }}>{n.name}</div>
                <div class={css.when} style={{ color: 'var(--ink-soft)' }}>{towns} {towns === 1 ? 'settlement' : 'settlements'}, {bigNumber(people * 1000)} {sp ? sp.name : 'people'}. Capital: {cap ? cap.name : 'unknown'}. <span style={{ color: css3(n.color, 1.1) }}>●</span> its lights</div>
                {(() => {
                  // what the simulation knows of this nation: its age, its ruler and the house that ruler belongs to
                  const realm = s.realms.find((r) => r.ended < 0 && r.capital === n.capital) ?? s.realms.find((r) => r.ended < 0 && r.name === n.name);
                  if (!realm) return null;
                  const year = s.stats?.simYear ?? 0;
                  return (
                    <details class={css.more}><summary>more</summary><div class={css.when} style={{ color: 'var(--ink-soft)' }}>
                      {realm.eraName} ({realm.eraOwn}{s.earthNotes ? `; ${realm.earth}` : ''}). {realm.ruler ? `${realm.ruler} of the ${realm.house} has ruled ${years(Math.max(1, Math.round(year - realm.rulerSince)))} (${realm.houseReigns} ${realm.houseReigns === 1 ? 'reign' : 'reigns'} of that house).` : 'It lives by custom and keeps no list of rulers.'} Founded {yearsAgo(Math.round(year - realm.founded))}. They speak {realm.language}.{realm.networks.length ? ` Its towns are joined by ${listOf(realm.networks.map((k) => NETWORK_NAMES[k] ?? 'works'))}.` : ''}{realm.golden ? ` It is in its golden age, ${realm.golden}, ${years(Math.max(1, Math.round(year - realm.goldenSince)))} old, with ${realm.goldenWorks} great ${realm.goldenWorks === 1 ? 'work' : 'works'} raised so far.` : ''}{realm.calendar ? ` By their count it is ${dateIn({ name: realm.calendar, epoch: realm.calendarEpoch }, year)}, or ${realm.calendarOwn} in their own tongue (sim year ${Math.floor(year).toLocaleString('en-US')}).` : ''}
                    </div></details>
                  );
                })()}
              </div>
              <span style={{ flex: '1 0 100%', display: 'flex', flexWrap: 'wrap', gap: '4px 12px', paddingLeft: '42px', boxSizing: 'border-box' }}>
                {cap && <button class={css.link} style={{ marginRight: 0 }} onClick={() => { actions.setOverlay('nations'); actions.flyToCell(cap.cell, 1.2); }}>map</button>}
                {(() => { const realm = s.realms.find((r) => r.ended < 0 && r.capital === n.capital) ?? s.realms.find((r) => r.ended < 0 && r.name === n.name); return realm ? <><button class={css.link} style={{ marginRight: 0 }} onClick={() => actions.openNation(realm.id)}>knowledge</button>{realm.houseId >= 0 && realm.ruler && <button class={css.link} style={{ marginRight: 0 }} onClick={() => actions.openDynasty(realm.houseId)}>family tree</button>}{realm.calendarEvent >= 0 && s.events[realm.calendarEvent] && <button class={css.link} style={{ marginRight: 0 }} title="The event their years are counted from" onClick={() => update({ whyEvent: realm.calendarEvent })}>year one</button>}<button class={css.link} style={{ marginRight: 0 }} title={`They speak ${realm.language}`} onClick={() => actions.openLanguages(realm.language)}>language</button></> : null; })()}
              </span>
            </div>
          );
        })}
        {wonders.length > 0 && <div class={css.sub} style={{ margin: '12px 0 4px' }}>Wonders of the world</div>}
        {wonders.map(({ w, st }) => (
          <div key={w.id} class={css.when} style={{ color: 'var(--accent)', margin: '2px 0', display: 'flex', gap: '6px', alignItems: 'baseline', flexWrap: 'wrap' }}>
            <span>✦ {w.name}, at {st.name}{st.ruined >= 0 ? ' (a ruin)' : ''}</span>
            <button class={css.link} style={{ marginRight: 0 }} title={`What inspired it: ${w.causeTitle}`} onClick={() => update({ whyEvent: w.eventId })}>why</button>
            <button class={css.link} style={{ marginRight: 0 }} onClick={() => actions.flyToCell(st.cell, 0.16)}>see it</button>
          </div>
        ))}
        {s.nations.length > 0 && <div class={css.sub} style={{ margin: '12px 0 4px' }}>Settlements</div>}
        {live.map((st) => {
          const sp = s.species.get(st.species);
          const lore = s.events[st.lore];
          return (
            <div class={css.entry} key={st.id} style={{ color: 'var(--accent)', cursor: 'default' }}>
              <i class={css.dot} />
              <div class={css.what} style={{ color: 'var(--ink)' }}>{st.name}</div>
              <div class={css.when} style={{ color: 'var(--ink)' }}>A {kind(st.tech)} of {bigNumber(st.pop * 1000)} {sp ? sp.name : 'people'}, founded {eventYear(st.founded, s.stats?.historyBegan).toLowerCase()}.</div>
              <details class={css.more}><summary>more</summary>
              {(() => { const how = st.tech >= 0.22 ? actions.architecture(st) : ''; return how ? <div class={css.when} style={{ color: 'var(--ink-soft)' }}>{how}</div> : null; })()}
              {(st.dam || st.mine) && <div class={css.when} style={{ color: 'var(--ink-soft)' }}>{st.dam && st.mine ? 'It has dammed its river and mines the hills above it.' : st.dam ? 'It has dammed its river: a lake stands above the town.' : 'It works a mine in the hills above it.'}</div>}
              {(st.terraced || st.irrigated || st.drained) && <div class={css.when} style={{ color: 'var(--ink-soft)' }}>{landWorks(st)}</div>}
              {st.relic && <div class={css.when} style={{ color: '#d8b98a' }}>Its {st.relic} were built with a forgotten technique: no one here can make more.</div>}
              {actions.construction(st.id).map((j, i) => (
                <div key={i} class={css.when} style={{ color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span>Building {j.what}: {j.stage}</span>
                  <span title={`${Math.round(j.progress * 100)}% of a job of ${years(j.years)}`} style={{ display: 'inline-block', width: '72px', height: '6px', borderRadius: '3px', background: 'var(--line)', overflow: 'hidden' }}>
                    <span style={{ display: 'block', width: `${Math.round(j.progress * 100)}%`, height: '100%', background: 'var(--accent)' }} />
                  </span>
                  <span>{Math.round(j.progress * 100)}%</span>
                </div>
              ))}
              {(st.means || st.names) && <div class={css.when} style={{ color: 'var(--ink-soft)' }}>{st.means ? `Its name means "${st.means}". ` : ''}{nameLine(st, s.stats?.simYear ?? 0)}</div>}
              {st.cordon && <div class={css.when} style={{ color: '#e8b49a' }}>It shut its gates against {st.cordon.name} {yearsAgo(Math.max(0, Math.round((s.stats?.simYear ?? 0) - st.cordon.year)))}.</div>}
              {scarLines(st, s.stats?.simYear ?? 0).map((line, i) => <div key={`scar${i}`} class={css.when} style={{ color: '#e8b49a' }}>{line}</div>)}
              <WonderLines st={st} year={s.stats?.simYear ?? 0} />
              {(st.monuments ?? 0) > 0 && <div class={css.when} style={{ color: '#ffd76a' }}>{st.monuments} great {st.monuments === 1 ? 'work stands' : 'works stand'} here from a golden age.</div>}
              {lore && <div class={css.when} style={{ color: 'var(--ink)' }}>The story it tells of itself: {inSentence(lore.title)}.</div>}
              </details>
              <button class={css.link} onClick={() => actions.flyToCell(st.cell, 0.25)}>fly there</button>
              {st.tech >= 0.3 && <button class={css.link} title="Fly down and replay this town from its first huts to what it is now" onClick={() => actions.timelapse(st.id, st.cell)}>watch it grow</button>}
              {st.eventId >= 0 && <button class={css.link} onClick={() => update({ whyEvent: st.eventId })}>its story</button>}
              {(st.layers ?? 1) >= 2 && <button class={css.link} title="What lies in the ground under this town" onClick={() => actions.openSite(st.id)}>{st.layers} layers under it</button>}
              {lore && <button class={css.link} onClick={() => update({ whyEvent: st.lore })}>its oldest story</button>}
            </div>
          );
        })}
        {ruins.length > 0 && <div class={css.sub} style={{ margin: '14px 0 4px' }}>Ruins</div>}
        {ruins.map((st) => (
          <div class={css.entry} key={st.id} style={{ color: '#b9a48c', cursor: 'default' }}>
            <i class={css.dot} />
            <div class={css.what} style={{ color: 'var(--ink-soft)' }}>{st.name}</div>
            <div class={css.when} style={{ color: 'var(--ink)' }}>Abandoned {eventYear(st.ruined, s.stats?.historyBegan).toLowerCase()}. {st.tech >= 0.3 ? describeRuin(Math.max(0, (s.stats?.simYear ?? 0) - st.ruined), st.tech) : ''}{st.feral ? ` ${st.feral} runs wild in it.` : ''}{st.nesting ? ` ${st.nesting} nests in its towers.` : ''}</div>
            <WonderLines st={st} year={s.stats?.simYear ?? 0} />
            <button class={css.link} onClick={() => actions.flyToCell(st.cell, 0.25)}>visit the ruins</button>
            <button class={css.link} onClick={() => actions.openSite(st.id)}>dig here</button>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The names a town has had (system E22), in a sentence: "Velhassa when it was founded; Velass from 900 years ago (why); Vass for the last 200 (why)." */
export function nameLine(st: SettlementInfo, year: number): string {
  const names = st.names ?? [];
  if (names.length < 2) return '';
  const ago = (y: number) => years(Math.max(1, Math.round(year - y)));
  const parts = names.map((n, i) => i === 0 ? `${n.name} when it was founded` : i === names.length - 1 ? `${n.name} for the last ${ago(n.year)} (${n.why})` : `${n.name} from ${ago(n.year)} ago (${n.why})`);
  return `It has been called ${parts.join('; ')}.`;
}

/** One labelled line of a country's page: what it is about on the left, what there is to say on the right. */
function Fact({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '78px 1fr', gap: '10px', margin: '0 0 7px', alignItems: 'baseline' }}>
      <span class={css.sub} style={{ fontSize: '12px'}}>{label}</span>
      <span class={css.sub} style={{ color: 'var(--ink)', lineHeight: 1.5 }}>{children}</span>
    </div>
  );
}

/**
 * What a country learned, by quarter-century, over its last six hundred years, with the years it was in an arms
 * race marked (system E38): the bursts of discovery that rivalry brings can be seen against the quiet between.
 */
function Pace({ d, year }: { d: NationDetail; year: number }) {
  if (!d.races || !d.races.length) return null;
  const step = 25, n = 24, from = year - step * n;
  const made: number[] = new Array(n).fill(0), arms: number[] = new Array(n).fill(0);
  for (const t of d.tech) if (t.state === 1 && t.year >= from) { const k = Math.min(n - 1, Math.floor((t.year - from) / step)); made[k]!++; if (t.field === 'war') arms[k]!++; }
  if (made.every((x) => !x)) return null;
  const top = Math.max(3, ...made);
  const raced = (k: number): boolean => d.races.some((r) => r.began < from + (k + 1) * step && (r.ended < 0 ? year : r.ended) > from + k * step);
  let inRace = 0, inPeace = 0, raceBins = 0, peaceBins = 0;
  for (let k = 0; k < n; k++) { if (raced(k)) { inRace += made[k]!; raceBins++; } else { inPeace += made[k]!; peaceBins++; } }
  return (
    <div style={{ margin: '0 0 10px' }}>
      <svg viewBox="0 0 240 44" style={{ width: '100%', height: '54px', display: 'block' }} preserveAspectRatio="none">
        {made.map((m, k) => (
          <g key={k}>
            {raced(k) && <rect x={k * 10} y={0} width={10} height={44} fill="#e0563a" opacity={0.16} />}
            <rect x={k * 10 + 1.5} y={42 - (m / top) * 38} width={7} height={(m / top) * 38} fill="#c9d6e8" />
            {arms[k]! > 0 && <rect x={k * 10 + 1.5} y={42 - (arms[k]! / top) * 38} width={7} height={(arms[k]! / top) * 38} fill="#e0563a" />}
          </g>
        ))}
        <line x1={0} y1={42.5} x2={240} y2={42.5} stroke="#ffffff33" stroke-width={0.6} />
      </svg>
      <p class={css.sub} style={{ margin: '2px 0 0' }}>
        What it learned in each quarter-century of its last six hundred years (the red part of a bar is arms); the red bands are its arms races.
        {raceBins > 0 && peaceBins > 0 && <>{' '}In a quarter-century of rivalry it learned {(inRace / raceBins).toFixed(1)} things on average, against {(inPeace / peaceBins).toFixed(1)} in one of peace.</>}
      </p>
    </div>
  );
}

/** What calamities have left on a town (system E20): the last two, newest first, each in a sentence. */
export function scarLines(st: SettlementInfo, year: number): string[] {
  const out: string[] = [];
  const a = st.scars ?? [];
  for (let i = a.length - 5; i >= 0 && out.length < 2; i -= 5) {
    out.push(describeScar({ year: a[i]!, kind: CALAMITIES[a[i + 1]!] ?? 'fire', share: a[i + 2]!, eventId: -1, rebuilt: REBUILDS[a[i + 3]!] ?? '' }, year - a[i]!));
  }
  return out;
}

/** A wonder in a few lines (system E19): what it is, why it was built, and the way to the event that inspired it.
 *  (A wonder is a thing of a history, and its years are given to the year.) */
export function wonderLine(w: WonderInfo, year: number, ruined: number): string {
  const span = Math.max(1, w.done - w.year);
  const got = Math.round(Math.max(0, Math.min(1, ((ruined >= 0 ? Math.min(year, ruined) : year) - w.year) / span)) * 100);
  const state = got >= 100 ? `Finished ${exactYear(w.done).toLowerCase()} after ${years(Math.round(span))} of work.`
    : ruined >= 0 ? `It was ${got}% built when the town was left, and was never finished.`
      : `Begun ${exactYear(w.year).toLowerCase()}: ${got}% built, ${years(Math.max(1, Math.round(w.done - year)))} of work to go.`;
  return `${w.what.charAt(0).toUpperCase()}${w.what.slice(1)}, raised by ${w.builder}. ${w.why} ${state}`;
}

function WonderLines({ st, year }: { st: SettlementInfo; year: number }) {
  if (!st.wonders || !st.wonders.length) return null;
  return (
    <>
      {st.wonders.map((w) => (
        <div key={w.id} class={css.when} style={{ color: 'var(--accent)', margin: '3px 0' }}>
          <b style={{ fontWeight: 600 }}>✦ {w.name}.</b> {wonderLine(w, year, st.ruined)}{' '}
          <button class={css.link} title={`What inspired it: ${w.causeTitle}`} onClick={() => update({ whyEvent: w.eventId })}>why it was built</button>
          <button class={css.link} onClick={() => actions.flyToCell(st.cell, 0.16)}>see it</button>
        </div>
      ))}
    </>
  );
}

function Spark({ label, values, color, format }: { label: string; values: number[]; color: string; format: (n: number) => string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values);
  const W = 330, H = 54;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * W},${H - 4 - ((v - min) / Math.max(1e-9, max - min)) * (H - 8)}`).join(' ');
  return (
    <div style={{ marginBottom: '12px' }}>
      <div class={css.row} style={{ padding: 0 }}><span>{label}</span><span class={css.sub}>{format(values[values.length - 1]!)}</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: `${H}px` }}><polyline points={pts} fill="none" stroke={color} stroke-width="1.6" style={{ filter: `drop-shadow(0 0 3px ${color})` }} /></svg>
    </div>
  );
}

export function Graphs() {
  const s = useStore();
  const h = s.history;
  const ys = h.map((x) => x.year);
  const w = s.stats?.woes, o = s.industry, now = s.stats?.simYear ?? 0;
  const signed = (n: number, d: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(d)}`;
  // experiments made are marked on every graph, so their effect can be seen against what came before
  const marks = s.trials.map((t) => t.year);
  const rows: [string, number[], string, (n: number) => string, string][] = [
    ['Mean temperature', h.map((x) => x.temp), '#ffb26b', (n) => `${n.toFixed(1)} °C`, 'The average over the whole world. Ice ages are the long dips.'],
    ['Oxygen in the air', h.map((x) => x.oxygen * 100), '#a8e6ff', (n) => `${n.toFixed(1)}%`, 'All of it is made by plants and algae. Large animals need a lot.'],
    ['Plant cover on land', h.map((x) => x.land * 100), '#b7e07a', (n) => `${n.toFixed(0)}%`, 'How much of the land is green.'],
    ['Living animal species', h.map((x) => x.species), '#8fe3a0', (n) => n.toFixed(0), 'Sudden drops are mass extinctions.'],
    ['Animals alive', h.map((x) => Math.log10(x.pop + 1)), '#e9e4d8', (n) => bigNumber(Math.pow(10, n)), 'On a scale where each step up is ten times more.'],
    ['Plant poisons', h.map((x) => x.toxin * 100), '#d58cff', (n) => `${n.toFixed(0)}%`, 'An arms race: plants grow more poisonous…'],
    ['Animal resistance', h.map((x) => x.resist * 100), '#ff9d9d', (n) => `${n.toFixed(0)}%`, '…and whatever eats them evolves a stronger stomach.'],
  ];
  return (
    <div class={`${css.panel} ${css.side}`}>
      <div class={css.head} data-tag="GRA-16"><h2>Graphs</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div class={css.scroll}>
        {/* the climate and orbit trackers in full (the strip along the top has their headlines) */}
        {w && (w.total > 0 || Math.abs(w.warming) > 0.5) && <><div class={css.toolGroup}><b>Climate</b></div><div class={css.kv}>
          <span>Warming</span><b>{signed(w.warming, 1)} °C</b><span>Sea level</span><b>{signed(w.seaRise, 0)} m</b>
          <span>Bad years</span><b>{w.recent} a century{w.odds > 1.5 ? `, ${w.odds.toFixed(0)} times the usual` : ''}</b>{w.worst && <><span>Worst</span><b>{w.worst.title}</b></>}
        </div></>}
        {o && o.launchedAt >= 0 && <><div class={css.toolGroup}><b>Orbit</b></div><div class={css.kv}>
          <span>Machines up</span><b>{bigNumber(o.satellites)}</b><span>Crashes</span><b>{bigNumber(o.collisions)}</b><span>Wreckage</span><b>{o.debris < 0.35 ? 'light' : o.debris < 0.7 ? 'crowded' : 'dangerous'}</b>
          <span>Sky</span><b>{o.skyClosedUntil > now ? `closed, ${years(Math.round(o.skyClosedUntil - now))}` : 'open'}{o.cascades > 0 ? `, shut ${o.cascades} times so far` : ''}</b>
        </div></>}
        {h.length < 2 && <p class={css.sub}>The graphs fill in as time passes.</p>}
        {marks.length > 0 && h.length >= 2 && <p class={css.sub}>The dashed lines are your experiments.</p>}
        {h.length >= 2 && rows.map(([label, values, colour, fmt, about]) => (
          <div key={label} style={{ marginBottom: '14px' }}>
            <div class={css.row} style={{ padding: 0 }}><b style={{ fontWeight: 500 }}>{label}</b><span class={css.mono}>{fmt(values[values.length - 1]!)}</span></div>
            <div class={css.sub} style={{ marginBottom: '2px' }}><Gloss text={about} /></div>
            <Chart label={label} values={values} years={ys} colour={colour} fmt={fmt} mark={marks} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function Settings() {
  const s = useStore();
  const qualities: UIState['quality'][] = ['low', 'medium', 'high', 'ultra'];
  return (
    <div class={`${css.panel} ${css.side}`}>
      <div class={css.head} data-tag="WOR-17"><h2>World and settings</h2><button class={css.close} aria-label="Close" onClick={() => update({ panel: 'none' })}>✕</button></div>
      <div class={css.scroll}>
        <div class={css.row}><span>Seed code<br /><span class={css.sub}>{s.seed}</span></span><button class={css.btn} onClick={() => actions.copySeedLink()}>copy link</button></div>
        <div class={css.row}><span>Start a new world</span><button class={css.btn} onClick={() => actions.newWorld()}>new seed</button></div>
        <div class={css.sub} style={{ margin: '12px 0 2px' }}>Saved planets (autosaves every 2 minutes)</div>
        {s.slots.map((sl) => (
          <div class={css.row} key={sl.slot}>
            <span>{sl.name}<br /><span class={css.sub}>{sl.seed} · {formatYear(sl.simYear).toLowerCase()}</span></span>
            <span>
              <button class={css.btn} onClick={() => actions.loadSlot(sl.slot)}>load</button>{' '}
              <button class={css.btn} onClick={() => actions.deleteSlot(sl.slot)}>✕</button>
            </span>
          </div>
        ))}
        {s.slots.length < 10 && (
          <div class={css.row}>
            <span>Save this planet</span>
            <button class={css.btn} onClick={() => actions.saveSlot(`${s.seed}, ${formatYear(s.stats?.simYear ?? 0).toLowerCase()}`)}>save</button>
          </div>
        )}
        <div class={css.sub} style={{ margin: '12px 0 2px' }}>Settings</div>
        <div class={css.row}>
          <span>Quality</span>
          <span>{qualities.map((q) => <button class={css.btn} style={{ marginLeft: '4px', opacity: s.quality === q ? 1 : 0.55 }} onClick={() => actions.setQuality(q)}>{q}</button>)}</span>
        </div>
        <div class={css.row}>
          <span>Music</span>
          <input type="range" min="0" max="1" step="0.05" value={s.musicVolume} onInput={(e) => actions.setMusicVolume(Number((e.target as HTMLInputElement).value))} />
        </div>
        <div class={css.row}>
          <span>Sound</span>
          <input type="range" min="0" max="1" step="0.05" value={s.soundVolume} onInput={(e) => actions.setSoundVolume(Number((e.target as HTMLInputElement).value))} />
        </div>
        <div class={css.row}>
          <span>Interface size<br /><span class={css.sub}>larger for a big screen or across a room</span></span>
          <span>{[0.9, 1, 1.15, 1.3].map((v) => <button class={css.btn} style={{ marginLeft: '4px', opacity: Math.abs(s.uiScale - v) < 0.01 ? 1 : 0.55 }} aria-pressed={Math.abs(s.uiScale - v) < 0.01} onClick={() => { update({ uiScale: v }); try { localStorage.setItem('genesis:uiscale', String(v)); } catch { /* storage may be blocked */ } }}>{v === 0.9 ? 'small' : v === 1 ? 'normal' : v === 1.15 ? 'large' : 'larger'}</button>)}</span>
        </div>
        <div class={css.row}><span>Countries on the map<br /><span class={css.sub}>faint borders and colours, and their names from afar (the Nations view shows them in full)</span></span><button class={css.btn} onClick={() => { const on = !s.showCountries; update({ showCountries: on }); try { localStorage.setItem('genesis:countries', on ? '1' : '0'); } catch { /* storage may be blocked */ } actions.countryMap(); }}>{s.showCountries ? 'on' : 'off'}</button></div>
        <div class={css.row}><span>Interface sounds<br /><span class={css.sub}>a soft tick as a panel opens, a chord for a great moment</span></span><button class={css.btn} onClick={() => { const on = !s.uiSounds; update({ uiSounds: on }); try { localStorage.setItem('genesis:uisounds', on ? '1' : '0'); } catch { /* storage may be blocked */ } }}>{s.uiSounds ? 'on' : 'off'}</button></div>
        <div class={css.row}><span>Slow down on big events</span><button class={css.btn} onClick={() => actions.setSlowOnEvents(!s.slowOnEvents)}>{s.slowOnEvents ? 'on' : 'off'}</button></div>
        <div class={css.row}><span>Documentary director<br /><span class={css.sub}>The camera flies to whatever just happened.</span></span><button class={css.btn} onClick={() => update({ director: !s.director })}>{s.director ? 'on' : 'off'}</button></div>
        <div class={css.row}><span>Compare ages to Earth's</span><button class={css.btn} onClick={() => actions.setEarthNotes(!s.earthNotes)}>{s.earthNotes ? 'on' : 'off'}</button></div>
        <div class={css.row}><span>Hear the planet's pulse in a crisis</span><button class={css.btn} onClick={() => actions.setPulseSound(!s.pulseSound)}>{s.pulseSound ? 'on' : 'off'}</button></div>
        <div class={css.row}><span>Colour-blind safe overlays</span><button class={css.btn} onClick={() => actions.setColorblind(!s.colorblind)}>{s.colorblind ? 'on' : 'off'}</button></div>
        <div class={css.row}>
          <span>Overlay (O)</span>
          <span>{(['none', 'temp', 'rain', 'life', 'people', 'fossils', 'nations', 'fungal', 'diversity', 'oxygen'] as const).map((o) => <button class={css.btn} style={{ marginLeft: '4px', opacity: s.overlay === o ? 1 : 0.55 }} onClick={() => actions.setOverlay(o)}>{o}</button>)}</span>
        </div>
        <div class={css.sub} style={{ margin: '12px 0 2px' }}>Camera and keepsakes</div>
        <div class={css.row}>
          <span>Photo filter</span>
          <span>{['none', 'vivid', 'faded', 'sepia', 'noir'].map((f) => <button class={css.btn} style={{ marginLeft: '4px', opacity: s.photoFilter === f ? 1 : 0.55 }} onClick={() => actions.setPhotoFilter(f)}>{f}</button>)}</span>
        </div>
        <div class={css.row}><span>Save a photo</span><button class={css.btn} onClick={() => actions.savePhoto()}>save PNG</button></div>
        <div class={css.row}><span>Record video</span><button class={css.btn} onClick={() => actions.toggleRecording()}>{s.recording ? 'stop and save' : 'record'}</button></div>
        <div class={css.row}><span>Save a GIF<br /><span class={css.sub}>Three seconds of the view, looping.</span></span><button class={css.btn} onClick={() => actions.saveGif()}>save GIF</button></div>
        <div class={css.row}><span>History of this planet<br /><span class={css.sub}>An illustrated book, saved as a PDF.</span></span><button class={css.btn} onClick={() => actions.exportBook()}>make book</button></div>
        <div class={css.row}><span>Fork the timeline here<br /><span class={css.sub}>On a desktop this starts a second future running beside this one; you can compare them and cross over. It is also kept as a rewind point.</span></span><button class={css.btn} onClick={() => actions.fork()}>fork</button></div>
        <div class={css.sub} style={{ margin: '12px 0 2px' }}>Skip to an age</div>
        {s.stats?.skipTo != null
          ? <div class={css.row}><span>Skipping ahead to {typeof s.stats.skipTo === 'string' ? s.stats.skipTo.replace(/-/g, ' ') : `the ${ERAS[s.stats.skipTo]!.name}`}<br /><span class={css.sub}>now at {formatYear(s.stats.simYear).toLowerCase()}</span></span><button class={css.btn} onClick={() => actions.skipTo(-1)}>stop</button></div>
          : ERAS.map((e, i) => {
            const here = !!s.stats?.history && (s.stats.topEra ?? 0) >= i;
            const back = s.timeline.find((t) => t.title === `Start of the ${e.name}`);
            return (
              <div class={css.row} key={e.name}><span>{e.name}{i === 0 && <><br /><span class={css.sub}>the dawn of history: the first settled people</span></>}</span>
                {!here ? <button class={css.btn} onClick={() => actions.skipTo(i)}>skip ahead</button>
                  : back ? <button class={css.btn} onClick={() => { if (confirm(`Go back to the start of the ${e.name}? Everything after it will be lost.`)) actions.rewind(back.index); }}>go back</button>
                    : <span class={css.sub}>{(s.stats?.topEra ?? 0) === i ? 'now' : 'passed'}</span>}
              </div>
            );
          })}
        {s.timeline.length > 0 && <div class={css.sub} style={{ margin: '12px 0 2px' }}>Rewind to</div>}
        {s.timeline.map((t) => (
          <div class={css.row} key={t.index}><span>{t.title}<br /><span class={css.sub}>{formatYear(t.simYear).toLowerCase()}</span></span><button class={css.btn} onClick={() => actions.rewind(t.index)}>rewind</button></div>
        ))}
        <div class={css.row}><span>Reduced motion</span><button class={css.btn} onClick={() => actions.setReducedMotion(!s.reducedMotion)}>{s.reducedMotion ? 'on' : 'off'}</button></div>
      </div>
    </div>
  );
}

export function closeAll(): void {
  actions.followCreature(false);
  update({ panel: 'none', whyEvent: -1, selectedSpecies: -1, tool: '', creature: null, skyThing: '' });
}
void state;
