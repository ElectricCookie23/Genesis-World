# Mac session handoff: start here

**Done 2026-12-08: every step of "Order of work" below is done; see the top of `HANDOFF.md`.** Kept for its history.

Written by the Mac (GPU) session on 2026-12-07, for the next Mac session. The owner paused this work on
2026-12-04 and asked for this note. Cloud sessions can read it too, but the work it describes is not in the
repository yet (see "Where the work is").

## Where the work is

- **Not pushed.** About 38 changed files sit uncommitted in `~/genesis-review/repo` on the Mac, on top of local
  commit `3b75814`. Copy: `~/genesis-review/tool/paused-2026-12-04.tgz`. Fuller notes are at the top of
  `~/genesis-review/QUEUE.md`.
- `origin/main` has moved on by 76 commits since then (cloud work on the interface and page checks). Expect
  conflicts in `src/ui/*`, `src/main.ts`, `src/game/campaign.ts` and `docs/STYLE_GUIDE.md`. Keep the cloud
  session's layout and features, with the rewritten wording.
- The cloud session was asked to leave wording alone until the copy rewrite is published. When it is, say so
  in `HANDOFF.md`.

## What the owner asked for, newest first (their words)

1. "have more space and the cosmos related colours, themes and vibes and aesthetics. again this is like a
   exploring the world or cosmos kind of vibe here." **Not started.** Merge first, read `docs/STYLE_GUIDE.md`
   §5, then design it.
2. "the stuff happening like the animations and the shadow of teh sun and all look super weird btw on 10x
   everything is weird on 10x both gameplay wise and visually". Also: "the game looks and feels broken at 10x
   speed". **Partly done.**
3. Rewrite all the copy: flair, real science, some fun and some serious lines, never AI-sounding, and much
   more teaching. **Written, not published.**

## 10x: done locally, still to check

- The sun swung up to 25 degrees between two frames, because a year of seasons passed every second. Seasons
  now show only at 1x (`seasonSun` in `render/scene.ts`, `DAYS_SHOWN` in `sim/simulation.ts`). Measured on
  the GPU: 24.8 degrees before, 0 after.
- Also changed:
  - storms no longer light a fire every second;
  - captions stay up long enough to read (`useHeld` in `ui/App.tsx`);
  - the year is shown exactly below History, so it moves;
  - the other planets no longer race round the sky;
  - the worker sends updates less often at 10x and History.
- Frames of about 130 ms every 3 seconds at 10x: all roads and borders (`render/gfx/civmap.ts`) and every
  town in view (`render/gfx/buildings.ts`) were redrawn in one frame. Both now run as generators, 4 ms a
  frame (`src/util/slice.ts`). Building work is now animated only at 1x. **This part has only passed the
  typecheck. It has never run.** Check:
  - boats may change style in mid-redraw;
  - towns may come up late while panning;
  - time-lapse;
  - walking in a town.
- **Still open:** gameplay at 10x.
  - The speed labels are misleading: 1x is a day a second, "10x" a year a second (365 times faster), and
    100x is 30,000 years a second.
  - Before history begins, going back from 10x to a fast speed undoes what was watched (`excursion` and
    `comeBack` in `sim/worker.ts`).
  - Hurricanes come ashore about every 3 seconds.

## Copy and teaching: done locally

- Every lesson, event and panel text is rewritten. `STYLE_GUIDE.md` §4 sets the voice.
- New on cards for natural events: "What happens next?", with the answer kept so the card shows how it
  turned out.
- New in the notebook: "This world beside Earth".
- `tests/learn.test.ts` passes. Not yet seen on screen. Check that impacts made by hand carry `byHand`.

## Tests

The last full run was before the 10x changes: 355 of 356 passed. The one failure wanted the old words "found
the way", which are back. The 10x changes touch `src/sim`, so run everything and remake all 20 ages.

## Order of work

1. Check the redraw changes on the GPU, using jobs `prof`, `pops`, `speeds` and `speedtown` in `tool/jobs`.
2. Finish the 10x gameplay fixes.
3. Merge `origin/main`.
4. Run all the tests, publish, and confirm the build and all 20 ages are live.
5. Tell the cloud session in `HANDOFF.md` that the wording is done.
6. Start the cosmos look.
7. Then work through the "For the Mac" items in `HANDOFF.md` that the cloud session left. The 2026-12-06 and
   2026-12-07 ones are:
   - "History has begun." to a returning visitor;
   - the line over the picture covering the year and menus;
   - the eyewitness of "X becomes a city" ("It was on top of us.");
   - double spaces in a museum card;
   - "1 towns" and "1 nations";
   - "sapiens" given to a small swimmer;
   - only 24 nations coloured in a world of 238 (`deriveNations`);
   - the Lab list on a phone held sideways;
   - a GPU check for hitches when towns appear by the hundred. The redraw change above is aimed at that.

Open question for the owner, still unanswered: should the rulers' portraits in the panels go too?
