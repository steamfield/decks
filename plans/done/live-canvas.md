# Plan: live-canvas

Status: done, merged to main 2026-12-28.
Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.claude/plugins/cache/claude-essentials/ce/6.4.0/shared/scripts/plan_graph.py
Started: 2026-12-27 18:10. Timebox: none. Landing branch: deliver/live-canvas, in `/Users/riley/Projects/decks-live-canvas`.
Gate: `rr rd-check` (baseline time in the Log). Filtered tests: `rr rd-test <path>`, `rr rd-e2e -- <spec>`. Typecheck: `bun run typecheck`. Lint: `bun run lint`.
Runner: `rr`. No Vitest or Playwright on this machine, except checks that need the Mac's GPU.
Worktree setup: `bun install --frozen-lockfile`.
Suppressions: `biome-ignore`, `@ts-expect-error`
Manifests: `decks.json`

The spec is [RFC 0014](../../docs/rfcs/0014-live-canvas.md). This plan adds lanes, module boundaries and what Riley asked for on 2026-12-27; where the two differ, this plan wins.

## Spec

Agents that build a live 3D or physics slide can see it running (`decks shot --live`, `decks film --seconds`), find out how it fails on other machines (`decks stress`), follow a skill that covers a scene from mock to last check (`deck-scenes`), and use a canvas host so they don't write the opening, still and slow-machine code again (`createLiveCanvas`).

In scope:

- RFC phases 1 to 3. Item 10, the room onto the host, was out until Riley asked for it on 2026-12-28 as the host's pilot.
- From Riley, 2026-12-27: a QA phase at the end. Two more example decks ship, one built by me and one by Codex Astra, both with the new tools and the skill. A separate Astra agent does QA on the tools and reports back.
- Lanes are split about evenly between Opus builders and Codex Astra (`gpt-6.3-astra`, high effort).

Out of scope:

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
- A page that stops answering: every wait inside `scene.ts` ends after 20 s with a `DeckError` (`answered`). Wrap any other `page.evaluate` or `page.screenshot` a tool makes in `answered` too. `film --seconds` also keeps `film-deadline.ts`'s minute without progress. In `stress` it is a `blank` line with that message.
- A deck mounts the slides either side of the one shown, so a neighbour's console errors are on the page too.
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
    dev/stress-look.ts           measures one picture of a slide under a condition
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
export function answered<T>(work: Promise<T>): Promise<T>;          // DeckError after 20 s without an answer
// dev/scene-state.ts
export function sceneState(page, pixels, kind?): Promise<SceneState>;          // one look: Scene plus drawing
export function waitForScene(page, pixels, kind?, patience = 10_000): Promise<SceneState>;
export function settle(page: Page, ms: number): Promise<void>;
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

Tag: live-canvas-phase-1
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
Scaffold: 906bcbbf12984f5cda56798994163f024b94ea0e
Tag: live-canvas-phase-2

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/dev/film-seconds.ts, packages/node/src/dev/film-seconds.test.ts, packages/node/src/cli/commands/film.ts, packages/node/src/cli/commands/film-seconds-cli.test.ts, packages/node/src/dev/play-step.ts | contracts, RFC section 1, packages/node/src/dev/film-step.ts, packages/node/src/dev/step-clock.ts | | astra | merged | deliver/live-canvas-2a | its tests pass and two films of the room match |
| b | M | packages/node/src/dev/stress.ts, packages/node/src/dev/stress-conditions.ts, packages/node/src/dev/stress-answer.ts, packages/node/src/dev/stress-answer.test.ts, packages/node/src/dev/stress.test.ts, packages/node/src/cli/commands/stress.ts, packages/node/src/cli/commands/stress-cli.test.ts | contracts, RFC section 2, packages/node/src/dev/browser.ts, packages/node/src/cli/commands/shot.ts | | opus | merged | deliver/live-canvas-2b | its tests pass and the two real decks give the RFC's evidence table |

Inline while they run: `docs/guide/cli.md`, `agents.md`, "Custom motion" in `motion.md`, `CHANGELOG.md` (RFC item 4).

#### Lane 2/a brief: `decks film --seconds`

- Goal: `decks film <deck> <slide> [click] --seconds N` films a scene for N seconds of page time, whether or not the slide ever settles, as one contact sheet. RFC 0014 section 1 is the spec, with the changes below.
- Interface: `filmSeconds(settings: { built: string; dir: string; viewport: { width: number; height: number }; count: number; seconds: number }, slide: number, click: number, out: string): Promise<void>` in `dev/film-seconds.ts`. It uses `openBuiltPage`, `installStepClock`, `stepClock`, `catchUp`, `watchScene`, `findScene`, `sceneState`, `openPixelReader`, `frameTimes`, `contactSheet` and `withDeadline` as they are. `play-step.ts` may export its existing `press`; nothing else in it changes.
- Behavior:
  - No click, or click 0: opens the slide directly. Time 0 is the first page frame on which the scene draws a picture (`sceneState(...).drawing === "picture"`).
  - Click n > 0: opens the slide at click n - 1, waits for the first drawing, runs the clock 2 s, presses the key with `press`, and time 0 is the press.
  - Loading: page time moves one 16 ms frame at a time, with `catchUp` after each. It does not move at all while a script, fetch or xhr request is in flight (count them from Playwright's `request`, `requestfinished` and `requestfailed` events, listening from before navigation). Otherwise the deck's own timeouts, such as "show a still after 1.2 s", run out while a file loads, and how far depends on the machine. A request in flight for 30 s of real time is a `DeckError` naming its URL.
  - No drawing after 10 s of page time: `DeckError` `Slide 3 drew nothing on its canvas in 10 s of loading. Look at it with decks shot <dir> 3 --live.` When `findScene` finds no canvas and nothing asked for one, say instead that the slide has no canvas and that film without `--seconds` films its motion.
  - A slide that threw (`findScene(...).crash`) or a page or console error is reported at once as film reports one today: `Cannot film <dir>: <errors>`.
  - Filming: moves the same clock in steps of at most 250 ms to each frame's time, then `catchUp`, then `clock.seek`, then a screenshot. Never waits for `settled()`. Keep one continuous page time for `seek` and subtract the start for the captions: CSS animations already running are placed by it.
  - One pass. Frames at `frameTimes(seconds * 1000, count)`, captioned `<n> ms`. `--frames` keeps its range of 2 to 24 and default of 6. `--out` defaults to `film.png`, and the command prints the path like film does.
- Entry points: `film.ts` `args`, the `commandPositionals` options in `setup`, and `run`. `runJobs`, `filmStep` and `filmPlan` are untouched.
- Invalid inputs, each a `DeckError`: `--seconds` not a whole number from 1 to 30 (`Invalid --seconds "31". Use a whole number from 1 to 30.`, also for `-1`, `2.5`, `abc`); with `--all`, `--back` or `--video` (`Cannot combine --seconds and --video. Remove one.`); without a slide; an unknown slide or click, in the words film uses now.
- Test cases (fixture deck `scenes`, through `captureFixture`'s built directory, `inject("captureDecks").scenes`; `film-seconds.test.ts` is already in the capture project):
  - The square of `loose on white` is where its equation puts it in every frame: `SQUARE` in `scene-decks.test-support.ts`, canvas pixels scaled to the frame, within one 16 ms frame's travel plus a pixel.
  - Two films of it are identical, frame by frame.
  - `busy`, whose probe never ends: 15 s without a click, and click 1. The frames after the click show the click's text.
  - Slide 1 works.
  - `loads` with `model.txt` answered late: the film still starts at the square's start, and a deck timeout (`careful`, still after 1 s) doesn't run out while the request is held.
  - No canvas, a scene that never draws (`black`), and `throws`: the messages above.
  - Each invalid input, through `runDecks`.
- Mutations the tests must catch: page time moving while a request is in flight; time 0 at navigation instead of the first drawing; the 2 s before a click left out (the square is then 120 canvas pixels short); frames taken before the clock reaches their time.
- Out of scope: `--video`, several slides in one run, filming the change from the slide before, MCP.
- Done when: `rr rd-test packages/node/src/dev/film-seconds.test.ts packages/node/src/cli/commands/film-seconds-cli.test.ts packages/node/src/cli/commands/film.test.ts packages/node/src/dev/play-step*.test.ts packages/node/src/dev/film-capture.test.ts` passes, with typecheck and lint. On this Mac: film slide 19 of `ax` with click 1 for 5 s, slide 1 of `ax` for 8 s and slide 1 of `agents` for 10 s, each twice; compare the sheets' bytes; report which match and how long each took. If one doesn't match, find the cause in the scene's code and report it. Don't change the decks.

#### Lane 2/b brief: `decks stress`

- Goal: `decks stress <deck> <slide> [click]` opens one slide under conditions this machine doesn't have, writes one labelled sheet and prints a line per picture. RFC 0014 section 2 is the spec, with the changes below.
- Interface: `dev/stress.ts` exports `stressSlide(built: string, slide: number, click: number): Promise<StressLine[]>`, where a line is `{ condition: string; answer: "live" | "still" | "blank" | "check" | "skipped"; detail?: string; fps?: number; moving?: boolean; picture?: Buffer; uncaught: string[]; logged: string[] }`. `dev/stress-conditions.ts` holds what each condition does to a page. `dev/stress-answer.ts` is a pure function from measurements to an answer. `cli/commands/stress.ts` parses, builds, prints, writes the sheet and sets the exit code. Use `watchScene`, `findScene`, `sceneShot`, `sceneState`, `waitForScene`, `settle`, `loseContexts`, `openPixelReader`, `launchBrowser("cpu")`, `startPreview`, `openPreviewPage` (`uncaught` apart from `errors`) and `contactSheet` as they are.
- Conditions, in this order, each on a page of its own at 1280 x 720 unless it says otherwise:
  - `normal`. If it isn't live, stop with `DeckError`: the scene doesn't run on this machine, why, and that there is nothing to compare with. A slide without a canvas is refused in the words `shot --live` uses. The kind of scene found here is passed to every later look.
  - `hidden, then shown`: `document.hidden` and `visibilityState` say hidden and `requestAnimationFrame` callbacks are kept back, from before the page loads until 5 s after; then both come back, with `visibilitychange`. Once the scene draws, the page is hidden for 1 s more and shown again. The first half catches a scene that gave up while hidden, the second one that stops and never restarts. Playwright's `waitForFunction` polls on animation frames, so check that opening a page still works while they are kept back.
  - `slow load, still loading` and `slow load, loaded`: script, fetch and xhr requests made after the slide has mounted are held; images, fonts and styles aren't. Route every request from the start. For each script, fetch or xhr, ask the page whether the active slide has mounted (an element child of `[data-deck-active]` that is not a `[data-deck-layer]`), let it go when it hasn't, and hold it when it has. A request made in a mount effect can't be asked about before its slide is in the page. First picture 4 s after the slide mounts, the second after letting go. A slide that asks for nothing still gets both.
  - `on the CPU`: a browser from `launchBrowser("cpu")`. After the first drawing let it run 3 s before measuring, because a deck may decide the machine is too slow.
  - `no WebGL`: `watchScene(page, false)`. Skipped for a 2D scene, and for one in a worker, whose context is out of reach.
  - `context lost`: `loseContexts` once the scene draws. Skipped, with the reason, for 2D, WebGPU and worker scenes and when it returns 0.
  - `1920x1080`, `1024x768`, `390x844`: one page, resized in turn from 1280 x 720. Two pictures each, `1920x1080, at once` and `1920x1080`, a second later.
- After a condition is applied, wait for `settle` (bounded) and at least 1 s, so a still has faded in; don't wait 10 s for a canvas that can't draw. Measure: what the canvas draws; the slide without the canvas; the whole slide, which is the picture on the sheet; two scene pictures at least 500 ms apart, for `moving`; and frames a second from `requestAnimationFrame` over about a second, for at least two frames and at most 5 s.
- Answers, first match wins:
  - The slide threw while rendering (`crash`): `blank`, with the message.
  - A canvas showing a lost context: `blank`, `the canvas is on the slide with a lost context`.
  - A picture: `live`, with the frame rate, and `not moving` when the normal run moved and this one doesn't.
  - One colour, and hiding the canvas changes the slide: `blank`, `the canvas draws a single colour`. When hiding it changes nothing it is covered, and counts as drawing nothing.
  - Nothing, and the slide without the canvas differs from the normal run's: `still`. "Differs" means more pixels than the normal run differs from itself between two pictures taken a second apart, because a deck may have film grain or a clock.
  - Nothing, and the slide is one flat colour: `blank`, `nothing is on the slide`.
  - Nothing else: `check`, `the canvas draws nothing; look at the sheet`.
  - At another window size the comparison needs a normal run at that size. Open one only when the canvas isn't drawing.
- Output: aligned lines as in the RFC (`slide 19  on the CPU   live   2 fps`; with a click, `slide 19 click 1`), console errors under the lines they belong to, then the pictures answered `check`, then the sheet's path. Exit 1 through a `DeckError` that names the failing pictures and the sheet, when any answer is `blank` or any page had an uncaught error. The sheet is written and every line printed first.
- Error model: an uncaught error before the deck starts makes `openPreviewPage` throw a `DeckError`; that is this condition's `blank` line, not the end of the run. A page that stops answering (`answered` in `scene.ts` throws a `DeckError` after 20 s) is a `blank` line with that message, and closing it must not hang the run. A build error, no Chromium (`MissingChromiumError`) or an unwritable `--out` ends the run with a `DeckError`. Close every page, browser and server in `finally`.
- Invalid inputs, each a `DeckError`: unknown slide or click in the words `shot` uses, an extra positional, an unknown flag.
- Test cases. `stress-answer.test.ts`: one row per answer above and the near miss beside it. `stress.test.ts` (already in the capture project), fixture scenes from `scene-decks.test-support.ts`, run side by side with `it.concurrent`, comparing the whole list of condition and answer pairs:
  - `careful`: every condition live, but still while loading, without WebGL and with its context lost.
  - `loose on white`: blank without WebGL and with its context lost, live otherwise.
  - `loose on artwork`: `check` without WebGL, blank with its context lost.
  - `careful in words`: still where `careful` is, although its fallback is one line of text.
  - `careful after logging`: still without WebGL, with the logged error on that line and no failure.
  - `pauses for good`: `hidden, then shown` is live and not moving.
  - `2d`: `no WebGL` and `context lost` are skipped with a reason.
  - `imports` and `loads`: blank while loading, live once loaded.
  - `black`: refused, because it isn't live to begin with.
  - Frame rates are asserted to be numbers above 0, never a threshold.
  - `stress-cli.test.ts`, through `runDecks`: the printed lines, the sheet file and exit code of one deck that passes and one that fails, and each invalid input.
- Mutations the tests must catch: holding every request from the start (the slide never mounts); not restoring animation frames after the second hiding; comparing with the canvas still in the picture; a lost context counted as a picture because Chrome draws an icon.
- Out of scope: a whole deck in one run, other browsers, options beyond `--out`, a JSON output.
- Done when: `rr rd-test packages/node/src/dev/stress.test.ts packages/node/src/dev/stress-answer.test.ts packages/node/src/cli/commands/stress-cli.test.ts packages/node/src/cli/cli-usage.test.ts` passes, with typecheck and lint. On this Mac, `bun run decks stress ax 19` and `bun run decks stress agents 1` give the answers in the RFC's evidence table ("From a test on December 27"); look at both sheets, and paste both outputs into the report.

### Phase 3: a skill, tested on a physics deck

Demo: `bun run decks dev <the physics deck>`
Depends on: phase 2
Scaffold: e661339626d68cdc3f68f086bf10be38343b1312
Tag: live-canvas-phase-3

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | plugins/decks/skills/deck-scenes/ | RFC section 3 | | inline | merged | | the Blender and timing scripts run |
| b | M | examples/hanging-arch/ | only the packed package and the skill | | opus | merged | | RFC item 6; the findings are written into the RFC |
| c | M | packages/node/src/dev/stress.ts, packages/node/src/dev/stress-conditions.ts, packages/node/src/dev/stress-look.ts, packages/node/src/dev/stress-answer.ts, packages/node/src/dev/stress-answer.test.ts, packages/node/src/dev/stress.test.ts, packages/node/src/dev/stress-press.test.ts, packages/node/src/dev/pixels.ts, packages/node/src/dev/scene.ts, packages/node/src/dev/scene-decks.test-support.ts, packages/node/src/cli/commands/stress.ts, packages/node/src/cli/commands/stress-cli.test.ts | the brief below | | astra | merged | deliver/live-canvas-3c | `stress` names the fault that every command passed on the arch deck |

Lane b runs in an empty folder outside the repo, after lane a, and gets no pointer to the room, the night drive or the RFC. I copy the deck in and register it. Lane c was added after lane b's report.

#### Lane 3/c brief: `stress` reaches the click by pressing

- Why: the physics deck's worst fault passed every command. Opening slide 4 at click 1 looked right. Pressing to it left the wooden frame stuck halfway down for good, because the loop that moved it stopped once the stones were at rest. Reaching a click by pressing and by opening it are two paths through a scene, and nothing compared them.
- Goal: `decks stress` also reaches the slide and click by a key press, and by three quick presses, and says when the slide doesn't end up looking as it does when it is opened there. It also says when a scene draws fewer pixels than normal to keep up.
- New condition, after `normal` and before `hidden, then shown`, with two pictures on one page, `after a press` and `after quick presses`:
  - The page opens one step before the asked position: the same slide a click earlier, or for click 0 the last click of the slide before. Take the step from the code `film` plans its steps with, so a hidden slide is treated the same way. For slide 1 click 0 both pictures are `skipped`, `nothing comes before the first slide`.
  - Wait for the scene to draw if the slide it opens on has one (it may have none, and that isn't a failure: don't wait 10 s for a canvas that was never asked for), then rest, then press ArrowRight. Rest here waits for `settled()` for up to 12 s, since a simulation may run for 6 s, and at least 1 s. First picture.
  - Then ArrowLeft, 200 ms, ArrowRight, 200 ms, ArrowLeft, 200 ms, ArrowRight, rest. Second picture. The page must end at the asked position: check the hash, as `press` in `play-step.ts` does.
- Comparison: the picture of the whole slide against the normal run's whole slide at rest. A scene that never stops moving, film grain, a drifting sun: none of these may count. Shrink both pictures to about 160 x 90 and take the share of those pixels in which a colour channel is off by more than 40 of 255. Put it in `PixelReader` beside `changed`. The normal run's own share, between two pictures at least a second apart, is the noise. The answer is `check`, `doesn't look as it does when opened at this click`, when the share is above the noise by more than a margin you calibrate on the real decks below. Start with 1%. It never fails the command: a scene may be meant to differ. `blank` and `still` answers stay as they are, and win.
- The drawn size: a `live` line whose canvas has fewer pixels than the normal run's canvas at the same window size adds it, as in `41 fps, drawing 941x529`. `findScene` can report the drawing buffer's size (`canvas.width` and `height`) for the scene's largest canvas. Leave it out for a canvas in a worker. At other window sizes there is no normal run to compare with, so say nothing there.
- After the lines, always print `Look at every picture. "live" only means that the canvas drew something.` before the sheet's path. The list of `check` pictures stays above it.
- Interface: `stressSlide` gains what it needs to know about the step before, from `cli/commands/stress.ts`, which has the slides. Conditions keep the shape they have, extended as little as possible.
- Test cases:
  - A fixture slide whose scene ends somewhere else when it is pressed to than when it is opened there: `check` with the new words on both pictures. Its near miss, a scene that moves for a second after the press and ends where opening it does, is `live` on both, as is one that is right after a slow press and wrong after quick ones, on the first picture only.
  - `careful`, `loose on white` and the other rows of `stress.test.ts` get the two new conditions. `loose on white` starts its square again each time it opens, so it is a moving scene that mustn't be called different: if it is, the noise measure is wrong.
  - Slide 1 click 0 skips both. Click 0 of a later slide presses from the slide before, whose last click may not be 0.
  - A scene that halves its canvas on the CPU prints its size. One that doesn't, prints none.
  - The printed lines and sheet in `stress-cli.test.ts`.
- Mutations the tests must catch: comparing with the page's own first picture instead of the normal run's; pressing from click 0 instead of the click before; dropping the noise from the comparison; leaving out the last ArrowRight.
- Calibration, on this Mac (it has a GPU): run `bun run decks stress` on `arch 4 1`, `arch 2 1`, `arch 3`, `ax 19`, `ax 19 1`, `ax 5` and `agents 1`. None may say `doesn't look as it does`. Then put the fault back without committing it: in `examples/hanging-arch/scene/player.ts`, change `if (run.sim.rested && (run.name === "sway" || shown.frame <= DROPPED))` to `if (run.sim.rested)`, and `arch 4 1` must say it. Report the shares you measured for all of them.
- Out of scope: `--all`, a mark for stills in the page, any new option, the docs (I write them), other conditions.
- Done when: `rr rd-test packages/node/src/dev/stress.test.ts packages/node/src/dev/stress-press.test.ts packages/node/src/dev/stress-answer.test.ts packages/node/src/dev/scene.test.ts packages/node/src/cli/commands/stress-cli.test.ts packages/node/src/cli/commands/shot-live.test.ts` passes, with typecheck and lint, and the calibration holds. If a file goes over 250 lines, say so; `stress.test.ts` may be split into `stress-press.test.ts`.

### Phase 4: the host

Demo: a fixture deck on the host, stressed with no `blank`
Depends on: phase 2
Scaffold: 3de1eac211b850298d8e7ba936567c3d56c825be
Tag: live-canvas-phase-4

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/motion/src/live-canvas/ | RFC section 4, examples/agent-experience/scene/live-room.ts, examples/agent-experience/scene/pacer.ts, examples/hanging-arch/scene/stage.ts | | opus | merged | deliver/live-canvas-4a | every row of the RFC's host table has a test |
| b | S | e2e/live-canvas.spec.ts, e2e/fixtures/live-canvas/ | RFC item 7, the host's contract | | astra | merged | deliver/live-canvas-4b | what jsdom can't show has a browser test |

It needed phase 3 for the physics deck's findings. Those are in, and lane 3/c shares no file with it, so it runs beside phase 3. Lane a has `review: lane`, because it is a public API. Lane b starts when lane a has landed. I add the exports to `packages/motion/src/index.ts`.

#### Lane 4/a brief: the canvas host

- Goal: `createLiveCanvas` and `useLiveCanvas` from `@steamfield/decks/motion`. A deck gives the host a function that opens its scene. The host opens the canvas, says when to show the still, chooses how many pixels to draw, runs the frames, and gives up cleanly. RFC 0014 section 4 is the spec, all of it: the interface, the table "What the host does", and the paragraphs after the table. The code comments in the stubs repeat the interface.
- Files: `pacer.ts` (pure: frame times in, how many pixels to draw out, and when it is hopeless), `live-canvas.ts` (one canvas: its element, opening, the timer for the still, the frame loop, failure, and which slide has it), `use-live-canvas.ts` (the hook: turns a slide's place in the deck into what it asks of the canvas). Aim for about 300 lines in the three together. At 400, stop and report.
- The room's `live-room.ts` and `pacer.ts` are what this generalizes, and they work: keep the pacer's rules (two slow samples in a row, a trial that doesn't help is undone, one long gap ignored and two counted, starting over when more pixels are available), with these numbers from the RFC: a step of 0.75, from 2560 x 1440 pixels in total down to 1280 x 720 in total, slow over 21 ms, hopeless over 125 ms. Pixels in total means that a tall or wide canvas gets the same area. The physics deck's `stage.ts` is a third version of the same thing, for comparison.
- Cases the RFC doesn't spell out:
  - The canvas is `display: block`, 100% of the `ref` element in both directions, and `visibility: hidden` until live. Its element is made by the host, once, before `open` is called, and is in the page by then.
  - An element with no size: nothing is drawn and nothing fails.
  - The slide leaves before `open` resolves: the scene is kept, nothing is drawn, the timer for the still stops, and `settled()` isn't held. Coming back goes on from there. The still's timer starts again for a slide that arrives with nothing on it.
  - The slide leaves and comes back with the scene open: drawing goes on, `start` isn't called, `seconds` hasn't moved in between, and the canvas is live at once if it was.
  - `open` returns its scene without a promise, or throws without one.
  - `resize` is called before the first `draw`, after a change of size and never otherwise, in the same tick as the draw after it.
  - `start(true)` waits for the still to have faded in, `duration.slow` after it came up.
  - A context lost while the slide is somewhere else is still a failure, with one warning.
  - `getContext` is the deck's to call, so the host listens for `webglcontextlost` on the canvas and works for any renderer.
  - React's StrictMode mounts effects twice; that mustn't open twice.
  - Two canvases on different slides don't share anything.
- `settled()` waits until the canvas is live or has failed while the active slide wants it, and not after. One probe per canvas, labelled with its name.
- Time comes from `gsap.ticker`, whose callbacks get `(time, elapsed)`, because `decks film` and the tests in this package drive that clock.
- Error model: a failure is one `console.warn`, `<name> is not available, so slides show stills.` and the cause, then `still` until the page reloads. An error thrown by `open`, `start`, `resize` or `draw` counts. The host never throws into React.
- Invalid inputs: `stillAfter` that isn't a finite number of 0 or more throws when the canvas is created, naming the value and `name`.
- Test cases: one test for each row of the RFC's table and each case above, in jsdom with the package's `setupMotion` and `tick`, fake timers, and a scene that writes down its calls. Rows about the slide's place in the deck are driven by navigation, not by calling the module. Give the elements a size through a small fake of `clientWidth` and `clientHeight` that is restored after the test, since jsdom has no layout. Two more from the RFC: `open` resolves at once and `draw` returns false past `stillAfter`; the slide is left before the first draw. `pacer.test.ts` is a table of frame times and answers. What needs a real browser (no stretched picture, no empty frame on a resize, the still loaded before it shows) is lane b's.
- Mutations the tests must catch: the still's timer stopping when `open` resolves; `start(true)` called before the still has faded in; the canvas visible before the first frame; the timer running while the window is hidden; `scene` given to a neighbour; the probe letting go when the still comes up; a trial that didn't help being kept.
- Out of scope: closing a canvas, opening again after a failure, a second option, anything in a deck, the docs, exports (they are in `index.ts` already).
- Done when: `rr rd-test packages/motion/src/live-canvas` passes, with typecheck and lint. Then put the host under the physics deck in your worktree without committing it, enough to see slides 1 and 2 run, and run `bun run decks stress arch 2` on this Mac: no `blank`. Report what felt wrong about the interface while you did that, since this is the only moment it is cheap to change.

#### Lane 4/b brief: what jsdom can't show about the host

- Goal: `e2e/live-canvas.spec.ts`, a browser test of a fixture deck in `e2e/fixtures/live-canvas/` whose slides share one canvas through `useLiveCanvas`. Its server comes from `deckServer`, laid out like `e2e/fixtures/live-change/`.
- The fixture: a module with one `createLiveCanvas`, whose scene draws with `clear` and `scissor` alone so it is fast without a GPU, and draws something whose shape can be measured, such as a square in the middle of the picture on a coloured ground, never in one of the page's own colours. A component in the shape of the RFC's `Room.tsx`: the still is an `<img>`, in the page from the start, hidden while the canvas is live or opening, faded in within `duration.slow` when `state` is `still`. The still is another colour than the scene, so a pixel says which of the two is up. Three slides: two with the canvas, one without. `transition: "cut"`.
- Test cases, each on what a person would see, in pixels where the claim is about paint:
  - The square is square, and in the middle, at 1280x720, at 1024x768 and at 390x844, and after a change from one to another while the scene runs. Allow 2 px.
  - No frame without a picture when the size changes. Record it in the page: every animation frame after the resize, read the pixel in the middle of the composited page, not of the canvas alone. If that can't be read in the page, use a screencast or say what you used. The near miss that shows the test works: a scene that clears when it is resized and draws a frame later fails it (try it, don't commit it).
  - The still has loaded before it shows: with the scene never drawing, at the first moment the still is visible its image is `complete` with a natural width. The image's response is held back in the test for less than `stillAfter`.
  - Going from the first slide with the canvas to the second and back keeps the one canvas element, and shows no frame of either still.
  - A lost context puts the still up, and the page has no canvas afterwards. The next slide with the canvas shows its still too.
- Rules: AGENTS.md "Testing", `.claude/rules/testing.md` and the skill `ce:writing-tests` if you have it. Nothing may depend on the machine's speed. Never sleep: record in the page, then assert after `settled()` or a sentinel.
- Mutations the tests must catch: `scene.resize` called with the width and height swapped; `resize` applied a frame before `draw` rather than in the same tick; the still mounted only when `state` is `still`; the canvas made again for each slide.
- A fault you find in the host is a finding: say what happens and leave the host alone.
- Out of scope: anything `packages/motion/src/live-canvas/*.test.tsx` already covers, the real decks, docs.
- Done when: `rr rd-e2e -- live-canvas.spec.ts --repeat-each=5` passes, and once more on one core with `rr run --host prod "taskset -c 0 bun run test:e2e live-canvas.spec.ts"`. Typecheck and lint pass.

### Phase 5: decks on the host

Demo: `bun run decks dev agents`, cover to close and back
Depends on: phase 4
Scaffold: 75c17fab7e5d048288fdd90ce0a492b13b15ec90
Tag: live-canvas-phase-5

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | examples/building-for-agents/, e2e/building-for-agents.spec.ts | the host, RFC item 9 | | opus | merged | deliver/live-canvas-5a | RFC item 9 |
| b | M | examples/hanging-arch/ | the host | | astra | merged | deliver/live-canvas-5b | the deck is on the host and `stress` has no `blank` |

The room's trial port (RFC item 8) came first and is in the Log. The guide section (item 11) is written; lane 6/b is the agent who builds a scene from the guide alone.

#### Lane 5/a brief: the night drive on the host

- Goal: RFC 0014 item 9 for `examples/building-for-agents`. `NightDriveField` gets its canvas from one `createLiveCanvas` shared by the cover and the closing slide, and loses its own handling of opening, waiting, failing, size and disposal.
- What changes for the audience, and nothing else: a failure on the cover also puts the closing slide on its still; a scene that loads late takes over from the still; the closing slide shares the cover's scene and calls `restart` on its first visit; no empty frame when the window changes size.
- `stillAfter: 3`, as today. The sunrise plays once: returning to the cover, or taking over from a still (`start(true)`), shows the scene at the end of it. The SVG still has a short entrance of its own, driven by `useStage`; keep it. It also has to be fully up within `duration.slow` when `state` becomes `still`.
- `mountNightDrive` in `scene/night-drive.ts` becomes the scene the host asks for: `start`, `resize`, `draw(seconds, step)`, plus `restart`. Its own frame loop, resize observer, frame-time checks and `dispose` go, with whatever only they used. The canvas covers the window and hangs over the slide's edges, so size it from the `ref` element. The closing slide passes `low` to the still only, as today.
- Look at how the canvas and the SVG trade places today (the crossfade in the CSS module) and keep what the audience sees. Canvas visibility is the host's.
- Tests: `e2e/building-for-agents.spec.ts` keeps what the audience sees and changes only where it checks how the canvas is hidden and sized. New: cover, closing slide, cover, closing slide, with the sunrise once on each; and a failure on the cover that puts the closing slide on its still.
- By hand on this Mac: `decks stress` on both slides, no `blank`, and look at the sheets. `shot --live` and `film --seconds 5` of both slides before and after, compared by eye, with differences explained. Memory: with the deck built and opened in Chromium, the GPU process's memory on the cover, and again on slide 3 after leaving it, before and after the change. Over 256 MB kept after leaving is a finding, not something to fix.
- Mutations the tests must catch: `restart` left out on the closing slide; `restart` on every visit; the failure kept to the cover.
- Out of scope: the scene's look, the other slides, the host.
- Done when: `rr rd-e2e -- building-for-agents.spec.ts --repeat-each=5` passes, and once on one core with `rr run --host prod "taskset -c 0 bun run test:e2e building-for-agents.spec.ts"`, with typecheck and lint.

#### Lane 5/b brief: the arch on the host

- Goal: `examples/hanging-arch` gets its canvas from `createLiveCanvas`, and `scene/stage.ts` goes. A trial diff that ran is in /private/tmp/claude-501/-Users-riley-Projects-decks/d2da4531-8949-4b90-9263-73266c5e4394/scratchpad/arch-trial-Scene.diff and arch-trial-live-arch.ts; it is a start, not the answer. `draw(seconds, step)` now gives the step, capped at 0.1.
- The deck is an example people copy from, so its code should read as the guide's `useLiveCanvas` section does, in names and in shape.
- Two faults of today's `stage.ts` have to be gone: after giving up for the still and a wider window, the canvas came back with the wrong click; and turning on reduced motion mid-talk left an old frame over the still.
- The words of a slide's first picture wait for the camera (`data-words` in `Scene.tsx`); keep that. `settled()` waits for moves and runs through a probe registered while the scene is there. The still is hidden unless `state` is `still`, and is fully up within `duration.slow`. `start(true)` puts the scene in the current state at its end, without a move.
- The shadow map was halved on a slow machine. Choose its size from `ratio` in `resize` if that still helps, or drop it, and say which.
- `scripts/stills.mjs` and `scripts/check-physics.ts` keep working. Redraw no stills unless the picture changes.
- No unit tests: the deck has none, and the host's are in `packages/motion`. Don't add any.
- By hand on this Mac: `decks stress` on all nine clicks, no `blank` and no `doesn't look as it does`, and look at every sheet; `decks film arch --all` before and after, compared; two quick presses from slide 3 click 1 into slide 4 click 1 end as opening it does; the two faults above, tried by hand with a small Playwright script outside the repo.
- Out of scope: the scene's look, the words, the physics, the host, `AGENTS.md`.
- Done when: typecheck and lint pass, the checks above hold, and `rr rd-test examples tests` passes.

### Phase 6: QA by the agents it is for

Tag: live-canvas-phase-6
Demo: the two new decks, and Astra's report
Depends on: phase 5

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | examples/why-the-sky-is-blue/, decks.json, bun.lock, README.md, AGENTS.md, docs/guide/motion.md | the guide and the skill | | inline | merged | deliver/live-canvas-6a | the deck ships, with a list of what got in my way |
| b | M | examples/straight-line/ | the guide and the skill | | astra | merged | deliver/live-canvas-6b | the deck ships, with a list of what got in its way |
| c | L | packages/node/src/cli/commands/film-deck.test.ts, packages/node/src/cli/commands/film-fallback.test.ts, packages/node/src/cli/commands/film-seconds-cli.test.ts, packages/node/src/cli/commands/film-video.test.ts, packages/node/src/cli/commands/film.test.ts, packages/node/src/cli/commands/film.ts, packages/node/src/cli/commands/shot-live.test.ts, packages/node/src/cli/commands/shot.ts, packages/node/src/cli/commands/stress-cli.test.ts, packages/node/src/cli/commands/stress.ts, packages/node/src/dev/browser.test.ts, packages/node/src/dev/browser.ts, packages/node/src/dev/film-seconds.test.ts, packages/node/src/dev/film-seconds.ts, packages/node/src/dev/live-shot.ts, packages/node/src/dev/pixels.ts, packages/node/src/dev/scene-decks.test-support.ts, packages/node/src/dev/scene-state.ts, packages/node/src/dev/scene.test.ts, packages/node/src/dev/scene.ts, packages/node/src/dev/stress-answer.test.ts, packages/node/src/dev/stress-answer.ts, packages/node/src/dev/stress-conditions.ts, packages/node/src/dev/stress-look.ts, packages/node/src/dev/stress-plan.ts, packages/node/src/dev/stress-press.test.ts, packages/node/src/dev/stress.test-support.ts, packages/node/src/dev/stress.test.ts, packages/node/src/dev/stress.ts | the QA report | the seven rules of its brief | astra | merged | deliver/live-canvas-7a | its brief |
| d | S | packages/node/src/dev/motion-findings.ts, packages/node/src/dev/motion-findings.test.ts, packages/node/src/dev/errors.ts, packages/node/src/dev/errors-messages.test.ts, packages/node/src/dev/server.ts, packages/node/src/cli/cli-command.ts, packages/node/src/cli/cli-capture-defaults.test.ts, docs/, plugins/, CHANGELOG.md | the QA report | one for each error message, one for the caption | inline | merged | deliver/live-canvas | the report's 4, 7, 8, 10 and the caption |

Each deck is renamed for its subject once it has one. A third agent, Astra, then does QA on the tools as a user, on all the decks with a scene, and reports. Its findings and both lists are triaged like review findings and fixed before the final review.

## Log

- 2026-12-27: `scene.ts` and `pixels.ts` were tried on slide 19 of `agent-experience` and slide 1 of `building-for-agents` before the contracts were written. Both answered `picture` from the first frame the canvas drew, with the page's words and artwork gone from the picture.

- 2026-12-27, baseline gate: 9 min 41 s, 19 of 20 parts passed. The first browser shard ran on `prod` for 8 minutes with tests of 1 to 2 minutes each and 18 timeouts; the other nine took 1 to 2 minutes. The host was overloaded, so a failure there is read twice.
- 2026-12-27, plan critique (Opus): eight findings. Applied: the clock held while requests are in flight, clip-aware boxes, `loseContexts` and refusing WebGL in the contract, what each tool does with page errors and hangs, shared files moved to the phase 2 scaffold, the host's browser tests in the host's phase, the room's trial before the ports. Rejected: moving `stress-answer.ts` to phase 1, because `shot --live` has no normal run to compare with. Rejected: a race in holding requests for the slow load. Every request waits while the page is asked whether its slide has mounted, and an effect's import can't be made before that; phase 2 tests it.
- 2026-12-27, phase 1 gate on `3137727d`: 20 of 20 parts passed.
- 2026-12-27, phase 1 review (Opus): six findings, all accepted and fixed. A slide whose own words said "failed to" read as a crash. A page error was lost when the slide had no canvas. A 2D canvas that drew first ended the wait for a 3D one still loading. A page that hangs hung the command, so every wait on the page now ends after 20 s with a `DeckError` (`answered`). `asked`, `watchScene(page, false)` and `loseContexts` had no tests. A canvas's border, its CSS background and a pill-shaped clip counted as drawing.
- 2026-12-27: a deck mounts the slides either side of the one shown, so what a neighbour logs is in `The page reported`. Kept: the message says the page, and the neighbour's error is real.
- 2026-12-27, lane 2/a landed. Accepted: `captureScene` is exported so the tests can use the shared fixture build, and the film sets the page's `Date` and `performance` clocks to the same millisecond first, which is what made the RFC's night drive differ in 6 of 6 frames. Now the room (slides 1 and 19) and the night drive each give two identical sheets on the Mac, in about 7 s a run.
- 2026-12-27, lane 2/b landed. Accepted: a failed page's remaining pictures are `skipped`; the credit counts as mounted, because `imports` shows nothing else until its code arrives; lines print before the sheet is written; `careful in words` is live while loading, since it loads nothing. On the Mac both real decks exit 0 and match the RFC's table, except that the night drive runs at 7 frames a second on the CPU.
- 2026-12-27, my changes after 2/b: `stress.ts` split (`stress-look.ts` measures one picture); an empty slide is `blank` even where it differs from the normal run; the credit no longer keeps an empty slide from counting as empty, in `shot --live` too; and a canvas that is empty just after a resize says so. The night drive's sheet showed that on two sizes while its lines said `live`.
- 2026-12-27, phase 2 gate on `ca722dec`: 19 of 20 parts passed. The first browser shard failed on `prod` after 25 minutes, as it did on the baseline, and passed 87 of 87 on `m4-mini`. It holds the specs of both WebGL decks, and `prod` has no GPU. `.rr.yaml` now keeps that shard on the Macs.
- 2026-12-27, phase 2 review (Opus): four findings, all accepted. `film --seconds` let page time run while a click's fetch was on its way; requests made while the clock moves now wait for it to stop, so a slow network gives the same frames. No tests for the 30 s request limit or a deck that doesn't start; added. The timing script failed under pnpm. The guide and the skill claimed `stress` checks more than it does. Rejected one part: a test for a crashed browser tab, because the only way to crash one from a page is to use up its memory on a shared host.

- 2026-12-27, the physics deck (3/b) is in `examples/hanging-arch`, alias `arch`: "What holds an arch up?", five slides, Rapier and three.js. My changes when I brought it in: the floor is 0.3 m lower and three cameras moved, because the hanging chain sank into the floor on slides 3 and 5, which neither its agent nor a command had noticed; index checks for this repo's stricter TypeScript; its four physics scripts became `scripts/check-physics.ts`, which gives the same results as the deck's sources except that the crown rises 13 cm, not 11.
- 2026-12-27, what its findings change. Tools: `stress` presses to the click, prints a smaller canvas, and says to look at every picture (lane 3/c). Skill: hide the still once the canvas is live, so that `stress` can say `still`; stay busy until the scene opens or fails; film an arrival with plain `film`; run the simulation before writing the headline; a gap between bodies that start in contact; two thresholds for a slow machine; a script for the stills. Host: `settled()` waits until the scene opens or fails, not until the still comes up. Nothing: `useSlide` giving the direction, `"type": "module"` in `decks new`, `stress --all` (a shell loop does it). `reference.py` already converts the lens shift, so only a comment.
- 2026-12-27, gate on `ba49badd` (phase 2, the arch deck, the host's stubs): 20 of 20 parts passed. Looked at a film of all nine clicks of the arch deck after its floor moved: nothing sinks, and the arrivals join up.
- 2026-12-27, lane 6/a started early on `deliver/live-canvas-6a`: `examples/why-the-sky-is-blue`, seven slides, with its scene, stills, words and sources done and its canvas waiting for the host.
- 2026-12-27, lane 3/c landed. A press that leaves the slide unlike its normal run is `check`: 11.4% of the slide on the arch with its fault put back, 0 to 0.4% on seven healthy clicks. Gate on `c0cdc61f`: 20 of 20 parts.
- 2026-12-27, phase 3 review (Opus): six findings, all hold. Fixed now: two quick presses into the arch's slide 4 left the camera between two views; `stress` didn't wait for a scene that opens late after a press; a scene that drifts for as long as it is up was called different, so a moving scene is watched for 12 s before it is; and the CLI test's smaller canvas now shows on every system. Left to 5/b, because the host replaces that code: the arch's retry after a resize, and its old frame over the still when motion is reduced mid-talk. Not changed: `stress` presses back and forth over one step, so it misses a fault that needs two steps in a row, like the arch's. To decide in phase 6.
- 2026-12-27, lane 4/a landed after its review (Opus). Two findings, both fixed: slides that weren't the active one put the canvas on its still, so opening the overview spoiled the next arrival; and no test covered the slide's scale. The pacer's step is 0.75 of each side, as in the room, because 0.75 of the pixels is too small a step to get back under a frame.
- 2026-12-27, lane 4/b landed: five browser tests, no fault found in the host. Gate on `fadfbf2f`: 20 of 20 parts.
- 2026-12-27, the room's trial port (RFC item 8) runs on the host, on `deliver/live-canvas-room-trial`, which isn't merged. 377 lines of the deck go and 78 come. No second option was needed. `stress` answers as before the port, its 11 browser tests pass, and `film --seconds` matches to the pixel once both clocks start at the same moment. Plain films differ by up to 12 of 255, as two runs of today's deck do on this machine.
- 2026-12-27, changed after the trials: `draw(seconds, step)`, because the arch and the sky took the step from the total and both had to cap it. The host is 403 lines with that, and nothing else is planned for it. Guide: `show` usually comes before `start`; a neighbour is `opening` too; get the graphics context before loading. Not changed: a scene isn't told when it leaves the screen, since no scene has anything costly to stop.
- 2026-12-27, phase 4 review (Opus): five findings, all held. The guide's `Orbit` told the shared scene only the click, so every slide after the first showed the first one's picture; its settle probe called a method its scene didn't have; the guide now says that `false` from `draw` counts only until the first picture. A test for a canvas `createLiveCanvas` didn't make, seen failing without the check. The sentence about the sky deck moved to lane 6/a.
- 2026-12-27, lane 6/b (Astra): `examples/straight-line`, five slides on a 2D canvas, built from the guide without reading the framework. It chose the picture by slide number, so I gave the views names. Its list: (1) `stress` takes a click at a time, about a minute each, and says nothing until the end; I looped it too. (2) A 2D scene can write its stills as SVG from the same paths: now in the skill. (3) `live` said nothing about a wasted portrait layout or a jump between slides; the sheets and the film did: now in the skill. (4) `visibility: hidden` on a still takes its alt text away: the skill now says `opacity: 0`, as the guide does. (5) `inspect --motion` exits 1 for a caption that changes at once beside a canvas that moves. 1 and 5 wait for the QA report.
- 2026-12-27, `prod` stopped logging anyone in (it accepts the connection and hangs), so the gate runs on the minis and the laptop from a copy of `.rr.yaml` without it. The one-core WebGL runs wait for it.
- 2026-12-27, lane 5/b (Astra): `stage.ts` is gone, 224 lines out and 90 in. The shadow map stays at 4096, since `ratio` also falls with the window. `stress` clean on nine clicks. Gate on `696329ab`: 20 of 20.
- 2026-12-27, lane 5/a (Opus): the night drive is on the host. Leaving the cover keeps 90 to 155 MB more, under the limit; the figures are in the RFC. The scene has `endSunrise` beside `restart`, because the host doesn't call `start` on a return visit. "On the CPU" the closing slide now gives up for its still, at over 125 ms a frame. "After quick presses" stays `check`: the sun is up on a return visit, as before.
- 2026-12-27, gate on `24b5b519`: 19 of 20. `plugin-binding.test.ts` ("a separate WebSocket port...") lost a race: it asks for a free port and opens it later, and something else on the mini took it in between. This branch doesn't touch it.
- 2026-12-27, phase 5 review (Opus): three findings. Two rules of the night drive had no test (back to lane 5/a). A slide first reached through the overview has no sunrise, because the scene takes over from the still there: accepted, and written in `DESIGN.md` and the RFC. The arch used `3.1` for the scene and `3-1` for the still, and names from the deleted stage: now one `view`, and `createArch` in `arch-scene.ts`.
- 2026-12-27, from both example decks: `stress` prints each line as it comes, does every click of a slide when none is named, and the deck with `--all`, into a folder. It is `film`'s grammar.
- 2026-12-27, QA report (Astra, on `6955790a`): it would use the host, `shot --live`, `film --seconds` and `stress` for its next deck, and wouldn't trust a passing `stress` without the sheets. Ten findings. To lane c: (1) a scene that throws loses its canvas, so `stress --all` passed over it and exited 0; (2) the host's own warning never reaches the reader, and `film --seconds` passed with ten stills; (3) a wrong picture after a press hides behind a large moving part; (5) a covered canvas counts as live; (6) a canvas that ignores a resize goes unnoticed; and from my list, quick presses over two clicks. To lane d: (4) a syntax error and an output path that can't be written were called bugs in Decks; (7) ten frames in ten seconds of a two-second swing look frozen; (8) `frame-times.mjs` times a slide without a scene; (10) click 0 with `--seconds`; and the caption that changes at once beside a canvas that moves, which both decks' agents met. (9) was a merge marker of mine in the guide. Not taken: pairing live and still pictures for every click, because the sheets show it.
- 2026-12-27, phase 5: gate 20 of 20 on `95c2b578`, tagged. The sky deck's `stress --all` came out clean on every slide.
- 2026-12-27, final review of the examples (Opus, on `a9e14a94`): eight findings, all taken. The sky's three strips had tints of different luminance and the sun in one of them. No test tied slides and clicks to views and stills, in the arch either. Not taken from inside its second: a test of the sky's moves (one step moves, a jump cuts, Back is quick), which `film` and `stress` show and which would need the scene taken apart.
- 2026-12-27, final review of the host and docs (Opus, on `a9e14a94`): eight findings, all taken. Three rules had no test. A second caller of `useLiveCanvas` that went away took the still with it. A scene that had already drawn got a second `start(false)` after its still was up on a slide that was then left. `LiveCanvas` no longer has a `scene` that was always undefined.
- 2026-12-28, final review of the command-line tools (Opus, on `7338f112`): eight findings, all taken. A failed 3D scene passed as `live` beside a 2D chart, a scene over a moving backdrop was called covered, `film --seconds` failed a click that swaps one kind of canvas for another, and a syntax error in plain JavaScript was still called a bug. Not taken from inside its fourth: malformed JSON, because Vite doesn't say which file it was.
- 2026-12-28, gate on `7338f112`, with `prod` back: 18 of 20. Six stress tests ran long enough on `prod` for the test scene's square to leave its canvas, so the square now starts again. `prod` also showed that Chrome's own GPU notes were reported as the page's warnings, and that a canvas that is empty for a moment was called gone or covered. The other failure is `e2e/code.spec.ts`, which this branch doesn't touch.
- 2026-12-28, gate on `0d9ca264`: 20 of 20, with every host. On one core of `prod`, `live-canvas.spec.ts` (5) and `building-for-agents.spec.ts` (9) pass.
- 2026-12-28, fix review (Opus, on `0d9ca264`): 22 of 23 findings fixed, and three regressions in what `shot --live` answers. All fixed: a canvas that is removed before it asks for a context counts as the scene, a replacement counts if it joined the page after the scene did, and whether a canvas is covered is found by painting it two colours in turn, which nothing that moves can imitate. No further review, as the profile says.
- 2026-12-28, gate on `180f4afe`: all 20 parts pass. Fourteen passed together; the other six had waited out the lock on `prod`, held by another run, and passed afterwards on the same commit.
- 2026-12-28, RFC item 10, asked for by Riley as the host's pilot: the trial port is on this branch. The opening and twelve moves, filmed for 5 to 8 s before and after, match to within one level of 255. Pressing on during a slow load showed the first fault: the next slide stayed dark for 1.2 s, where the old room had its still up in 62 ms.
- 2026-12-28, review of the port (Opus): seven findings, all taken. The dark wait started again with every key pressed in the first 1.2 s, and after the overview or reduced motion. A scene that opened while another slide was up lost its start (the night drive's closing sunrise). The site's player waited for the room, up to 10 s, where the still used to be enough. The view leaned towards the tile picked in the overview. `land()` and one rule of the host had no test. The new tests failed first, or fail with their rule broken; the lean has none, because the scene needs WebGL.
- 2026-12-28, the pilot on `5f5a68ee`: gate 20 of 20. On one core of `prod`, the specs of the room (11), the host (5) and the night drive (9) pass. `stress ax --all` flags nothing in 41 states, and the 41 sheets were looked at. The films still match. `stress` on `agents 1`, `arch 4 1`, `sky 4 1` and `straight-line 4 1` is clean, and `agents 28` keeps its known `check` after quick presses.

## Follow-ups

- `plugin-binding.test.ts` takes a port it doesn't hold.

- RFC open question 2: a Windows laptop before the host is released.
