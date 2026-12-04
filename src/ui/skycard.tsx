// What hangs in the sky, told: the card for the thing being looked at, and the list of all there is to look at.
import { tideOf, worldRecipe } from '../shared/recipe';
import { LIFE_STAGES } from '../sim/cosmos';
import { bigNumber, formatYear, shortYear } from './format';
import { actions, update, useStore, type UIState } from './store';
import css from './ui.module.css';

export interface SkyStory { name: string; kind: string; text: string; facts: [string, string][]; events: string[] }
type Known = Pick<UIState, 'seed' | 'stats' | 'cosmos' | 'future' | 'industry'>;

/** What there is to say about one thing in the sky (`skyThings` in scene.ts gives the names), from what the page knows of the world now. */
export function skyStory(id: string, s: Known): SkyStory {
  const [what, n] = id.split(':') as [string, string | undefined], c = s.cosmos, st = s.stats, year = st?.simYear ?? 0;
  const star = c?.starName ?? 'The star';
  switch (what) {
    case 'star': {
      const k = worldRecipe(s.seed).starClass, shade = s.future?.shade ?? 0;
      return {
        name: star, kind: `${k.spectral}-type star`, events: ['star-dim', 'star-swarm'],
        text: [c?.starPhase === 2 ? 'It is a red giant now, and gives out more heat than this world can bear for long.' : c?.starPhase === 1 ? 'The fuel in its core is running low, so it has begun to swell.' : 'It is in its long steady life, turning hydrogen into helium.',
          st?.flaring && 'It is in a fit of flares.', shade > 0 && `Mirrors round it catch ${(shade * 100).toFixed(1)}% of its light.`].filter(Boolean).join(' '),
        facts: [['mass', `${k.mass} suns`], ['surface', `${k.kelvin.toLocaleString('en-US')} K`], ['steady life', k.lifeGyr >= 100 ? 'longer than the universe has existed' : `about ${k.lifeGyr} billion years`]],
      };
    }
    case 'sun2': return { name: 'The second sun', kind: 'companion star', text: `It and ${star} go round each other. Where its light falls, shadows have two edges and nights are short.`, facts: [], events: [] };
    case 'moon': {
      const all = st?.sky?.moons ?? [], m = all.find((x) => String(x.id) === n), breaking = st?.sky?.breakup, base = !!s.industry?.moonBase && m === all[0];
      return {
        name: 'A moon', kind: 'natural moon', events: ['moon-broken', 'moon-gathers', ...(base ? ['moon-base'] : [])],
        text: [breaking && String(breaking.moon) === n ? 'It is breaking apart.' : 'Its pull raises the tides, and the same side of it always faces this world.', base && 'There is a base on it, and its lights show on the dark part.'].filter(Boolean).join(' '),
        facts: m ? [['distance', `${m.dist.toFixed(0)} times this world's radius`], ['goes round in', `about ${(27.3 * Math.pow(m.dist / 60.3, 1.5)).toFixed(0)} Earth days`], ['pull on the sea', `${(tideOf([m]) - tideOf([])).toFixed(1)} times that of Earth's Moon`]] : [],
      };
    }
    case 'body': {
      const b = c?.bodies[Number(n)];
      if (!b) break;
      return {
        name: b.name, kind: b.broken ? 'a broken world' : b.guest ? 'a world from elsewhere' : { rock: 'rocky planet', giant: 'gas giant', ice: 'ice world' }[b.kind],
        events: b.broken ? ['world-broken'] : b.guest ? ['world-arrives'] : b.lifeStage > 0 ? ['neighbour-life', 'panspermia'] : [],
        text: b.broken ? 'A war moon broke it. The pieces still go round where it was.' : b.guest ? 'It was brought here through the gate, with its own air, seas and life.'
          : b.lifeStage > 0 ? `It is alive: ${LIFE_STAGES[b.lifeStage]}, since ${formatYear(b.lifeSince)}. That life came from here.`
            : { rock: 'Bare rock. Nothing lives on it.', giant: 'It is all air, with no ground under the clouds. Winds draw its storms out into bands.', ice: 'Its shell is frozen hard, and cracks as the tides pull at it.' }[b.kind],
        facts: [['distance', `${b.au.toFixed(2)} times Earth's from the Sun`], ['its year', b.period < 2 ? `${b.period.toFixed(2)} of Earth's` : `${b.period.toFixed(0)} of Earth's`]],
      };
    }
    case 'comet': return { name: 'A comet', kind: 'ice and dust', text: 'The star boils gas and dust off it, and the wind from the star blows them back. So the tail points away from the star, whichever way the comet goes.', facts: c && c.nextComet > year ? [['next one due in', shortYear(c.nextComet - year)]] : [], events: ['comet', 'tool-comet'] };
    case 'rogue': return { name: 'A dark world', kind: 'planet with no star', text: 'It was thrown out of some other system long ago. Passing this close, its pull can shift the path of this world for good.', facts: [], events: ['rogue-planet'] };
    case 'ring': return { name: 'The ring', kind: 'rock and ice', text: 'Inside a certain distance, this world\'s pull keeps the pieces from gathering into a moon. The ring spreads as it ages, and its inner edge rains down.', facts: [], events: ['ring-formed', 'moon-broken'] };
    case 'satellites': return { name: 'Satellites', kind: 'machines in orbit', text: 'They shine only where the star\'s light reaches them, so they go out as they enter the shadow of this world.', facts: s.industry ? [['in orbit', bigNumber(s.industry.satellites)]] : [], events: ['debris-cascade', 'sky-reopens'] };
    case 'works': return { name: s.future?.ring === 2 ? 'The ring of stations' : 'The thread to the sky', kind: 'built in orbit', text: 'A cable stands on the equator and is held up by its own turning. Loads climb it with no rocket.', facts: [], events: ['orbital-ring', 'space-elevator'] };
    case 'made': {
      const done = Math.min(1, (s.future?.far.moons ?? 1) - Number(n));
      return { name: ['The first made moon', 'The second made moon', 'The third made moon'][Number(n)] ?? 'A made moon', kind: 'built, not born', text: done < 1 ? 'It is still being built: the frame stands, and the plates are going on.' : 'People live inside it. The lights on its dark side are its streets.', facts: done < 1 ? [['finished', `${Math.round(done * 100)}%`]] : [], events: ['made-moon'] };
    }
    case 'war': return {
      name: 'The war moon', kind: 'a weapon', events: ['war-moon-falls', 'war-moon-lit', 'war-moon'], facts: [],
      text: { building: 'It is being built in slices, and no one will say what for.', armed: 'The light between its slices is on. It can break a world.', fallen: 'It was put out. The slices drift a little further apart each year.', '': '' }[s.future?.far.warMoon ?? ''],
    };
    case 'gate': return { name: 'The gate', kind: 'a door to other stars', text: `Ships go in here and come out beside another star.${c?.bodies.some((b) => b.guest) ? ' Whole worlds have been brought through it.' : ''}`, facts: [], events: ['star-gate'] };
    case 'fleet': return { name: 'A fleet', kind: 'ships in orbit', text: 'One great ship leads, and the others keep two lines behind it.', facts: [], events: ['star-fleet'] };
    case 'battle': return { name: 'A battle in orbit', kind: 'two fleets', text: 'Two fleets are firing on each other above the world.', facts: [], events: ['star-battle'] };
    case 'visitors': return { name: 'A ship from another world', kind: 'visitors', text: 'It hangs over a town. No one here built it.', facts: [], events: ['visitors'] };
  }
  return { name: 'It has gone', kind: '', text: 'It is no longer in the sky.', facts: [], events: [] };
}

/** Things in the sky that this world's people built, and things that formed with no one making them. */
const BUILT = new Set(['satellites', 'works', 'made', 'war', 'gate', 'fleet']);
const NATURAL = new Set(['star', 'sun2', 'moon', 'comet', 'rogue', 'ring']);

/** Who made it, and since when: the first event told about it names the town it was built from. */
function maker(id: string, t: SkyStory, s: UIState): [string, string][] {
  const what = id.split(':')[0]!;
  if (what === 'visitors') return [['built by', 'people of another star']];
  if (what === 'body') {
    const b = s.cosmos?.bodies[Number(id.split(':')[1])];
    if (b?.guest) return [['came from', 'another star, brought through the gate']];
    if (b && !b.broken) return [['made by', 'no one: it formed with the star']];
  }
  if (NATURAL.has(what)) return [['made by', 'no one: it formed naturally']];
  if (!BUILT.has(what)) return [];
  const first = what === 'satellites'
    ? s.events.find((e) => e && e.type === 'milestone' && e.data?.key === 'space-age')
    : s.events.find((e) => e && t.events.includes(e.type));
  const town = first && s.settlements.find((x) => x.cell === first.cellId);
  return [['built by', town ? `the people of ${town.name}` : 'this world\'s people'], ...(first ? [['since', formatYear(first.simYear)] as [string, string]] : [])];
}

export function SkyCard() {
  const s = useStore(), t = skyStory(s.skyThing, s), who = maker(s.skyThing, t, s);
  // (an event can be a hole in the list: those not told yet)
  const told = s.events.filter((e) => e && t.events.includes(e.type)).slice(-3).reverse();
  return (
    <div class={`${css.panel} ${css.card}`}>
      <div class={css.head} style={{ padding: 0 }}>
        <h2>{t.name}</h2>
        <button class={css.close} aria-label="Close" onClick={() => update({ skyThing: '' })}>✕</button>
      </div>
      <div class={css.sub}>{t.kind}</div>
      <div class={css.desc} style={{ marginTop: '8px' }}>{t.text}</div>
      {(who.length > 0 || t.facts.length > 0) && <div class={css.kv}>{[...who, ...t.facts].map(([k, v]) => <><span>{k}</span><b>{v}</b></>)}</div>}
      {told.length > 0 && <div class={css.sub} style={{ margin: '10px 0 2px' }}>What happened</div>}
      {told.map((e) => <div key={e.id}><button class={css.link} onClick={() => update({ whyEvent: e.id })}>{e.title}</button><span class={css.sub}>{formatYear(e.simYear)}</span></div>)}
      <div style={{ marginTop: '12px' }}><button class={css.link} onClick={() => update({ skyThing: '' })}>back to the world</button></div>
    </div>
  );
}

/** Everything in the sky now, each a button that goes to it: for the keyboard, and for what is small or behind the planet. */
export function SkyList() {
  const s = useStore();
  return (
    <div class={css.goal}>
      <div class={css.goalTitle}><b>In the sky now</b><span class={css.sub}>choose one to go to it, or click it in the sky</span></div>
      <div>{actions.skyThings().map((id) => <button class={css.link} key={id} onClick={() => update({ skyThing: id, panel: 'none', creature: null, selectedSpecies: -1, whyEvent: -1 })}>{skyStory(id, s).name}</button>)}</div>
    </div>
  );
}
