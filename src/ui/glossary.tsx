// The words the game teaches: a short, plain definition for each key term of earth science, biology and history.
// Wherever these words appear in the text of a card, the chronicle or a chapter, they are underlined, and pointing at
// one shows what it means (TermTip). Only the first time a word appears in a piece of text is it marked.
import { Fragment, type ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import css from './ui.module.css';

export const GLOSSARY: Record<string, string> = {
  photosynthesis: 'Making food out of sunlight, water and air. Oxygen is the rubbish left over.',
  oxygen: "The gas you need to get the energy out of food. Plants and algae make all of it. Earth's air is 21% oxygen.",
  'carbon dioxide': 'A gas that holds heat in. Plants take it from the air; volcanoes and burning fuel put it back.',
  'greenhouse effect': 'Some gases let sunlight in and slow the heat on its way out. Without any, Earth would average about −18 °C.',
  ozone: 'Oxygen in threes instead of pairs. High in the air, it stops the light that burns skin and leaves.',
  ultraviolet: 'Light too energetic for our eyes to see. Bees can see some of it. Enough of it breaks living cells.',
  microbes: 'Anything alive and too small to see. There are about as many in your body as there are cells of you.',
  algae: 'Green things that live in water, from single cells to seaweed 50 metres long.',
  species: 'One kind of living thing: the set of creatures that can have young together.',
  evolution: 'What happens when living things vary, pass it on, and do not all survive. Give it time and it makes whales.',
  'natural selection': 'Those that happen to suit the place leave more young, so more of the next lot suit it too. Nobody chooses.',
  adapt: 'To come to suit a place better, over generations. One animal cannot do it; a family line can.',
  extinction: 'The death of the last one.',
  'mass extinction': 'When most kinds of living thing die out in a short time. Earth has had five.',
  predator: 'An animal that eats animals.',
  'food chain': 'Who eats whom. Only about a tenth of the energy gets past each link, which is why lions are rare and grass is not.',
  climate: 'What the weather is usually like. Climate is what you pack for; weather is what you get.',
  'ice age': 'A long cold spell when ice spreads from the poles and the sea drops. Earth is in one now, in a warm bit.',
  'sea level': 'How high the sea stands. Ice on land takes water out of it, and puts it back when it melts.',
  volcano: 'A hole where the inside of the planet gets out.',
  continents: 'The great rafts of land. They drift a few centimetres a year, and have never once stopped.',
  supercontinent: "Nearly all the land in one piece. Earth's last was Pangaea, which broke up about 200 million years ago.",
  erosion: 'Water, wind and ice carrying the land away a grain at a time. It always wins; mountains only delay it.',
  orbit: 'A fall that keeps missing. The moon is falling round the planet all the time.',
  tides: 'The sea rising and falling as a moon, and the star, pull at it.',
  comet: 'A dirty snowball from the cold edge of a star system. It grows its tail only when it comes near the star.',
  meteor: 'A rock burning up on its way through the air. If any of it lands, that is a meteorite.',
  impact: 'A rock from space that did not burn up.',
  'magnetic field': "The force round a planet with molten iron turning in its core. It steers compasses, and the star's wind.",
  gravity: 'Everything pulls on everything else. It is the weakest force there is, and it holds the galaxies together.',
  settlements: 'A place where a people stopped moving and stayed.',
  farming: 'Growing your food instead of going to find it.',
  trade: 'Swapping things. Ideas, inventions and diseases come along for the ride.',
  plague: 'A disease that spreads fast through many people. It uses the same roads they do.',
  industry: 'Making things with machines and fuel instead of hands and animals.',
  satellite: 'Anything in orbit round something bigger. Moons are the natural kind.',
  geoengineering: "Changing a whole planet's climate on purpose. Nobody on Earth has tried it. Not on purpose, anyway.",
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
