# Plan: motion ops

Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.claude/plugins/cache/claude-essentials/ce/6.3.2/shared/scripts/plan_graph.py
Started: 2026-12-23. Timebox: none. Landing branch: deliver/motion-ops.
Gate: `rr rd-check` (about 600s). Filtered tests: `rr rd-test <path>`, `rr rd-e2e -- <spec>`. Typecheck: `bun run typecheck`.
Runner: `rr` (queues on free hosts; Codex hooks block the direct test commands).
Worktree setup: `bun install --frozen-lockfile`.

Lanes are Codex Astra delegates (`mcp__t3-code__delegate_task`, codex, gpt-6.3-astra, isolation
worktree); the Model column says astra. The user asked for that.

## Spec

Decks gets motion good enough to screen-record and use as a motion graphic, the tools for an agent
to see and judge motion, and open access to the machinery underneath, so the shipped helpers are a
library and never the only way in. The ranked list with its evidence is `plans/done/motion-ops-ranked.md`.

The bar (the user's words): "some of it feels too linear / stale. What we always shoot for is a
custom organic feel. An animation should be so good that it could be screen recorded and used in
place of a motion graphic in a video. It shouldnt feel like a canned slide deck transition. This
should be the minimum bar for all animations / transitions."

Approved by the user on 2026-12-23:

- The eleven ranked items in their order.
- Existing decks get the new motion on upgrade, with one opt-out covering curves, timing and
  transition. Click counts do not change.
- Architecture sections 4.3 and 5.1 (marked Final) may be revised.
- Built-in motion takes at most 1.5 s per beat; Back takes at most 0.3 s.

Added by the user on 2026-12-23: consumers can write custom motion against gsap or any other
engine, with the same access the built-ins have. The helpers "should only be a library of helpers,
not a closed door to custom implementations".

In scope: the ranked items, plus "Open by default" below.
Out of scope: re-filming only changed slides, `decks new --recipe`, replacing an author's transition
on slow screens, a plugin registry for templates, a second animation library as a dependency.

### Open by default

One rule: whatever a built-in does, a file in a deck can do through public imports. What is closed
today and what opens it:

| Closed today | Opened by | Phase |
| --- | --- | --- |
| A slide transition is CSS on two snapshots; no JavaScript, no gsap | `defineTransition`, which the built-ins also use. Shape decided by the spike | 3 |
| `Step`'s `enter`/`exit` types allow six names (any name already reaches the page) | Any name; the author styles its poses in CSS, as for a transition name | 2 |
| Nothing public runs code when the slide change has finished (`afterTransition` is private to kit) | `afterTransition` exported from `motion` | 2 |
| `useTimeline` hides its timeline | It returns a ref to it | 2 |
| A curve made with `CustomEase` (public already) has no CSS twin | `spring()` makes one curve for gsap and CSS | 2 |
| Following the motion mode means watching an attribute by hand, as `Graph3D`, `Scene3D` and `LiveTerm` each do | `useMotionMode()`, which those three then use | 2 |
| A copied template imports private kit files | A guard test: every module a template imports is public or ships beside its source | 6 |
| Tools might only understand built-ins | Film and the motion report read the page, so any engine works; a fixture proves it with WAAPI and a canvas loop | 2, 4 |

Already public and staying so: `gsap` and its plugins, `useTween`, `useStageEntrance`,
`useTemplateMotion`, `useSlide`, `motionMode`, `registerSettleProbe`, `Scene3D`.

Assumptions (the user can override):

- `decks film --video` needs `ffmpeg` on PATH and says so when it is missing. No bundled encoder.
- og.png is taken at slide 1's last click, where its content is all on screen.
- The opt-out is `motion: "classic"` in `deck.config.ts`. It restores the curves, step timing and
  default transition of 1.4. It does not restore each template's old choreography.
- Full-screen `blur` stalling at 4K is handled in phase 3 with the rest of the transitions.

Error model: CLI faults are `DeckError` with the offending value and what to do, exit 1. An author
mistake in a component throws an `Error` naming the value and is shown by the slide fallback. A slide
module that fails to load shows the existing fallback. A custom transition that throws is reported
with `reportError`, and the new slide is shown at once: navigation never depends on animation code. One that never finishes is cut off at a ceiling (set in phase 3), the new slide is shown, and a warning names it, so `settled()` always resolves.

## Contracts (scaffold commit)

Phase 1 adds one module:

    packages/node/src/dev/film-video.ts     encodes PNG frames to an mp4 through ffmpeg

    /** @throws {DeckError} When ffmpeg is not on PATH or exits non-zero. */
    export async function encodeVideo(frames: AsyncIterable<Buffer>, out: string, fps: number): Promise<void>

Phase 2 (sketch, fixed in its scaffold):

    // packages/motion/src/spring.ts
    export interface Spring { readonly ease: string; readonly css: string; readonly duration: number }
    export function spring(options: { bounce?: number; duration: number }): Spring
    // ease gains soft, land, heavy; land never passes 1
    // packages/motion/src/after-transition.ts (moved from kit)
    export function afterTransition(run: () => void): () => void
    // useTimeline returns RefObject<gsap.core.Timeline | null>
    // StepPreset accepts any name; the six stay as completions

    // export function useMotionMode(): "live" | "instant"   re-renders when the mode changes
    // motion: "classic" | undefined in deck.config.ts. deckHtml writes data-deck-motion-style on <html>
    // before any module runs, so motion.css and the gsap eases (functions that read it when called)
    // both follow it. No manifest change. Built in the phase 2 scaffold with config.ts and entry.ts,
    // before any new curve lands.

Phase 4 (in the phase 2 scaffold, so both phases start together):

    // packages/node/src/dev/play-step.ts, read-only for both lanes
    export interface Step { from: Position; to: Position }          forward or Back, by which comes first
    export function startOf(step: Step): string                     the hash that opens the page at `from`
    export async function installStepClock(page: Page): Promise<void>
    export async function* playStep(page, step, between?): AsyncGenerator<StepMoment, number>
    // Hands over at the pose before the key, then every 60 Hz tick (and each `between` time) with the
    // page paused, until the deck settles. Film screenshots at a moment; the motion report samples there.

Phase 3 follows the spike (`spike/slide-change`, never merged): the user approved the feel of its video, and it becomes the transition for decks that set none. `motion: "classic"` keeps the 1.4 default.

## Phases

### Phase 1: film you can trust, and no visible defects (MVP)

Demo: `bun run decks film agents 5 0` five times in a row passes; `bun run decks film motion-showcase 2 1 --video --out x.mp4` plays; `bun run decks film motion 43 0` shows no white frame.
Scaffold: 33573b6e4a1dd6ad45f47dac773c51a3b90bb42d
Tag: motion-ops-phase-1
Test cases: in each brief.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/dev/film-capture.ts, packages/node/src/dev/film-video.ts, packages/node/src/cli/commands/film.ts, packages/node/src/dev/film-capture.test.ts, packages/node/src/dev/film-determinism.test.ts, packages/node/src/dev/film-video.test.ts, packages/node/src/dev/capture-decks.test-support.ts, packages/node/src/cli/commands/film.test.ts, packages/node/src/cli/commands/film-video.test.ts, packages/node/src/cli/commands/film-fallback.test.ts | contracts, packages/node/src/dev/browser.ts, packages/kit/src/story/after-transition.ts | | astra | merged | deliver/motion-ops-1a | film tests pass three times alone |
| b | M | packages/runtime/src/transitions/, packages/runtime/src/settle/, packages/runtime/src/slides/slide-host.tsx, packages/runtime/src/slides/image-decode.ts, packages/runtime/src/slides/image-decode.test.tsx, packages/runtime/src/store/, e2e/transition-loading.spec.ts, e2e/transition-backdrop.spec.ts, e2e/transition-hold.spec.ts, e2e/settle-images.spec.ts, packages/runtime/src/embed/embed.ts, e2e/embed-hold.spec.ts | docs/architecture.md section 4.3 | e2e/transition-input.spec.ts, e2e/transition-lifecycle.spec.ts, e2e/transition-presets.spec.ts | astra | merged | deliver/motion-ops-1b | transition and settle specs pass |
| c | S | packages/kit/src/data-templates/chart-frame.tsx, packages/kit/src/data-templates/chart-frame.module.css, packages/kit/src/data-templates/chart-frame-takeaway.test.tsx, e2e/takeaway-swap.spec.ts, packages/node/src/cli/cli-command.ts, packages/node/src/cli/commands/new.ts, packages/node/src/cli/cli-usage.test.ts, packages/node/src/dev/server.ts, packages/node/src/dev/server-og-image.test.ts | packages/node/src/dev/server-build.test.ts, e2e/line-trend-compare.spec.ts | | astra | merged | deliver/motion-ops-1c | listed tests pass |

#### Lane a brief

- Goal: `decks film` gives the same span on both passes for every step, and `--video` writes a 60 fps mp4.
- Interface: `encodeVideo` as in Contracts. `captureStep` may change shape (film.ts and its tests are its only callers): it must be able to hand frames over one at a time. CLI: `--video` (boolean); `--out` defaults to `film.mp4` with it and must then end in `.mp4`. The command prints the path.
- Evidence: `film agents 5 0` fails (4667 vs 4250 ms) and a `push` into a slide with a `useStageEntrance` entrance failed 8 of 8 (`<scratchpad>/feel/film-8-tries.log`; the deck is the landing worktree's `.tmp/feel`, slide 2 click 0). Holding the virtual clock until `data-deck-transition` cleared was tried and did not fix it. Snapshot readiness and `transition.finished` settle in real time while the clock is virtual. That is a suspicion, not a finding.
- Behavior: find the cause first, by logging per pass, per tick: first pseudo-element animation, attribute removal, first gsap tween start, last busy probe. Fix the cause so both passes agree by construction. Do not loosen the mismatch check, retry, round, or take the larger span. `--video` samples every 1/60 s from 0 to the span and holds the last frame 0.5 s, H.264, yuv420p, even dimensions, at the requested width and height. Frames are streamed, not all held in memory. The span check runs after the last frame, so the encoder writes to a temporary file beside `out` and renames it only when everything passed. When the frame source throws (a mismatch, a page error) or ffmpeg exits early: stop ffmpeg, remove the partial file, leave an existing `out` untouched, and report the first error with the other as its cause. The stills fallback names its files from `out` without its extension, `.mp4` included.
- Entry points: the measuring pass, the sampling pass, the stills fallback, `film` run on a click step and on a slide change, motion that starts late (an entrance after the transition), motion with no transition (`cut`).
- Invalid inputs: `--video` with an `--out` not ending in `.mp4`, `--video` with `--frames`, ffmpeg missing, ffmpeg exiting non-zero (its last stderr line is in the message), a step with no motion (one held frame, still a valid video).
- Test cases: a `push` boundary into a `useStageEntrance`-style entrance measures the same span over three fresh pages with different startup offsets; the same for `fade` and `cut`; a destination slide holding an image gives the same span while the image request is slow; a failing frame source leaves no partial file and keeps its error; the fallback for `x.mp4` writes `x-before.png`; each invalid input above; a video run hands the encoder span/16.67 + 1 + 30 frames in order, checked with a small executable named `ffmpeg` placed first on PATH that reads stdin and records what it got (the test hosts may not have ffmpeg, so no test may need the real one or skip without it). Check the real encoder by hand and report ffprobe's output.
- Mutations: restore the old wait and see the determinism test fail; drop the last frame; feed frames in 30 fps steps.
- Out of scope: filming whole decks, `--back`, movement-spaced frames, JSON output (phase 4).

#### Lane b brief

- Goal: fix four playback defects in the runtime.
- Behavior:
  1. `flip` and `cube` expose the page behind the two snapshots. Today a dark deck flashes 99% white halfway through `flip` and 10% in `cube`. The area behind must be the deck's own background, for any deck, with or without the kit. The runtime must not name an `od-*` variable. Suggested: when a transition starts, the presenter reads the colour that is painted behind the outgoing slide and sets it for `::view-transition`.
  2. A 300 ms `fade` or `blur` keeps `data-deck-transition` for 600 ms, because the `deck-layer-above` group (and any group that is not a real `Morph`) runs at the slow duration, so a waiting entrance starts 300 ms late. The layer's group follows the duration of the transition it is in. A `Morph` group keeps the slow duration.
  3. A move to a slide whose module has not loaded shows an empty body. Keep the outgoing slide on screen until the module resolves, then present the latest logical position by the normal rules. The hold applies only to a move that starts and ends in the play view. The logical position, the URL and other windows still change at once. A later move that needs no wait goes ahead and the wait is dropped. If loading fails, apply directly, without asking whether the module resolved (a rejected load never resolves, so the normal rules would hold it again), and the target's error fallback shows. A hold covers the position only: `apply` copies the whole logical state today, so a change to `screen` (blank and unblank), `audienceAspect`, `embedded` or `bridge` during a hold must reach the page at once with the presented position kept. That needs a change in `store.ts`, for example `apply({ keepPosition: true })`. Such a change does not use up the held move's forced direction. A move to another view ends the hold and applies at once. The phone remote and presenter notes read the presented state, so they follow when the hold ends; that is accepted. `settled()` stays busy while a move is waiting. First load of the page is unchanged.
  4. `settled()` resolves while an image on the active slide is still loading. It waits for each `img` in the active slide to load and decode, and stops waiting when one errors, or when the slide stops being active. A `loading="lazy"` image that has not started does not block. The wait holds `settled()` only and never appears in `busy()`: image decoding runs in real time, and film counts every tick with a busy probe as motion.
- Entry points: `present` (all branches), `runTransition`, `cancelPresentation`, `forceNextDirection` (a held move keeps its forced direction), the embed's `show` at instant motion, `End`/`Home`/go-to jumps, browser Back, a remote or second window's move, unmount during a wait, leaving the play view during a wait. `settled()` is used by `shot`, `export`, `inspect`, `film` and the embed.
- Interleavings to step through before coding: unresolved move then Back; unresolved then a second unresolved; unresolved while a transition is pending, and while one is running; blank, unblank and a resize during a hold; `o` during a hold; load finishing after the store is destroyed.
- Invalid inputs: a module that rejects; an image with an empty `src`; an image that 404s.
- Tests: `e2e/transition-loading.spec.ts` changes, because its first test asserts a cut with no transition; the slide now stays and the change may animate. Keep the second test's assertions. New specs: the pixel behind `flip` and `cube` at their midpoint on a dark deck without the kit theme (use `seekTransition`); the fade attribute gone after the fade's own duration, read from the animations' end times and not from a clock; a held image keeps `settled()` pending until released, and a broken one does not.
- Mutations: present the target immediately when unresolved; drop the backdrop; leave the layer group slow; ignore image errors (settled never resolves); hold the blank screen with the position; add the image wait to `busy()`.
- Review: `lane`. It changes the Final section 4.3 rules for `settled()` and unresolved moves.
- Out of scope: any new look for a transition, `blur` cost at 4K, architecture edits (hand the orchestrator the exact 4.3 wording instead).

#### Lane c brief

- Goal: three small independent fixes, one commit each.
- Behavior:
  1. The takeaway swap on `line-trend` and `column-growth` cross-fades two different headlines in one cell, so for about 60 ms they are read on top of each other. The old headline must be gone (opacity below 0.05) before the new one passes 0.05, forward and Back, with no empty hold longer than two frames, and the whole swap inside the beat's current length. Masked movement is welcome if it stays legible: the old one leaves upward, the new one rises in. Values and axes do not move. Both tweens stay `fromTo` with `immediateRender: false` so seeking works.
  2. `decks new --help`, and `--help` on every other command, print usage and exit 0. Today `new --help` exits 1 with a message telling you to run `--help`. Check each command in `tools`.
  3. `decks build` takes og.png at slide 1's last click, not its arrival, so a title revealed by a click is in the share image. The slide's click total comes from the scanned manifest.
- Entry points: `addTakeawaySwap` is called by line-trend and column-growth, each with `build` set to steps or focus; together never swaps. og.png runs from `decks build` only, and `public/og.png` still wins.
- Invalid inputs: a chart with a takeaway and no title; slide 1 with zero clicks; `decks new --help extra`.
- Test cases: in the browser, step the emphasis beat and assert no sampled instant has both headlines above 0.05, forward and Back, for both templates; each command's `--help` exits 0 with its usage on stdout; og.png of a deck whose title is a `Step at={1}` contains the title's pixels.
- Mutations: start both tweens at the same time; remove the click from the og.png hash; handle `--help` only for `new`.
- Out of scope: any other template motion; restyling the frame.

### Phase 2: the motion vocabulary, open to custom code

Scaffold holds: `motion: "classic"` in config.ts and entry.ts with its tests, stubs and exports for spring, afterTransition and useMotionMode.

Demo: `bun run decks dev motion`, the vocabulary slides; `examples/motion` slides driven by a custom step pose, WAAPI and a canvas loop, all filmed.
Scaffold: 3abbc96789c36d56a28c113c2145bf91501d98cd
Tag: motion-ops-phase-2
Depends on: phase 1

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/motion/src/tokens.ts, packages/motion/src/tokens.test.ts, packages/motion/src/spring.ts, packages/motion/src/spring.test.ts, packages/motion/src/motion.css, packages/motion/src/steps.tsx, packages/motion/src/steps.test.tsx, packages/motion/src/count-up.tsx, packages/motion/src/count-up.test.tsx, packages/motion/src/mark.css, packages/motion/src/mark.tsx, tests/motion-tokens.test.ts, e2e/motion-presets.spec.ts, e2e/motion-back.spec.ts | contracts | | astra | merged | deliver/motion-ops-2a | |
| b | M | packages/motion/src/use-timeline.ts, packages/motion/src/use-timeline.test.tsx, packages/motion/src/use-timeline-retarget.test.tsx, packages/motion/src/after-transition.ts, packages/motion/src/after-transition.test.ts, packages/motion/src/use-motion-mode.ts, packages/motion/src/use-motion-mode.test.tsx, packages/kit/src/ink/graph-3d.tsx, packages/kit/src/ink/scene-3d.tsx, packages/kit/src/term/live-term.tsx, packages/kit/src/story/, packages/kit/src/ink/ink-timeline.test.tsx, packages/kit/src/data-templates/progress-goal.test.tsx, e2e/motion-timeline.spec.ts, e2e/motion-custom.spec.ts, examples/motion/ | contracts | | astra | merged | deliver/motion-ops-2b | |

#### Lane 2a brief

- Goal: curves and step presets with weight, in gsap and CSS alike, that nobody would call linear or stale.
- Interface: `spring()` and `Spring` as in Contracts. `ease` gains `soft`, `land`, `heavy`; `duration` gains `long: 0.9`. CSS gains `--deck-ease-soft`, `--deck-ease-land`, `--deck-ease-heavy` (`linear()` strings from the same samples) and `--deck-dur-long`. Existing names and values stay. `StepPreset` becomes the six names or any string.
- Behavior:
  - A spring starts from rest, so it has a visible pick-up, and reaches exactly 1 at its duration. `bounce` runs from 0 (never passes 1) up to, not including, 1.
  - `soft` (type and objects) passes its mark by at most 2%. `land` (anything that encodes a value) is monotone and never passes 1. `heavy` (large surfaces) is monotone and reaches half way later than `land`. None covers more than 35% of its distance in the first 10% of its time; today's `snap` covers about 75%.
  - Step presets: movement leads and opacity supports. Opacity finishes well before the transform, the six presets differ in character and not only in axis, and `Stagger` pieces overlap instead of queueing. Entering takes at most 0.7 s per piece. An exit is shorter than its entrance.
  - Back, per preset: at most 0.3 s, visibly moving within the first 50 ms, retracing the way in, and the last piece in leaves first. `TextReveal` by character finishes within 0.3 s on Back too, however long the text.
  - Visibility no longer runs for twice the exit time, which kept `settled()` busy after the exit was over.
  - `CountUp` uses `land` and counts back within 0.3 s instead of snapping. `mark`, `Draw`, print, the non-slide contexts and `instant` still land on the right pose.
  - A custom name works by CSS alone: `<Step enter="hinge">` with `[data-step-state="before"][data-step-enter="hinge"] { ... }` in the deck's stylesheet.
  - `html[data-deck-motion-style="classic"]` gives exactly the 1.4 step curves, durations and delays, and makes `ease.soft`, `land` and `heavy` run the 1.4 `snap` (`heavy`: `slam`).
- Entry points: `Step`, `Steps` (wrapped children and a markdown list), `Stagger`, `TextReveal`, `Highlight`, `Mark`, `CountUp`, `Draw`, exits through `until`, an interrupted entrance, magic-move and mermaid steps where they share the CSS.
- Invalid inputs: `spring({ bounce: 1 })`, a negative bounce, a zero, negative or NaN duration: each throws naming the value.
- Mutations: let `land` pass 1; swap the opacity and transform timings; drop the classic block; leave the Back delay in place.
- Out of scope: templates and other callers of the old curves, transitions, docs.
- Review: `lane`. New public tokens and a public function.

#### Lane 2b brief

- Goal: click timelines that keep their speed when interrupted and go back quickly, and the pieces custom code needs.
- Interface: `useTimeline(build, deps?): RefObject<gsap.core.Timeline | null>`. `afterTransition(run)` and `useMotionMode()` exported from motion; kit imports them from there and `after-transition.ts` leaves kit.
- Behavior:
  - One click forward plays the beat's own tweens at their own speed, as now.
  - Back plays the beat in at most 0.3 s, or the beat's length if shorter, already moving in the first 50 ms. Today the reversed settle makes the start look dead. Shape the playhead, not the tweens.
  - A press during a move carries on from the visible position at the visible speed and eases into the new rate. Today the travel per frame jumps from 27 to 62 units. Position never jumps. It still takes at most one beat's length, and three quick presses land within the last beat's length.
  - The returned ref holds the current timeline after mount, the new one after a `deps` rebuild, and null after unmount.
  - Two beats at the same time on the timeline with different poses cannot be told apart by seeking. `useTimeline` throws, naming both labels, when a tween of zero duration sits between them; the message says to give it a duration or use `tl.set` with a gap. An empty hold stays legal.
  - `useStageEntrance` and `useStage` share one implementation of the arrival rule.
  - `Graph3D`, `Scene3D` and `LiveTerm` use `useMotionMode()`.
  - `examples/motion` gains three slides written only with public imports: a custom step pose, a component animated by `element.animate` with `registerSettleProbe` where needed, and a canvas `requestAnimationFrame` loop that follows `useSlide().clicks`. Each goes forward, Back, jumps, and shows its end pose at instant motion and in print. They are the proof that any engine works, and they meet the bar.
- Entry points: `useTimeline` directly, through `useStageEntrance`, `useStage`, `useTemplateMotion`, `Scene3D`; first position, rebuild, inactive, jump, clamp past the last beat, StrictMode replay.
- Mutations: retarget at constant rate; seek on Back; keep the old timeline in the ref after a rebuild; run `afterTransition` immediately while a transition is on.
- Out of scope: `defineTransition` (phase 3), the look of any template.
- Review: `lane`. Public API.

### Phase 3: slide changes that move content

Demo: `bun run decks dev motion`, bullets to bullets, bullets to chart, a shared object, and a custom gsap transition.
Depends on: phase 2
Scaffold: 912a6b2bd6d10ddede95754f755f2eef31970f5a
Tag: motion-ops-phase-3

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/runtime/src/transitions/, packages/runtime/src/slides/, packages/runtime/src/hooks.ts, packages/runtime/src/hooks.test.tsx, packages/runtime/src/store/, packages/runtime/src/views/play-view.tsx, packages/runtime/src/embed/embed-caption.ts, packages/node/src/dev/play-step.ts, packages/node/src/dev/film-capture.ts, packages/runtime/src/embed/embed.ts, packages/runtime/src/embed/embed.test.ts, packages/kit/src/ink/code-ink.css, packages/kit/src/ink/graph-3d.css, examples/opendata-pitch/components/PipelineStage.module.css, examples/opendata-pitch/components/BootstrapStage.module.css, packages/node/src/dev/step-clock.ts, packages/node/src/dev/step-clock.test.ts, packages/node/src/dev/motion-trace.ts, packages/node/src/dev/motion-trace.test.ts, packages/node/src/dev/motion-findings.ts, packages/node/src/dev/motion-findings.test.ts, packages/node/templates/conventional/, e2e/live-change.spec.ts, e2e/live-change-interrupt.spec.ts, e2e/live-change-custom.spec.ts, e2e/fixtures/live-change/, e2e/transition-input.spec.ts, e2e/transition-lifecycle.spec.ts, e2e/transition-loading.spec.ts, e2e/transition-hold.spec.ts | contracts | | astra | merged | deliver/motion-ops-3a | |
| b | M | packages/motion/src/carry/, packages/kit/src/story/, packages/kit/src/ink/open-chart.tsx, packages/kit/src/ink/open-chart.test.tsx, packages/kit/src/styles/story-transition.css, examples/motion/, e2e/carry.spec.ts | contracts | | astra | merged | deliver/motion-ops-3b | |

#### Phase three design

Two kinds of slide change. A CSS transition (`fade`, `push`, `story`, any author name with CSS) stays on View Transitions, unchanged. A live change moves the real elements of both slides, and is used when the name was registered with `defineTransition`. `carry` is the built-in one, registered by the motion package the way a deck would do it.

    // runtime, re-exported by motion and the published package
    export interface Box { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
    export interface Piece {
      readonly el: HTMLElement | SVGElement;
      readonly role: "heading" | "text" | "item" | "figure" | "shared";
      readonly box: Box;                      // canvas units, measured before anything is written
    }
    export interface Scene {
      readonly root: HTMLElement;
      readonly ground: HTMLElement;           // the slide's own background, on a layer behind both slides
      readonly pieces: readonly Piece[];      // reading order, no piece inside another
    }
    export interface SlideChange {
      readonly from: Scene;
      readonly to: Scene;
      readonly shared: ReadonlyMap<string, { readonly from: Piece; readonly to: Piece }>;
      readonly direction: "forward" | "backward";
      readonly budgetMs: number;              // 1500 forward, 300 backward
      /** Puts these inline properties of `el` back as they were once the track is disposed. */
      restore(el: Element, properties: readonly string[]): void;
    }
    export interface Track {
      readonly durationMs: number;
      readonly entranceAtMs?: number;         // when the new slide's own entrance may start; default durationMs
      seek(ms: number): void;
      dispose(): void;
    }
    /** Registering a name again replaces it. Returns a function that removes it. */
    export function defineTransition(name: string, build: (change: SlideChange) => Track): () => void

- Name: the slide's `transition`, else the manifest's, else `carry`. It falls back to `fade` when `carry` is not registered (a deck without the motion package) or the motion style is `classic`. A jump of more than one slide follows the same rule through the manifest.
- Clock: the host owns it and calls `seek`. Any engine works: a paused gsap timeline, a WAAPI animation's `currentTime`, a canvas drawn at a time. Because nothing runs on its own, a track cannot hang.
- Both slides stay mounted and visible. The slide being left keeps its context exactly as it was (`isActive` true, its click pinned), so charts, video and canvases carry on and no component resets in view. `useSlide()` gains `isLeaving`, true on that slide only, and whatever must belong to one slide reads it: a leaving video goes silent and gives up its controls (taking them back if the change is reversed), captions and terminal keys come from the arriving slide. It loses `data-deck-active`, becomes `inert`, and focus leaves it first. When the change ends it becomes inactive and hidden, as today. The presented store state carries `leaving`, set in the same commit as the position.
- Stacking: during a live change neither slide is a stacking context, so layers from both slides order together: grounds, the arriving slide's below layer, both contents, then the arriving slide's above layer and credit. The leaving slide's own layers are hidden. The background of a slide, and of a lone wrapper filling it (`.od-slide`), is painted on its ground and made transparent on the slide. The host fades the old ground out over the first part of the change unless the two are equal, and a transition may animate them itself. A pixel test covers each direction.
- Pieces: start at the slide's root and open every `[data-deck-layout]`, its unpainted columns, and a lone wrapper that fills the slide. What is then found is a heading, a paragraph, a list item, or one `figure` for anything else. Steps still hidden and visually hidden text are left out. `shared` pairs elements carrying the same `data-deck-morph` (set by `Morph`) once on each slide, and those leave the other lists. A `view-transition-name` set by CSS is not a pair: the kit names every story headline.
- Entrances: `data-deck-transition` and `data-deck-nav` go up with the change and come off at `entranceAtMs`, so `afterTransition` needs no change. An entrance still waiting when its slide starts leaving is cancelled (`useStageEntrance`, the stage and OpenChart read `isLeaving`). `<html>` also has `data-deck-live` for the whole change. A settle probe labelled `slide change` holds until the end.
- Interruption. The URL, the store and other windows move at once, always.
  - Back to the slide being left, at the click it was left on: the same track plays in reverse from where it is, leaving with the current speed, at 0 within 300 ms. Right again turns it round once more.
  - On to another slide: the running change speeds up from its current speed and ends within 160 ms, then the change to the latest position starts. Three quick presses never queue three changes. Until the queued change starts, a blank screen or aspect change applies with the position kept. Any other position on the slide being left counts as another slide.
  - A click on the arriving slide applies at once and the change carries on. A `morphSteps` click, a view change, instant motion, a resize, a hot update or `destroy()` ends the change at once: boxes measured before it no longer hold.
- No live change: motion instant, not play, the target module unresolved (the hold comes first, then the change; the slide host then renders the resolved module directly, because React's `lazy` is a microtask behind and the change would measure an empty slide), or `cut`. A live change does not need `startViewTransition`.
- Errors: `build`, `seek` or `dispose` throwing goes to `reportError`, the host puts back its own styles and every property given to `restore`, and the new slide shows at once. A track undoes everything else in `dispose`. A `durationMs` that is not a finite number above 0 throws naming the transition and the value. Above 5 s the change is cut off at 5 s with a warning naming it. `dispose` runs exactly once.
- Film and the motion report: a live change runs on the page's own frames, so `press` in play-step.ts must not wait for `::view-transition` animations when `data-deck-live` is set, and `release` (step-clock.ts) must not fire. `StepMoment.transition` and `StepTrace.transition` become `"none" | "snapshot" | "live"`. While a change is live the report samples both slides, so leaving text over arriving text is an `overlap` and the leaving slide's pieces are not recorded as gone at 0 ms, and `delay` applies (it is skipped for snapshots only).

#### Lane 3a brief

- Goal: the host for live changes, for `carry` and for any transition a deck writes.
- Interface: "Phase three design" above. `transitions/live/` holds one module each for the registry, the scene (measuring and pairing), the clock (play, reverse, hurry), and the host that wires them; `transition.ts` picks the kind and stays small.
- Behavior: everything in the design except `carry` itself.
- Entry points: ArrowRight, Back, click, go-to, Home and End, browser Back, an embed `go` with a forced direction, a move from another window, a held module arriving, HMR during a change, resize during a change, view change, blank screen, unmount.
- Tests: write them against a small transition registered in a fixture, not against `carry`. Browser specs: the arriving slide's position at three times; Back halfway with no jump between frames; Right twice and three times; each error row; focus in an input on the slide being left; a canvas loop on it that keeps painting; a video with sound on each slide, forward and turned back; the conventional template's own slides giving headings and items, not one figure; a held neighbour arriving with its content measured; a deck without the motion package still fades; classic still fades; a custom gsap transition, a WAAPI one and a canvas one from a deck file through public imports; film of a live change gives the same span three times.
- Mutations: reset the slide being left; restart on Back; queue every press; leave the inline styles behind; keep the attribute until the end; wait for `::view-transition` in film.
- Out of scope: how `carry` looks, docs, Morph's API.
- Review: `lane`. Public API.
- Scaffold holds: the types, a stub registry with its exports, `isLeaving` on `useSlide()` (always false), `data-deck-morph` on `Morph`.

#### Lane 3b brief

- Goal: `carry`, the default slide change, good enough to record and use in a video.
- Interface: `defineTransition("carry", ...)` in packages/motion/src/carry/, registered when the motion package loads. It uses only what a deck can import.
- Behavior, forward (at most 1.1 s for type, 1.5 s with a chart's own entrance):
  - Something moves visibly within 50 ms of the key; the spike took 200 ms.
  - Headings leave and arrive as words through stationary masks, items and paragraphs follow in reading order, the old content clearing as the new comes through. At no moment is the slide nearly empty; the spike's bullets to chart was, around 0.6 s.
  - Type may pass its mark by a little and settle. A figure or chart never overshoots and never only fades: it rises as one piece and its own entrance starts early (`entranceAtMs`), while the type is still landing.
  - A shared object travels on a slight curve, leads the change, and is never drawn twice.
  - Stagger is bounded: twelve bullets take as long as five.
- Behavior, Back: at most 0.3 s, the new slide falling away the way it came. An entrance on a slide reached by Back shows its end state at once.
- Text: word masks only for a heading that is plain text; the original nodes go back in place afterwards, so React never sees the difference; if the heading's text changes meanwhile, the original goes back at once and that heading stops moving. A heading with markup, or one whose line breaks would change, moves line by line or whole. Wrapped, long, right-to-left and centred headings, nested lists and very long lists each get a slide in the test fixture and a look at the film.
- A slide that is one full-bleed figure (a story stage, an image, a terminal) changes without showing an empty ground.
- `examples/motion` gains bullets to bullets, bullets to chart, a shared object, and one custom gsap transition written in the deck.
- Mutations: overshoot on a figure; unbounded stagger; leave a split heading behind; entrance waits for the end.
- Before 3a lands there is no host. Build `carry` as a function of `SlideChange`, and play it on a harness of your own under `.tmp/` (start from the spike: `git show spike/slide-change:.tmp/change/setup.ts` and `run.ts`; never commit it). `e2e/carry.spec.ts` and the example slides are written in this round and run in the next, once the orchestrator says 3a is merged.
- Known faults of the spike to beat, from its report: 200 ms before anything moves, an almost empty slide at 0.6 s from bullets to chart, a shared object on a straight line.
- Out of scope: the host, CSS transitions, templates' own choreography.
- Review: `lane`. The new default for every deck.

### Phase 4: motion an agent can read

Demo: `bun run decks inspect data-templates --motion` names the planted faults in the stress deck; `bun run decks film motion-showcase --all` writes every step from one build.
Scaffold: 3abbc96789c36d56a28c113c2145bf91501d98cd
Tag: motion-ops-phase-4
Depends on: phase 1

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/dev/motion-trace.ts, packages/node/src/dev/motion-trace.test.ts, packages/node/src/dev/motion-findings.ts, packages/node/src/dev/motion-findings.test.ts, packages/node/src/cli/commands/inspect.ts, packages/node/src/cli/commands/inspect-motion.test.ts | contracts | | astra | merged | deliver/motion-ops-4a | |
| b | M | packages/node/src/cli/commands/film.ts, packages/node/src/cli/commands/film-deck.test.ts, packages/node/src/dev/film-capture.ts, packages/node/src/dev/film-plan.ts, packages/node/src/dev/film-plan.test.ts, packages/node/src/dev/contact-sheet.ts | contracts | | astra | merged | deliver/motion-ops-4b | |

#### Lane 4a brief

- Goal: `decks inspect <deck> --motion [--slide N] [--json]` tells an agent what moved on every arrival and click, and flags what a motion designer would reject.
- Interface: `traceStep(page, step: Step): Promise<StepTrace>` in motion-trace.ts records per element: what it is, when it started and stopped (ms), its path (position, size, opacity, colour, stroke, clip, text). `motionFindings(trace): MotionFinding[]` in motion-findings.ts is pure. The command prints and sets the exit code as layout findings do. Types get JSDoc.
- Time: play each step with `playStep` from play-step.ts, one fresh page per step, and sample the page at each moment it hands over. It is read-only; report a change you need.
- Behavior: one line per step with its span and how many things moved, then findings. `--json` prints one document with the traces. Every engine is seen the same way, because the trace reads the page: CSS, WAAPI, gsap, a hand-written loop. A canvas or WebGL surface is reported as "drawn surface, motion not measured", never as still.
- Findings, each with the elements, the times and what to try: a click with no visible change; two texts readable over each other (0.15 opacity or more, 8 px, for more than two frames); everything starting within one frame when three or more things move; nothing moving for the first 200 ms; a beat over 1.5 s; Back over 0.3 s; a jump (over a third of the travel in one frame) that is not a `cut`; two beats with the same time and different poses.
- Noise: the corner credit, the counter, layers above and below, visually hidden text, a parent and its own child, split text's pieces against each other, a cross-fade between two copies of one text. The prototype (`.tmp/proto/trace.ts` in the landing worktree, output in `<scratchpad>/proto/`) printed 560 overlap lines on 7 decks, 335 of them on agents: read a sample, find out why, and get the shipped examples to findings that are nearly all true. Report the count per deck and how many you checked by eye.
- Entry points: arrival on slide 1 (nothing before it), arrival by a slide change, each click, Back from each click.
- Invalid inputs: `--motion` with `--every-click`; `--json` without `--motion`; an unknown slide.
- Mutations: ignore arrivals; count the credit; compare only x; treat a canvas as still.
- Out of scope: fixing decks, changing film.

#### Lane 4b brief

- Goal: see a whole slide or deck from one build.
- Interface: `decks film <deck> [slide] [click] [--back] [--all] [--out <dir>]`. A slide with no click films its arrival and every click; `--all` films the deck. Several steps write to a directory: one sheet per step named `03-2.png`, the settled frame of each step, and `index.json` with step, span, state (`filmed`, `no motion`, `instant`, `unverified`) and wall time.
- Time: play-step.ts drives a step in either direction and is read-only; a `Step` whose `to` comes before `from` presses ArrowLeft. The last moment's time and `window.__deck.busy()` say where a pass got to.
- Behavior: one build, one browser, a few steps at a time. A failed step is reported and the rest carry on; exit 1 at the end if any failed. Each step has a real deadline of 60 s that names the pass, the clock and the last busy probe. `--back` films the reverse of the step. Frames on a sheet are placed by how much changed, not by equal time, always with the first and last, and keep their time labels. A change with no duration shows a before and an after. `decks film <deck> <slide> <click>` keeps its output path and shape.
- Compatibility: `decks film <deck> <slide>` with no click films arrival only today. It now films the slide, so the changelog says so.
- Invalid inputs: `--all` with a slide; `--video` with more than one step is allowed and writes one mp4 per step; `--out` that is a file when a directory is needed.
- Mutations: rebuild per step; stop at the first failure; equal spacing; label by index.
- Out of scope: re-filming only what changed.

### Phase 5: building blocks

Demo: `examples/motion` slides for masked type, the route marker and element camera stops, each also rebuilt from public parts in a deck file.
Depends on: phase 2, phase 3

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | S | packages/motion/src/steps.tsx, packages/motion/src/steps.test.tsx, packages/motion/src/motion.css, packages/motion/src/route-marker.tsx, packages/motion/src/route-marker.test.tsx, examples/motion/slides/92-masked-type.mdx, examples/motion/slides/93-route-marker.mdx, examples/motion/components/OwnMask.tsx, examples/motion/components/PathFollow.tsx, e2e/masked-type.spec.ts | contracts | | astra | merged | deliver/motion-ops-5a | |
| b | M | packages/motion/src/camera.tsx, packages/motion/src/camera.test.tsx, packages/motion/src/camera.module.css, packages/motion/src/shape-morph.tsx, packages/motion/src/shape-morph.test.tsx, examples/motion/slides/94-camera-stops.mdx, examples/motion/components/OwnCamera.tsx, e2e/camera.spec.ts | contracts | | astra | merged | deliver/motion-ops-5b | |

Scaffold: 39e27ac49b94af4c412ee140a970ba1267f152da
Tag: motion-ops-phase-5

Scaffold (orchestrator, after phase 3 lands): `RouteMarker` stub, its export from motion and the published package, its MDX global in `dev/entry.ts`, `component-check.ts` and the click counter (`stops`, counted like `Camera`), `mask` in `StepPreset`, the widened `CameraStop` type, `d3-interpolate` and its types in `packages/motion` and `packages/decks`.

What changed against the ranked list, after reading how the audit decks wrote these by hand:

- The masked heading is not a component. It is a `mask` pose for `enter` and `exit`, so it works on `Step`, `Steps`, `Stagger` and `TextReveal`, and a headline that is there on arrival already gets it from `carry`.
- The object carried between slides on an arc is `Morph` under `carry`, done in 3/b. `Morph` needs no change.
- `Camera`, `ShapeMorph` and the route marker each become a few lines on `useTimeline`, which already caps Back at 0.3 s and turns round from where it is at the speed it had.

#### Lane 5a brief

- Goal: type that rises out of a mask, and a marker that travels a drawn route, without hand-written gsap.
- `mask`: before, the piece sits `rise.clear` percent of its height below a clip that stays still on the page; it rises into place. `exit="mask"` leaves upward through the same clip. Pure CSS in motion.css beside the other poses, `ease.soft` in, `ease.heavy` out; descenders are not cut at rest. A clip cannot ease to `none`, so it rests at insets of zero or less on every side, which cut nothing; `carry` reads those as no clip. A headline swap (`until` on one, `at` on the next, in one grid cell) never shows both legible at once, forward or Back.
- `RouteMarker`: `<RouteMarker d="M..." at={2} stops={[0, 0.4, 1]}>marker</RouteMarker>` inside an `<svg>`. It draws the route up to a fraction of its length and carries its children at the tip. `stops[0]` shows before click `at`, `stops[i]` on click `at + i - 1`, as `Camera` does. The route and the marker come from one number, so they cannot part. No overshoot. A stop outside 0 to 1, or an empty list, throws naming the value. The path takes its stroke from the `<svg>` or group around it, as `ShapeMorph` does.
- Tests: route and marker agree mid-tween, forward and Back; the swap in a browser; long and wrapped `TextReveal`; Arabic by word; a `mask` line leaving and arriving under `carry`, as `e2e/carry-content.spec.ts` checks for `wipe`.
- Mutations: move the clip with the text; take the marker's place from its own tween; rest at a clip that cuts.
- Demo: both slides show the shipped helper and the same thing rebuilt from public parts (`SplitText` with a mask on `useTimeline`; `PathFollow` as it is).
- Out of scope: rotation along the path, text on a path, new curves, docs.
- Review: phase.

#### Lane 5b brief

- Goal: a camera that moves like a camera, and stops an author can name instead of measuring.
- `CameraStop` is `{ x, y, zoom }` as today, or `{ target, zoom? }`, where `target` is a CSS selector inside the camera's content. Without `zoom` the element fills 70% of the frame, never past 4 times. The element is measured in the content's own units, so a slide scale, a preview or an embed gives the same shot. It is measured again when the frame or the content changes size. A selector that matches nothing throws naming it and the stop.
- The move between two stops follows `interpolateZoom` from `d3-interpolate`: a far move pulls back, travels and pushes in, a near one glides, with zoom changing at an even rate for the eye. Duration grows with the distance, 0.6 s to 1.2 s, `ease.heavy`, no overshoot.
- `ShapeMorph` keeps its props. Both run on `useTimeline`: Back in at most 0.3 s, a press mid-move turns from the current pose without a jump in position or speed, a jump of several clicks lands at once.
- Tests: element stop equals the hand-measured one, at two slide scales; the pull-back on a far move; Back; a press mid-move; a stop's element moving after a resize; both missing-target and non-finite errors.
- Demo: a slide that tours three named elements, and `OwnCamera` rebuilding it from `useTimeline` in the deck.
- Mutations: measure in screen pixels; linear zoom; drop the re-measure.
- Out of scope: rotation, depth, easing props, docs.
- Review: phase.

### Phase 6: templates retuned

Tag: motion-ops-phase-6
Demo: one video per batch, each approved by the user before the next batch starts.
Depends on: phase 3, phase 4

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/kit/src/motion-templates/ | contracts | | astra | merged | deliver/motion-ops-6a | |
| b | M | packages/kit/src/data-templates/ | contracts | | astra | merged | deliver/motion-ops-6b | |

What the films of all 26 motion templates show (2026-12-23, `examples/guide-demos` slides 10 to 35):

- `ease.snap` covers 72% of the way in 80 ms. Counts, rings, donuts, bars, plates and cards all jump on the first frames and then creep for half a second. That is the canned look.
- Most entrances fade. Metric cards, team cards, timeline labels, myth-fact, comparison and the photo headline come up out of transparency with a nudge of travel.
- Pieces take turns. One waits for the last to land, at an even spacing, so a beat reads as a list being ticked off.

#### Direction for every template

- Weight: a piece picks up from rest, has a visible middle and lands softly. No piece covers half its way in under 100 ms. Something visible moves by 50 ms.
- One lead per beat, the thing the audience should read. What supports it starts while the lead is still moving, and one small detail lands last.
- Type comes through a mask. Plates, bars, cards and lines grow or slide from the edge they belong to. Opacity alone never brings in anything the audience should look at.
- Spacing in a group is uneven on purpose: it tightens or opens along the group, and the whole spread is capped so eight items take no longer than four.
- A mark and its number are one value: a ring at 60% reads 60%. Counts take `duration.long` with a visible middle. A value never passes its target; an accent that carries no value may, once.
- Each template has one idea of its own that could not be swapped onto another template.
- Limits hold: 1.5 s a beat, Back 0.3 s, a press mid-move turns from the current pose. Resting layouts, props, click counts and copy do not change.
- Curves and durations come from the tokens or `spring()`. A deck file could do the same with public imports.

#### Lane 6a brief

- Goal: the 26 motion templates moved to the direction above.
- Round 1, the sample: `title-reveal`, `stat-burst` and `bar-board` (and `rise-words.ts`, which four others use). Stop there, film them before and after, and hand back. The user approves the feel from that film before anything else changes.
- Later rounds: the rest in batches, each approved from video, from the direction per template below: round 2 Type, round 3 Lists and grids, round 4 Figures.
- `stat-burst`: when `suffix` is a percent sign and the value is between 0 and 100, the ring stops at the value over a faint track of the full circle. Any other number keeps the full ring, which is decoration there.
- Tests: the behaviour the existing tests describe stays; a test that pins an old time or curve value follows the new one. Add: the ring and the number agree mid-beat; no bar or count passes its value; a long title takes no longer than a short one.
- Mutations: ring on its own tween; a bar that overshoots; the spread left uncapped.
- Out of scope: layout, new templates, new props, docs.
- Review: phase.

#### Direction per motion template (used once the sample is approved)

- Type: `lower-third` the plate and the name are one pull, the name uncovered by the plate's edge; `quote-card` lines are spoken, each phrase a little after the last, with the mark planted first; `section-wipe` the band has a leading and a trailing edge at different speeds, and the number rides behind it; `end-card` the rule stretches to the link and the link is what lands last; `word-swap` the old word is pushed out by the new plate; `scramble-text` characters settle from the left with uneven dwell; `command-line` typed in bursts with a caret, the panel never changing width under the text; `myth-fact` the strike is drawn by hand speed across the myth, and only then does the fact rise.
- Lists and grids: `list-cascade` the current line pushes the last one back; `agenda` the marker slides to the current item; `metric-grid` and `team-grid` cards deal out from one edge, not fade in place; `icon-array` the fill runs across the crowd like a wave; `process-flow` the connector pulls the next card out of the last; `timeline-sweep` the dot drives the line and each label is set down as it passes.
- Figures: `stat-compare` the old number hands over to the new along the arrow; `comparison-split` the divider parts the slide; `spotlight` the light closes in from the whole picture; `device-mockup` the device tips upright and its screen wakes; `photo-reveal` a slow push in behind an opening frame; `logo-reveal` the mark unfolds and the name follows out of it; `venn-overlap` circles drift together and the overlap lights when they meet; `donut-build` each slice pushes the sum round, and the callout follows its tip.

#### Lane 6b brief

What the films show: titles cross-fade through each other, the panel stands empty with only its title for 300 to 650 ms, then the marks jump up on `snap` one after another; `gantt` runs 2.0 s and `funnel` and `quadrant` 1.6 s, over the ceiling.

- Goal: the 14 data templates moved to the same direction, in batches approved from video. Round 1: `line-trend`, `column-growth`, `funnel` and `gantt`, with the shared frame (`chart-frame`, takeaway) every template sits in. Round 2: `waterfall`, `stacked-bars`, `slope`, `mekko`, `data-table`. Round 3: `quadrant`, `scatter`, `heat-grid`, `progress-goal`, `market-size`.
- The frame, axes and first marks overlap, so a mark is moving within 150 ms of the title. Every beat ends by 1.5 s.
- A mark, its number and its label are one value. Nothing passes its value.
- One idea each: `line-trend` a pen draws at the speed of the data and the end label rides its tip; `column-growth` columns grow in one swell; `waterfall` each step starts from the level the last one left; `stacked-bars` the upper layer is poured onto the lower; `data-table` rows are ruled in and the figures line up under them; `slope` every line leaves together and they part; `funnel` each stage is squeezed out of the one above; `quadrant` the axes cross and points are thrown out from the crossing; `scatter` points land in the order of the x axis, thickening to the trend; `gantt` bars extend along time, all under one sweep; `heat-grid` heat spreads from the hottest cell; `progress-goal` the fill runs at the goal line and the goal reacts; `market-size` each circle condenses out of the larger one; `mekko` widths are cut first, then heights rise.
- The emphasis beat is one motion: the lit mark takes the accent as the others step back, and the takeaway comes up out of a mask.
- `examples/data-templates` drops its explicit `fade`, so the demo deck shows the default change.
- Tests, mutations and scope as in 6a, for each template with a count.
- Review: phase.

### Phase 7: skill, guide and the two decks

Tag: motion-ops-phase-7
Demo: a fresh agent given only the skill builds a slide that passes the motion report; both decks play.
Depends on: phase 5, phase 6

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | plugins/decks/skills/deck-motion/ | contracts | | astra | merged | deliver/motion-ops-7a | |
| b | M | examples/how-a-key-press-moves/, examples/motion-stress/ | contracts | | astra | merged | deliver/motion-ops-7b | |

#### Lane 7a brief

- Goal: an agent that has read only the `deck-motion` skill and the installed guide makes motion that meets the Spec's bar, checks it with the tools, and writes its own when no helper fits.
- `SKILL.md`: how to decide what moves, how to make it feel made for this slide, and the loop to work in. Its craft section says what this branch learned (below). It names the built-ins as a starting point and custom code as an equal way in.
- `references/motion.md`: facts an agent needs while writing; what it copies from the guide goes, with a pointer in its place. New since it was written: the spring curves and `spring()`, `enter="mask"`, `Stagger`'s `exit`, `Camera` targets, `RouteMarker`, `useMotionMode`, `afterTransition`, `arrivedByBack`, the ref `useTimeline` returns, `defineTransition` with `isLeaving`, `carry`, `motion: "classic"`.
- `references/motion-graphics.md`: a worked custom piece from idea to film, on public imports, that passes `inspect --motion`; copying a template's source; WAAPI or a canvas loop instead of gsap.
- New `references/checking-motion.md`: `inspect --motion` (what each finding means, how to fix it, when it is intended), `film` with `--back`, `--all` and `--video`, how to read a sheet, and an early second press.
- `references/motion-templates.md` belongs to the orchestrator, who updates it when phase 6 ends.
- Craft: weight (picks up from rest, visible middle, soft landing; nothing covers half its way in under 100 ms); one lead per beat, support overlapping it, one small detail last; type through a mask opened 20% past the line box, objects from the edge they belong to and led by that edge, no opacity ramp on anything the audience should look at; uneven, capped spacing in a group; a mark and its number are one value and never pass it; one idea per piece that could not be swapped onto another; something visible within 50 ms; 1.5 s a beat, Back 0.3 s; never a moment with nothing or no headline on screen; Back and a second press start from the visible pose.
- Every code example is compiled and played before it is written down. Every claim about the API is read from the source or the guide.
- Out of scope: docs/, package code, other skills beyond a link that breaks.
- Review: phase.

#### Lane 7b brief

- Goal: `how-a-key-press-moves`, a talk about how Decks turns a key press into motion, remade as the deck that shows the bar; and `motion-stress`, a fixture that holds the hard cases, with a browser test over it. The drafts in `.tmp/` are raw material.
- Built with the 7a skill and the guide alone, as a test of them. The hand-off lists every place where either was wrong, missing or slow to find.
- Review: phase.

## Log

- 2026-12-23: phase 2 review, four findings, and phase 4 review, six, all accepted and fixed by the orchestrator, except that naming a live change in a trace moves to 3/a, which gains the trace files. Phase 2: CountUp counted down on arrival and snapped on a second press; `useStageEntrance` kept stale builders on a hot update; the guide named two curves for a value. Phase 4: film revived cancelled animations and played reversed ones forwards; `slow-back` fired on motion at the limit; slide 1's opening had its own clock; `inspect --motion` had no deadline and hid page errors; a batch took a file name for its directory.
- 2026-12-23: after 4/b merged, film's timing was rebuilt (`step-clock.ts`): each animation is held in the frame it is born, renders and observer callbacks are waited for at every tick, styles are computed after every seek. The agents deck films in 3 minutes, one browser per step. Only 22/1, a live network iframe, is `unverified`.
- 2026-12-23: plan critique, eight findings, all held. Changed: the hold covers position only and lane b owns the store; image waits stay out of `busy()`; video writes to a temporary file; the opt-out has an owner; `useMotionMode` added; public-contract lanes are marked for review. Dropped the lower warp limit for the agents talk: no pixel budget separates a 4K screen (8.3 MP) from a 2x laptop (9.6 MP), so the user decides.
- Phase 2 a and b, phase 3 a and both phase 5 lanes set public API: their briefs carry `Review: lane`.
- 2026-12-23: spike done (`spike/slide-change` at 18e4c0f, report in `<scratchpad>/spike-transitions/`). Recommends keeping the outgoing slide live and a seekable `defineTransition(name, build)`; CSS presets, `story` and `step` stay on View Transitions. Waiting for the user's yes to the video. Orchestrator's notes for the phase 3 brief: about 200 ms pass after the key before anything moves enough to see (start visibly within 50 ms); bullets to chart has a nearly empty moment around 0.6 s; the shared object travels in a straight line unless a custom transition bends it; carry speed as well as position on interruption; `film-capture.ts` waits in real time for `data-deck-transition` to clear once no `::view-transition` animation is left, which would hang on a live transition under the paused clock, so the two kinds must be told apart; wrapped, long, nested and right-to-left text, live canvases, video, focus and duplicate ids are untested.
- 2026-12-23: list approved, "Open by default" added. Spike delegated to Astra on `spike/slide-change`; drivability by gsap is one of its criteria.

- 2026-12-23: 1/a accepted: odd video sizes are padded by one pixel; determinism cases live in `film-capture.test.ts`. The mismatch's cause was Chromium keeping finished snapshots until its next real paint, so the entrance started on a varying virtual frame. The orchestrator added BT.709 tags and a higher quality setting to the encoder.
- 2026-12-23: baseline gate on 356d9ad passes. 1/b lane review: five findings, all accepted and sent back (stale failed import, print images, an untested hold rule, the embed's report after a dropped move, clipped lazy images). The embed one regressed because of the hold, so `embed.ts` joined the lane.
- 2026-12-23: 2/a lane review: five findings, all accepted and sent back (an interrupted entrance vanishes, Back from `gone` at 600 ms for Highlight, Draw and Mark, classic CountUp, two untested rules, a Back test any change satisfies). `mark.tsx` joined the lane.
- 2026-12-23: 2/b fixes checked and merged. Its example slides use local curves; swap in `soft` once 2/a lands.
- 2026-12-23: 2/b lane review: five findings, all accepted and sent back (a jump when the pressed beat has no length, reversal crossing a beat, the Web Animations slide snapping on a second press, an end-pose test that could not fail). The brief was wrong that `Camera` and `ShapeMorph` use `useTimeline`: each runs its own 0.6 s tween both ways, so their Back limit and interruption move to 5/b.
- 2026-12-23: phase 3 critique, eight findings, all accepted: pieces open layout wrappers; `isLeaving` for what only one slide may own; a waiting entrance is cancelled when its slide leaves; the resolved module renders without `lazy`; reverse needs the same click; `restore()` instead of saved styles; stacking contexts dropped during a change; pairs come from `data-deck-morph`.
- 2026-12-23: lane 3/b on the real host at 000374d: 34 films, the look accepted. Lane review: fourteen findings, all accepted and sent back. The main one is a design change: `carry` moves elements with paused Web Animations it seeks, composed with the author's own values, instead of inline styles, because React, gsap and the deck write to the same properties. `defineTransition` keeps `restore` for transitions that do write inline.
- 2026-12-23: lane 3/a handed off at 20f1f8f; the orchestrator fixed film-capture.ts, which read the new `"none"` as true (99331cd). Lane review: fifteen findings, all accepted and sent back (the caption card and the gallery's bloom rules go to 3/b, which owns those files). The largest: a revealed step's own CSS transition ran against the host's clock. Two decisions on top of the design: a hidden window gets no live change, and an element with its own text or paint is never opened, so a Morph inside it is not paired. 3/b merged 3/a's branch and is playing `carry` on the real host meanwhile.
- 2026-12-23: lane 3/b handed off at e2ef0a4 on its own harness; check-lane ok, diff read, films looked at. Not merged: it waits for 3/a, then merges the landing branch and runs on the real host. For that round: a tall item (a nested list) travels 135% of its whole height, so its first line sits on the old row that is still leaving; travel should follow the line height. Check on the host that OpenChart has its box when the arriving slide is measured (it now mounts at `entranceAtMs`), that a chart left before its release comes back when the change is reversed, and the kit's story stages.
- 2026-12-23: phase 3 designed from the spike, with three departures. The slide being left keeps its context instead of getting an outgoing lifecycle, so no component needs a new state. A press on to a third slide hurries the running change to its end (160 ms) instead of blending three slides. Entrances play on their own clock from `entranceAtMs` instead of being seeked by the host.
- 2026-12-23: the user approved the spike's slide change ("the feel is right, make it the default"). Phase 3 is unblocked once phase 2 lands.
- 2026-12-23: phase 1 review, four findings, all fixed by the orchestrator. Film stops its clock and waits in real time (30 s) for images once nothing moves, because `settled()` now waits for them; `window.__deck.loadingImages()` names them, in film's and the captures' timeout messages. The slow-image test now holds the image until the clock stops, and a test reads the ffmpeg arguments.

- 2026-12-23: phase 5 review, the first by Codex, seven findings, all accepted and fixed by the orchestrator, each with a test seen failing first: `ShapeMorph` beside a cut landed on its neighbour (Back, and a click during the morph before it); `Camera` threw from an observer when its element left, kept watching a replaced one, and missed a move caused by a late image; `mask` cut accents and shadows at rest; `Stagger` had no `exit`. The mask now opens as the line lands, through a second registered property. That showed `carry` adding its clip to a line's resting one, which had let 15% of a masked line show since phase 3; the resting clip now steps aside during the change.

- 2026-12-23: the phase 5 gate failed four browser tests. Three asserted the camera's old fixed 600 ms move and now follow its designed flight. Gallery slide 81 had failed about one run in four since phase 3: a chart whose entrance starts as its figure settles measures itself with float noise, worth at most 0.04 px. The pose comparison takes a twentieth of a pixel on boxes and SVG lengths instead of rounding. Lane 5/b had not run `e2e/motion-camera.spec.ts`; a brief that changes a component's timing names every spec that plays it.

- 2026-12-23: the user: browser tests measure within reason, never to an exact pixel. This branch's specs use `near` (`e2e/fixtures/near.ts`), and the rule is in `.claude/rules/testing.md`, so every lane that writes a browser test reads it.

- 2026-12-23: the user approved the template sample ("yes" to the feel for the other 23) and that a percentage's ring stops at its value. 6/a goes on to its Type batch and 6/b starts beside it. Each batch still goes to the user as a film before the next.

- 2026-12-23: the user allowed Opus subagents again. Phase reviews go back to Opus; the lanes stay with Codex.

- 2026-12-23: 6/b round 1 merged (ce771bf): line-trend, column-growth, funnel, gantt and the frame. Filming it in a deck showed three faults outside the lane, fixed by the orchestrator: between two full-panel slides nothing was on screen for about 12 frames (the new figure now starts at 0.14 s, and its headline shows from its first frame); a click during an entrance jumped to its end (it now hurries); and the takeaway swap left no headline for 300 ms (now a push).

- 2026-12-23: 6/a round 2 (Type) merged (458e211): nine templates, type at full colour behind masks instead of opacity ramps over masked pieces. The orchestrator opened the masks of `scramble-text`, `quote-card` and `myth-fact` past the line box, which cut a "g". Both first batches (Type, and 6/b round 1) are with the user as films; the next round of each lane waits for a yes. Those rounds start by merging the landing branch.

- 2026-12-23: the user approved both films. 6/a round 3 (Lists and grids) and 6/b round 2 (waterfall, stacked-bars, slope, mekko, data-table) start.

- 2026-12-23: 6/b round 2 (waterfall, stacked-bars, slope, mekko, data-table) reviewed and merged (8847e54) with nothing sent back. Film with the user; round 3 waits for a yes.

- 2026-12-23: 6/a round 3 (Lists and grids) reviewed and merged (32cb24c). The orchestrator changed `process-flow`: a card slides out from its connector with its own edge leading, where it had opened as a wipe with no edge. Two resting looks changed, both put to the user: `metric-grid` figures in the accent instead of a coloured top edge, `timeline-sweep`'s line ending at the dot. Film with the user; round 4 (Figures) waits for a yes.

- 2026-12-23: the user approved Lists and grids (with both look changes) and 6/b round 2, and no longer needs to approve each look or motion change: the orchestrator judges the films and carries on. 6/a round 4 (Figures) and 6/b round 3 (quadrant, scatter, heat-grid, progress-goal, market-size) start.

- 2026-12-23: the template-source guard, done by the orchestrator. The shipped sources of `word-swap`, `bar-board`, `line-trend` and `scatter` used four names nothing exported, and all of them needed their imports rewritten by hand. The package build now writes public imports into the shipped copies, the kit exports the four names, and `packages/decks/src/template-sources.test.ts` type-checks the copies in a deck.

- 2026-12-23: 6/b round 3 (quadrant, scatter, heat-grid, progress-goal, market-size) merged (dbb119a). The orchestrator changed two after watching the films: `quadrant`'s thrown point is at full size early, since a speck cannot lead the emphasis click, and `scatter`'s points drop onto their values instead of growing in place. Lane 6/b is done.

- 2026-12-23: 6/a round 4 (Figures) merged (89ae234), the best batch so far. The orchestrator brought `spotlight`'s light up over 0.3 s, where the picture had cut in within one frame. Both lanes are done; next, the gate and the phase review.

- 2026-12-23: phase 6 gate passed on b986d3b (4,756 unit, 734 browser). The Opus phase review returned seven findings, all accepted and fixed in 2cc0383: `waterfall`'s value rested faded on a direct open, a press during a chart's entrance made its title jump, `bar-board`, `stat-burst` and `line-trend` cut ink at rest, "N distinct poses" tests that proved nothing, and one wrong path in the guide. Building the title fix, the browser spec caught a title shorter than its takeaway opening a gap in the push. After the gate: chart axis labels readable, and Back within 0.3 s for charts and built-in slide changes (e60702b). Both commits ran the kit suites and the related browser specs; the phase 7 gate covers them in full.

- 2026-12-23: 7/a and 7/b merged. 7/b built both decks from the 7/a skill and the guide alone; its ten doc findings went into the guide and the skills (most by 7/a, the last by the orchestrator). The orchestrator sent the talk back twice from its films: first for an idea of its own, then for eight faults at the seams. Next: the gate, a fresh agent building a slide from the packed skill (the phase's demo), and the final review.

- 2026-12-23: phase 7 demo met. A fresh Codex agent, in an empty project with only the packed package and its skills, built a canal-lock slide: its own SVG, its own slide change, three clicks. The film meets the bar and the motion report's two findings on it were right to keep. A third, a `jump` on a still title, was the web font arriving late; `film` and `inspect --motion` now hold the clock for fonts. Its four doc gaps are fixed.

- 2026-12-23: the final review (Opus) returned 17 findings, all accepted. In the talk: slides that panned in at the zoomed size after 4 to 5 (gsap remembers a killed tween's transform, so transitions now `revert()`), two styles never restored (`restore` now takes gsap's spelling too), two lights on an early second press. For decks upgrading: a deck's own `chart.axis` is kept, and the changelog says two slides are active during `carry`. `story` goes back in 0.3 s. The rest were docs, one false `same-time` finding, and the Back cap on a chart's per-size animation.

- 2026-12-23: final gate passed on c3d7c93 (4,762 unit, 743 browser, tarball, mcpb). All example decks play through `inspect --motion` without errors. Waiting on the user's yes to merge to main.

## Follow-ups
- Specs older than this plan that hold a measured box to 0.05px (`toBeCloseTo(x, 1)` in `layouts`, `live-term-render`, `motion-template-placement`, `transition-presets`) move to `near` when next touched.
- 2026-12-23: phase 3 review, seven findings. Fixed: a line with a resting clip (`wipe`) stayed visible through `carry`; a Markdown image was cut like a line of type; a shared object flew over the above layer, credit and laser; a slide's own background transition ran against the host; a change ended inside `build` leaked its track and frame loop; the motion report read `opacity(1e-05)` as opaque. The seventh (StoryStage replays a waiting entrance on Back) does not happen: traced frame by frame, the entrance starts before the slide can leave. Its other half was taken: the three copies of the "came back" check are now `arrivedByBack()` in motion, public.
- 2026-12-23: the phase gate caught two tests written before `carry` was the default for a plain deck. Every deck the CLI builds loads motion, so the `fade` fallback is only for the bare runtime. `carry` now reads an inset of zero or less on every side as no clip, which phase 5's `mask` pose rests at.
- 2026-12-23: the user asked for Codex agents for every subagent from here on, so reviews and critiques go to Codex too.
