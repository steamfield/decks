# Plan: agent-experience deck

Status: done, December 26, 2026.

Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.claude/plugins/cache/claude-essentials/ce/6.4.0/shared/scripts/plan_graph.py
Started: 2026-12-26. Timebox: none. Landing branch: deliver/agent-experience-deck.
Gate: `rr rd-check` (about 10 min over every host). Filtered tests: `rr rd-test examples/agent-experience`, `rr rd-e2e -- e2e/agent-experience.spec.ts`. Typecheck: `bun run typecheck`.
Runner: `rr` tasks; lint, typecheck and `decks check|lint|build|inspect|shot|film` run in the worktree.
Worktree setup: `bun install --frozen-lockfile`.

## Spec

The full deck for Riley's 15-minute main-stage talk at the Texas AI Summit (March 4-5, 2027),
"Building for agents: AX and the user who never complains", as `examples/agent-experience`,
alias `ax`. It is also the flagship example of what a Decks deck can be. Riley signed off on the
look on December 26: a concrete room whose wall openings are the content (words, bars, panels,
cells), with moving light coming through them onto the floor. The approved mock and its shader
are in `/Users/riley/Documents/talks/texas-ai-summit-2027-daylight-mocks/`; the copy and running
order are in `texas-ai-summit-2027-deck-mocks/slides.js` and the script and evidence in
`texas-ai-summit-2027-ax-outline-v2.md`, both beside it.

In scope:
- All 31 slides below, with every click, presenter notes as cues from the script, and
  `data-sources.md` tracing every figure and quote.
- One WebGL room that persists across slides. A slide change moves the light and the camera; it
  never swaps a picture.
- Slides are ordinary MDX: real text laid out by CSS. The room measures the page and lights it,
  so text can be selected, read by a screen reader, linted and scaled with Cmd/Ctrl and `+`.
- A finished still for every state wherever motion is `instant` or the context is not `slide`
  (presenter, preview, overview, print), and as the fallback when WebGL2 is missing or lost.
- Time of day runs through the talk: dawn, morning, noon, overcast, late afternoon, last light.
  The five checks are orange light from the next room and look the same at any hour. The overdose slides are cold
  and dim, as promised to Riley.
- 16:9, 4:3 and 21:9; keyboard, click, back, jump, reload, reduced motion.

Also in scope since Riley's message during the build: the site's example gallery (recording and
posters), then merge, push and a check of the live page.

Out of scope: the handout and its link, changes to any `packages/*`, the article.

Assumptions Riley can override: the alias `ax`; the handout line is absent from the last slide
until `HANDOUT_URL` in `data/checks.ts` is set; the "Created with Decks" credit stays.

Error model:
- WebGL2 missing, a shader or module that fails to load, or a lost context: every slide shows its
  still with the same text for the rest of the page's life, and `console.warn` names the cause.
  The audience sees no message. A context lost mid-talk switches the slide on screen at once.
- The room is still opening after 1.2 s: the still fades in and stays until the room is ready.
  There is no timeout that gives up, so a window hidden behind another one still goes live.
- A state with no plate file: the still is the bare wall colour with the text on it, and
  `scene/plates.test.ts` fails naming the missing file.
- Slow frames: the room tries one step down in resolution and keeps it only if frames got faster,
  so a 30 Hz projector is not mistaken for a slow GPU. It stops at 1280 px wide and logs each step.
  Below about 8 frames a second at that size it gives up and shows stills.

Slides. `n/m` is the slide and its clicks after the first state. "Wall" is which stretch of wall
the camera is at; it walks when that number changes.

| # | File | Clicks | Wall, light | What the light does |
| --- | --- | --- | --- | --- |
| 1 | cover | 0 | 0 dawn | Dark room, then the sun comes up behind the cut-through title and its projection slides across the floor |
| 2 | progress-bar | 1 | 0 rr blue, green | 30 cells; 11 lit blue, then the rest open in order and turn green |
| 3 | default-output | 1 | 0 morning | A large and a small opening; they trade sizes and quotes between January and May |
| 4 | json-result | 0 | 0 morning | The openings merge into one slot holding rr's JSON |
| 5 | check-1 | 0 | 0 orange | The slot opens to the full panel with solid letters standing in it |
| 6 | three-behaviors | 2 | 1 morning | Three sentences cut through the wall, lit one per click |
| 7 | guess | 0 | 1 morning | Only the first stays lit |
| 8 | sort | 1 | 1 morning to noon | Six dark bars; they slide into order and open |
| 9 | check-2 | 0 | 1 orange | |
| 10 | output | 0 | 2 noon | The second sentence is lit |
| 11 | test-run | 1 | 2 noon | 5,043 openings, one per test; 5,041 shut and two stay |
| 12 | counts | 0 | 2 noon | The room closes to one slot with only counts in it |
| 13 | failures | 0 | 2 noon | The slot grows to hold a name, a file and a message |
| 14 | diagrams | 1 | 2 noon | Fifteen openings; seven fold into columns |
| 15 | two-pixels | 0 | 2 noon | Camera close to the wall; two slots whose ends differ by 2 px at 40x |
| 16 | check-3 | 0 | 2 orange | |
| 17 | trust | 0 | 3 overcast | The third sentence is lit |
| 18 | calls | 1 | 3 overcast | 72 slits; 64 shut |
| 19 | answer | 0 | 3 cold | "About 24,700" standing in a cold opening |
| 20 | twelve-rows | 1 | 3 cold | Twelve overlapping slots; eleven shut and December opens around 1,829 |
| 21 | two-agents | 0 | 3 cold | Two openings with the same wrong number |
| 22 | description | 0 | 3 cold | The new column description in one opening |
| 23 | default-view | 0 | 3 afternoon | Two openings; the old one is dark |
| 24 | check-4 | 0 | 3 orange | |
| 25 | silent-client | 1 | 4 late | 351 closed cells; then one long opening |
| 26 | ask | 0 | 4 late | The question in one large opening |
| 27 | screenshot-scripts | 1 | 4 late | 735 openings; they shut and one command stays |
| 28 | known-answers | 0 | 4 late | A question and its answer in one opening |
| 29 | check-5 | 0 | 4 orange | |
| 30 | start-with-logs | 0 | 5 last light | Six slots of output from earlier slides |
| 31 | five-checks | 0 | 5 orange | Five openings light one after another and stay for questions |

Behaviour of a move, which is the design's main contract:

| Situation | Outcome |
| --- | --- |
| First show or reload | The room starts dark and the light rises to the state |
| Next/previous, both states share an opening id | Shared openings travel from their old box to the new one; the others shut or open |
| Next/previous on one wall, nothing shared | Openings shut from the top, then the new ones open |
| To the wall beside this one, by any key or a jump | The camera walks one wall (2880 px, wider than any window's view) in the direction of travel; both scenes are on screen |
| A jump of more than one wall | As "nothing shared" |
| The same words at the same place in both states | They stay still; only changed words leave and arrive |
| Back to the state being left, mid-move | The move runs backwards from where it is |
| Any other input mid-move | The move finishes within about 160 ms, then the latest target starts; nothing in between queues |
| Resize, text size change, late font | The state is measured again and shown at once, with no move |
| Motion becomes `instant` | The still; the room stops |

## Contracts (scaffold commit)

Everything is inside `examples/agent-experience/`, except the lines listed under "Shared files".
Dependencies: `@fontsource-variable/archivo`, `@fontsource-variable/martian-mono`, added with
`bun add`. No new runtime library: the shader draws one full-screen triangle.

    deck.config.ts                title, author, info, transition: "cut"
    slides/NN-name.mdx            one slide: its parts per click, and notes
    styles/index.css              fonts, colour tokens, slide type
    scene/scene.ts                the plain data a state is made of (types only) and its defaults
    scene/light.ts                the named lights: dawn ... lastLight, blue, green, check
    scene/move.ts                 pure: which move joins two scenes, and the pose at time t
    scene/move.test.ts
    scene/measure.ts              reads laid-out DOM text into lines in page pixels
    scene/draw.ts                 draws a pose's openings and a scene's words on 2D canvases
    scene/shader.ts               the GLSL
    scene/renderer.ts             the WebGL program, its textures and one draw call
    scene/room.ts                 a live room: clock, moves, idle drift, resolution
    scene/live-room.ts            the page's one room, opened once, and whether it is open or failed; every Room subscribes
    scene/plates.ts               the still for a slide and click, by glob
    scene/render-plate.ts         renders a scene to a still; used by scripts/plates.mjs
    scene/plates.test.ts
    components/Room.tsx           a slide's root: collects its parts, chooses live room or still
    components/parts.tsx          Say, Opening, Cells, Light, When: what a slide is written with
    components/Room.module.css
    components/Check.tsx          the layout the five checks share
    components/Behaviors.tsx      the three sentences, used by four slides
    data/*.ts, data-sources.md    figures and quotes, and where each came from
    plates/<slide-id>-<click>.webp
    scripts/plates.mjs            renders every plate from the running deck

```ts
// scene/scene.ts. Page pixels: 1920x1080, origin at the top left of the centred 16:9 page.
export type Rgb = readonly [number, number, number]; // linear light, may exceed 1
export type Point = readonly [number, number];
export interface Light {
  floor: number; eye: Point; sun: Point; haze: number; ambient: number; thick: number;
  sunlight: number; glow: number; top: Rgb; mid: Rgb; low: Rgb; sunColor: Rgb;
  cloud: number; stars: number; near: number; // near: how close the camera is to the wall, 1 = normal
}
export interface Opening {
  id: string; x: number; y: number; w: number; h: number; open: number; tint: Rgb;
  recess: boolean;                       // a closed one still shows as a dark recess
  cells?: { columns: number; rows: number; w: number; h: number; lit: readonly number[] };
}
export interface Line { text: string; x: number; y: number; font: string; spacing: number; color: string }
export interface Scene {
  wall: number; light: Light; openings: readonly Opening[];
  cut: readonly Line[]; solid: readonly Line[]; painted: readonly Line[];
}

// scene/move.ts
export type MoveKind = "rise" | "shift" | "shut" | "walk";
export function moveBetween(from: Scene | undefined, to: Scene): MoveKind
export function pose(from: Scene | undefined, to: Scene, kind: MoveKind, t: number): Pose

// scene/room.ts
export interface Room {
  attach(host: HTMLElement): () => void;
  /** Moves to `scene`; `key` names the state so a move back to where it came from turns round. */
  show(key: string, scene: Scene): void;
  /** Replaces the shown state's measurements with no move. */
  restate(key: string, scene: Scene): void;
}
/** @throws {Error} when WebGL2 or the shader is unavailable, with the driver's message. */
export function openRoom(onLost: (cause: Error) => void): Room

// scene/live-room.ts, read with useSyncExternalStore by every Room on the page
export type LiveRoom = { status: "closed" | "opening" | "failed" } | { status: "open"; room: Room };
export function openLiveRoom(): void

// components/Room.tsx: what Room, scripts/plates.mjs and the browser test all measure with
export function sceneOf(slide: Element): Scene

// scene/render-plate.ts
export function renderPlate(scene: Scene): Promise<Blob>
```

Decisions:
- The room's canvas is a single element moved between slides by the active slide's `Room` in a
  layout effect; the deck's `transition` is `cut`, so no view transition or live change copies it.
- Parts register themselves with the enclosing `Room` through a context, so the DOM contract gains
  no attributes. `Room` measures after commit, once the deck's fonts are loaded.
- While the room is live, the page's text is laid out and selectable but its fill is transparent.
- Moves run on a gsap tween and the loop on `gsap.ticker`, so `settled()`, `decks film` and
  `decks inspect` already know about them. Idle drift is not a tween and does not hold `settled()`.
- Plates hold light, openings, and the letters that are cut through the wall or stand in an
  opening, never painted words. They are `<img>`, so `settled()` waits for them. They cover 2560x1440 page
  pixels, which is every window from 4:3 to 21:9.
- Cut and standing letters are part of the wall: they ignore the viewer's text size, live and in
  stills, so a still never disagrees with its words. Painted words follow it.
- `plates/scenes.json` records the measured openings, letters and light each plate was rendered from. A
  browser test measures the slides again and fails when they no longer match.

Shared files (orchestrator only): `decks.json` (alias `ax`), `bun.lock` through `bun add`,
`vitest.config.ts` (examples project also includes `examples/*/scene/*.test.ts`), `AGENTS.md`
and `README.md` (the examples list).

## Phases

Each phase is one unit of work in one visual system, so all three run inline in this checkout.

### Phase 1: the room, on four slides

Demo: `bun run decks dev ax`: the cover's sunrise, the progress bar filling, check 1, the walk to the three behaviors.
Test cases (scene/move.test.ts):
- no earlier scene is a rise; the same slide's openings by id are a shift; different ids on one wall shut; neighbouring walls walk; two walls apart shut
- at t=0 a pose equals the old scene and at t=1 the new one, for every kind
- a shared opening is between its two boxes at t=0.5 and its tint too
- an opening only in the old scene is closed before one only in the new scene opens (shut)
- cells lit in both states stay fully lit throughout; cells lit only in the new one end lit
- a walk forward moves the old scene left by a wall width and the new one in from the right; backward is the mirror
- lines equal in both scenes are "staying"; a moved or reworded line leaves and arrives; nothing stays in a walk
Browser (e2e/agent-experience.spec.ts): with `motion=instant` each of the four slides shows its headline and no canvas; in live mode pressing forward three times fast and back once ends on the right slide with the URL agreeing and no page error.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | L | examples/agent-experience/, e2e/agent-experience.spec.ts, decks.json, vitest.config.ts, bun.lock | contracts, the approved mock | examples/agent-experience/scene/move.test.ts | opus | merged | | tests pass; every frame of the four slides looked at; 60 fps on this Mac |

### Phase 2: every slide

Demo: the whole talk with the arrow keys. States are looked at in the live room with a capture script, since `shot` and `inspect` force stills; `scripts/plates.mjs` is written here so they show real ones.
Depends on: phase 1

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | L | examples/agent-experience/slides/, examples/agent-experience/components/, examples/agent-experience/data/, examples/agent-experience/data-sources.md, examples/agent-experience/scene/ | the deck mock's copy, the script | | opus | merged | | every state looked at in a contact sheet and at full size; `decks lint ax` and `decks check` pass |

### Phase 3: stills, other shapes, hand-off

Demo: `bun run decks export ax`, the overview (`o`), the presenter window (`p`), reduced motion.
Depends on: phase 2
Test cases: scene/plates.test.ts: every slide and click has a plate and no plate is left over. e2e: the slides measure the same as `plates/scenes.json` within 2 px; overview and presenter have text and no canvas; a deck whose WebGL is refused shows the still and its text; text size changes re-measure without a move.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | examples/agent-experience/, e2e/agent-experience.spec.ts, AGENTS.md, README.md | | examples/agent-experience/scene/plates.test.ts | opus | merged | | `decks inspect ax --every-click` at 16:9, 4:3, 21:9 clean; the live room filmed at 4:3 and 21:9; PDF looked at; gate green |

## Log

- Plan critique (opus): eight findings, all applied. One owner for the live room; no give-up timer; resolution judged by whether a step helps; plates record letters; live captures in phase 2; letters ignore text size; one rule for jumps; the camera walk moves into phase 1 with a 2880 px wall.

- All three phases ran inline in this checkout, one after another, so there are no lane branches or phase tags. Riley named the reviews: an audience review by Codex Astra, then one `ce:code-reviewer` pass over the whole diff.
- The moves are named `rise`, `reshape` and `walk`. Two scenes on one wall always reshape; what they do not share shuts first and then opens. Resolution is judged in `scene/pacer.ts`. The measured scenes are `plates/scenes.ndjson`, one state a line, so a changed slide is a changed line.
- A walk gives each wall its own hour, blended at the edge between them, instead of fading one light for both.
- The browser test for text size was dropped: the deck's own type does follow it, and `scenes.ndjson` already fails when a measurement changes.
- `decks inspect ax --every-click` is clean at 16:9, 4:3 and 21:9. The room holds 60 fps at 3840x2160 on this Mac.
- Audience review (Codex Astra): eight findings, all but the last valid as written. The overdose answer's slide now says it is wrong, and the wrong total is not repeated later. The twelve rows are dated. The three sentences light up where they stand, and slide 7, which showed the first one again, is gone, so every later slide moved up by one: the deck is 30 slides and 41 states, and the table above has the old numbers. Slide 11 shows one count instead of a second set of totals. The row of 39 lit openings under the 351 shut ones is one long opening. The close repeats the cover's layout at last light, with one question in place of six scraps of output. Check 2 says to support a repeated guess that makes sense. The eighth finding, about starting to talk before the sunrise ends, is a change to the notes.

- Code review (`ce:code-reviewer`, whole diff): eight findings, all fixed. The largest: a key pressed after a move had been turned back played the wrong slide, the canvas stayed at its old size in full screen, and a machine too slow for the smallest size never fell back to the stills. The move states are now `scene/moves.ts`, and the canvas checks its size on every frame. The one fix review found two gaps in the new pacer (a slow machine that goes full screen, and one that is too slow at a size it returns to), fixed with tests that failed first.
- In the site gallery the deck is second, not first. The first deck needs captions under its slides and a recorded loop, which the page without JavaScript and several tests rely on, and this deck has neither. Its button says "AX talk", because a longer label pushes "More" under the other controls on a phone. The page budget rose from 355 KB to 367 KB for the sixth gallery card.

## Follow-ups

- `HANDOUT_URL` in `data/checks.ts` is unset, so the last slide has no link yet.
- The Los Angeles County counts are provisional. Check them again before the talk.
