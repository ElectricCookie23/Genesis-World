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

- Plain English, short sentences, active voice. Name things by what they are ("mean temperature", not "T̄").
- Say why, not only what. "The air holds more heat, so ice melts" rather than "ice −4%".
- Be honest about uncertainty and about time scales. Use years, not ticks.
- No religion, and no "god". The visitor is an experimenter, not a creator.
- No people are shown, and none are described as looking like people.
- Numbers carry units. Changes carry a sign and an arrow: `▲ +2.1 °C`.

## 5. Design tokens

All tokens are defined once at the top of `src/ui/ui.module.css`. Use the variable, not the raw value.

**The interface is the mission's own equipment: a field logbook and its instruments.** It is read like a printed survey
sheet, not like a software dashboard.

**Its colours follow the world.** App sets `data-epoch` on the page from where the world has got to (`epochOf` in
`layout.ts`), and each stage has five colours taken from what that time is made of. They ease from one stage to the next
over four seconds, as the world itself changes.

| Epoch | When | Ground, accent, learning colour |
|---|---|---|
| `rock` | a bare world | basalt; lava; sulphur |
| `mats` | microbes | dark green-grey; the blue-green of the first makers of oxygen; the red of the iron it rusted |
| `bloom` | algae, oxygen rising | sea-dark; chlorophyll; open sea |
| `wild` | animals | moss-dark; pollen; leaf |
| `camps` | the first settlements | hearth-brown; firelight; red ochre |
| `kilns` | kilns, walls, sails | fired-clay dark; bronze; lapis |
| `press` | the printing press | ink-dark; paper; the printer's red |
| `engines` | engines and signals | soot; sodium lamps; steel |
| `orbit` | orbit and beyond | night; spacecraft orange; the blue of a planet seen from above |

| Token | Use |
|---|---|
| `--surface`, `--well`, `--raised`, `--line` | Panels and the frame; behind a drawing; hovered or chosen things; rules and borders |
| `--ink-strong`, `--ink`, `--ink-soft` | Titles; text; labels and secondary text |
| `--accent`, `--accent-soft`, `--on-accent` | The stage's one highlight colour, a wash of it, and text set on it |
| `--learn`, `--learn-soft` | What is learnt (the science, the "Now" card) and the Insight it earns |
| `--good`, `--bad` | Good or bad for life. The same on every world |

Colour never carries meaning alone: a change also has an arrow and a sign, and a warning also has a word.

- **Type: two faces, each with a job.** IBM Plex Sans Condensed (`--face`) is the instrument face: labels, figures,
  controls, the strip and the rail. Source Serif 4 (`--read`) is the book face: headings, the chronicle, cards, the brief
  of a chapter, the narration and anything read as prose. Figures are tabular. Species names are in italics. Sentence
  case, no spaced capitals, no monospace.
- **Shape:** 2 px corners, hairline rules. A box that names what it holds has its label set into its top rule, as on a
  specimen label (`.learn`, `.campGoal`). No blur, no shadows, no glows, no gradients on the interface, no coloured
  stripe down one side of a box.
- **No emoji and no glyph icons in the interface.** Marks are drawn (`icons.tsx`, the stars in `campaign.tsx`) or are
  words. A glyph that has to stay (an event's mark in the chronicle) is forced to text with U+FE0E.
- **Lists of choices are ruled rows**, not grids of boxes with an icon on top (the mode chooser, the chapters).
- **Motion:** things enter in a quarter to half a second. Nothing flashes or bounces. All of it stops under
  `prefers-reduced-motion`.

What this look avoids, and why: the tells of a template interface (one hue tinted through everything, purple or cyan
accents on near-black, frosted glass, glows, uppercase spaced labels, monospace for a "technical" feel, emoji as icons,
grids of identical cards, every box rounded and shadowed). See the notes of 2026-12-04 in `docs/DECISIONS_FIX.md`.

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
