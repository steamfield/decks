# Plan: Themes, one stylesheet per theme

Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.claude/plugins/cache/claude-essentials/ce/6.3.2/shared/scripts/plan_graph.py
Started: 2026-12-23. Timebox: none. Landing branch: deliver/themes.
Gate: `rr rd-check` (baseline in the Log). Filtered tests: `rr rd-test <path>`, `rr rd-e2e -- <spec>`. Typecheck: `bun run typecheck`.
Runner: `rr`, which tries the prod host first. Never run Vitest or Playwright on the laptop.
Worktree setup: `bun install --frozen-lockfile`.

## Spec

A deck names a theme with one line, `"extends": "spot"`, and its layouts, templates, type and motion
follow. A theme is a folder with tokens, stylesheets and fonts, and no template names one. The design
and its reasons are in `docs/rfcs/0013-themes.md`; this plan covers its phase 1, split in three. The
RFC wins where the two differ.

In scope:
- The contract (kinds, parts, variables, shapes), the loader and its errors.
- Planes moved onto the contract, with every rule scoped to `data-od-look` removed.
- Spot finished on every layout, story card and template.
- Classic decks unchanged to the pixel.

- `decks new --theme <name>`, a themes guide page, the sample deck as an example, and a landing page
  section that shows a deck changing theme (Riley, 2026-12-23).

Out of scope:
- The other eight themes, the `/themes/` page, themes from npm or a deck folder,
  changing theme while a deck runs. These are the RFC's phases 2 to 4.
- Documenting kinds, parts or variables in `docs/guide/`. They are internal in 1.7.

Assumptions:
- A deck that names no theme is classic, including `resolveTheme()` with no argument. The change lands
  in phase 2, with the decks that rely on the old meaning. In phase 1 no argument still means Planes.
- `"extends": "classic"` stays valid everywhere it is today. It means no theme.
- Planes may shift slightly. Riley asked for an end-to-end run, so the orchestrator judges the slides
  and films at the end of phase 2 and reports what moved.
- Themes ship in 1.7.0. Riley released 1.6.0, with Planes as it is on `main`, while phase 1 ran. So
  `theme().look`, `data-od-look`, `resolveTheme()` meaning Planes, and a Planes deck that imports the
  kit stylesheet are public in 1.6 and change in 1.7. Riley allows breaking changes in a minor while
  Decks is in beta, so each gets a changelog line with what to do, and no compatibility code. A deck
  `decks new` made in 1.6 gets the build error that says which import to delete.
  This run merges to main and pushes, and does not tag a release.

Error model. Build and dev failures are a `DeckError` with the file, shown in the overlay as today:

| Mistake | Message says |
| --- | --- |
| `extends` names no theme | the value, and the names that exist, `classic` included |
| `extends` is not a string | the value |
| `theme.json` is not valid JSON | the file and the parser's reason |
| Themed deck whose `styles/index.css` imports `@steamfield/decks/kit/styles.css` | the file and line, and to delete it |
| Frontmatter `composition` outside the list | the value and the list, through the existing frontmatter error |
| `resolveTheme({ extends: "spot" })` when the build loaded no such theme | throws in the browser: name the theme in `theme.json` |
| A token the kit cannot use (bad ramp, unknown alias, bad `data` key) | "The deck failed to start:" and the kit's message, on the page, in dev and in a build |

The last row is checked in the browser, because `node` cannot import the kit's validation. The theme
module is a static import, so a throw there never reaches the entry's `catch` and the page would be
blank. The theme module therefore catches its own install error, writes that line to `#deck-root` and
rethrows. A classic deck's `setup.ts` behaves as it does today.

## Contracts (scaffold commit)

    packages/core/src/
      composition.ts          the kinds, each kind's required parts, and the kind of each template
      theme-names.ts          the built-in theme names, with `classic` as the name for none
      manifest.ts             SlideMeta gains `composition?`
    packages/node/src/
      mdx/composition.ts      the kind of a slide, read from its syntax tree
      mdx/name-parts.ts       rehype plugin that writes data-deck-part on Markdown and type classes
      dev/theme.ts            reads and checks a deck's theme.json; builds virtual:react-decks/theme
      dev/entry.ts            imports the theme module first and passes `theme` to mountDeck
    packages/runtime/src/
      source.ts               DeckSource gains `theme?: { name: string; shapes: number }`
      slides/part-geometry.ts where named parts come to rest, as CSS variables
      slides/theme-facts.tsx  the root attributes and variables, the shape elements, and the probe
      slides/slide-host.tsx   composes the above; no theme logic of its own
      transitions/live/scene.ts  named parts are the pieces of a themed slide
    packages/motion/src/carry/shapes.ts   shapes travel between slides
    packages/kit/src/
      theme/theme.ts          registerTheme(name, tokens); resolveTheme reads the registered base
      motion-templates/arrive.ts   runs --deck-arrive
      styles/kit.css          styles/index.css without fonts.css, planes.css and planes-story.css
      themes/contract.css     imports ../styles/kit.css, then readable defaults for kinds and parts
      themes/spot/            theme.json, theme.css, fonts.css, fonts/
    packages/decks/
      package.json            exports `./themes/*` from dist/kit/themes, which build.mjs already
                              fills with CSS and fonts; its filter gains theme.json

Signatures:

```ts
// core
export const COMPOSITIONS: readonly [...]; export type Composition;
export const COMPOSITION_PARTS: Readonly<Record<Composition, readonly string[]>>; // required parts
export const TEMPLATE_COMPOSITIONS: Readonly<Record<Exclude<MotionTemplateBeatName, "lower-third">, Composition>>;
export const THEME_NAMES: readonly ["spot"]; // phase 2 adds "planes"; "classic" is not a member
export type ThemeName;
// node
/** `componentNames` are the deck's own components, which replace a built-in of the same name. */
export function compositionOf(tree: SlideTree, componentNames: ReadonlySet<string>): Composition | undefined;
export function readSlide(source, file, previous, motionNames, remarkPlugins, themed?: { componentNames }); // gains `themed`
export const nameParts: typeof codeBlocks; // a rehype plugin
export function readDeckTheme(dir: string): Promise<ThemeName | undefined>; // undefined: classic
export function themeModule(name: ThemeName): string;
// kit
export function registerTheme(name: string, tokens: unknown): void;
// runtime
export function publishParts(root: HTMLElement): () => void;
```

`ResolvedDeck` gains `theme?: ThemeName`, read by `loadDeck`, so every command sees the same answer.
The virtual module imports, in order, `@steamfield/decks/kit`, the theme's `theme.css` (which brings
the kit's global styles through `contract.css`), its `theme.json` and the deck's `theme.json`; it registers the theme, installs it with
the deck's tokens on top, and exports `shapes`. The entry imports it before `setup.ts`, because a
statement in the entry would run after every import.

`styles/index.css` keeps its own list until phase 2, so today's cascade does not move; then it becomes
`fonts.css` and `kit.css`. The `data-od-look` blocks inside template CSS Modules ship in a Spot build
until phase 2 deletes them. They match nothing there.

What a running deck is configured by is three things: `deck.config.ts`, the `extends` value, and
whether `styles/index.css` imports the kit's stylesheet. A change to any of the three goes through the
existing config restart, so an error in one is cleared by fixing that file. A change to a token is an
ordinary module update.

Until phase 2, `"extends": "planes"` keeps going through the existing by-name path, and
`readDeckTheme` returns undefined for it. That exception is deleted in phase 2.

The scaffold also carries: the `readSlide` signature and its call in `plugins.ts`; `styles/kit.css`; the
package export and build filter; Spot's tokens, fonts and stylesheet from the spike; the ten-slide sample at
`examples/theme-sample`, registered in `decks.json`. The loader's happy path is implemented there, not
stubbed, so every lane can check its work in a real Spot deck. The spike is readable from
any worktree with `git show spike/themes:<path>`; it is a reference for behaviour, not code to copy
without the changes the RFC lists.

## Phases

### Phase 1: a deck that says "extends": "spot" is a Spot deck (MVP)

Demo: `bun run decks dev theme-sample`, then click through it forward and back.
Scaffold: afbf1826a7a1b65a2208746a89faac4b0aab50bb
Tag: 2026-12-23-themes-build-phase-1
Test cases:
- core: every template except `lower-third` has a kind; every kind has a required-parts entry.
- classify: heading alone, heading and paragraphs, heading and list, heading and ordered list (`list`),
  block quote, each layout, each `od-slide` variant, each template, a data template under a heading,
  a chart with a `lower-third` (`chart`), a custom component (none), broken MDX (none),
  frontmatter `composition` wins, a value outside the list fails naming the list; an aliased
  `MotionTemplate` import is still a template; a deck's own `Cover` is not a cover.
- name parts: Markdown and `od-*` type classes get parts; an author's own `data-deck-part` is kept; a
  classic deck's custom `h1` component receives no new prop.
- loader: each row of the error table, the bad-token row in dev and in a build; `extends: "classic"` in
  `theme.json` and in `setup.ts` is a classic deck; a `spot` build contains Hanken Grotesk and no Inter
  or Mona Sans file; classic example decks are unchanged in a pixel comparison.
- loader: no `setup.ts` works; `setup.ts` reads `theme()` at module scope; `setup.ts` overrides it;
  the deck's `theme.json` tokens win over the theme's; the deck's CSS wins over the theme's.
- loader: in a production build, a part whose template rule ties with the theme's takes the theme's.
- dev: changing `extends` restarts once; changing a token does not restart; an invalid edit keeps
  serving the last valid deck and shows the error; fixing it recovers.
- dev: add `extends` while `styles/index.css` still imports the kit, then delete the import: the error
  names the stylesheet, and the second save alone recovers. The reverse too: add the import to a
  running themed deck, then remove it.
- hot update: the first text edit to a classified slide in a themed deck updates in place.
- manifest: a text edit that changes the kind reloads; one that does not updates in place.
- runtime: a themed slide has `data-deck-themed` with and without a kind; an unthemed one has no new
  attribute, variable or element; shape count; in print, overview and presenter the shapes are there.
- browser: `--deck-current-*` follows the current step; a slide opened directly at a click is
  measured; positions update after fonts load and when content grows; a part mid-entrance reports
  where it lands.
- browser: shape 1 is in one place on slide 2 whether reached forward, back or directly; reversing
  halfway leaves one visible shape; no old text is left under a new slide.
- kit: every template renders each part its kind requires, and carries `data-deck-template`.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/mdx/composition.ts, packages/node/src/mdx/name-parts.ts, packages/node/src/mdx/slides.ts, packages/node/src/mdx/clicks.ts, packages/node/src/mdx/composition.test.ts, packages/node/src/mdx/name-parts.test.ts | contracts, packages/node/src/mdx/code-blocks.ts | | opus | merged | deliver/themes-1a | classify and name-parts tests pass |
| b | M | packages/node/src/dev/theme.ts, packages/node/src/dev/entry.ts, packages/node/src/dev/config.ts, packages/node/src/dev/plugins.ts, packages/kit/src/theme/theme.ts, packages/node/src/dev/theme.test.ts, packages/node/src/dev/theme-restart.test.ts, packages/decks/src/dist-theme.test.tsx, packages/kit/src/theme/theme-register.test.tsx | contracts, packages/node/src/dev/layers.ts | | opus | merged | deliver/themes-1b | loader, restart and packed-build tests pass |
| c | M | packages/runtime/src/slides/part-geometry.ts, packages/runtime/src/slides/theme-facts.tsx, packages/runtime/src/slides/slide-host.tsx, packages/runtime/src/slides/layers.css, packages/runtime/src/transitions/live/scene.ts, packages/motion/src/carry/shapes.ts, packages/motion/src/carry/carry.ts, packages/motion/src/steps.tsx, packages/runtime/src/slides/theme-facts.test.tsx, e2e/theme-parts.spec.ts, e2e/theme-shapes.spec.ts, e2e/fixtures/theme.fixture.ts | contracts, packages/motion/src/carry/shared.ts | | opus | merged | deliver/themes-1c | runtime tests and both specs pass |
| d | M | packages/kit/src/motion-templates/, packages/kit/src/data-templates/, packages/kit/src/motion-templates/template-parts.test.tsx | contracts, docs/rfcs/0013-themes.md | | opus | merged | deliver/themes-1d | every template has its required parts, and classic pixels are unchanged |

#### Lane a brief

- Goal: say what kind of slide each MDX file is, and name the parts of slides written in Markdown.
- Interface: `compositionOf`, `nameParts` as in Contracts. `readSlide` returns `composition` and puts
  it in the reload fingerprint when `themed` is set; `scanSlidesWithCounts` passes it when `deck.theme` is
  set and puts the kind in `SlideMeta` (the scaffold does both). Frontmatter `composition` is validated for every deck.
- Behavior: the RFC's kinds table and the test-case list. `lower-third` is skipped before
  classifying. A slide it cannot classify has no `composition`. `nameParts` never overwrites an
  existing `data-deck-part`, and only names elements the kinds table has a word for.
- Entry points: `readSlide`, `scanSlidesWithCounts`, and the hot update in `plugins.ts`, which calls
  `readSlide` itself (the scaffold passes `themed` there). A deck component of the same name hides
  a built-in; the slide's own imports and bindings count too, as in `slideStepNames`. Lane b registers `nameParts` in the compiler in
  `plugins.ts`; the scaffold holds the stub it imports.
- Invalid inputs: broken MDX (undefined, the slide compiler reports it), an empty slide, a template
  name that does not exist (undefined, the component check reports it).
- Mutations: classify an ordered list as `steps`; let a `lower-third` make the slide unclassified;
  leave `composition` out of the fingerprint; name parts in a classic deck.
- Out of scope: warnings about slides that match no kind.
- Done when: its two test files and `packages/node/src/mdx` pass.
- Review: `lane`, because frontmatter `composition` is public from 1.7.

#### Lane b brief

- Goal: load exactly the theme a deck names, before the deck's own code, and fail clearly otherwise.
- Interface: `readDeckTheme`, `themeModule`, `registerTheme` as in Contracts. The scaffold implements
  the happy path; this lane adds the errors, the restart, the failure text and the tests.
- Behavior: the error table, the import order in Contracts, and the loader and dev test cases.
  `resolveTheme(own)` uses the registered theme when `own.extends` names it, the classic tokens when it
  says `classic` or names none, the built-in Planes tokens for `planes` or no argument until phase 2,
  and throws for a theme that is not registered.
- Entry points: `loadDeck`, `entryModule`, the plugin's `resolveId`, `load`, `configChanged`, the
  directory watch (it filters to `deck.config.ts` today), `hotUpdate` (it rethrows a stored config
  error for every file, so `styles/index.css` has to reach the restart first), `compiler()` (registers `nameParts` for themed decks), and builds.
- Invalid inputs: missing `theme.json` (classic), empty file, a JSON array, `extends: 3`,
  `extends: "Spot"`, a stylesheet import with single quotes or `url()`, one inside a comment (allowed).
- Mutations: install the base in the entry body instead of the module; import the theme's CSS before
  the kit's components; restart on every `theme.json` save; drop the registered-theme check; reject `classic`.
- Decisions already made: `"planes"` stays on the old path in this phase. The check covers
  `styles/index.css` only.
- Out of scope: `decks new` and its templates, `--theme`, a custom resolver.
- Done when: its four test files pass, and `packages/node/src/dev` passes.
- Review: `lane`, because `extends` and the import order are the public contract from 1.7.

#### Lane c brief

- Goal: publish the facts a theme styles by, and move its shapes between clicks and slides.
- Interface: `DeckSource.theme`, `publishParts`. Every new attribute, variable and element depends on
  `source.theme`; without it the DOM is what it is today.
- Behavior: the RFC's "What a slide publishes" and "Shapes that travel". `x` and `y` are the top left
  corner in canvas pixels; the spike published the centre, so Spot's stylesheet (lane d) uses
  `x + w / 2`. Measuring happens when content mounts, on each click, after `document.fonts` loads and
  when a direct child of the slide resizes. A part that disappears clears its variables.
- Entry points: `SlideHost` in all five contexts, the lazy and the already-resolved module paths, the
  leaving slide, `measure` in `scene.ts`, `carry` and its reversal and disposal.
- Invalid inputs: no title on the slide, a zero-width marker, a slide with no shapes, a theme with
  `shapes: 0`, two slides where only one shows a shape.
- Mutations: measure with `getBoundingClientRect`; measure only on click; animate the shape on both
  slides; treat a `panel` part as transparent to the transition.
- Out of scope: shapes in transitions other than `carry`, morphing between shape numbers.
- Done when: its tests pass, and the existing `e2e/live-change.spec.ts` and transition specs pass.

#### Lane d brief

- Goal: every template says what its parts are.
- Interface: `COMPOSITION_PARTS`; `data-deck-template` on each template's wrapper; `arrive()`.
- Behavior: each template renders the parts its kind requires. `arrive()` runs only on a themed slide.
  Per-item markers in `timeline-sweep`.
- Entry points: all 26 motion templates and the 14 data templates through `chart-frame.tsx`.
- Invalid inputs: a missing optional prop (no source, no caption), and the longest text each
  template's type allows.
- Mutations: remove `marker` from `process-flow`; name `venn-overlap`'s overlap `title`; let
  `arrive()` run on a classic slide.
- Decisions already made: existing `data-od-look` blocks and `slidePlane` stay until phase 2, and
  nothing here changes a classic or a Planes pixel.
- Out of scope: any theme's CSS, story cards, new props on templates.
- Done when: the parts test and every existing kit test pass.

Inline, after the four lanes merge, because it needs all of them to be seen: `contract.css` keyed on
`data-deck-themed`, and Spot on the ten sample slides, matching the spike's stills and film. Lane c
publishes a part's top left corner where the spike published its centre, so Spot's shapes use
`x + w / 2`. Then the pixel comparison of classic decks against `b938a42`.

### Phase 2: Planes is a theme like any other

Demo: `recipes` and `data-templates` side by side, today's Planes and the new one, still and filmed.
Depends on: phase 1

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/kit/src/themes/planes/theme.css, packages/kit/src/themes/planes/story.css, packages/kit/src/motion-templates/, packages/kit/src/styles/ | contracts, packages/kit/src/styles/planes.css | e2e/theme-planes.spec.ts | opus | merged | | no motion template or global stylesheet names a look |
| b | M | packages/kit/src/data-templates/, packages/kit/src/themes/planes/data.css | contracts, packages/kit/src/data-templates/chart-frame.tsx | packages/kit/src/data-templates/data-tokens.test.tsx, e2e/theme-planes-data.spec.ts | opus | merged | | bar width, corner and line weight are `data` tokens, and no data template names a look |

#### Lane 2a brief

- Goal: Planes comes from `themes/planes/` and looks like it does at `b938a42`.
- Behavior: `styles/planes.css` and `styles/planes-story.css` select on layouts, Markdown and `od-*`
  classes, so they move into `theme.css` and `story.css` with their rules intact and the
  `:where([data-od-look="planes"])` scope replaced by `:where([data-deck-themed])`. Only the blocks in
  the motion templates' CSS Modules are rewritten, against `data-deck-part` and the kinds. The spike's
  Planes shows that this works; the target here is closer to today's than the spike got.
- Its planes stay pseudo-elements where the moved rules draw them. A shape is used where a plane is
  the slide's subject and travels well: cover, section, quote, number, change, split, close.
- `slidePlane` becomes `arrive()`; the `theme().look` branches in `section-wipe`, `team-grid` and
  `list-cascade` go, either as one timing for every deck that keeps classic's frames, or as a CSS
  variable the theme sets. `slide-plane.ts` is deleted.
- Invalid inputs: `<Cover>` holding a chart, list or code gets no planes, as now.
- Mutations: a hex value or a hashed class in the theme; a plane left on a `Cover` with a chart; the
  classic timeline of `section-wipe` changed.
- Out of scope: new designs. Where parity costs a rule per template, count it against the eight.
- Done when: `recipes`, `guide-demos` and `motion-showcase` compared slide by slide with `b938a42`,
  every difference listed, and classic decks identical.

#### Lane 2b brief

- Goal: what Planes changes in charts is `data` tokens, and no data template names a look.
- Interface: the new keys are in the scaffold: `mark-width`, `mark-cap`, `mark-radius`, `line-weight`.
  Each is a CSS variable `--od-data-<key>` as the others are, and every template that draws bars or
  lines reads them.
- Behavior: classic keeps today's value in each template, so a key's classic value has to be the one
  the templates share, or the template scales it. Panel padding and the heading's size are CSS in
  `themes/planes/data.css`, on `panel`, `title` and `source` parts.
- Mutations: one template ignoring `mark-radius`; `line-weight` applied to the quiet line too.
- Done when: `data-templates` compared slide by slide with `b938a42`, every difference listed, classic
  identical.

Scaffold: the new `data` keys (`mark-width`, `mark-cap`, `mark-radius`, `line-weight`) with their checks in
`theme-resolve.ts`, and their values in the classic, Planes and Spot token files, since `data` is
checked key by key; `planes` joins `THEME_NAMES`; both lanes' tests, written while phase 1 runs.

Inline: `resolveTheme()` with no argument becomes classic. In the same commit the decks that meant
Planes by it get a `theme.json` with `"extends": "planes"` and lose their kit import: `recipes`,
`data-templates`, `motion-stress`, `guide-demos` (its `demo-rack-scene.tsx` reads `theme()` instead),
`e2e/fixtures/live-change`, and the fixtures in `kit.fixture.ts`, `embed.fixture.ts` and
`embed-show.fixture.ts`, `kit-chart.spec.ts`, `kit-underline.spec.ts` and `scripts/tarball-e2e.mjs`.
Both `decks new` templates drop the kit import and `setup.ts`. Then a 1.7.0 changelog section, `docs/guide/kit.md` and
architecture sections 3, 4.3, 6.2 and 7.1. The orchestrator compares every slide and film with
`b938a42` before the tag. Stop and ask Riley if Planes needs more than eight `data-deck-template` names.

### Phase 3: Spot is finished

Demo: contact sheets of `recipes` and `data-templates` in Spot at every click, and a film.
Depends on: phase 2

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/kit/src/themes/spot/ | contracts, packages/kit/src/themes/planes/theme.css | | opus | merged | | Spot passes the spec's quality bar on layouts, story cards and templates |
| b | M | tests/theme-rules.test.ts, e2e/theme-inspect.spec.ts, scripts/theme-shots.mjs | contracts, tests/kit-guard-design-literals.test.ts | | sonnet | merged | | the theme CSS rules are tested and `decks inspect` runs in both themes in the gate |

Inline: pixel comparison of the custom example decks against `b938a42`.

### Phase 4: people can find and use themes

Demo: `/#themes` on the landing page: pick Spot, and the same slide of the same deck reloads in it,
beside the one line of `theme.json` that changed.
Depends on: phase 3

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | site/ | site/AGENTS.md, site/src/pages/index.astro | | opus | merged | | the section works live, without JavaScript and on a phone, and the site's own checks pass |
| b | S | packages/node/src/cli/commands/new.ts, packages/node/src/cli/commands/new.test.ts, packages/node/templates/ | contracts | | opus | merged | | `decks new talk --theme spot` starts a Spot deck |

Inline: `docs/guide/themes.md`, links from `kit.md`, `getting-started.md` and `cli.md`, the
`deck-design` skill, the changelog, and the RFC marked with what landed.

## Log

- Lanes write their own tests from the case list, where the skill asks for a separate test round
  first. The case list is fixed here and the lane reviews check the tests against it.
- The RFC had a devil's-advocate review before this plan. Its eight findings are in the RFC.
- This plan had its own. Eight findings, all checked against the code and applied: a kit stylesheet
  without fonts or looks; `classic` as a valid name; `themed` and `builtIns` in the classifier's
  signatures; the stylesheet and `extends` in the config restart; bad tokens shown on the page; the
  decks that relied on `resolveTheme()` meaning Planes; phase 2's tokens in its scaffold; lane d cut to
  part names, with Spot's design after the merge, and a review for lane a.
- 1a accepted: `compositionOf` takes an optional `motionNames`, so a template re-exported from
  `components/` still counts. Hidden slides, `is-story`, two headings, and a paragraph between a heading
  and a list have no kind.
- After 1a and 1b merge: keep a slide's last kind when an edit breaks its syntax, so a syntax error shows
  the overlay without a reload.
- `Step`, `Steps`, `Stagger` and `ImageSide` pass their part on; given to 1c.
- 1d accepted: 451 print pages (recipes, data-templates, motion, guide-demos) identical before and
  after. A data template's name is on its `ChartFrame` figure. `timeline-sweep` marks the newest shown
  event as current. Templates keep `accent = "cyan"`; Spot needs its own default, settled inline.
- 1a review: five findings, four being fixed on the lane; a layout re-exported from `components/` has no
  kind, which is a stated limit.
- Baseline gate on `b938a42`, prod host, about 29 minutes: 744 browser tests passed, 1 skipped.
- 1.6.0 was released by Riley during phase 1; themes move to 1.7.0. `main` merged in.
- 1c accepted, with `layouts.tsx` outside its files as agreed. Shapes carry `data-deck-layer="shape"`,
  a new value for architecture section 3. A figure that changes width inside a fixed box is measured
  again only on the next click.
- 1b review: no blockers, three follow-ups, all fixed on the lane with the kept slide kind. The config
  restart is now `packages/node/src/dev/config-restart.ts`.
- Inline: the end label of `line-trend` is placed by a margin, because a measured part cannot be placed by
  a transform; motion templates default to `data.accent`; Spot's chart label is readable before the disc
  arrives. The ten sample slides match the approved stills.
- Pixel comparison with `b938a42`, final click of 206 slides in twelve decks: one differs, a label in
  `data-templates` that moved one pixel. For phase 3: step numbers flash white as the disc leaves them.
- Phase 1 review: four blockers and one follow-up, all fixed. The kit's `.od-slide` wrapper (what
  `decks new` writes) hid the shapes; Spot counted clicks from 0, so templates now mark the current side
  and finding with `data-deck-current`; the current row of `agenda` rested on a transform; the accent
  default recoloured decks with no theme, so it is `defaultAccent()`; named parts are observed for size,
  because a template's wrapper has no box. `e2e/theme-rest.spec.ts` covers the resting places.
- Phases 2 to 4 were done inline on one branch, `deliver/themes-2`, because Planes, Spot and the shared
  stylesheet kept changing together. They share one gate and one final review in place of a review per
  phase.
- A heading over a template has a kind only when the template is a chart. Giving the other templates one
  broke `agenda` in both themes.
- `tests/theme-inspect.test.ts` inspects `theme-sample`, `recipes`, `data-templates` and `guide-demos` in
  every theme.
- Exercising `decks new --theme spot` found two lines of a cover printed over each other, and a chart
  accent the theme does not use. Both fixed, the first with `e2e/theme-cover.spec.ts`.
- Final review, two reviewers: nine blockers and six follow-ups, all fixed except two. The kind of each
  slide is not printed by `decks inspect` (the RFC says it would be; it is on the slide root as
  `data-deck-composition`). The scaffold's accent has no test of its own.
- Planes against 1.6: what moved is in the changelog's 1.7.0 section. The ten decks with a design of
  their own are pixel-identical to 1.6.
- Fix review: two regressions and one gap, all fixed. A kit quote was invisible on Planes' paper, a wide
  logo or two lines in one step ran into each other on a Spot cover, and Planes drew no paper for a
  quote inside a layout. The switch's posters now load with its script, which keeps the landing page
  inside its weight budget.

## Follow-ups

- Print each slide's kind in `decks inspect` for a themed deck.
- The other eight themes, and the `/themes/` page once there are four.
