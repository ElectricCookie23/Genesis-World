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

All tokens are defined once on `.root` in `src/ui/ui.module.css`. Use the variable, not the raw value.

### Colour

| Token | Value | Use |
|---|---|---|
| `--ink` | `#ece7db` | Body text |
| `--ink-strong` | `#fff4e0` | Titles, headlines on cards |
| `--ink-soft` | `rgba(236,231,219,0.68)` | Secondary text, labels |
| `--accent` | `#e9c98d` | The one highlight colour: active buttons, links, the tour spotlight |
| `--accent-soft` | `rgba(233,201,141,0.16)` | Accent backgrounds |
| `--learn` | `#9fd8c8` | Educational content: the science, Earth examples, the "Now" card |
| `--learn-soft` | `rgba(159,216,200,0.12)` | Backgrounds of learning blocks |
| `--good` | `#8fe3a0` | A change that is good for life |
| `--bad` | `#ff8f7a` | A change that is bad for life, climate warnings |
| `--glass` | gradient, see `.panel` | Panel background |
| `--line` | `rgba(255,255,255,0.09)` | Panel borders and rules |

Colour never carries meaning alone: a change also has an arrow and a sign, and a warning also has a word.

### Type

| Role | Font | Size |
|---|---|---|
| Display (welcome, tour titles, card headlines) | Cormorant Garamond 500 | 18–40 px |
| Body | the system sans | 13 px / 1.5 |
| Small labels and kickers | system sans, uppercase, letter-spaced 0.14–0.2em | 9.5–11 px |
| Numbers (year, figures, tables) | JetBrains Mono, tabular figures | 12–19 px |

### Space, shape and motion

- Spacing steps: 4, 8, 12, 16, 24 px (`--s1` to `--s5`). Screen gutter 16 px.
- Corners: 14 px for panels, 8 px for buttons, 999 px for chips.
- Motion: things enter with a 0.4–0.6 s ease-out rise or fade and leave faster. Nothing flashes. Every animation is
  turned off under `prefers-reduced-motion`.

## 6. Layout zones

```
┌──────────────┬────────────────────────────────┬──────────────┐
│ title, year, │                                │ figures      │
│ stage, mode  │                                │ (click for   │
│ NOW card     │          the planet            │  graphs)     │
│ experiment   │                                │ event feed   │
│ card         │                                │              │
├──────────────┴────────────────────────────────┴──────────────┤
│ TIME (pace)        PLAY (experiments, ages, go to)   READ    │
└───────────────────────────────────────────────────────────────┘
```

- Top left: where and when we are, and what is happening now.
- Top right: the world's figures, then great events as cards below them.
- Bottom: the three groups of controls. Time on the left, things to do in the middle, things to read on the right.
- Side panels open from the right edge and push the feed to the left. The centre stays clear for the planet.

## 7. Components

| Component | Class | Rules |
|---|---|---|
| Panel | `.panel` | Glass, 14 px corners, a fine light top edge. Always closable with ✕ and Esc. |
| Side panel | `.side` | Head with an `h2` and ✕, then a scrolling body. One open at a time. |
| Bar group | `.dock` | A small uppercase label above it. Buttons 38 px high at least. |
| Feed card | `.feedCard` | Kicker (kind · year), serif headline, up to three lines, then "why it happened" and "go there". |
| Experiment card | `.trial` | Kicker, name, prediction, table of figures, graph, the science, what followed. |
| Learning block | `.learn` | `--learn` left rule and a small kicker: THE SCIENCE, ON EARTH, WATCH FOR, TRY. |
| Now card | `.now` | Under the title box. One line of what is happening, unfolds to "watch for" and "try". |
| Tour step | `.tourCard` with `.tourRing` | A spotlight ring round one real control, a card beside it with step count, title, two sentences, Back, Next and Skip. |
| Chip / tab | `.chronicleFilter button` | For choices among a few. |
| Aiming label | `.toolCursor` (`ui/toolcursor.tsx`) | While an experiment waits for a place: follows the pointer over the planet only, says what will be placed (and its price in Game mode) and "Esc to cancel"; the cursor is a crosshair. |
| Pushed great event | `.feedLeft .feedCard` | When a side panel pushes the great events over the planet they sit under the top row and show only the kicker, title and one line. |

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
