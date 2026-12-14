# Plan: feature parity, items 2 to 4

Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.claude/plugins/cache/claude-essentials/ce/6.3.2/shared/scripts/plan_graph.py
Started: 2026-12-14. Done: 2026-12-14, merged to main. Timebox: none. Landing branch: deliver/feature-parity.
Gate: `rr rd-check` (about 600s). Filtered tests: `rr rd-test <path>`; browser: `rr rd-e2e -- <spec>`. Typecheck: `bun run typecheck`. Lint: `bun run lint`.
Runner: `rr` (every Vitest, Playwright and gate run).
Worktree setup: `bun install --frozen-lockfile`.
Manifests: decks.json

Lanes are Claude `builder` agents (the user chose them over Codex). The repo's contract
convention applies: lanes write their own tests from the test-case list in their brief, so a
lane's Owns includes its test files. Rules for every lane: AGENTS.md (Testing, React,
Proportion) and `.claude/rules/testing.md`.

## Spec

The product spec is `plans/feature-parity.md`, items 2, 3 and 4. This run lands built-in
math and Mermaid diagrams with click steps (phase 1), a `Video` component (phase 2), and the
presenter's countdown, blank screen and laser pointer (phase 3).

In scope (user decisions, 2026-12-14):
- New dependencies approved: `mermaid` (motion), `katex`, `remark-math`, `rehype-katex` (node),
  all also in `packages/decks`.
- Final contract changes approved: `SyncState` gains `screen`, a lossy `signal` message is
  added to sync, and the presenter timer survives a reload (sessionStorage).
- Should-haves included: presenter video control and progress, remote countdown and blank
  button, per-slide pace indicator, diagram step highlight.

Out of scope: drawing on slides, rehearse timings, auto-advance, remote embeds (YouTube),
`<Audio>`, Typst, steps for Mermaid types other than flowchart and sequence, laser from the
remote, PPTX, review comments, skip slides, handouts (other items of the product spec).

Assumptions (defaults the user can override):
- Math is on with `math: true` in `deck.config.ts`; inline math is `$$...$$` inside a line.
  `\(...\)` from the product spec is dropped: remark-math does not parse it.
- A math or Mermaid syntax error renders in place. `decks check` reports math parse errors
  (it already parses slides with `slideRemarkPlugins`, and KaTeX parses in Node); it does not
  report Mermaid syntax errors, since Mermaid needs a browser. Fence option and `%% step` errors
  are compile errors (they come from the compiler and the click counter).
- A paragraph whose only content is `$$...$$` is display math, the way authors and agents
  write a one-line equation.
- Mermaid `style`, `classDef` and `linkStyle` lines take effect from click 0 wherever they sit
  (the diagram is laid out once). Documented, not an error.
- Mermaid is imported only into slides with a mermaid fence (`DecksMermaid`), so decks without
  diagrams, and their `--html` export, never bundle it.
- `duration` (deck config) and `time` (slide frontmatter) are minutes, as numbers.
- Blank-screen keys `b` `.` `w` `,`; laser `l`; video play/pause `k`.
- With two audience windows open, both play a video's sound (accepted limit, documented).
- The `--html` export warns when inlined videos exceed 50 MB.

Error model:
- Author input found at compile or scan time throws `DeckError` with the slide file and fence
  position; it surfaces in `decks build`, `decks dev`'s overlay and `decks check` (scan).
- Config values of the wrong type are config validation errors naming the key.
- A diagram or equation that fails to parse renders the library's message in place of the
  figure; the slide's other content still renders. Nothing is caught and turned into a blank.
- Runtime props of the wrong shape throw `Error("<Component> <prop> must <rule>, got <value>")`
  and the slide's error boundary shows it.

## Contracts (scaffold commit)

    packages/core/src/mermaid-steps.ts       splitMermaidSteps: a fence's kind and step blocks; pure (implemented, tested)
    packages/node/src/mdx/math.ts            slideRemarkPlugins / slideRehypePlugins / mathStylesheet for a deck config
                                             (non-math path implemented; math path is lane 1/a)
    packages/node/src/mdx/mermaid-fence.ts   parseMermaidFence (at= option + split, DeckError) and the
                                             mermaidFences remark plugin: the fence becomes <DecksMermaid>
                                             and the slide imports it from @steamfield/decks/motion (implemented)
    packages/node/src/dev/config.ts          `math?: boolean` key
    packages/node/src/dev/plugins.ts         compiler: slideRemarkPlugins, mermaidFences, slideRehypePlugins
    packages/node/src/dev/entry.ts           imports mathStylesheet() when defined
    packages/motion/src/mermaid/mermaid.tsx  Mermaid component (stub; lane 1/b)
    examples/parity/                         fixture deck for phases 1 to 3 (math: true); registered in decks.json
    e2e/fixtures/parity.fixture.ts           serves examples/parity; slideNo(name)

Every call site that passed `config.mdx?.remarkPlugins` (slides scan, notes module, remote
payload, check, lint, hook, the HMR re-count) now passes `slideRemarkPlugins(config)`.

## Phases

### Phase 1: math and Mermaid diagrams (MVP)

Demo: `bun run decks dev parity`, then slides 2 to 6: an equation, a flowchart that builds in
three clicks, a sequence diagram, two diagrams on one slide, a broken diagram's message.
Scaffold: 0d926a0
Tag: deliver-feature-parity-phase-1

Test cases:
- Lane 1/a, math (node tests unless marked):
  - With `math: true`, `$$e^{i\pi}+1=0$$` with the `$$` on their own lines compiles to KaTeX
    display markup (a `math` element with `display="block"` whose `annotation` is the TeX
    source) in dev and build.
  - A paragraph containing only `$$E=mc^2$$` on one line is display math too.
  - `$$x^2$$` inside a paragraph compiles to inline KaTeX markup.
  - "$4.2M to $6M" with `math: true` keeps both dollar signs as text and produces no math.
  - Without `math`, `$$x^2$$` stays literal text.
  - `$$\frac{a}{b}$$` compiles, and the click count and notes extraction of that slide do not
    throw (MDX does not read the braces as expressions).
  - An invalid expression (`$$\frac{a$$`) compiles; KaTeX's error text with the source is in
    the output.
  - `math: "yes"` is a config error naming `math`.
  - `decks check` on a deck with `math: true` and a slide containing `$$\frac{a$$` prints one
    line naming the deck alias, the slide file and line, and KaTeX's message, and exits 1; a
    valid equation adds nothing.
  - A deck remark plugin still runs, after math.
  - Browser (`e2e/math.spec.ts`, slide `02-math`): display and inline math are visible, and
    KaTeX's stylesheet applies (`.katex` computed `font-family` starts with `KaTeX_`).
  - `decks export --html` of a math deck contains KaTeX's styles and fonts inline, with no
    reference to a separate KaTeX file.
- Lane 1/a, mermaid compile and counting (node tests):
  - A mermaid fence with no markers adds 0 clicks; with two markers it adds 2; with
    `at=3` and two markers the slide total is 4; the larger of a fence and another step
    component on the same slide wins.
  - A fence compiles to the imported `Mermaid` component with `source` equal to the fence text
    and `at` a number (render the slide module, read the element's props); a slide without a
    fence does not import it; two fences on one slide import it once.
  - `at=0`, `at=x`, `title="a"` and a repeated `at` are compile errors naming the option, the
    slide file and the fence line.
  - Markers in a `classDiagram` are an error naming the kind; an empty step is an error.
  - A mermaid fence is not highlighted by Shiki (no `pre` for it in the output).
- Lane 1/b, the component (`e2e/diagrams.spec.ts`, Playwright, against slides 03 to 06):
  - A flowchart renders as an SVG with an accessible name, visible in the play view.
  - At click 0 only block 0's node labels are visible; each ArrowRight adds the next block's
    nodes and edges; ArrowLeft hides them again.
  - Nodes already shown keep their position: a block-0 node's bounding box is identical at
    click 0 and the last click.
  - The newest step's nodes are fully opaque and earlier steps' nodes are stepped back (lower
    computed opacity, 0.6 or above per AGENTS.md); at click 0 nothing is stepped back.
  - A sequence diagram reveals its messages block by block.
  - The presenter's current slide shows the subset for the deck's click, the Next box the
    subset for the next click, and an overview tile the whole diagram.
  - The print view (`#/print`) shows one page per click with the right subset.
  - After `settled()` resolves the SVG is present (no extra wait).
  - Two diagrams on one slide, and the same slide in presenter Current and Next at once,
    render without id collisions (each SVG's nodes visible and labelled correctly).
  - With motion `instant` (presenter, reduced motion) a click shows its end state without a
    transition.
  - A fence with a syntax error shows Mermaid's message in place; the slide's heading still
    renders, `settled()` resolves, and no Mermaid error element is left in `document.body`.
  - A node that first appears in a later block only as an edge target is hidden until that
    block; a block-0 node used in a block-2 edge stays visible throughout while the edge waits
    for block 2.
  - With the theme font not yet loaded when the slide opens (fresh page straight to the slide),
    every node label fits inside its box.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/mdx/math.ts, packages/node/src/mdx/math.test.ts, packages/node/src/mdx/math-check.ts, packages/node/src/mdx/math-check.test.ts, packages/node/src/cli/commands/check.ts, packages/node/src/mdx/clicks.ts, packages/node/src/mdx/clicks-mermaid.test.ts, packages/node/src/mdx/mermaid-fence.test.ts, packages/node/src/cli/commands/export-html-math.test.ts, examples/parity/slides/02-math.mdx, e2e/math.spec.ts | contracts, packages/node/src/dev/plugins-mdx.test.ts, packages/node/src/mdx/clicks-data-template.test.ts | | sonnet | merged | deliver/feature-parity-1a | its tests pass under rr; typecheck; check-lane |
| b | M | packages/motion/src/mermaid/, examples/parity/slides/03-flowchart.mdx, examples/parity/slides/04-sequence.mdx, examples/parity/slides/05-two-diagrams.mdx, examples/parity/slides/06-diagram-error.mdx, e2e/diagrams.spec.ts | contracts, packages/motion/src/code-block.tsx, e2e/data-templates-a.spec.ts | | opus | merged | deliver/feature-parity-1b | its spec passes with --repeat-each=5 and once under 6x CPU throttle; typecheck; check-lane |

#### Lane a brief

- Goal: built-in math behind `math: true`, and Mermaid fences counted for clicks, with tests for
  both and for the scaffold's fence transform.
- Interface: implement the math path of `slideRemarkPlugins`, `slideRehypePlugins` and
  `mathStylesheet` in `packages/node/src/mdx/math.ts` (signatures fixed by the scaffold). In
  `packages/node/src/mdx/clicks.ts`, count mermaid fences with `parseMermaidFence` from
  `./mermaid-fence` (already implemented): inside `walk`, a `code` node with `lang ===
  "mermaid"` adds `at + steps.length - 2` when `steps.length > 1`, and is never passed to
  `parseCodeOptions` (its info string is not a code-block option string).
- Behavior:
  - With `math: true`, `slideRemarkPlugins` returns `[[remarkMath, { singleDollarTextMath:
    false }], ...deck remark plugins]`; `slideRehypePlugins` returns `[[rehypeKatex, { output:
    "htmlAndMathml" }], ...deck rehype plugins]`. With `math` absent or false, both return
    only the deck's plugins (current behaviour).
  - `mathStylesheet` returns a specifier for `katex/dist/katex.min.css` resolved from this
    package (for example through `createRequire(import.meta.url).resolve(...)`), in a form Vite
    resolves from the virtual entry in dev, in build, and from the published package under
    `node_modules/@steamfield/decks` (the deck itself does not depend on KaTeX). Check
    `bun run test:tarball` covers the published case only if it is cheap to reason about;
    otherwise report what you verified.
  - KaTeX's fonts must end up inside `decks export --html` output (the single-file export
    inlines build assets; verify, do not assume).
  - Notes: with math on, `$$x$$` in `<Notes>` renders as its TeX source text (the notes pipeline
    has no KaTeX); it must not throw.
  - Display math from one line: a small remark step inside `slideRemarkPlugins`' math entry
    (after remark-math) turns a paragraph whose only child is an `inlineMath` node into a
    `math` (display) node. Single `$` is off, so every `inlineMath` came from `$$`.
  - `decks check`: a new pure module `math-check.ts` exports
    `findMathErrors(source, file, remarkPlugins): { line: number; message: string }[]`, which
    parses the slide with the given plugins and runs `katex.renderToString(value, { throwOnError:
    true, displayMode })` on each math node. `check.ts` calls it for each visible slide of a deck
    with `math: true` and prints `<alias>: math: <file>:<line> <message>`, counting toward the
    exit code like the other problems. Add the row to the `decks check` table is the
    orchestrator's job (docs).
- Entry points: the compiler (`plugins.ts` `compiler()`), the scan and HMR re-count
  (`readSlide`), notes (`virtual-modules.ts`, `remote-payload.ts`), `check`, `lint`, `hook`; all
  already call `slideRemarkPlugins`, so they pick math up from your implementation. Do not edit
  them; if one needs a change, report it.
- Invalid inputs: `math: "yes"` and `math: 1` are config errors naming `math` (the scaffold's
  zod schema should already do this; test it). Invalid TeX renders KaTeX's error (rehype-katex
  does not throw by default; confirm). Mermaid fence option errors come from
  `parseMermaidFence`; test that they surface as compile errors with file and line.
- Mutations: `singleDollarTextMath` left at its default (prices become math); KaTeX inserted
  after the deck's rehype plugins instead of before; a mermaid fence counted from `at` without
  subtracting the base block (off by one); mermaid fences fed to `parseCodeOptions` (throws on
  `at=3` with no steps, or treats lines wrongly).
- Decisions already made: no `\(...\)`; no duplicate-plugin detection when a deck also lists
  remark-math itself; errors in TeX are in place, not compile errors.
- Out of scope: the `Mermaid` component, guide docs, any change to `parseCodeOptions`.
- Done when: `rr rd-test packages/node/src/mdx packages/node/src/cli/commands/export-html-math.test.ts`
  and `rr rd-e2e -- e2e/math.spec.ts --repeat-each=5` pass, `bun run typecheck` and
  `bun run lint` are clean, and check-lane passes.

#### Lane b brief

- Goal: the `Mermaid` component in `packages/motion/src/mermaid/`: lay out a fence's whole
  diagram once, reveal its `%% step` blocks on clicks, highlight the newest step, theme it from
  CSS variables, and behave in every render context and export.
- Interface: `Mermaid({ source, at = 1 }: MermaidProps)` from the scaffold stub (keep the
  export name and props). Use `splitMermaidSteps` from `@react-decks/core` for kind and blocks;
  `useSlide()` for `clicks`, `renderContext`, `isActive`; `registerSettleProbe` from
  `@react-decks/runtime` to hold `settled()` while rendering. Lazy-load the library with
  `import("mermaid")` (12.4.1) so slides without diagrams never load it. Split the code into
  files under `packages/motion/src/mermaid/` by responsibility, for example: rendering a source
  to SVG (a queue, since `mermaid.initialize` is global and renders must not overlap), mapping
  the rendered SVG's nodes, edges and labels to step blocks (flowchart: node ids and edges
  declared in each block; sequence: messages, notes and activations in source order), reading
  the theme from CSS variables, and the component.
- Behavior:
  - Before each render, `await document.fonts.load()` for the diagram's font (the resolved
    `--deck-diagram-font`), since Mermaid measures labels once and the layout is never redone.
  - Configure Mermaid with `startOnLoad: false`, `securityLevel: "strict"` and
    `suppressErrorRendering: true` (check the option exists in 12.4.1's types), and remove any
    temporary element a failed render leaves in `document.body`.
  - A failed `import("mermaid")` (chunk load error) shows "Diagram failed to load: <message>"
    in place and releases the settle probe.
  - Step membership: a node belongs to the first block whose lines mention it (a declaration or
    either end of an edge); an edge belongs to the block of its line; a subgraph's frame belongs
    to the block where `subgraph` opens. In sequence diagrams, a message, note or activation
    belongs to its line's block, a participant to the first block that mentions it, and a
    `loop`/`alt`/`opt` frame to the block where it opens. `style`, `classDef` and `linkStyle`
    apply from click 0.
  - Render the full diagram (all blocks joined, markers removed) once per source; keep the SVG
    between clicks. Parts of blocks not reached are hidden (`visibility`/opacity), never
    removed, so nothing moves.
  - Block `k` (k >= 1) shows from click `at + k - 1`. The newest shown block (when it is not
    block 0) is current; parts of earlier blocks step back to an opacity from a token (a new
    `--deck-diagram-step-back` defaulting to 0.6 or above). At click 0, or before the first
    step, nothing is stepped back.
  - Reveal and step-back changes transition with the motion tokens (`--deck-dur-base`,
    `--deck-ease-enter`) in the `slide` context when active and motion is live; in every other
    context, or with `data-deck-motion="instant"`, they apply with no transition.
  - Theme: define `--deck-diagram-*` defaults (node fill, node stroke, text, line, font) in a
    co-located CSS file inside `@layer react-decks`, derived from `currentColor` with
    `color-mix` and from `--deck-code-*` where that fits, so a diagram reads on any slide
    background. `getComputedStyle(...).getPropertyValue("--x")` returns the unresolved token
    text, and Mermaid's colour parser accepts only hex, rgb, hsl and named colours, so resolve
    each variable through a probe element's computed `color` and convert the result to an
    `rgb()`/`rgba()` string (Chromium serializes `color-mix` as `color(srgb ...)`, which Mermaid
    rejects) before passing it to the `base` theme's `themeVariables`. No hex literals in
    source.
  - Ids: each instance renders with an id from `useId()` (sanitized for Mermaid and CSS), so
    two diagrams on a slide and the same slide in several contexts never collide.
  - The SVG scales to fit the space the component occupies (width 100%, height auto, capped to
    the canvas), centred.
  - Accessible name: the figure has `role="img"` and an `aria-label` from Mermaid's
    `accTitle` when present, else "Diagram".
  - `settled()` is held from mount until the SVG is in the DOM (or the error is shown).
  - Errors: a parse or render failure shows Mermaid's message in place (a figure with the
    message text), never a blank and never an uncaught error. Log it with `console.error` once.
  - `source` changes (HMR) re-render; unmount cancels a pending render's DOM write.
- Entry points: mount, `source` or `at` change, click change, render context change
  (`slide`, `presenter`, `preview`, `overview`, `print`), motion mode change, unmount during a
  pending render, two instances rendering at once.
- Invalid inputs: `at` not a whole number from 1 throws `Error("Mermaid at must be a whole number from 1, got <value>")`;
  a `source` that `splitMermaidSteps` rejects shows that message in place (the compiler already
  rejects these, but the component can be used directly).
- Mutations: block membership off by one (`at + k` instead of `at + k - 1`); parts removed
  instead of hidden (positions shift); one global render id (second diagram overwrites the
  first); step-back applied at click 0; animation running in the presenter context.
- Decisions already made: steps only for flowchart and sequence; other kinds render whole.
  Tests are Playwright (jsdom has no layout, AGENTS.md); write the fixture slides you need in
  `examples/parity/slides/03` to `06` and the spec `e2e/diagrams.spec.ts` using
  `e2e/fixtures/parity.fixture.ts` (`slideNo`). Select on role, label and text; the SVG's own
  structure is allowed where the diagram is the subject.
- Out of scope: Morph between diagrams, a diagram editor, any change outside your Owns files
  (the compiler side and the entry are done).
- Done when: `rr rd-e2e -- e2e/diagrams.spec.ts --repeat-each=5` passes, the spec passes once
  with `DECK_E2E_CPU_RATE=6`, `bun run typecheck` and `bun run lint` are clean, check-lane
  passes.

### Phase 2: Video

Demo: `bun run decks dev parity`, the video slides: plays on entry or on its click, a poster
in presenter, overview and print, `k` pauses.
Depends on: phase 1
Scaffold: ca8ea52
Tag: deliver-feature-parity-phase-2

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/runtime/src/slides/video.tsx, packages/runtime/src/slides/video.css, packages/runtime/src/slides/video-control.ts, e2e/fixtures/video.ts, packages/runtime/src/slides/video-control.test.tsx, packages/runtime/src/slides/video-props.ts, examples/parity/slides/07-video.mdx, examples/parity/slides/08-video-at.mdx, examples/parity/slides/09-video-loop.mdx, examples/parity/slides/10-video-errors.mdx, e2e/video.spec.ts, e2e/video-contexts.spec.ts, e2e/video-settle.spec.ts, e2e/video-errors.spec.ts, packages/runtime/src/slides/video.css.d.ts | | | opus | merged | deliver/feature-parity-2a | |
| b | S | packages/node/src/mdx/media-check.ts, packages/node/src/mdx/media-check.test.ts, packages/node/src/mdx/clicks.ts, packages/node/src/mdx/clicks-video.test.ts, packages/node/src/cli/commands/export.ts, packages/node/src/cli/commands/inline-public.ts, packages/node/src/cli/commands/export-html-media.test.ts | | | sonnet | merged | deliver/feature-parity-2b | |

Phase 2 scaffold: `Video` (stub) exported from runtime and provided to every slide by the
entry; `Video` in component-check's provided names and in the click counter's step names, with its
counting branch (`at` adds its value when present, nothing when absent; a non-literal `at` is
the usual error), since a step name without it requires `at`;
`video-control.ts` stub (`registerActiveVideo`, `toggleActiveVideo`) with `k` bound in
`deck-keys.ts` (play and presenter views) to `toggleActiveVideo()`; `checkMedia(deckDir)` remark
plugin stub (no-op) wired into the compiler after `mermaidFences`; `examples/parity/public/clip.mp4`
(6 s, 480x270, H.264 with a 440 Hz tone, 210 KB).

Test cases:
- Lane 2/a (`e2e/video.spec.ts` against slides `07-video` (no `at`), `08-video-at` (`at={1}`,
  `start`/`end` trimmed), `09-video-loop` (`loop muted`), `10-video-errors`):
  - On entering a slide with a `Video` and no `at`, the video plays from `start` (not paused,
    `currentTime` advances past `start`); it is unmuted.
  - With `at={1}`: at click 0 it is paused at `start`; ArrowRight plays it; ArrowLeft back to
    click 0 pauses it and returns to `start`.
  - Leaving the slide pauses it; returning plays from `start` again.
  - Playback stops at `end`; with `loop` it returns to `start` and keeps playing.
  - `k` pauses and resumes the current slide's video; clicking the video does the same;
    ArrowRight, Space and PageDown never pause it (they move the deck).
  - Presenter (Current and Next), overview tiles and the print view show the video paused at
    `start`, muted, never playing; with presenter, preview and overview open at once exactly
    one video element on the audience page is playing.
  - Motion instant (`?motion=instant` or reduced motion): no autoplay; a "Play video" button
    shows over the poster; pressing it plays.
  - `settled()` resolves only after the frame at `start` is decoded (`readyState >= 2`), so
    `decks shot` of the slide shows the frame, not a blank box.
  - The video's accessible name is its `label`.
  - Invalid props render the slide's error with the message: `start` after `end`, `start`
    past the duration, a negative `at`, an empty `label`.
- Lane 2/b (node tests):
  - `<Video src="/clip.mp4" label="x" />` adds 0 clicks; with `at={2}` the slide total is 2;
    `at={n}` from an expression is the usual "must be a literal whole number" error.
  - `<Video src="/missing.mp4">` is a compile error naming the slide file, its line and the
    path; a file under `public/` passes; an `https://` URL passes unchecked; a `src` given as
    an expression passes unchecked.
  - `decks export --html` of a deck whose inlined media total more than 50 MB prints a
    warning listing each media file and its size; under the limit, no warning. (Use a sparse
    or generated large file in a temp deck, not a committed one.)

#### Lane 2/a brief

- Goal: `<Video>` in `packages/runtime/src/slides/video.tsx`: plays only where the audience
  sees it, shows the frame at `start` everywhere else, and `k` toggles it.
- Interface: `Video(props: VideoProps)` and `VideoProps` from the scaffold stub:
  `src: string`, `label: string`, `poster?: string`, `start?: number | string` (seconds or
  `m:ss`), `end?: number | string`, `at?: number`, `loop?: boolean`, `muted?: boolean`.
  `registerActiveVideo(element): () => void` and `toggleActiveVideo(): boolean` in
  `video-control.ts` (the key binding is already wired). `useSlide()` for `renderContext`,
  `isActive`, `clicks`; `useDeck().view`; `registerSettleProbe`.
- Behavior: the context table in `plans/feature-parity.md` item 3, "Behaviour by context",
  with these specifics: plays when `renderContext === "slide" && isActive` and the click is at
  least `at` (or always, without `at`), and motion is live; otherwise paused at `start`. Use the
  media fragment `#t=<start>` or an explicit seek for the still frame; `preload="auto"` on the
  active and neighbouring slide, `"metadata"` elsewhere. Every non-`slide` context renders
  `muted`. A play() rejected by the autoplay policy retries muted (a `NotAllowedError`); any
  other rejection is logged with `console.error`, not swallowed. Only the active slide's video
  registers with `video-control`.
- Entry points: mount, slide becoming active or inactive, click change across `at`, `src` or
  trim change (HMR), context change, motion mode change, unmount (pause and unregister).
- Invalid inputs: as the test list, each `Error("Video <prop> must <rule>, got <value>")`.
- Mutations: playing in the `presenter` context; not rewinding on revisit; `k` bound to the
  first registered video instead of the active slide's; settle probe released before the
  frame decodes.
- Decisions already made: no remote embeds, no captions track, two audience windows both play
  sound. Presenter play/pause and progress are phase 3 (lane 3/c); do not add sync here.
- Out of scope: click counting, media path checks, export warnings (lane 2/b).
- Review: `lane`, the `<Video>` props are a public API.
- Done when: `rr rd-e2e -- e2e/video.spec.ts --repeat-each=5` passes, typecheck and lint
  clean, check-lane passes.

#### Lane 2/b brief

- Goal: count `<Video at>` clicks, check `src` paths at compile time, and warn on large
  single-file exports.
- Interface: the scaffold already counts `Video` clicks in `clicks.ts`; this lane tests it in
  `clicks-video.test.ts` and fixes the branch if a test shows it wrong. `checkMedia(deckDir)` in
  `mdx/media-check.ts` (stub wired by the scaffold): a remark plugin that throws `DeckError`
  for a literal `src` on a `Video` element naming a missing file under `public/`. In
  `export.ts`/`inline-public.ts`, measure inlined media (mp4, webm, mp3, wav) and warn above
  50 MB.
- Invalid inputs: as the test list.
- Mutations: `at` counted as `at - 1`; a missing `at` throwing; the check passing a path that
  exists only outside `public/`; the warning firing under the limit.
- Out of scope: the component.
- Done when: `rr rd-test packages/node/src/mdx packages/node/src/cli/commands` passes,
  typecheck and lint clean, check-lane passes.

### Phase 3: presenter countdown, blank screen, laser pointer

Demo: open the presenter (`p`): a countdown with warning colours and pace, `b` blanks the
audience window, `l` shows a laser dot on it, the presenter controls the video, and
`decks dev parity --remote` shows the countdown and a Blank button.
Depends on: phase 2
Scaffold: 9c8510f

Phase 3 scaffold (serial, before the lanes), all implemented unless marked stub:
- core `sync.ts`: `SyncState.screen?: "black" | "white"`; `DeckSignal` =
  `{ kind: "laser"; x: number; y: number } | { kind: "laser-off" } | { kind: "video-toggle" } |
  { kind: "video-state"; slide: number; playing: boolean; time: number; duration: number;
  muted: boolean }` (laser x and y in canvas units); `SyncMessage` gains `{ type: "signal";
  from; signal }`; `SyncSessionOptions.onSignal?`; `SyncSession.signal(signal)` posts without
  touching the stamp; own signals ignored; never answered to `hello`. Tests in
  `sync-signal.test.ts`; architecture 2.6 and 4.2 updated.
- core `manifest.ts`: `DeckManifest.duration?` (minutes), `SlideMeta.time?` (minutes), validated
  by `assertManifest`. node: `duration` in config, `time` in frontmatter (positive numbers),
  carried into the manifest.
- core `remote-protocol.ts`: `RemoteIntent` gains `{ type: "screen"; screen: "black" | "white" |
  null }`; `RemotePosition` and the `position` server message gain `screen?: "black" | "white"`
  (absent while the slide shows, like `SyncState.screen`); `RemoteDeck.duration?`, `RemoteSlide.time?`. node `remote-messages.ts` schemas follow.
- runtime store: `DeckState.screen?`, `signal(signal)` and `onSignal(listener)` passthrough to
  the session; `setScreen(screen | null)` stub.
- runtime: `PresenterClock` moved unchanged from `presenter-view.tsx` to `presenter-clock.tsx`,
  the remote `Clock` from `remote-view.tsx` to `remote-clock.tsx`; stubs `BlankScreen` (play
  view overlay) and `BlankBanner` (presenter) in `views/blank-screen.tsx`, `LaserPointer` in
  `views/laser-pointer.tsx` with `toggleLaser()` and `useLaserMode()` in `views/laser-mode.ts`,
  `toggleVideo(store)` in `slides/video-signal.ts`, `PresenterVideo` in
  `views/presenter-video.tsx`; all mounted in the play and presenter views.
- `window-link.ts` routes the `screen` intent to `store.setScreen`; the presenter and remote
  clocks are extracted unchanged.
- `deck-keys.ts`: `b`/`.` toggle black, `w`/`,` toggle white (`setScreen`), `l` calls
  `toggleLaser()`, `k` calls `toggleVideo(store)` (which falls back to `toggleActiveVideo()`).

Test cases:
- Lane 3/a, blank screen:
  - `b` in the play view blanks it black; `b` again shows the slide; `w` and `,` blank white;
    `.` works like `b`; `w` while black switches to white.
  - `b` in the presenter window blanks every audience window; the presenter keeps its slide
    boxes and shows "Audience screen is black. Press b to show it." (white: "...is white...").
  - While blank, ArrowRight (or Space, PageDown, a remote Next) removes the blank and does not
    move; the next press moves. An explicit jump (go-to dialog, overview, `Home`, `End`, a
    link) unblanks and moves; only next and previous presses are swallowed.
  - A window opened while the room is blank joins blank; a reload clears it (not in the URL).
  - Both windows toggling at once end in the same state (stamp ordering); unit test with the
    memory hub's interleavings.
  - Remote: a "Blank screen" button sends the intent; the remote shows the current state and a
    "Show slide" button while blank; Next while blank unblanks first.
- Lane 3/b, countdown, pace, persistence:
  - With `duration: 20` the presenter shows "20:00 left" before the start and counts down;
    without it the timer counts up as today.
  - At 5:00 left the timer takes the warning tone, at 1:00 the error tone; past zero it shows
    "+01:12" in the error tone (fake timers in jsdom, real tokens checked by role and text).
  - "Set talk length" in the presenter sets or clears the duration for that deck in this
    browser; it overrides the config and survives reload.
  - Reloading the presenter window keeps the elapsed time within a second (sessionStorage);
    "Reset timer" clears it.
  - Pace: with per-slide `time`, the status shows "on pace", "1:30 behind" or "1:00 ahead"
    against the planned time at the start of the current slide; slides without `time` share
    the remaining budget evenly; without `duration` no pace is shown.
  - Remote: shows the same remaining time and tones from `RemoteDeck.duration`.
- Lane 3/c, laser and presenter video:
  - `l` in the presenter, then moving the pointer over Current, shows a dot on the audience
    window at the same canvas position (within one canvas pixel after rounding) for audience
    windows of a different size and aspect; leaving the box or `l` again hides it; a slide
    change hides it.
  - `l` in the play view turns the cursor into the dot there and in other audience windows.
  - The dot never shows in overview, print, preview, `decks shot`.
  - A window that joins later never shows a stale dot.
  - Presenter on a video slide shows "0:02 / 0:06" progress and a Play/Pause button for the
    audience's video; the button and `k` in the presenter toggle the audience video; the
    presenter shows "Sound off on the audience screen. Click it once, or press k there." when
    the audience fell back to muted autoplay.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/runtime/src/store/store.ts, packages/runtime/src/store/store.blank-screen.test.tsx, packages/runtime/src/views/blank-screen.tsx, packages/runtime/src/views/blank-screen.css, packages/runtime/src/views/blank-screen.css.d.ts, packages/runtime/src/remote/remote-view.tsx, packages/runtime/src/remote/remote-view.css, packages/runtime/src/remote/remote-view-blank.test.tsx, packages/runtime/src/remote/window-link.ts, packages/node/src/remote/relay.ts, packages/node/src/remote/relay-screen.test.ts, e2e/blank-screen.spec.ts | | | opus | merged | deliver/feature-parity-3a | |
| b | M | packages/runtime/src/views/presenter-clock.tsx, packages/runtime/src/views/presenter-clock.css, packages/runtime/src/views/presenter-clock.css.d.ts, packages/runtime/src/views/presenter-clock.test.tsx, packages/runtime/src/talk-time.ts, packages/runtime/src/talk-time.test.ts, packages/runtime/src/deck.tsx, packages/runtime/src/deck-timer.test.tsx, packages/runtime/src/remote/remote-clock.tsx, packages/runtime/src/remote/remote-clock.test.tsx, packages/node/src/remote/remote-payload.ts, packages/node/src/remote/remote-payload-time.test.ts | | | opus | merged | deliver/feature-parity-3b | |
| c | M | packages/runtime/src/views/laser-pointer.tsx, packages/runtime/src/views/laser-pointer.css, packages/runtime/src/views/laser-pointer.css.d.ts, packages/runtime/src/views/laser-mode.ts, packages/runtime/src/views/presenter-video.tsx, packages/runtime/src/views/presenter-video.css, packages/runtime/src/views/presenter-video.css.d.ts, packages/runtime/src/slides/video-signal.ts, packages/runtime/src/slides/video.tsx, packages/runtime/src/slides/video-signal.test.tsx, e2e/video-embed.spec.ts, e2e/laser.spec.ts, e2e/presenter-video.spec.ts | | | opus | merged | deliver/feature-parity-3c | |

Lane briefs: each lane's brief is its test-case group above plus `plans/feature-parity.md`
item 4 (4a countdown and pace for lane b, 4b blank screen for lane a, 4c laser for lane c,
item 3's presenter control for lane c), the scaffold contracts listed above, and these rules:
colours from tokens (new `--deck-*` variables in a co-located CSS file inside
`@layer react-decks` where the runtime has none), nothing synced through the stamped `state`
channel except `screen`, laser and video signals rate-limited to one per animation frame.
Lane a review: `lane` (the sync contract and remote protocol). Lane b review: `lane` (the saved
timer record). Lane c: phase review.

## Log

- 2026-12-14: grill answered: deps approved, Final sync changes approved, builder lanes, all
  four should-haves in.

- Plan critique (devils-advocate, opus): 8 findings, all accepted. Phase 2 and 3 ownership
  rewritten (scaffold owns sync, keys, clock extraction, entry); Mermaid theme colours resolved
  to rgb; font load before layout; one-line `$$` is display math; `decks check` reports math
  errors; Mermaid import failure and leftover error nodes handled; step-membership rules for
  shared nodes, subgraphs and styles; Mermaid imported per slide so `--html` exports without
  diagrams do not carry it; `review: lane` on phase 2a, 3a, 3b.
- Lane 1/a merged. Accepted: the mermaid compile test aliases `@steamfield/decks/motion` to a
  bare `Mermaid` in its temp deck, since SSR-loading the motion bundle crashes and the test reads
  only the compiled element's props; one-line display math is its own remark step after
  remark-math; `check` also reports a slide that fails to parse while finding math. The
  published-package path of math and Mermaid is covered by the tarball test since the phase 1
  review fixes (it was not before them).
- Lane 1/b merged after one design round (flowchart labels were monospace: the fixture font
  failed to load; draw-diagram now falls back to the deck font).
- Phase 1 review (opus): 6 findings, all accepted and fixed in `phase 1: review fixes`. Blocks:
  the tarball deck now has `math: true`, an equation and a mermaid fence, and asserts the KaTeX
  font loads and the diagram draws; an `--html` export test shows a deck without a fence carries
  no Mermaid (fails when the entry provides `Mermaid`). Follow-ups fixed too: diagram steps
  animate only in live motion; `decks check` skips TeX in `<Notes>`; flowchart statements split
  on `;` only outside labels; the SVG height cap is `76cqh` of the canvas, not 820px.
- Phase 1 gate: one failure, `examples/building-for-agents/components/LiveTerm.test.ts:119`
  ("all sixteen ANSI colors remain visually distinct"), which passes alone on main and on this
  branch: a pre-existing load-flaky test, see Follow-ups.
- Lane 2/b merged. Accepted: a plain string `src` is literal and checked, `src={"..."}` is not;
  any `scheme:` or `//host` source is unchecked; 50 MB means the total of inlined media.
- Lane 2/a review (opus): 5 findings, all accepted and sent back to the lane. Block: the
  autoplay-policy fallback and error log had no test that could fail (Playwright allows
  autoplay). Decided: the "Play video" button follows the viewer's reduced-motion preference,
  not `?motion=instant`, because every capture tool (`decks shot`, inspect, og.png) uses
  `?motion=instant` and would paint the button over the frame. Also: no rewind when a video
  started by `k` reaches its `at` click; a missing `label` gets the Video error, not a
  TypeError; the e2e playback helpers move to `e2e/fixtures/video.ts`.
- Phase 2 gate green (4259 tests, all browser, tarball, mcpb); tagged.
- Phase 2 review (opus): 6 findings, all accepted. Fixed in `phase 2: review fixes`: a `Video`
  imported or re-exported from the framework now counts its clicks (block); a `Video` with no
  `src` throws instead of holding `settled()`; `decks check` runs the media check, parsing with
  the deck's remark plugins; the media check resolves `Video` through the click counter's
  name resolution (`slideStepNames`), so a deck's own `Video` is not checked; the export
  measures only the files `inlinePublicFiles` replaced. Sent to lane 3/c (owns `video.tsx`): a
  transient instant move (embed `show`) must not restart a playing video.
- 2026-12-14: user asked to merge to main, clean up and push once production ready (no
  separate approval step needed at the end).
- Phase 3 lanes merged (3a, then a transport fix: `broadcast-transport.ts` dropped signal
  messages; then 3c, 3b). Guide updated: presenting, config, slides, cli, and the plugin's
  component list.
- Exercised the parity deck in a browser: math, diagrams, blank, laser across windows, pace and
  the video control work. Fixed: the presenter's blank banner floated over the countdown (now
  over the foot of the current slide box), and a 1024 px presenter window broke the status bar
  (it now wraps whole items).
- Final review (opus): 2 blocks, 6 follow-ups. Fixed: a presenter that opens, reloads or
  returns from the overview sends a `video-query` signal and the audience re-reports, so a
  paused video gets Play and `k` (new DeckSignal kind); the laser sends `laser-off` on
  `pagehide` and hidden visibility; the remote page validates `screen`, `duration`, `time`;
  the kit theme maps `--deck-laser` (rose, not the accent, so the dot stands apart from
  highlighted text), timer and blank tokens; `toggleDeckVideo` rename; `setScreen` @throws;
  the late-join signal test asserts a delivery first. Rejected: the remote following a
  browser-set talk length (block 2). A remote user has no presenter window to set one in, so
  config `duration` is their path; documented in presenting.md. Every new test was watched
  failing with its fix reverted; touched specs passed `--repeat-each=5` and 6x CPU.
- Full gate green on the final commit: 4390 tests, browser, tarball 24, mcpb 13.
- CI on the merge (0e5781a) failed one shard: `layout-findings.test.ts`'s build hook hit the
  default 10 s hook limit. A no-diagram build carries no Mermaid or KaTeX chunk and takes 5 s, so
  the features did not slow it; the hook now has 60 s, like the repo's other build tests.

## Follow-ups

- `LiveTerm.test.ts:119` fails under full-suite load (17 distinct colours vs at most 16) and
  passes alone, on main too. Diagnose per `references/flaky-tests.md`.
- One `TalkTiming` record has two owners: `Presentation` (deck.tsx) saves it and
  `PresenterClock.useTiming` reloads and recomputes it. With storage blocked, returning from the
  overview measures pace from the wrong slide. Expose timing from `PresentationContext`, and
  move the talk-length store out of `presenter-clock.tsx` into `views/talk-length.ts`.
- `?motion=instant` is parsed in `video.tsx`, `laser-pointer.tsx` and `motion-mode.ts`; export
  one `instantMotionRequested()` from `motion-mode.ts`.
- A talk length set in the presenter window does not reach the remote (see Log).
