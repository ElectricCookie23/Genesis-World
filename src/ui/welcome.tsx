// A welcome for someone arriving for the first time: what Genesis is, in two lines, and four ways to begin. Without
// it a new visitor met a small planet in the middle of the screen and a bar of twenty buttons, and nothing said what
// there was to do (owner, 2026-12-03: "make the game actually more playable").
import { actions, togglePanel, update, useStore } from './store';
import css from './ui.module.css';

export function Welcome() {
  const s = useStore();
  const st = s.stats;
  const done = (then?: () => void) => { actions.dismissWelcome(); then?.(); };
  const towns = !!st && st.settlements > 0, animals = st?.stage === 'animals';
  const choices: { title: string; text: string; on: () => void }[] = [
    { title: 'Watch it come alive', text: 'Run time fast and see life start in the sea, take the land, and perhaps grow clever. About half an hour from barren rock to cities.', on: () => done(() => actions.setSpeed(6)) },
    { title: 'Begin in an age', text: 'Jump into a world already alive: early camps, the age of sails, engines, orbit, or the far future.', on: () => done(() => togglePanel('ages')) },
    towns
      ? { title: 'Visit the greatest city', text: 'Fly down to the largest town on this world and look around its streets.', on: () => done(() => actions.goTo('city')) }
      : animals
        ? { title: 'Go down among the animals', text: 'Fly to a herd and watch the creatures this world has made.', on: () => done(() => actions.goTo('herd')) }
        : { title: 'Change something', text: 'Send a meteor, tilt the axis or freeze the world, and see what follows.', on: () => done(() => togglePanel('tools')) },
    { title: 'Just look around', text: 'Drag to turn the planet, scroll to fly down to the ground. The bar at the bottom has everything else.', on: () => done() },
  ];
  return (
    <div class={css.welcomeBack} onClick={(e) => { if (e.target === e.currentTarget) done(); }}>
      <div class={`${css.panel} ${css.welcome}`} role="dialog" aria-label="Welcome to Genesis">
        <div class={css.welcomeKicker}>GENESIS</div>
        <h1>A living planet</h1>
        <p class={css.sub}>Rock, weather and life on this world change by themselves, and every species, war and invention has a cause you can trace. You can watch, explore, or change one thing and see what follows.</p>
        <div class={css.welcomeGrid}>
          {choices.map((c, i) => (
            <button key={c.title} class={css.welcomeChoice} onClick={c.on} autoFocus={i === 0}>
              <b>{c.title}</b>
              <span>{c.text}</span>
            </button>
          ))}
        </div>
        <button class={css.link} onClick={() => done(() => update({ hintStep: 99 }))}>I know my way around</button>
      </div>
    </div>
  );
}
