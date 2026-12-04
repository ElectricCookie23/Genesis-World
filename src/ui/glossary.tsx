// The words the game teaches: a short, plain definition for each key term of earth science, biology and history.
// Wherever these words appear in the text of a card, the chronicle or a chapter, they are underlined, and pointing at
// one shows what it means (TermTip). Only the first time a word appears in a piece of text is it marked.
import { Fragment, type ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import css from './ui.module.css';

export const GLOSSARY: Record<string, string> = {
  photosynthesis: 'How plants and algae make food from sunlight, water and carbon dioxide, giving off oxygen as waste.',
  oxygen: 'A gas made by plants and algae. Animals need it to release energy from food. Earth\'s air is 21% oxygen.',
  'carbon dioxide': 'A gas that holds heat in the air (a greenhouse gas). Plants take it in; burning fuel and volcanoes put it out.',
  'greenhouse effect': 'Some gases let sunlight in but hold back the heat the ground gives off, warming the world.',
  ozone: 'A form of oxygen high in the air that blocks harmful ultraviolet light from the star.',
  ultraviolet: 'Light of higher energy than we can see. Strong enough, it damages living cells.',
  microbes: 'Living things too small to see, most of them a single cell.',
  algae: 'Simple living things, from single cells to seaweed, that make food from sunlight.',
  species: 'A kind of living thing whose members can breed with each other.',
  evolution: 'The slow change of living things over generations, as those best suited to their world leave the most young.',
  'natural selection': 'Those best suited to their surroundings survive and breed more, so their traits become common.',
  adapt: 'To change over generations so as to suit the surroundings better.',
  extinction: 'The death of the last member of a species. It is gone for good.',
  'mass extinction': 'A short time in which a large share of all species die out. Earth has had five.',
  predator: 'An animal that hunts and eats other animals.',
  'food chain': 'Who eats whom: plants are eaten by plant-eaters, which are eaten by hunters.',
  climate: 'The usual weather of a place over many years.',
  'ice age': 'A long cold time when ice sheets spread from the poles and the sea falls.',
  'sea level': 'The height of the sea\'s surface. It rises as ice melts and falls as ice grows.',
  volcano: 'An opening in the ground where molten rock, ash and gas come up from below.',
  continents: 'The great masses of land. They drift slowly over millions of years.',
  supercontinent: 'Most of the land joined into one mass. Earth\'s last was Pangaea.',
  erosion: 'Rain, rivers, ice and wind wearing rock and soil away.',
  orbit: 'The path one body takes round another, held by gravity.',
  tides: 'The rise and fall of the sea, pulled by the gravity of a moon and the star.',
  comet: 'A ball of ice and dust from the edge of a star system. Near the star it grows a glowing tail.',
  meteor: 'A rock from space that burns as it falls through the air. One that lands is a meteorite.',
  impact: 'A rock from space striking the ground. A large one can change the climate of a whole world.',
  'magnetic field': 'An invisible field made by a planet\'s molten core. It turns aside the star\'s wind.',
  gravity: 'The pull every mass has on every other. It keeps moons in orbit and air on a planet.',
  settlements: 'Places where a people has stopped moving and built homes to stay.',
  farming: 'Growing plants and keeping animals for food, in place of hunting and gathering.',
  trade: 'Exchanging goods between peoples. Ideas, inventions and diseases travel with it.',
  plague: 'A disease that spreads fast through many people. It travels along trade roads and through crowded towns.',
  industry: 'Making goods with machines and fuel, in place of hands and animals.',
  satellite: 'A body in orbit round another. People launch machines into orbit as satellites.',
  geoengineering: 'Changing a whole planet\'s climate on purpose, for example by blocking some sunlight.',
};

// longest first, so that "mass extinction" is found before "extinction"
const TERMS = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
const FIND = new RegExp(`\\b(${TERMS.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(s|es)?\\b`, 'gi');

/** A piece of text with its key words underlined and explained on pointing (each word once). */
export function Gloss({ text, focus = true }: { text: string; focus?: boolean }) {
  const seen = new Set<string>();
  const out: ComponentChildren[] = [];
  let last = 0;
  for (const m of text.matchAll(FIND)) {
    const key = m[1]!.toLowerCase();
    if (seen.has(key) || !GLOSSARY[key]) continue;
    seen.add(key);
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(<span key={m.index} class={css.term} data-term={key} tabIndex={focus ? 0 : undefined}>{m[0]}</span>);
    last = m.index! + m[0].length;
  }
  if (!out.length) return <>{text}</>;
  out.push(text.slice(last));
  return <>{out.map((x, i) => <Fragment key={i}>{x}</Fragment>)}</>;
}

/** The one box that explains a marked word, beside it, while it is pointed at or has the keyboard. */
export function TermTip() {
  const [tip, setTip] = useState<{ term: string; x: number; y: number; below: boolean } | null>(null);
  useEffect(() => {
    const show = (e: Event) => {
      const el = (e.target as HTMLElement | null)?.closest?.('[data-term]') as HTMLElement | null;
      if (!el) { if (e.type === 'focusout' || e.type === 'mouseout') setTip(null); return; }
      const r = el.getBoundingClientRect();
      setTip({ term: el.dataset.term!, x: Math.min(Math.max(12, r.left), window.innerWidth - 292), y: r.top < 140 ? r.bottom + 6 : r.top - 6, below: r.top < 140 });
    };
    const hide = (e: Event) => { if ((e.target as HTMLElement | null)?.closest?.('[data-term]')) setTip(null); };
    // a click, a scroll, a key or the word itself going away (a panel closing) must never leave the box behind
    const clear = () => setTip(null);
    const on: [string, EventListener, boolean][] = [['mouseover', show, false], ['focusin', show, false], ['mouseout', hide, false], ['focusout', hide, false],
      ['pointerdown', clear, true], ['wheel', clear, true], ['scroll', clear, true], ['keydown', clear, true]];
    for (const [k, f, c] of on) document.addEventListener(k, f, c);
    return () => { for (const [k, f, c] of on) document.removeEventListener(k, f, c); };
  }, []);
  useEffect(() => {
    if (!tip) return;
    const id = window.setInterval(() => { if (!document.querySelector(`[data-term="${tip.term}"]:hover, [data-term="${tip.term}"]:focus`)) setTip(null); }, 400);
    return () => window.clearInterval(id);
  }, [tip]);
  if (!tip) return null;
  return (
    <div class={`${css.panel} ${css.termTip}`} role="tooltip" style={{ left: `${tip.x}px`, top: `${tip.y}px`, transform: tip.below ? 'none' : 'translateY(-100%)' }}>
      <b>{tip.term}</b>{GLOSSARY[tip.term]}
    </div>
  );
}
