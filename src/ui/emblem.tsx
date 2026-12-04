// The interface's own character, taken from the world: a drawn emblem for each stage the world has reached (beside the
// year, in a frame of gold corner marks), and the bounded figures of the strip read as instrument dials.
import type { Epoch } from './layout';
import css from './ui.module.css';

/** One line drawing per stage, on a 24-unit square: what that time is made of. */
const EMBLEM: Record<Epoch, string> = {
  // a young volcano on bare rock
  rock: 'M2.5 20.5h19M4.5 20.5l5.2-9.2h4.6l5.2 9.2M9.7 11.3c.8-.9 3.8-.9 4.6 0M11 8.6c-1-1.2 0-2.5-.7-3.8M13.3 8.4c1-1.1.3-2.4 1.3-3.6M11.4 14.5l-1 3M13 13.8l.9 2.6',
  // a cell with its nucleus, and a second one dividing
  mats: 'M10 5.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M9 10.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6M18.5 6.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M16.5 12.5l2 6',
  // the sea, with oxygen rising out of it
  bloom: 'M2.5 15.5c2.4-2 4.7-2 7 0s4.6 2 7 0 4.6-2 5 0M2.5 19.5c2.4-2 4.7-2 7 0s4.6 2 7 0 4.6-2 5 0M8 10.5a1.3 1.3 0 1 0 0 .01M12.5 7a1.8 1.8 0 1 0 0 .01M16.5 10.8a1 1 0 1 0 0 .01M11 3.5a.8.8 0 1 0 0 .01',
  // a frond unrolling
  wild: 'M5 20.5C5 11 10 5 19.5 4.5 19.5 13 14 19 5 20.5zM5 20.5l9.5-10M9 16.2l-2.6-2.6M11.6 13.4l-2-3M14 11l-.8-3.2M11.6 13.4l3 .8M9 16.2l3.6.6',
  // a flame over its kindling
  camps: 'M12 18.5c-3.2 0-5-2.2-5-4.8 0-3.6 3.4-5 3.6-9.2 2.6 1.8 5.4 4.6 5.4 8 .8-.6 1.2-1.6 1.2-2.6 1.4 1.4 2 2.6 2 3.8 0 2.8-2.6 4.8-7.2 4.8zM4.5 21l15-2.5M4.5 18.5l15 2.5',
  // a kiln's dome, its door and its smoke
  kilns: 'M3.5 20.5h17M6 20.5v-5.5a6 6 0 0 1 12 0v5.5M10 20.5v-3.6h4v3.6M12 9V6.5c0-1.4 1.4-1.8 1.4-3.2',
  // an open book
  press: 'M2.5 6.5c3.2-1.6 6.3-1.6 9.5 0v13c-3.2-1.6-6.3-1.6-9.5 0zM21.5 6.5c-3.2-1.6-6.3-1.6-9.5 0v13c3.2-1.6 6.3-1.6 9.5 0zM5 10h4M5 13h4M15 10h4M15 13h4',
  // a gear
  engines: 'M12 5.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M10.6 3.2h2.8v2.4M10.6 20.8h2.8v-2.4M3.2 10.6v2.8h2.4M20.8 10.6v2.8h-2.4M5.2 7.2l2-2 1.6 1.6M18.8 16.8l-2 2-1.6-1.6M7.2 18.8l-2-2 1.6-1.6M16.8 5.2l2 2-1.6 1.6',
  // a world, a ring of orbit and a craft on it
  orbit: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M2.5 15.2c2.2 2.2 9.6.6 13.8-1.8 4.2-2.4 6.6-5.4 5.2-7M19.5 5.2a1.2 1.2 0 1 0 0 .01',
};

const EPOCH_NAME: Record<Epoch, string> = {
  rock: 'a bare world', mats: 'microbe mats', bloom: 'green seas', wild: 'the wild', camps: 'the first fires',
  kilns: 'kilns and walls', press: 'the printing press', engines: 'engines', orbit: 'orbit',
};

/** The emblem of the stage the world has reached, framed: it changes as the world does. */
export function StageSeal({ epoch }: { epoch: Epoch }) {
  return (
    <span class={css.seal} title={`This world now: ${EPOCH_NAME[epoch]}`} key={epoch}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={EMBLEM[epoch]} /></svg>
    </span>
  );
}

/** A small ring gauge: how far a figure stands between the two ends of its usual range. */
export function Dial({ value, lo, hi }: { value: number; lo: number; hi: number }) {
  const f = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  const R = 7, C = 2 * Math.PI * R, arc = C * 0.75;
  return (
    <svg class={css.dial} viewBox="0 0 18 18" width="21" height="21" aria-hidden="true">
      <circle cx="9" cy="9" r={R} class={css.dialTrack} stroke-dasharray={`${arc} ${C}`} transform="rotate(135 9 9)" />
      <circle cx="9" cy="9" r={R} class={css.dialFill} stroke-dasharray={`${arc * f} ${C}`} transform="rotate(135 9 9)" />
    </svg>
  );
}
