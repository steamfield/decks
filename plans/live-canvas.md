# Plan: live-canvas

Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.claude/plugins/cache/claude-essentials/ce/6.4.0/shared/scripts/plan_graph.py
Started: 2026-12-27 18:10. Timebox: none. Landing branch: deliver/live-canvas, in `/Users/riley/Projects/decks-live-canvas`.
Gate: `rr rd-check` (baseline time in the Log). Filtered tests: `rr rd-test <path>`, `rr rd-e2e -- <spec>`. Typecheck: `bun run typecheck`. Lint: `bun run lint`.
Runner: `rr`. No Vitest or Playwright on this machine, except checks that need the Mac's GPU.
Worktree setup: `bun install --frozen-lockfile`.
Suppressions: `biome-ignore`, `@ts-expect-error`
Manifests: `decks.json`

The spec is [RFC 0014](../docs/rfcs/0014-live-canvas.md). This plan adds lanes, module boundaries and what Riley asked for on 2026-12-27; where the two differ, this plan wins.

## Spec

Agents that build a live 3D or physics slide can see it running (`decks shot --live`, `decks film --seconds`), find out how it fails on other machines (`decks stress`), follow a skill that covers a scene from mock to last check (`deck-scenes`), and use a canvas host so they don't write the opening, still and slow-machine code again (`createLiveCanvas`).

In scope:

- RFC phases 1 to 3, except item 10.
- From Riley, 2026-12-27: a QA phase at the end. Two more example decks ship, one built by me and one by Codex Astra, both with the new tools and the skill. A separate Astra agent does QA on the tools and reports back.
- Lanes are split about evenly between Opus builders and Codex Astra (`gpt-6.3-astra`, high effort).

Out of scope:

- Item 10, merging the room onto the host. The RFC holds it until after 2027-03-05. The trial port runs on a branch and isn't merged.
- Everything under "Out" in the RFC's Scope.
- Releasing. The host's release also waits for a Windows laptop (RFC open question 2). CHANGELOG entries are written.

Assumptions, which Riley can override:

- The RFC's open questions 1 and 3 take their recommended answers: `stress`, `createLiveCanvas`, `useLiveCanvas`.
- The physics deck of RFC phase 2 is a third new example, beside the two from the QA phase.
- `film --seconds` takes whole seconds. Click 0 means the same as no click.
- "After 10 s without a drawing" in `film --seconds` is 10 s of the page's clock. That clock stands still while a script or a fetch is on its way, so neither the limit nor the deck's own timeouts depend on how busy the machine is. A request gets 30 s of real time. In `shot --live` and `stress` the 10 s are real time.
- `shot --live` has no normal run to compare with, so its `still` means that the canvas draws nothing and the slide isn't one flat colour. It exits 1 either way.
- `stress` has one option, `--out` (default `stress.png`).

Error model:

- Everything a user can fix is a `DeckError`, printed as `decks <command>: <message>`, exit 1.
- `shot --live` writes the picture first, then exits 1 with the answer in the message.
- `stress` finishes every condition, writes the sheet, prints every line, and only then exits 1 naming the pictures that failed. A page that crashes in one condition is a line in the report and never stops the rest. A failure of the tool itself (no Chromium, a build error, an unwritable path) stops it.
- A page that stops answering is given up on after a minute without progress, as `film` does today (`film-deadline.ts`), and is a `blank` line in `stress`.
- `shot --live` and `film --seconds` fail on any page or console error, as `shot` and `film` do, naming it. `stress` fails on an uncaught page error and only prints console errors.
- A slide that threw while rendering is `blank`, with the framework's message. The framework catches that error and shows its text, which would otherwise count as a still.
- Host: a failure to open, a throw in `draw`, or a lost context is one `console.warn` with the cause, and the still.

## Contracts (scaffold commit)

Layout, in `packages/node/src/`:

    dev/scene.ts                 finds the canvas of the active slide, shows it alone, takes that picture
    dev/pixels.ts                reads screenshots: nothing, flat or picture; the share of pixels that changed
    dev/scene-state.ts           what a scene is showing now, and the wait for it to show something
    dev/live-shot.ts             the picture and the answer of shot --live
    dev/scene-decks.test-support.ts  the small fixture scenes every tool is tested on
    dev/film-seconds.ts          opens a scene on the step clock and films it for a set time (phase 2, lane a)
    dev/stress-conditions.ts     what each condition does to a page (phase 2, lane b)
    dev/stress-answer.ts         turns one picture's measurements into live, still, blank or check; pure (lane b)
    dev/stress.ts                runs the conditions on one slide and returns the report (lane b)
    cli/commands/shot.ts         gains --live
    cli/commands/film.ts         gains --seconds (phase 2, lane a)
    cli/commands/stress.ts       arguments, the build, printing and the exit code (phase 2, lane b)

```ts
// dev/scene.ts
export type SceneKind = "webgl" | "webgpu" | "worker" | "2d";
export interface Scene { kind; boxes; lost; asked; crash }          // see the file
export function watchScene(page: Page, gpu = true): Promise<void>;  // before navigation; false refuses WebGL and WebGPU
export function loseContexts(page: Page): Promise<number>;
export function findScene(page: Page, kind?: SceneKind): Promise<Scene>;
export function sceneShot(page: Page, part: "scene" | "rest", kind?: SceneKind): Promise<Buffer>;
// dev/pixels.ts
export type Drawing = "nothing" | "flat" | "picture";
export interface PixelReader { drawing(shot, boxes); isFlat(shot); changed(before, after); close() }
export function openPixelReader(browser: Browser): Promise<PixelReader>;
```

How a canvas is judged: everything on the page but the scene's canvases is hidden, a colour no scene uses goes behind them, and the picture is read inside each canvas's box. All backdrop is `nothing`. One other colour is `flat`. Anything else is `picture`. Several canvases on a slide are judged together, and one picture is enough.

Inside a rounded or clipping parent, only the largest rectangle that shows is read, or solid black in a card with round corners would count as a picture.

The phase 2 scaffold makes the changes both lanes would share: `launchBrowser("cpu")` in `browser.ts`, uncaught errors apart from console errors in `openPreviewPage`, captions as text in `contact-sheet.ts`, and `stress` registered in `cli-command.ts` with a stub.

The host, in `packages/motion/src/live-canvas/`, is fixed when phase 4 starts, after the physics deck:

    pacer.ts             how many pixels to draw, from how long frames take; pure
    live-canvas.ts       createLiveCanvas: opening, the still's timer, the frame loop, failure
    use-live-canvas.ts   the hook: which slide has the canvas, and what it is told

## Phases

### Phase 1: an agent can see whether a scene is running (MVP)

Demo: `bun run decks shot ax 19 --live`
Test cases, each against a built fixture deck:

- `live`: a ball on a white page, a ball on artwork, a 2D canvas, a scene that loads a file `settled()` knows nothing about and draws after it arrives, and a slide whose settle probe never ends.
- `blank`: solid black behind a headline and an SVG; a lost context; a slide that throws while it renders.
- `still`: a scene that removes its canvas and shows a picture when WebGL is missing.
- A slide with no canvas is refused by name. `--live` still refuses an unknown slide or click as `shot` does.
- The page looks the same after the scene was shown alone, on a slide that fades every property.
- A 2D chart beside a WebGL canvas isn't the scene.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/dev/scene.ts, packages/node/src/dev/pixels.ts, packages/node/src/dev/scene-state.ts, packages/node/src/dev/live-shot.ts, packages/node/src/dev/scene-decks.test-support.ts, packages/node/src/dev/scene.test.ts, packages/node/src/cli/commands/shot.ts, packages/node/src/cli/commands/shot-live.test.ts | contracts | | inline | merged | | the cases pass and slide 19 of `ax` is live on the Mac |

### Phase 2: an agent can film a running scene and break it

Demo: `bun run decks film ax 19 1 --seconds 5` and `bun run decks stress ax 19`
Depends on: phase 1

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/dev/film-seconds.ts, packages/node/src/dev/film-seconds.test.ts, packages/node/src/cli/commands/film.ts, packages/node/src/cli/commands/film-seconds-cli.test.ts, packages/node/src/dev/play-step.ts | contracts, packages/node/src/dev/film-step.ts, packages/node/src/dev/step-clock.ts | | astra | pending | | its tests pass and two films of the room match |
| b | M | packages/node/src/dev/stress.ts, packages/node/src/dev/stress-conditions.ts, packages/node/src/dev/stress-answer.ts, packages/node/src/dev/stress-answer.test.ts, packages/node/src/dev/stress.test.ts, packages/node/src/cli/commands/stress.ts, packages/node/src/cli/commands/stress-cli.test.ts | contracts, packages/node/src/dev/browser.ts, packages/node/src/cli/commands/shot.ts | | opus | pending | | its tests pass and the two real decks give the RFC's evidence table |

Inline while they run: `docs/guide/cli.md`, `agents.md`, "Custom motion" in `motion.md`, `CHANGELOG.md` (RFC item 4).

### Phase 3: a skill, tested on a physics deck

Demo: `bun run decks dev <the physics deck>`
Depends on: phase 2

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | plugins/decks/skills/deck-scenes/ | RFC section 3 | | inline | pending | | the Blender and timing scripts run |
| b | M | examples/physics/ | only the packed package and the skill | | opus | pending | | RFC item 6; the findings are written into the RFC |

Lane b runs in an empty folder outside the repo, after lane a, and gets no pointer to the room, the night drive or the RFC. I copy the deck in and register it.

### Phase 4: the host

Demo: a fixture deck on the host, stressed with no `blank`
Depends on: phase 3

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/motion/src/live-canvas/ | RFC section 4, examples/agent-experience/scene/live-room.ts, examples/agent-experience/scene/pacer.ts | | opus | pending | | every row of the RFC's host table has a test |
| b | S | e2e/live-canvas.spec.ts, e2e/fixtures/live-canvas/ | RFC item 7, the host's contract | | astra | pending | | what jsdom can't show has a browser test |

Lane a has `review: lane`, because it is a public API. Lane b starts when lane a has landed. I add the exports to `packages/motion/src/index.ts`.

### Phase 5: decks on the host

Demo: `bun run decks dev agents`, cover to close and back
Depends on: phase 4

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | examples/building-for-agents/, e2e/building-for-agents.spec.ts | the host, RFC item 9 | | opus | pending | | RFC item 9 |
| b | M | examples/physics/ | the host | | astra | pending | | the deck is on the host and `stress` has no `blank` |

First, before either lane, the room is ported on a branch as a trial (RFC item 8). Inline while they run: the guide section (item 11).

### Phase 6: QA by the agents it is for

Demo: the two new decks, and Astra's report
Depends on: phase 5

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | examples/qa-opus/ | the guide and the skill | | inline | pending | | the deck ships, with a list of what got in my way |
| b | M | examples/qa-astra/ | the guide and the skill | | astra | pending | | the deck ships, with a list of what got in its way |

Each deck is renamed for its subject once it has one. A third agent, Astra, then does QA on the tools as a user, on all the decks with a scene, and reports. Its findings and both lists are triaged like review findings and fixed before the final review.

## Log

- 2026-12-27: `scene.ts` and `pixels.ts` were tried on slide 19 of `agent-experience` and slide 1 of `building-for-agents` before the contracts were written. Both answered `picture` from the first frame the canvas drew, with the page's words and artwork gone from the picture.

- 2026-12-27, baseline gate: 9 min 41 s, 19 of 20 parts passed. The first browser shard ran on `prod` for 8 minutes with tests of 1 to 2 minutes each and 18 timeouts; the other nine took 1 to 2 minutes. The host was overloaded, so a failure there is read twice.
- 2026-12-27, plan critique (Opus): eight findings. Applied: the clock held while requests are in flight, clip-aware boxes, `loseContexts` and refusing WebGL in the contract, what each tool does with page errors and hangs, shared files moved to the phase 2 scaffold, the host's browser tests in the host's phase, the room's trial before the ports. Rejected: moving `stress-answer.ts` to phase 1, because `shot --live` has no normal run to compare with. Rejected: a race in holding requests for the slow load. Every request waits while the page is asked whether its slide has mounted, and an effect's import can't be made before that; phase 2 tests it.

## Follow-ups

- RFC item 10: merge the room onto the host after 2027-03-05.
- RFC open question 2: a Windows laptop before the host is released.
