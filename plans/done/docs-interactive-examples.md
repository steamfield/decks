# Plan: docs-interactive-examples

Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.claude/plugins/cache/claude-essentials/ce/6.3.2/shared/scripts/plan_graph.py
Status: done, 2026-12-26. Started: 2026-12-26. Timebox: none. Landing branch: deliver/docs-examples.
Gate: `cd site && make lint check test build e2e` (lint to build takes about 20 s; e2e runs 180 tests on one worker, several minutes). Filtered tests: `cd site && bunx vitest run <file>`. Typecheck: `cd site && make check`.
Runner: plain commands. `.rr.yaml` has no site tasks and `.github/workflows` never builds `site/`, so this gate is the only one that covers it. Phases that touch `examples/` also run `rr rd-check`.
Worktree setup: `bun install --frozen-lockfile && (cd packages/decks && bun run build) && cd site && CI=1 make install`. Lanes need no deck builds; the landing checkout also runs `make demo-build`.
Suppressions: biome-ignore, prettier-ignore
Manifests: none extra

## Spec

The docs already play 87 live demos above their code, on 9 of 16 pages. What a reader can do with one is
press Play or step it. They cannot change an option and see the result, cannot see which line of
code a click runs, and cannot scan the templates by picture. This plan adds those three things to
the existing player and look, and fixes the frame defects that get in the way.

Measured on 2026-12-26 at 1440x900, dev server:

- `motion` is 44 screens tall, `data-templates` 35, `motion-templates` 32, `kit` 25.
- The 12 slide transitions are 12 full players in a row whose code differs by one word. `carry`,
  the default, has no demo.
- Code under a demo has 0px padding and 16px type (`.deck-demo pre`), against 12px 16px and 14px
  for every other block: the figure is `not-prose`, which drops the typography styles.
- Under each one-slide demo a caption bar repeats the slide's title, which is the heading above it.
- `themes`, `canvas` and `presenting` have no demo. `ThemeSwitch` exists and is only on the landing.
- "The templates" on both template pages is a table of prose, and the sidebar lists h2s only, so
  the 26 and 14 template names appear in no index a reader can scan by picture.
- A table's first column breaks names mid-word (`carr/y`, `cove/r`, `classi/c`).

In scope:

- Option pickers: adjacent demos of one thing become one player with a choice.
- Step-linked code: the lines a click runs are marked while the deck is on that click.
- Picture galleries on the two template pages, the theme switch on `themes`, posters on the docs home.
- Two small tools: canvas fit and motion curve.
- The frame defects above.

Out of scope:

- Editing MDX in the browser. Click counting, code blocks and theme loading run in Node at build
  time (`packages/node/src/mdx/`), so an in-page editor would need a second compiler that could
  disagree with the real one. Openchart and relay-diagrams can offer it because their examples are
  JSON and Mermaid text.
- A keyboard tool on `presenting`. A deck opened with `?decks-bridge` or `?embedded` turns off `g`,
  `b` and `w` (`packages/runtime/src/navigation/deck-keys.ts:50`, `:64`), and one opened without
  them syncs with the reader's other tabs of that deck. The page links a full deck in a new tab,
  where every key works.
- Site search. All three reference sites have Pagefind; it is a separate change.
- New colours, faces or layout for the docs. The current design stays.
- Changes to `packages/`. Everything here is in `site/`, `examples/guide-demos/` and `docs/guide/`.

Assumptions, which the user can override:

- The guide stays plain Markdown and reads complete on GitHub and in the npm package. New authoring
  is fence attributes and HTML comments only.
- Every option shown is a real slide in an example deck, recorded and drift-tested like the ones
  there now. No code on the page is generated from a control's value, except the one-line
  `spring({ … })` call in the curve tool, which is run as shown.
- Demos keep autoplaying once in view.

Error model:

- Authoring mistakes fail the build and name the page and the attribute: a malformed `option`, a
  legend with one option, a repeated option label, options from two decks in one group, a `lines` list
  whose length is not the demo's step count or which names a line past the block, an unknown
  `<!-- demo: … -->`, a marker used twice on a page.
- At run time a deck that does not answer keeps the player's existing Retry and Open deck. Picking
  an option while it is booting queues the pick; picking after a failure boots at the picked option.
- A deck in its overview ignores every command (`packages/runtime/src/embed/embed.ts:111`), which the
  player would report as a failure 15 s later. A pick made while the frame's hash is on the overview
  reboots the frame at the picked option.
- Canvas fit runs its deck through `DeckStage`, whose controller rejects when the deck never answers.
  The poster stays, and a line says the deck did not load and links to it, as `ThemeSwitch` does.
- The curve tool's inputs are sliders bounded to what `spring()` accepts: `bounce` 0 to 0.95,
  `duration` 0.1 to 2 s. It cannot be given a value that throws.
- A tool that cannot start (its script fails to load) leaves its static content, which states the
  same facts as text.

## Contracts (scaffold commit)

Authoring, in `docs/guide/*.md`:

    ```mdx demo="guide-demos/push-from..push" option="transition: push"
    ```mdx demo="guide-demos/step" lines="|1-3|4-6"
    <!-- demo: template-gallery -->

- `option="<legend>: <label>"`. Consecutive range demos with the same legend, with only blank text
  between them, render as one figure. Each fence stays a complete example in plain Markdown. The
  name `group` is taken: `@steamfield/ui` reads it for joined code frames.
- `lines`: one entry per recorded step of the demo's range, in order, separated by `|`. An entry is
  empty or comma-separated lines and ranges, the notation the framework's code blocks use.
- Markers: one per name per page. The `.md` export and llms files drop them. The page is plain
  Markdown, so a marker cannot name an Astro component. A Sätteri `raw` visitor replaces it with
  hast: `template-gallery` is complete static HTML; `theme-switch`, `canvas-fit` and `motion-curve`
  are `div[data-docs-tool="<name>"][data-props]` holding a poster and a sentence of text.
  `scripts/docs-tools.ts` maps each name to a lazy import and mounts it with `createRoot` in view, as
  `deck-demos.ts` does, so docs pages still ship no Astro islands.
- `pages/docs/[...slug].astro` loads the player script only when the body has `demo="`. It gains the
  same check for markers, in the phase 2 scaffold.

Types (`site/src/data/demo-examples.ts`):

    type ChoicePlayer = {
      kind: "choice";
      legend: string;
      options: { label: string; player: RangePlayer }[];
    };
    type DemoPlayer = ReelPlayer | RangePlayer | ChoicePlayer;

DOM of a choice figure, rendered on the server:

    figure.deck-demo.not-prose[data-deck-demo="choice"]
      fieldset.demo-options.js-only > legend + label > input[type=radio] + text
      div.deck-demo-stage[data-deck-demo-player]      first option's poster
      div[data-demo-option="<label>"][data-demo-href]  (one per option; the first has data-selected)
        p.demo-option-name.no-js-only                 the label
        its code frame
      figcaption                                       link to the option's slide

Without JavaScript every option's code shows, each titled with its label. Under `html.js`, which is
set before paint, CSS shows only the selected one, so nothing moves when the script starts.

Layout:

    site/src/
      data/guide-demos.ts           parses fence attributes; finds demos in the guide (exists)
      data/demo-examples.ts         turns a demo reference into player data (exists)
      lib/markdown.ts               registers the docs Markdown plugins (exists; the figure moves out)
      lib/demo-figure.ts            NEW builds demo figures: range, reel, choice
      lib/demo-lines.ts             NEW parses `lines` and marks code lines; pure
      lib/demo-markers.ts           NEW replaces `<!-- demo: … -->` with rendered blocks
      scripts/deck-demos.ts         mounts and retires live players (exists)
      scripts/demo-options.ts       NEW wires a choice figure's radios to its player and code
      components/landing/DeckPlayer.tsx   plays a deck; gains a changing `range` (exists)
      scripts/docs-tools.ts         NEW mounts the tool a marker names; no tool logic
      components/docs/              NEW one component per tool

## Phases

### Phase 1: Pick a transition in one player (MVP)

Scaffold: 8c4d9e361dbb33ad1dbd47e3ea52ae5120397c6b
Demo: `cd site && make dev`, open `/docs/motion/#slide-transitions`, pick `push`, `cube`, `iris`.
Test cases:

- `option="transition: push"` parses to its legend and label; no colon, an empty legend or an empty label throws naming the value.
- `option` without `demo`, or on a reel, throws naming the page.
- Two adjacent demos with one legend render one figure with one stage, two radios in source order and two code frames; the first is checked.
- Prose or a demo with another legend between them ends the group.
- A legend with one option throws, a repeated label throws, and options from two decks throw.
- A range demo with no `option` renders as it does today.
- Without JavaScript every option's code is visible and titled.
- Picking an option moves the live deck to the first step of that option's slides without rebooting the frame, plays to its last step, and shows its code and slide link.
- Picking while the deck boots lands on the picked option once it is ready.
- Picking a second option mid-play ends on the second one's last step.
- After a failed boot, picking boots at the picked option.
- With reduced motion, picking shows the option's last step and does not play.
- Picking while the deck shows its overview reboots it at the picked option.
- A choice player that was retired off screen comes back on the option the reader picked.
- Step back and step forward stay inside the picked option's slides.
- The page's scroll height is the same before and after a pick when the options' code has equal line counts.
- Arrow keys move between radios without stepping the deck.
- Demo code has the same padding and type size as other code blocks.
- A range demo whose slides have no story card has no caption bar; the live region that announces steps remains.
- Names in a table's first column do not break inside a word at 1440px and 360px; the table scrolls in its region and the page does not.
- axe passes with a choice player live, light and dark.

Inline work, before the lanes land: `docs/guide/motion.md` gets `option` on the 12 transition
fences and a 13th pair for `carry`; `examples/guide-demos/slides/` gets `carry-from` and `carry`;
`node scripts/demo.mjs --only guide-demos` records them. Styles (`deck-demos.css`, `global.css`)
are also inline. The scaffold updates `site/tests/build.test.ts:205-223` and the no-JavaScript test
in `site/e2e/guide-demos.spec.ts`: both expect one figure per fence, and a choice figure now holds
several.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | site/src/data/guide-demos.ts, site/src/data/demo-examples.ts, site/src/lib/markdown.ts, site/src/lib/demo-figure.ts, site/src/lib/demo-figure-regressions.test.ts | contracts, site/node_modules/@steamfield/ui/dist/markdown/code-blocks.js | site/src/lib/demo-figure.test.ts, site/src/lib/markdown.test.ts | opus | merged | deliver/docs-examples-1a | figure and markdown tests pass |
| b | M | site/src/components/landing/DeckPlayer.tsx, site/src/scripts/deck-demos.ts, site/src/scripts/demo-options.ts, site/src/scripts/demo-options-regressions.test.ts | contracts, site/src/lib/player/protocol.ts | site/src/scripts/demo-options.test.ts, site/src/scripts/deck-demos.test.ts, site/src/components/landing/DeckPlayer.test.tsx | opus | merged | deliver/docs-examples-1b | option and player tests pass |

#### Lane a brief

- Goal: render adjacent demo fences that share an option legend as one choice figure.
- Interface: `parseOption(meta: string | undefined): { legend: string; label: string } | null` beside `parseDemo`; `ChoicePlayer` as above; `demo-figure.ts` exports the `deckDemos` and `demoMeta` plugins that `markdown.ts` registers in their current order.
- Behavior: move the figure code out of `markdown.ts` unchanged first, then add the choice figure. Find neighbours with `context.parent(node)` and `context.indexOf(node)`, as `codeGroups` in `@steamfield/ui` does. The first figure of a run is replaced by the choice figure and the others are removed. Each code frame keeps its own copy button and id.
- Entry points: `demoMeta.pre` (carries the info string), `deckDemos.visit`, `demoPlayer` overloads, `guideFences` (feeds `scripts/demo.mjs`, the drift test and the build test). `guideDemos()` keeps returning one entry per fence, so posters and the drift test need no change. The build test counts figures and is updated in the scaffold.
- Invalid inputs: `option=""`, `option="push"`, `option=": push"`, `option="transition:"`, a single-option legend, a repeated label, `option` on `demo="<deck>"`, options from different decks. Each throws with the attribute's text and, where known, the page.
- Mutations: grouping by legend anywhere on the page rather than by adjacency; dropping the last fence's code; the first option's poster used for every option; an error that omits the value.
- Decisions already made: attribute names; server HTML complete without JavaScript.
- Out of scope: `lines`, markers, any change to transcripts.
- Done when: `bunx vitest run src/lib/demo-figure.test.ts src/lib/markdown.test.ts` and `make check` pass.

#### Lane b brief

- Goal: drive one live player through a choice figure's options.
- Interface: `DeckPlayer`'s `range` may change after mount, together with the example that carries its start step and poster. `demo-options.ts` exports `wireDemoOptions(figure: HTMLElement, pick: (index: number) => void): () => void`; `mountDeckDemos` calls it for `data-deck-demo="choice"`.
- Behavior: on a range change with the deck ready, send `show` to the range's first slide at step 0, then play. `show` places it with no transition; `go` would play the deck's own transition between options. With reduced motion, `show` the range's last step and stop. The iframe is not remounted when only the range changes. The mount script re-renders the same root with the new option and remembers it for a remount.
- Entry points: the boot effect (`[examples, initial]` deps, so a new examples array reboots today), `flush` (sends `go`), `play` and its replay branch, the opening hold, `retry`, the message handler's `within(range, …)` guard, the timeout paths, `unmount` and `mount` in `deck-demos.ts`. The landing gallery, `MotionShowcase` and blog demos use the same player and keep their behaviour.
- Invalid inputs: a pick of the current option does nothing; a pick after the root unmounted updates the poster and code only.
- Mutations: rebooting the frame on every pick; replaying the previous option's range; a settled message for the old option overwriting the new position; losing the picked option after a remount.
- Decisions already made: radios, not tabs, because one player shows one value of an option.
- Out of scope: keeping the pick in the URL or in storage, step-linked code.
- Done when: `bunx vitest run src/scripts src/components/landing/DeckPlayer.test.tsx` and `make check` pass.

### Phase 2: Find it by picture

Demo: `/docs/motion-templates/`, `/docs/data-templates/`, `/docs/themes/`, `/docs/`.
Depends on: phase 1

A grid of posters above each template table, each linking to its section, built from the page's own
demos so it cannot fall out of step. `themes` gets the landing's `ThemeSwitch`. Docs home cards for
pages that have a demo show its poster. The home cards, the marker stripping in `lib/docs.ts`, the
plugin registration in `markdown.ts`, the `[...slug].astro` check and the markers in `docs/guide/`
are inline or scaffold work.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | site/src/lib/demo-markers.ts, site/src/styles/template-gallery.css | contracts, site/src/data/guide-demos.ts | site/src/lib/demo-markers.test.ts | sonnet | merged | inline | marker and gallery tests pass |
| b | M | site/src/scripts/docs-tools.ts, site/src/components/docs/ThemeTool.tsx, site/src/styles/theme-switch.css | site/src/components/landing/ThemeSwitch.tsx, site/src/scripts/deck-demos.ts | site/src/scripts/docs-tools.test.ts | opus | merged | inline | theme switch mounts in a docs page and its tests pass |

### Phase 3: Pick options across the guide, and see which line a click runs

Demo: `/docs/slides/#built-in-layouts`: five layouts in one player. `/docs/motion/#step`: step the player and the running lines are marked.
Depends on: phase 1

Option groups for layouts (5 players become 1), `Mark` kinds, `enter` presets, `device` on
`device-mockup`, and `build` on `line-trend`. The variants are new slides in a new unlisted deck,
`examples/guide-options`: slide names take two digits and `guide-demos` had four numbers left.
The `build` group sits under the `build` heading and leaves the `line-trend` demo alone; its slides
use `at={1}`, so `together` still has two steps. They stay out of `examples/data-templates` because
the landing lists every slide of that deck. The scaffold changes `site/src/content-drift.test.ts:133`
to check the demos without an `option`.

`lines` goes only on demos where different lines run on different clicks: `Step`, `Steps`, `Draw`,
`Highlight`, counted clicks, the layouts and the story examples. A template is one component that
holds all its clicks, so it gets none. The running lines get a tint and the others stay as they are.

Inline: the `option` and `lines` attributes in `docs/guide/`, and
`node scripts/demo.mjs --only guide-demos` after lane b lands.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | site/src/lib/demo-lines.ts, site/src/lib/demo-figure.ts, site/src/scripts/deck-demos.ts, site/src/components/landing/DeckPlayer.tsx | contracts | site/src/lib/demo-lines.test.ts, site/src/scripts/deck-demos.test.ts | opus | merged | inline | step-linked code tests pass |
| b | M | examples/guide-demos/slides/, examples/guide-demos/data-sources.md | examples/guide-demos/slides/47-mark.mdx | site/src/content-drift.test.ts | sonnet | merged | inline | `decks check` and `decks lint` pass on the deck |

### Phase 4: Try the canvas and the curves

Demo: `/docs/canvas/`, `/docs/motion/#motion-tokens`.
Depends on: phase 2

- Canvas fit: a real deck in a frame the reader resizes with presets (16:9, 4:3, 21:9, phone) and a
  width slider. It prints the scale and canvas size read from the deck's own `--deck-scale`,
  `--deck-w` and `--deck-h`.
- Motion curve: pick an ease token, or set `bounce` and `duration`, and see the curve drawn and a
  plate moving on it, with the line to copy. Curves come from `packages/motion/src/tokens.ts` and
  `spring.ts`, not from retyped numbers.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | site/src/components/docs/CanvasFit.tsx, site/src/styles/canvas-fit.css | contracts, site/src/components/landing/DeckStage.tsx | site/src/components/docs/CanvasFit.test.tsx | sonnet | merged | inline | canvas tests pass |
| b | M | site/src/components/docs/CurveTool.tsx, site/src/styles/curve-tool.css | packages/motion/src/spring.ts, packages/motion/src/tokens.ts | site/src/components/docs/CurveTool.test.tsx | opus | merged | inline | curve tests pass |

## Log

- Plan critique (opus, 2026-12-26), eight findings, each checked against the code. Seven applied:
  marker mounting, the keyboard tool (cut), the build and no-JS tests, tool failure states, the
  overview case, lane bounds, galleries before step-linked code. One applied in part: the `build`
  picker does break the drift test, but it does not span two decks, so it stays with the test changed.

- Phases 2 to 4 were done inline by the orchestrator, not in lanes: the files overlapped too much.
- `option` and `lines` landed together in phase 3; layouts use both.

- Final review (opus, 2026-12-26): no user-facing bug, eight findings. Seven fixed: tests for the
  drawn curve, the step count and the docs home posters; one marker rule for the page and the plugin;
  `lines` rejected without a slide range; the curve tool's sentence; the canvas tool's failure path.

## Follow-ups

- Split `scripts/deck-demos.ts`: move the poster rewrite and the line marking into their own files.

- Pagefind search in the header's empty `search` slot, as the three reference sites have.
