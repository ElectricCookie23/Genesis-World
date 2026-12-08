// What hangs in the sky, told: the card for the thing being looked at, and the list of all there is to look at.
import { tideOf, worldRecipe } from '../shared/recipe';
import { LIFE_STAGES } from '../sim/cosmos';
import { bigNumber, formatYear, shortYear } from './format';
import { actions, newest, update, useStore, type UIState } from './store';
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
        text: [c?.starPhase === 2 ? 'A red giant now. It is hundreds of times its old width, and it is not going to be good for the neighbours.' : c?.starPhase === 1 ? 'The fuel in its core is running out, and the core is shrinking. Oddly, that makes the rest of it swell.' : 'In the long steady middle of its life. Every second it turns hundreds of millions of tonnes of hydrogen into helium, and the difference is daylight.',
          st?.flaring && 'It is in a fit of flares. Magnetic fields on it are twisting until they snap.', shade > 0 && `Mirrors round it catch ${(shade * 100).toFixed(1)}% of its light. Somebody is running something large.`].filter(Boolean).join(' '),
        facts: [['mass', `${k.mass} suns`], ['surface', `${k.kelvin.toLocaleString('en-US')} K`], ['steady life', k.lifeGyr >= 100 ? 'longer than the universe has existed' : `about ${k.lifeGyr} billion years`]],
      };
    }
    case 'sun2': return { name: 'The second sun', kind: 'companion star', text: `It and ${star} go round each other like dancers holding hands. Shadows here have two edges, and most nights are short.`, facts: [], events: [] };
    case 'moon': {
      const all = st?.sky?.moons ?? [], m = all.find((x) => String(x.id) === n), breaking = st?.sky?.breakup, base = !!s.industry?.moonBase && m === all[0];
      return {
        name: 'A moon', kind: 'natural moon', events: ['moon-broken', 'moon-gathers', ...(base ? ['moon-base'] : [])],
        text: [breaking && String(breaking.moon) === n ? 'It is breaking apart. Its near side is being pulled harder than its far side, and rock only stretches so far.' : 'It raises the tides. The same face always points this way, because the tides it raised on itself stopped it turning long ago. The other side has never been seen from the ground.', base && 'Someone lives there. Look for the lights on the dark part.'].filter(Boolean).join(' '),
        facts: m ? [['distance', `${m.dist.toFixed(0)} times this world's radius`], ['goes round in', `about ${(27.3 * Math.pow(m.dist / 60.3, 1.5)).toFixed(0)} Earth days`], ['pull on the sea', `${(tideOf([m]) - tideOf([])).toFixed(1)} times that of Earth's Moon`]] : [],
      };
    }
    case 'body': {
      const b = c?.bodies[Number(n)];
      if (!b) break;
      return {
        name: b.name, kind: b.broken ? 'a broken world' : b.guest ? 'a world from elsewhere' : { rock: 'rocky planet', giant: 'gas giant', ice: 'ice world' }[b.kind],
        events: b.broken ? ['world-broken'] : b.guest ? ['world-arrives'] : b.lifeStage > 0 ? ['neighbour-life', 'panspermia'] : [],
        text: b.broken ? 'A war moon did this. The pieces still keep the old orbit, like a queue with nothing at the end of it.' : b.guest ? 'It came through the gate with its own air, its own seas and its own life, and nobody asked them.'
          : b.lifeStage > 0 ? `It is alive: ${LIFE_STAGES[b.lifeStage]}, since ${formatYear(b.lifeSince)}. The life on it came from here.`
            : { rock: 'Bare rock. No air, no water, and every crater it was ever given.', giant: 'Air all the way down. Fall in, and it only gets thicker and hotter until there is no more you. The bands are winds.', ice: "A shell of ice as hard as rock, cracked by the tides. Jupiter's moon Europa has one like it, with a whole sea underneath." }[b.kind],
        facts: [['distance', `${b.au.toFixed(2)} times Earth's from the Sun`], ['its year', b.period < 2 ? `${b.period.toFixed(2)} of Earth's` : `${b.period.toFixed(0)} of Earth's`]],
      };
    }
    case 'comet': return { name: 'A comet', kind: 'ice and dust', text: "The star boils gas and dust off it, and the star's wind blows them back. So the tail always points away from the star. On the way out, a comet flies tail first.", facts: c && c.nextComet > year ? [['next one due in', shortYear(c.nextComet - year)]] : [], events: ['comet', 'tool-comet'] };
    case 'rogue': return { name: 'A dark world', kind: 'planet with no star', text: 'It was thrown out of some other system, long ago, and belongs to nobody. It has no sunrise. Passing this close, it can pull a world off its path for good.', facts: [], events: ['rogue-planet'] };
    case 'ring': return { name: 'The ring', kind: 'rock and ice', text: "Rock and ice that would like to be a moon. This close, the planet's pull tears apart anything that tries. The inner edge is slowly raining down.", facts: [], events: ['ring-formed', 'moon-broken'] };
    case 'satellites': return { name: 'Satellites', kind: 'machines in orbit', text: "They shine by borrowed light, so watch one long enough and it will wink out. It has gone into the planet's shadow.", facts: s.industry ? [['in orbit', bigNumber(s.industry.satellites)]] : [], events: ['debris-cascade', 'sky-reopens'] };
    case 'works': return { name: s.future?.ring === 2 ? 'The ring of stations' : 'The thread to the sky', kind: 'built in orbit', text: 'A cable, standing on the equator and hanging from the sky at the same time. The turning of the planet keeps it tight. Loads just climb.', facts: [], events: ['orbital-ring', 'space-elevator'] };
    case 'made': {
      const done = Math.min(1, (s.future?.far.moons ?? 1) - Number(n));
      return { name: ['The first made moon', 'The second made moon', 'The third made moon'][Number(n)] ?? 'A made moon', kind: 'built, not born', text: done < 1 ? 'The frame stands and the plates are going on. Every tonne of it used to be a mountain or an asteroid.' : 'Built, and lived in. The lights on its dark side are streets.', facts: done < 1 ? [['finished', `${Math.round(done * 100)}%`]] : [], events: ['made-moon'] };
    }
    case 'war': return {
      name: 'The war moon', kind: 'a weapon', events: ['war-moon-falls', 'war-moon-lit', 'war-moon'], facts: [],
      text: { building: 'It is being put together in slices, by people who change the subject.', armed: 'The light between its slices is on. It can break a world.', fallen: 'It was put out. The slices drift a little further apart every year, and nobody has gone to fetch them.', '': '' }[s.future?.far.warMoon ?? ''],
    };
    case 'gate': return { name: 'The gate', kind: 'a door to other stars', text: `Ships go in here and come out beside another star. How it works is somebody else's department.${c?.bodies.some((b) => b.guest) ? ' Whole worlds have been brought through it.' : ''}`, facts: [], events: ['star-gate'] };
    case 'fleet': return { name: 'A fleet', kind: 'ships in orbit', text: 'One great ship in front, and the rest in two lines behind it.', facts: [], events: ['star-fleet'] };
    case 'battle': return { name: 'A battle in orbit', kind: 'two fleets', text: 'Two fleets are firing on each other. There is no sound up there. From the ground it looks like a meteor shower that keeps changing its mind.', facts: [], events: ['star-battle'] };
    case 'visitors': return { name: 'A ship from another world', kind: 'visitors', text: 'It hangs over a town, and it was not made here.', facts: [], events: ['visitors'] };
  }
  return { name: 'It has gone', kind: '', text: 'It has left the sky.', facts: [], events: [] };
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
  const told = newest(s.events, 3, (e) => t.events.includes(e.type));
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
      <div class={css.goalTitle}><b>In the sky now</b><span class={css.sub}>pick one to fly to it, or click it in the sky</span></div>
      <div>{actions.skyThings().map((id) => <button class={css.link} key={id} onClick={() => update({ skyThing: id, panel: 'none', creature: null, selectedSpecies: -1, whyEvent: -1 })}>{skyStory(id, s).name}</button>)}</div>
    </div>
  );
}
