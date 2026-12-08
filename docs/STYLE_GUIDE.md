# Exo Planet Simulator: style guide

How the interface looks, how it speaks, and how a visitor is led through it. Every new panel, card and button should
follow it. Where the code and this page disagree, change one of them so they agree again.

## 1. What the interface is for

This is an educational simulator. A visitor should leave understanding that:

1. a world changes by itself, by physical and biological laws, over very long times;
2. every change has causes that can be traced;
3. one change made by hand spreads into many others, some soon and some only after thousands of years.

The interface serves those three ideas. Anything that does not help a visitor see, try or understand something
should be hidden until it is asked for.

## 2. What we learned from other simulators

| Source | Lesson | How we apply it |
|---|---|---|
| PhET Interactive Simulations: implicit scaffolding ([Paul, Podolefsky & Perkins 2013](https://arxiv.org/pdf/1306.6544), [PhET look and feel](https://phet.colorado.edu/publications/PhET%20Look%20and%20Feel.pdf), [Moore et al. 2013](https://pubs.rsc.org/en/content/articlehtml/2013/rp/c3rp20157k)) | Guide with affordances, constraints, cues and feedback rather than with written instructions. Every action gets an immediate, visible answer. Start with few controls and reveal more later. | The three modes limit what is offered. The experiment card answers every change with figures and graphs. The "Now" card names what to look at. |
| Apple, onboarding for games ([developer.apple.com](https://developer.apple.com/app-store/onboarding-for-games/)) | Teach by doing, a little at a time. Let players skip. Use the game's own look for the lessons. | The tour is short, skippable and drawn in the game's own panels. It can be opened again from Help. |
| Nielsen Norman Group, onboarding tutorials ([nngroup.com](https://www.nngroup.com/articles/onboarding-tutorials/)) | Front-loaded tutorials are often skipped and forgotten. Contextual help, given when it is needed, works better. Keep the steps few. | Seven tour steps, each one pointing at a real control. Further help appears in context: the science on the experiment card and explanations on the figures. |
| Roblox and GDevelop onboarding guides ([create.roblox.com](https://create.roblox.com/docs/production/game-design/onboarding-techniques), [gdevelop.io](https://gdevelop.io/blog/improve-game-tutorials)) | Teach the core loop first (look, act, see the result). Use progressive disclosure. Highlight the one thing to press. | The tour teaches the loop: look around, set the pace, read the figures, change something, read what followed. A spotlight marks the control. |
| Universe Sandbox ([interface](https://universesandbox.fandom.com/wiki/Interface?oldid=2232), [FAQ](https://universesandbox.com/faq/original)) | Panels give way so that the simulation stays in view. The whole interface can be hidden. Guided step-by-step activities. | Panels stand at the edges. H hides the interface. Experiments come with a prediction to make and a result to read. |

## 3. The learning loop: predict, observe, explain

Every experiment follows the same three steps, as in a classroom lab.

1. **Predict.** Before the change is made, the panel asks one question: "What will happen to the mean temperature?"
   The visitor answers (rises, falls, stays) or skips.
2. **Observe.** The experiment card shows the figures before and now, a graph since the change, and the events that
   followed from it.
3. **Explain.** The same card gives the science (why it happens), a real case from Earth, and whether the prediction
   held so far. "Effects can take thousands of years: let time run" is said whenever nothing has changed yet.

Write the science in two or three plain sentences: the cause, the mechanism, the result. Then give one Earth example
with a date or a place.

## 4. Voice

The owner, on the first version of the game's text: "It seems so AI generated. Please have some flair and some actual science and some fun lines but also serious lines." The old text was correct, and every line of it was the same length and the same temperature. This is what replaced it.

**The voice is a field naturalist who has been watching this planet for a very long time.** Curious, exact, dry, fond of most of it.

- **Say the mechanism first, in one sentence that stands alone.** "Test yourself" in the notebook shows only that sentence.
- **Then one particular thing**, not a general one: a number, a date, a named animal. "Corals add a thin line every day" teaches more than "evidence shows days were shorter". Check the fact before it goes in. If it is disputed, say so in the same breath ("probably", "may have").
- **Roughly one line in four may be funny, and it has to be true as well.** Dry, never cute. No joke at the end of every entry: that is a pattern too.
- **Deaths, extinctions, wars and famines are plain and serious.** Short sentences. No jokes about the dead.
- **Let lengths differ.** A four-word sentence next to a long one. Not three balanced clauses in a row.
- **Cut** "a testament to", "a new chapter", "nothing will be the same", "It is not X, it is Y", "forever", "for the first time" (once a world is enough), and any last line that only repeats the mood of the one before.
- Name things by what they are ("mean temperature", not "T̄"). Numbers carry units. Changes carry a sign and an arrow: `▲ +2.1 °C`.
- Buttons and labels say what they do. The flair belongs in what is read at leisure.
- No religion, and no "god". The visitor is an experimenter, not a creator.
- No people are shown, and none of the game's peoples are described as looking like people.

## 5. Design tokens

All tokens are defined once at the top of `src/ui/ui.module.css`. Use the variable, not the raw value.

**The interface is a cinematic instrument over the picture.** The planet fills the screen; the strip, the rail and
the clock have no box of their own, only a dark gradient from the edge so that their text reads over the picture. What
opens (a panel, a card) is a dark pane with fine corner brackets, like the frame of an instrument display. The look is a
mix of two reference sheets the owner chose: the restraint of a luxury sci-fi interface (champagne gold, rose, sage,
platinum, lavender on near-black) with the cinematic framing of a mission display.

**Its colours follow the world.** App sets `data-epoch` on the page from where the world has got to (`epochOf` in
`layout.ts`). The ground (`#07090e`) and the ink (platinum, `#e5e4e2`) stay the same; each stage has its own accent and
learning colour. They ease from one stage to the next over four seconds, as the world itself changes.

| Epoch | When | Accent; learning colour |
|---|---|---|
| `rock` | a bare world | cosmic rose; gold |
| `mats` | microbes | sage; rose |
| `bloom` | algae, oxygen rising | sea mint; gold |
| `wild` | animals | champagne gold; sage |
| `camps` | the first settlements | firelight; sage |
| `kilns` | kilns, walls, sails | bronze; steel blue |
| `press` | the printing press | platinum; rose |
| `engines` | engines and signals | gold; steel blue |
| `orbit` | orbit and beyond | lunar lavender; gold |

| Token | Use |
|---|---|
| `--surface`, `--well`, `--raised`, `--line` | Panels; behind a drawing; hovered or chosen things; rules and borders |
| `--ink-strong`, `--ink`, `--ink-soft` | Titles; text; labels and secondary text |
| `--accent`, `--accent-soft`, `--on-accent` | The stage's one highlight colour, a wash of it, and text set on it |
| `--learn`, `--learn-soft` | What is learnt (the science, the "Now" card, the notebook) and the Insight it earns |
| `--gold` | The marks of a frame: corner brackets, the angled tab of a heading |
| `--over` | The shadow under text that stands on the picture with no box behind it |
| `--good`, `--bad` | Good or bad for life. The same on every world |

Colour never carries meaning alone: a change also has an arrow and a sign, and a warning also has a word.

- **Type: two faces, each with a job.** Jost (`--display`), thin and in tracked capitals, is the display face: the name,
  the figures of the world, the heading of a panel, kickers and small labels. Atkinson Hyperlegible Next (`--face`,
  `--read`) is for everything read: cards, the chronicle, the brief of a chapter, the narration, controls. It was made
  for readers with low vision, which suits a game for learning. Figures are tabular. Species names are in italics.
- **Shape:** 4 px corners. Panels and cards carry gold corner brackets; the heading of a panel sits in an angled tab.
  Buttons that move you on are pills; the chosen speed is an outlined pill. A box of learning (`.learn`, `.campGoal`)
  is a soft wash of its colour. No frosted glass and no coloured stripe down one side of a box.
- **No emoji and no glyph icons in the interface.** Marks are drawn (`icons.tsx`, the stars in `campaign.tsx`) or are
  words. A glyph that has to stay (an event's mark in the chronicle) is forced to text with U+FE0E.
- **Lists of choices are ruled rows**, not grids of boxes with an icon on top (the mode chooser, the chapters).
- **Motion:** things enter in a quarter to half a second. Nothing flashes or bounces. All of it stops under
  `prefers-reduced-motion`.

**The survey HUD (the owner's direction, 2026-12-04: "No Man's Sky, Death Stranding, exploration, bold, with
personality").** The player is surveying an unknown world, and the interface is the survey's instruments:
- **Heavy Futura capitals** for names and headings (Jost 600 to 700; Jost is a Futura), Atkinson for reading.
- **Saturated stage colours** on near-black with a warm white: lava orange, chiral teal, bloom green, pollen amber,
  firelight, bronze, printer's red, sodium yellow, sky blue (one accent and one learning colour per stage).
- **Solid headings:** a panel's name sits on a filled tab of the stage's colour in dark capitals, with hazard stripes
  running from it to the cross. The chosen rail button and the chosen tab are filled the same way.
- **Cut corners** (`--chamfer`) on buttons and floating cards, a bar of the stage's colour down a card's left side, and
  a solid primary button.
- **Discovery banners:** a new idea comes in as "Discovery logged · entry 004" with its name in large capitals, a light
  that sweeps across it once, and hazard stripes; the great milestones are said in the same heavy capitals.

**Character.** The interface takes its personality from the world, never from ornament for its own sake
(`emblem.tsx`):
- **The stage's emblem**, a line drawing of what that time is made of (a volcano, a cell, the sea giving off oxygen, a
  frond, a fire, a kiln, a book, a gear, a world in orbit), stands framed in gold corner marks beside the year and draws
  itself when the world moves on. The same emblem, large and faint, sits in the corner of every panel.
- **Instrument dials:** temperature, oxygen and ice carry a ring gauge of where they stand in their usual range.
- **An orbit on every panel's head:** a gold line from the heading to the cross, with a point that travels along it.
- **Captions are said a word at a time**, as a narrator would.

**Learning in the interface.** Key words of science and history (`GLOSSARY` in `glossary.tsx`) are underlined wherever
they appear in a card, a brief or the feed, and pointing at one explains it. The field notebook (rail, or L) collects
every idea the world has shown, seen or tried, each with the same thing on Earth, and counts those still to find. The
"Now" card has an "On Earth" line saying what Earth was like at the same stage (`earthNow` in `learn.ts`).

What this look avoids, and why: the tells of a template interface (one hue tinted through everything, neon purple or
cyan on black, frosted glass, heavy glows, monospace for a "technical" feel, emoji as icons, grids of identical cards,
every box rounded and shadowed). See the notes of 2026-12-04 in `docs/DECISIONS_FIX.md`.

## 6. Layout: a frame round the picture

```
┌──────────────────────────────────────────────────────────────┐
│ name  year, stage   mode  ?                 the world's figures │  .strip
├─────────────┬──────────────────────────────┬──────────┬──────┤
│ mission or  │                              │  panel   │ rail │
│ goal, Now   │          the planet          │  .side   │      │
│ .leftCol    │                              │          │      │
├─────────────┴──────────────────────────────┴──────────┤      │
│ speeds   the whole history as a timeline               │      │  .clock
└────────────────────────────────────────────────────────┴──────┘
```

- Everything that opens is on the rail, and opens beside it at the full height of the picture. One panel at a time.
- Great events come in at the top right, under the strip. Cards about one thing (an animal, a cause) stand on the left.
- On a phone the rail is two rows of tabs at the bottom, the clock stands on it, and panels are sheets.
- Keep the middle clear for the planet. A new panel gets a place on the rail or in "More", never a box of its own on the picture.

## 7. Components

| Component | Class | Rules |
|---|---|---|
| Panel | `.panel`, with `.side` when it opens from the rail | Head with an `h2` and a cross, then a scrolling body. Closes with Esc. |
| Rail button | `RailButton`, `Icon` | A drawn mark (`icons.tsx`, one line weight) over one word. |
| Feed card | `.feedCard` | Kind and year, headline, up to three lines, then "why it happened" and "go there". |
| Experiment card | `.trial` | Name, prediction, table of figures, graph, the science, what followed. |
| Learning block | `.learn` | A rule in `--learn` and a small heading: The science, On Earth, Watch for, Try. |
| Tour step | `.tourCard` with `.tourRing` | A ring round one real control, and a card beside it. |
| Chip or tab | `.chronicleFilter button` | For choices among a few. |
| Long account | `.more` (a `details`) | A few lines first, the rest behind "more". |
| Aiming label | `.toolCursor` (`ui/toolcursor.tsx`) | While an experiment waits for a place: follows the pointer over the planet only, says what will be placed (and its price in Game mode) and "Esc to cancel"; the cursor is a crosshair. |
| Pushed great event | `.feedLeft .feedCard` | When a side panel pushes the great events over the planet they sit under the top row and show only the kicker, title and one line. |
| Game-mode card | `.campCard` with `.campClose` | Every card (chapter brief, chapter done, crisis, field question, stalled chapter, failure) has a cross at the top right, and Esc does the same: the way out that changes least (begin, continue, skip, let it recover, close). The chapter brief also offers "switch to Experiment mode". |

## 8. The first visit

1. The opening film (skippable).
2. The mode chooser: Game, Experiment or Hands-off. Each says what it is for.
3. The tour starts at once, with the world paused, and points at seven things in turn: the planet, time, the year and
   stage, the figures, experiments, the event feed and the chronicle. It can be skipped at any step and is offered
   again from Help ("Show me around") and from the ? button by the title.
4. Then time runs, and the "Now" card stays open for the first minutes, saying what to look for.

## 9. Accessibility

- Everything works from the keyboard; focus is always visible.
- The tour traps nothing: Esc closes it, and Tab reaches its buttons.
- Text over the planet always sits on a panel, never on the bare picture.
- Contrast of body text on panels is at least 4.5 : 1.
- What appears on screen is also said in the one live region (`.heard`).

### Punch (4 Dec, night)
The owner asked for "more punchy, a stronger personality". On top of the survey HUD:
- **Figures are instruments:** the year at 30 px bold, the strip's numbers at 19 px bold with slanted accent rules
  between them; a crowded strip packs its figures closer instead of dropping one.
- **What is chosen is a solid block:** the open rail item (with a notch), the running speed and the active tab.
- **Panels carry a tag** (`data-tag` on `.head`, shown as "EXO // CHR-10") and a 3 px accent edge along the top.
- **Floating cards** have a 5 px bar and a corner tick, and titles in heavy caps.
- **Links read as commands:** caps, bold, accent, with a chevron.
- **Moments:** the title screen, the mass-extinction alert, the "Show me" ring and the timeline flag all use the
  same parts: chamfered blocks, hazard stripes, solid accent fields with dark text.

### Calm (2026-12-08)

Owner: "the over UX design feels quite overwhelming because it has so much happening ... please reduce that
overstimulation". The rule from now on: **the stage's colour marks only what is chosen or what needs the player
now.** Everything else is quiet ink. Not used any more: panel tags, hatching beside headings, corner ticks, slanted
rules between figures, glows, the spinning orbit, codes on lab tiles, graphs beside each figure, stars behind small
cards. Chosen tabs, speeds and filters get a line and a tint, not a solid block. Panel names are in accent on the
dark. Links are plain words. While a panel is open, the Now card and the goal fade until you point at them. Add
nothing decorative without taking something else away. (Block "Calm" at the end of `src/ui/ui.module.css`.)

Second pass (same day, checked on a late age in Experiment mode): no gauge beside each figure (the number says it, the
card has the graph); the game's name only on the title screen; events on the line of time as faint hairlines that
brighten when pointed at; a tab's badge a small quiet dot; a deeper shade behind the rail and the top row so their
words read over a bright city without boxes.
