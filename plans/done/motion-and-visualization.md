# Plan: directable charts and motion polish

Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.claude/plugins/cache/claude-essentials/ce/6.3.2/shared/scripts/plan_graph.py
Started: 2026-12-19. Timebox: none. Landing branch: deliver/motion-viz.
Worktree: /Users/riley/Projects/decks/.claude/worktrees/deliver-motion-viz
Gate: `rr rd-check` (about 600s). Filtered tests: `rr rd-test <path>`; browser: `rr rd-e2e -- <spec>`. Typecheck: `bun run typecheck`. Lint: `bun run lint`.
Runner: `rr` (every Vitest, Playwright and gate run; a Codex hook blocks the direct forms).
Worktree setup: `bun install --frozen-lockfile`.
Manifests: decks.json

Agents (user decision, 2026-12-19): lanes are Claude `builder` agents on opus, except lanes
whose work is UX or visual design, which go to Codex `gpt-6.3-astra` through `delegate_task`
(marked `astra` in the Model column). The plan critique runs on Gemini 4 Neon (Antigravity)
with the `ce:devils-advocate` agent definition.

The repo convention from the last deliver run applies: lanes write their own tests from the
test-case list in their brief, so a lane's Owns includes its test files. The scaffold holds
cross-lane contracts, implemented, with their tests. Rules for every lane: AGENTS.md (Testing,
React, Proportion), `.claude/rules/testing.md`, and for UI lanes the "UI work is reviewed as
design" rule (shoot every click, look at each image, fix before hand-off).

## Spec

The product spec is `plans/specs/2026-12-15-motion-and-visualization.md`. It asks for one polish
pass in four parts: agents can change the comparison on `line-trend`, `column-growth` and
`bar-board` (spec section 3, phase 1); motion and data templates look ready to present in a
fresh deck and stay legible at every click (section 1, phase 2); one advance reads as one
action (section 2, phase 2); and agents get a short route to a verified edit (section 4,
phases 3 and 4). The spec leaves public API to technical planning; the API below is this plan's.

In scope:
- `build` on the three templates: `"steps"` (default, today's build), `"focus"` (all evidence
  on the entrance beat, emphasis on the next click: 2 beats) and `"together"` (evidence and
  emphasis on the entrance beat: 1 beat). Click counting in `core` and `node` follows `build`.
- `line-trend` `compare`: two named observations, either on one series (a change between two
  x labels) or at one x label (a gap between two series), with value labels, a derived
  difference, explicit ties, readable precision for small gaps, and labels for x values the
  crowded axis skips.
- `column-growth` `compare`: explicit start and end columns and a change kind (`relative`,
  `absolute`, `points`); zero baselines allowed where the change kind is defined.
- `bar-board` `highlight`: one named row, order, ties and zero baseline kept.
- `takeaway` on `line-trend` and `column-growth`: the heading the emphasis beat swaps in,
  in reserved space so the plot does not move.
- Every name-valued prop resolves by label; an absent or duplicated label throws an error that
  names the problem and lists the valid choices.
- Phase 2: a kit frame for standalone motion templates (no guide-only CSS), placement for
  overlays and full-bleed templates, legibility fixes for bar-board, donut-build and
  process-flow, and the timing changes in spec section 2.
- Phase 3: `decks check` flags a declared click count that stops before a template's last
  beat; film falls back to stills and names what it could not verify; `decks inspect` can check
  every click; the Desktop (MCP) tools get the same per-click review.
- Phase 4: the user guide and plugin skills document all of it, including one lookup by intent
  across data and motion templates.

Out of scope: the guided spotlight and signed variance bars (spec "Deferred additions");
intervals, a transition gallery, cross-chart morphs; the agent and viewer studies in "How to
judge the result" (human evaluations, not code); `compare` or `build` on any other template;
comparing two series at two different x labels; changing existing decks' click counts, framing
or custom motion.

Assumptions (defaults the user can override):
- `build` defaults to `"steps"`, so every existing deck keeps its click count. On `bar-board`
  and `column-growth`, `"focus"` equals today's default (they already show all evidence first).
- `compare` on `line-trend` cannot be combined with an explicit `focus` (checked as
  `props.focus !== undefined`, so `focus={0}` is caught too); `note` may stay, anchored to the
  `compare.from` series and shown on the emphasis beat.
- A difference of zero prints `No change` on both templates, including `column-growth` without
  `compare` (today it prints `0%`; the two existing tests that pin `0%` change with it).
- A same-series comparison prints a signed change (`−8k`, or `No change` on a tie); a
  cross-series comparison prints an unsigned gap (`7k gap`, or `Tied`). Differences are
  `to − from`.
- A difference that rounds to zero at the values' precision gets up to two more fraction
  digits; if it still prints as zero it is shown as `<0.01k`-style (`< ` plus the smallest
  printable step). A nonzero gap is never printed as zero or as a tie.
- `points` requires `suffix="%"`; it prints `+4.2 pts`.
- `takeaway` without `title` fades into the empty heading slot; with `build="together"` the
  takeaway is the heading from the entrance and `title` never shows.
- The placement frame applies only when a slide holds a motion template and no layout or
  story frame of its own, mirroring `data-template-frame.css`; an author's layout wins.

Error model:
- Kit: a bad prop throws `Error("<template> <prop> must <rule>, got <value>")` through
  `validate.ts`'s `invalid`; the slide's error boundary shows it. Name lookups use the same
  shape and list the valid labels, for example
  `line-trend compare.to.series must be one of "Harbour", "River", got "Ferry"`; a duplicated
  label reads `... must name one series, but "Harbour" labels 2 series; rename one`.
- Relative change from zero: `column-growth compare.change must be "absolute" when the from
  column is 0 (relative growth from zero is undefined), got "relative"`.
- Node: `build` that is not a literal string, not one of the three values, or set on a template
  that has no build modes throws `DeckError` with the slide file and position, surfaced by
  `decks build`, `decks dev`'s overlay and `decks check`. The template's own family check runs
  first, so a build template under the other component (`<DataTemplate template="bar-board">`)
  is an unknown template.
- A slide that sets `clicks:` skips the click counter, so the kit validates every directable
  prop again at render: `DataTemplate` checks `build` and `takeaway` (and rejects them on
  templates that do not take them); `BarBoard` checks its own `build` and `highlight`, since the
  motion template dispatcher does no shared validation.
- Phase 3: check findings are `DeckError`-style messages naming the slide; a failed motion
  capture is a reported limitation with the stills that did render, never a silent pass.

## Contracts (scaffold commit)

    packages/core/src/
      template-build.ts          the build modes, which templates take them, beats per mode; pure
      index.ts                   re-exports template-build (orchestrator file)
    packages/node/src/mdx/
      clicks.ts                  reads a literal `build` attribute and applies buildBeats
      clicks-template-build.test.ts   compiler cases for build
    packages/kit/src/data-templates/
      resolve-label.ts           resolves a label to its one index or throws absent/ambiguous
      resolve-label.test.ts
      validate.ts                + requireBuild
      chart-frame.tsx            + takeaway slot, takeaway ref, addTakeawaySwap
      chart-frame.module.css     reserves the heading cell for title and takeaway
      chart-frame-takeaway.test.tsx
      data-template-props.ts     + build, compare, takeaway on line-trend and column-growth
      data-template.tsx          validates takeaway (<= 70 chars) and build on line-trend and
                                 column-growth, and rejects both on other data templates
    packages/kit/src/motion-templates/
      motion-template-props.ts   + build, highlight on bar-board

`template-build.ts`:

```ts
/** How a directable template paces its evidence and emphasis. */
export const TEMPLATE_BUILDS = ["steps", "focus", "together"] as const;
export type TemplateBuild = (typeof TEMPLATE_BUILDS)[number];
/** Templates that take a `build` prop. */
export const BUILD_TEMPLATES = ["bar-board", "column-growth", "line-trend"] as const;
/** Beats a non-default build takes; undefined for "steps" (use the template's own rule). */
export function buildBeats(build: TemplateBuild): number | undefined; // focus 2, together 1
```

Props (added to the existing unions):

```ts
// line-trend
readonly build?: TemplateBuild;
readonly compare?: {
  readonly from: { readonly series: string; readonly x: string };
  readonly to: { readonly series: string; readonly x: string };
};
readonly takeaway?: string; // up to 70 characters
// column-growth
readonly build?: TemplateBuild;
readonly compare?: { readonly from: string; readonly to: string; readonly change?: "relative" | "absolute" | "points" };
readonly takeaway?: string;
// bar-board (motion template)
readonly build?: TemplateBuild;
readonly highlight?: string;
```

`resolve-label.ts`: `resolveLabel(template, prop, name: unknown, labels: readonly string[], noun: string): number`
returns the one index whose label equals `name` (exact match), throws via `invalid` when it is
not a string, absent (listing every distinct label) or shared by several entries.

`chart-frame.tsx`: `ChartFrameParts` gains `heading` and `takeaway` refs; `ChartFrame` takes
`takeaway?: string` and `takeawayShown: boolean` (the figure's accessible name is the takeaway
when shown, else the title, else `label`); title and takeaway share one grid cell so the panel
height is the taller of the two at every click. `addTakeawaySwap(tl, frame, at)` crossfades the
title out and the takeaway in from `at` with `fromTo` and `immediateRender: false`, so Back and
seeking restore the title. With `build="together"` the template renders the takeaway in place of
the title instead of calling the swap.

## Phases

### Phase 1: agents can change the comparison (MVP)

Demo: `bun run decks dev examples/data-templates`, slides `line-trend-compare` and
`column-growth-compare`: arrival, one press, Back. Then edit `compare` in the MDX and watch the
comparison change with the click count intact. `bun run decks dev examples/guide-demos`, slide
`bar-board`: the highlighted runner-up.
Test cases: in each lane brief.
Scaffold: e3a7a4740219a6d1b6c02fb33776b6ee373d30a0
Tag: motion-and-visualization-phase-1

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/kit/src/data-templates/line-trend.tsx, packages/kit/src/data-templates/line-trend.module.css, packages/kit/src/data-templates/line-trend-layout.ts, packages/kit/src/data-templates/line-compare.tsx, packages/kit/src/data-templates/line-compare.module.css, packages/kit/src/data-templates/line-compare-layout.ts, packages/kit/src/data-templates/line-compare-layout.test.ts, packages/kit/src/data-templates/line-note.tsx, packages/kit/src/data-templates/line-compare-text.ts, packages/kit/src/data-templates/line-compare-text.test.ts, packages/kit/src/data-templates/line-trend-build.test.tsx, packages/kit/src/data-templates/line-trend-compare.test.tsx, packages/kit/src/data-templates/line-trend-regressions.test.tsx, examples/data-templates/slides/24-line-trend-compare.mdx, e2e/line-trend-compare.spec.ts | contracts, line-trend.tsx | line-trend.test.tsx, line-trend-layout.test.ts, beats.test.tsx | opus | merged | deliver/motion-viz-1a | own tests, existing line-trend tests, e2e spec x5 |
| b | M | packages/kit/src/data-templates/column-growth.tsx, packages/kit/src/data-templates/column-growth.module.css, packages/kit/src/data-templates/column-growth-layout.ts, packages/kit/src/data-templates/column-compare.ts, packages/kit/src/data-templates/column-compare.test.ts, packages/kit/src/data-templates/column-growth-build.test.tsx, packages/kit/src/data-templates/column-growth-compare.test.tsx, packages/kit/src/data-templates/column-growth-regressions.test.tsx, packages/kit/src/data-templates/column-growth.test.tsx, packages/kit/src/data-templates/column-growth-layout.test.ts, examples/data-templates/slides/25-column-growth-compare.mdx, e2e/column-growth-compare.spec.ts | contracts, column-growth.tsx | beats.test.tsx (column-growth.test.tsx and column-growth-layout.test.ts are owned only to change their zero-change cases to `No change`) | opus | merged | deliver/motion-viz-1b | own tests, existing column-growth tests, e2e spec x5 |
| c | S | packages/kit/src/motion-templates/bar-board.tsx, packages/kit/src/motion-templates/bar-board-highlight.test.tsx, packages/kit/src/motion-templates/bar-board-regressions.test.tsx, examples/guide-demos/slides/32-bar-board.mdx | contracts, bar-board.tsx | bar-board.test.tsx, motion-templates/beats.test.tsx, e2e/motion-templates-f.spec.ts | opus | merged | deliver/motion-viz-1c | own tests, existing bar-board tests |

#### Lane a brief: line-trend build modes, comparison and takeaway

- Goal: an agent can write `build`, `compare` and `takeaway` on `line-trend` and get the ferry
  story from the spec: arrival shows both named lines; one press shows the comparison and swaps
  the heading; Back restores the arrival.
- Interface: props from the contracts (`build`, `compare`, `takeaway` on `DataProps<"line-trend">`);
  `buildBeats` and `TemplateBuild` from `@react-decks/core`; `resolveLabel`, `requireBuild`,
  `invalid` from the kit; `ChartFrame` `takeaway`/`takeawayShown` and `addTakeawaySwap`.
  New modules: `line-compare-layout.ts` (pure: resolves the two observations to indexes,
  computes the difference, its printed text, the kind of mark (segment or bracket), the point
  label texts and their positions with collision handling, in plot percent) and
  `line-compare.tsx` (renders the comparison marks and labels from that layout, owns no
  timeline; exposes refs the template's emphasis step animates). `line-trend.tsx` stays the
  orchestrator and must stay under about 250 lines: move code out to the new modules.
- Behavior:
  - `build` absent or `"steps"`: today's beats exactly (one series per click, then the
    emphasis beat). `"focus"`: every series and its end label drawn on the entrance beat
    (lines wipe together), the emphasis on click `at + 1`. `"together"`: everything, emphasis
    included, on the entrance beat. End labels use their final stacked positions from the
    first beat they show in `focus` and `together` (no mid-beat shuffling).
  - The emphasis beat without `compare` is today's focus beat (focus series, value, note).
  - With `compare` on one series (`from.series === to.series`, different `x`): dots at both
    points, each labelled with its x label and value (`Apr 50k`), only the path segment between
    the two x indexes takes the accent (stroke as today's focus stroke), and the difference
    label (`−8k`) sits beside the segment's midpoint. Other series step back through
    `addStepBack` (marks to the `step-back` token, text to `text-step-back`, never below it).
  - With `compare` at one x (`from.x === to.x`, different series): dots at both points with
    value labels, a short bracket joining them at that x, and the gap label (`7k gap`) beside
    the bracket. Both compared series stay forward; any others step back.
  - Ties: same series equal values print `No change`; cross-series equal values print `Tied`,
    and both dots still show.
  - Precision: per the plan's assumption; never print a nonzero difference as zero.
  - Small gap: when the bracket would be shorter than the label height (use the same
    LABEL_HEIGHT unit `line-trend-layout.ts` stacks with), drop the bracket and place the gap
    label as a callout with a leader to the midpoint. The scale never changes.
  - Point labels that would overlap (cross-series, close values; or an end label) stack
    apart with leaders to their dots; the plot scale and the dots never move.
  - An x label the axis skips (`shownLabels`) is still named in the point label, so both
    selected dates are always readable.
  - `takeaway`: swapped in on the emphasis beat via `addTakeawaySwap`; with `"together"` it is
    the heading from the entrance. `takeawayShown` is true from the emphasis click.
  - `note` with `compare` anchors to the `compare.from` series (today it anchors to
    `lines[focus]`).
  - Accessibility: the comparison group is one `role="img"` whose name states both points, the
    difference and units once (`Harbour, Apr 50k to Jun 42k: −8k`), hidden before the emphasis
    beat. `aria-hidden` on series rows follows the build mode (in `focus` and `together` no
    series is hidden after the entrance). `aria-current` marks the series the emphasis keeps
    forward: the focus series, the compared series, or both compared series in a cross-series
    comparison, from the emphasis click (`at + series.length` in steps, `at + 1` in focus, `at`
    in together).
  - Example slide `24-line-trend-compare.mdx`: the ferry data from `10-line-trend.mdx`,
    `build="focus"`, `compare` Harbour Jun vs River Jun, title "Harbour peaked in spring as
    River kept growing.", takeaway "Harbour led River by 7,000 boardings in June.", notes with
    one `[click]` cue. Check `e2e/fixtures/data-templates.fixture.ts` and the specs that use it
    still pass with an extra slide (they look slides up by name).
  - `e2e/line-trend-compare.spec.ts`: on that slide, arrival shows both line names and the
    title and no gap label; one press shows `7k gap` and the takeaway; Back shows the title and
    no gap label; jump straight to click 1 by URL shows the end state with no replay. Run with
    `--repeat-each=5` and once under 6x CPU throttling (testing.md). It also covers: a reload on
    click 1 shows the end state with no replay; Next pressed during the entrance lands on the
    emphasis pose; Back pressed mid-emphasis returns to the arrival pose; the print view
    (`#/print` or the repo's print route, see `e2e/` for an existing print spec) shows the
    takeaway and the gap label.
  - Build-beat drift: in `line-trend-build.test.tsx`, for each build and for `at` 0 and 2, the
    last visible change lands on click `at + buildBeats(build) - 1` (or the steps rule) and
    nothing changes on the click after, mirroring `beats.test.tsx`.
- Entry points: `validate` (all new props), the render (series rows, end labels, annotations),
  the entrance build, every step build, the emphasis step, `ChartFrame` props,
  `lineTrendLayout`'s `endTops` (built per beat for steps; final positions for focus and
  together), `aria-current`/`aria-hidden` expressions, the `note` anchor, and `DataTemplate`'s remount key (it
  already covers new props; do not change `data-template.tsx`). Contexts other than `slide`
  and instant motion seek the timeline to the click, so build every tween with `fromTo`.
- Invalid inputs, each with a test: `build` not one of the three; `compare` not an object;
  `from`/`to` missing; a series or x name absent (lists choices) or duplicated (labels repeat);
  both points identical; different series and different x (error: compare one series at two x
  labels, or two series at one x label); `compare` with `focus` set, including `focus={0}`; `takeaway` over 70
  characters (validated by the dispatcher; assert through `DataTemplate`).
- Mutations: `build="focus"` still reveals one series per click; the difference computed
  `from − to` (sign flips); a tie printed as `+0k`; the comparison shown on the entrance beat in
  `"steps"` mode; skipped-axis x labels left out of point labels; the takeaway left visible
  after Back (swap built with immediate render).
- Decisions already made: the plan's assumptions and error model; names resolve by exact label.
- Out of scope: other templates, new tokens, changes to `chart-frame.tsx` or `validate.ts`
  (scaffold), timing changes to the line wipe or label arrival (phase 2 lane 2/c owns them),
  docs (phase 4).
- Done when: `rr rd-test packages/kit/src/data-templates` passes, `rr rd-e2e -- e2e/line-trend-compare.spec.ts --repeat-each=5`
  and `rr rd-e2e -- e2e/data-templates-a.spec.ts` pass, typecheck and lint pass, check-lane clean.
  Screenshot arrival and click 1 of the example (`bun run decks shot`) and look at both.

#### Lane b brief: column-growth build modes, chosen comparison and takeaway

- Goal: an agent can choose which two periods `column-growth` compares and how the change is
  stated, without losing the other periods.
- Interface: props from the contracts; `buildBeats`, `TemplateBuild`; `resolveLabel`,
  `requireBuild`, `invalid`; `ChartFrame` takeaway contract. New module `column-compare.ts`
  (pure: resolves `from`/`to`, validates the change kind against the data, computes the change
  value and its printed text, and which side the callout sits on). `column-growth-layout.ts`
  keeps the scale and heights and takes the resolved pair instead of assuming first and last.
- Behavior:
  - No `compare`: today's output exactly (first to last, relative, rounded whole percent, the
    callout side rule, `calloutNeedsRoom`).
  - `compare.from`/`to` resolve by column label; `from` must come before `to`.
  - On the emphasis beat: the `to` column takes the accent (bar and value), the `from` column
    keeps its mark colour and full-strength value, every other column steps back with marks
    and text separately through `addStepBack`, and the callout reads `<change> <from> to <to>`.
  - `relative` (default): `(to − from) / from × 100` rounded to a whole percent with `%` and a
    sign. From 0: the error model's message. `absolute`: signed `to − from` with the chart's
    prefix and suffix (`+12k`). `points`: signed `to − from` with up to one fraction digit and
    ` pts`; requires `suffix="%"`. All three follow the plan's precision assumption: a nonzero
    change that rounds to zero gets up to two more fraction digits, then `<` plus the smallest
    printable step (`+<0.01%`). `1000` to `1001` prints `+0.1%`, not `0%`.
  - A difference of exactly zero prints `No change`, with or without `compare`. Update the
    zero-change cases in `column-growth.test.tsx` (around line 170) and
    `column-growth-layout.test.ts` (around line 30) to match; change no other case in them.
  - The existing "first column above 0" rule applies only when the change is relative and
    `from` is the first column (the default case); otherwise a zero first column is allowed.
    Every column 0 is still invalid: `invalid("column-growth", "columns", "include a value
    above 0", ...)`, checked before `valueAxis` so its internal error never reaches an author.
  - A decline keeps today's fall colour and right-side callout.
  - `build`: `"focus"` equals today's two beats; `"together"` grows the columns and lands the
    emphasis on the entrance beat (1 beat). `takeaway` as in the contracts.
  - Accessibility: `aria-current` on the `to` column from the emphasis beat; the callout's
    text is readable to assistive tech once (today it is `aria-hidden`; give the figure the
    comparison in the accessible name of the `to` column or a visually hidden sentence,
    whichever keeps one announcement).
  - Example slide `25-column-growth-compare.mdx` with a zero first period and
    `compare={{ from: "2021", to: "2025", change: "absolute" }}`, a title and takeaway and one
    `[click]` cue; `e2e/column-growth-compare.spec.ts` covering arrival, one press, Back and a
    URL jump, `--repeat-each=5`.
- Entry points: validation, `columnGrowthLayout`, the entrance, the emphasis step, the callout
  render, `aria-current`, the takeaway, `DataTemplate` remount (unchanged).
- Invalid inputs, each with a test: `change` not one of three; `from` or `to` absent or
  duplicated; `from` after or equal to `to`; relative from zero; `points` without `suffix="%"`;
  every column zero; `build` invalid.
- Click cases, each with a test: `build="together"` and `"focus"` with `at` 0 and 2;
  `aria-current` on the `to` column from the emphasis click (`at` in together, `at + 1`
  otherwise); a build-beat drift test like lane a's. The e2e spec also covers a reload on
  click 1 and Next during the entrance.
- Mutations: `points` computed as relative; relative from zero returning `Infinity` instead of
  throwing; the callout still naming the first and last periods when `compare` is set;
  `"together"` leaving the callout hidden at the entrance click.
- Decisions already made: plan assumptions; change kinds and their texts above.
- Out of scope: column timing and frame changes (phase 2), other templates, docs.
- Done when: `rr rd-test packages/kit/src/data-templates` passes, the new e2e spec x5 and
  `rr rd-e2e -- e2e/data-templates-c.spec.ts` pass, typecheck, lint, check-lane. Screenshot
  arrival and click 1 of the example and look at both.

#### Lane c brief: bar-board highlight and build modes

- Goal: "Keep the ranking, highlight Eastgate N4" works by name, and a ranking can land with
  its emphasis on arrival.
- Interface: `build`, `highlight` on `TemplateProps<"bar-board">`; `buildBeats`;
  `resolveLabel` and `requireBuild` from `../data-templates/` (bar-board already imports from
  there). The motion template dispatcher needs no change (its key covers new props).
- Behavior:
  - No `highlight`: today's leaders rule (every row tied for the lead).
  - `highlight`: exactly the named row takes the accent on the emphasis beat, even when it is
    tied with others or is the last row; rows keep their order and values; the axis stays at
    zero.
  - `build`: `"steps"` and `"focus"` are today's two beats; `"together"` grows the bars and
    lands the emphasis on the entrance beat (1 beat).
  - Dimming of the other rows stays as it is (phase 2 lane 2/b changes it), so
    `e2e/motion-templates-f.spec.ts` stays green untouched.
  - `aria-current` follows the highlighted row.
  - Update the guide demo `32-bar-board.mdx` only if it helps show `highlight` on a runner-up;
    keep its click count.
- Entry points: validation, the emphasis step, `aria-current`, the entrance (for together).
- Invalid inputs, each with a test: `highlight` not a string, absent (lists labels),
  duplicated label; `build` invalid. BarBoard validates these itself (the motion template
  dispatcher does not), and a slide with `clicks:` reaches it without the compiler's check.
- Click cases, each with a test: `build="together"` with `at` 0 and 2 (emphasis and
  `aria-current` on click `at`); `highlight` on a row tied for the lead accents only that row;
  a build-beat drift test like lane a's.
- Mutations: highlight resolved to the first of two duplicate labels without throwing; the
  leaders rule still applied alongside `highlight`; `"together"` keeping a second beat.
- Out of scope: dimming and text legibility (2/b), docs.
- Done when: `rr rd-test packages/kit/src/motion-templates` passes, `rr rd-e2e -- e2e/motion-templates-f.spec.ts`
  passes, typecheck, lint, check-lane.

### Phase 2: ready to present, legible at every click, one action per advance

Demo: `bun run decks dev examples/guide-demos` with the guide stylesheet's workaround removed,
and a fresh `decks new` deck holding the same slides: they match. Then step through bar-board,
donut-build, process-flow, a line reveal and a stat count.
Depends on: phase 1
Scaffold: 2700d306201171230ecc0f92cd67d455011b91cb
Tag: motion-and-visualization-phase-2
Phase branch: deliver/motion-viz-p2 (no new contracts; the scaffold is phase 1's tag).

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/kit/src/styles/motion-template-frame.css, packages/kit/src/motion-templates/spotlight.module.css, packages/kit/src/styles/data-template-frame.css, packages/kit/src/styles/index.css, packages/kit/src/motion-templates/motion-template.tsx, packages/kit/src/motion-templates/title-reveal.tsx, packages/kit/src/motion-templates/title-reveal.module.css, packages/kit/src/motion-templates/lower-third.module.css, packages/kit/src/motion-templates/photo-reveal.module.css, examples/guide-demos/styles/index.css, e2e/motion-template-placement.spec.ts | | | astra | merged | deliver/motion-viz-2a | |
| b | M | packages/kit/src/motion-templates/bar-board.tsx, packages/kit/src/motion-templates/bar-board.module.css, packages/kit/src/motion-templates/bar-board.test.tsx, packages/kit/src/motion-templates/bar-board-highlight.test.tsx, packages/kit/src/motion-templates/bar-board-regressions.test.tsx, packages/kit/src/motion-templates/donut-build.tsx, packages/kit/src/motion-templates/donut-build.module.css, packages/kit/src/motion-templates/donut-build.test.tsx, packages/kit/src/motion-templates/process-flow.tsx, packages/kit/src/motion-templates/process-flow.module.css, packages/kit/src/motion-templates/process-flow.test.tsx, packages/kit/src/motion-templates/legibility.test.tsx, e2e/motion-templates-f.spec.ts, e2e/motion-template-legibility.spec.ts | | | astra | merged | deliver/motion-viz-2b | |
| c | M | packages/kit/src/data-templates/plot-lines.tsx, e2e/column-growth-compare.spec.ts, packages/kit/src/data-templates/line-trend.test.tsx, packages/kit/src/data-templates/heat-grid.test.tsx, packages/kit/src/data-templates/line-trend.tsx, packages/kit/src/data-templates/chart-frame.tsx, packages/kit/src/data-templates/chart-frame.module.css, packages/kit/src/data-templates/handoff.test.tsx, e2e/chart-handoff.spec.ts | | | astra | merged | deliver/motion-viz-2c | |
| d | S | packages/kit/src/motion-templates/stat-burst.tsx, packages/kit/src/motion-templates/stat-burst.module.css, packages/kit/src/motion-templates/stat-burst.test.tsx, e2e/stat-count.spec.ts | | | astra | merged | deliver/motion-viz-2d | |

Constraints already known for 2/a: the
frame must not apply inside a runtime layout (`.rd-layout` / `[data-deck-layout]`) or a story
frame (`.od-slide`), and `data-template-frame.css` gets the same layout exclusion; the guide
stylesheet keeps the rules its non-template slides (live terminal, code, step demos) rely on,
and loses only what the kit frame now provides.

Rules for every phase 2 lane: this is design work, reviewed as design from screenshots before
its code is read (AGENTS.md "UI work is reviewed as design"). Take every colour, weight and
opacity from a theme token (`theme()`, `ink()`, the `--od-*` custom properties, `data["step-back"]`,
`data["text-step-back"]`); no hex colours or raw durations (motion tokens from
`@react-decks/motion`); text that steps back stays at or above 0.6 opacity; value-bearing marks
never overshoot (`ease.snap`, never `ease.punch`/`settle` on a bar, arc or count). Check light
and dark: the repo's light theme is `site/demo/light-theme.json`. Shoot every click of what you
change at 1920x1080 with `bun run decks shot <deck> <slide> <click>` (see `docs/guide/cli.md`),
look at each image, fix what a designer would not sign off, and list the screenshot paths in the
report. Keep existing click counts. Each lane's tests follow AGENTS.md Testing and
`.claude/rules/testing.md` (dom tests assert outcomes; layout and paint claims go in
Playwright; motion is asserted by recording or by a controlled clock, never by timing).

#### Lane 2/a brief: placement without guide-only CSS

- Goal: a standalone motion template looks the same in a fresh `decks new` deck as in the
  guide, with no styling in the demo deck; overlays stay anchored to their host and full-bleed
  templates reach the edge; an author's own layout is left alone.
- Interface: `MotionTemplate` (motion-template.tsx) wraps every template in one element with
  the class `od-motion-template` and `data-placement="standalone" | "overlay" | "bleed"`
  (overlay: lower-third; bleed: photo-reveal; everything else standalone), styled
  `display: contents` so the template's own layout is unchanged. A new
  `styles/motion-template-frame.css`, imported from `styles/index.css` next to
  `data-template-frame.css`, frames a slide that holds a standalone template the way
  `data-template-frame.css` frames a chart (flex column, 48px gap, 88px 112px padding,
  `calc(48px * var(--deck-text-scale, 1))`, line height 1.2, `:where()` so a deck's own
  `[data-deck-slide]` rule wins), and sizes a slide's `h2` the way the guide stylesheet does
  today. Neither frame applies inside a runtime layout (`.rd-layout`, `[data-deck-layout]`) or
  a story frame (`.od-slide`); add the same exclusion to `data-template-frame.css`. A bleed
  template's slide gets no padding; an overlay changes nothing about its host's frame.
- Behavior: title-reveal gets a generous left margin and balanced lines (`text-wrap: balance`);
  stat-burst, donut-build and bar-board centre or fill correctly inside the frame with no change
  to their own files beyond title-reveal (2/b and 2/d own the others; report anything they
  need). In `examples/guide-demos/styles/index.css` remove only the part of the workaround the
  kit now covers; its non-template slides (live terminal, code block, the step and transition
  demos) must look exactly as before: shoot five of them before and after and compare.
- Entry points: the dispatcher (every template), both frame stylesheets, the guide stylesheet.
- Invalid inputs: none new.
- Tests: `e2e/motion-template-placement.spec.ts` against `examples/guide-demos` (or a fixture
  under `e2e/fixtures/` if a fresh-deck comparison needs one): a standalone template's slide has
  the frame's padding and type size; a template inside `<Center>` keeps the layout's own frame;
  lower-third sits at the bottom left of its slide; photo-reveal's image covers the full slide
  box. Measure boxes with `boundingBox()`; no pixel baselines unless the claim is paint.
  `--repeat-each=5`. Existing `e2e/motion-templates-*.spec.ts` must stay green.
- Mutations: the frame applied inside `.rd-layout`; the wrapper not `display: contents` (breaks
  bar-board's flex fill); photo-reveal's slide still padded.
- Out of scope: legibility (2/b), timing (2/c, 2/d), docs (phase 4).

#### Lane 2/b brief: legibility at every click (bar-board, donut-build, process-flow)

- Goal: a viewer arriving at any click can connect the emphasised mark to its name and value
  without having seen the click before, and can still read every other row.
- Behavior:
  - bar-board: on the emphasis beat quiet the other rows' bars and their text separately: bars
    to `data["step-back"]`, label and value text to `data["text-step-back"]` (never below 0.6),
    instead of today's whole-row `opacity: 0.4`. `highlight` and `build` from phase 1 keep
    working. Update `e2e/motion-templates-f.spec.ts`'s bar-board pose assertions to the new
    values and nothing else in that spec.
  - donut-build: a larger ring; values in an aligned column in the legend; the active arc
    identified by a direct label or leader and its legend row emphasised (weight and a marker
    glyph, not colour alone), so in the guide example (Maintenance and Security both $1M) the
    active slice is identifiable in a monochrome print. Earlier arcs and rows stay readable.
  - process-flow: emphasis moves to the active step on each click (accent border and weight on
    the newest step), earlier steps step back but keep their labels at or above 0.6.
- Tests: `legibility.test.tsx` (dom): the emphasised row, legend row and step expose
  `aria-current` at each click and the previous one loses it; Back restores it; no stepped-back
  text gets an opacity below the token. Paint claims (ring size, label beside the arc) go in a
  Playwright spec or in the existing motion-templates specs you own.
- Mutations: whole-row dimming kept on bar-board; legend row emphasised by colour only; the
  previous process step keeps `aria-current`.
- Out of scope: placement (2/a), stat-burst (2/d), other templates.

#### Lane 2/c brief: one action per advance on charts

- Goal: entering a chart, drawing a line and shifting attention each read as one action.
- Behavior:
  - Entering evidence: the chart panel no longer plays a full clip wipe after the slide's own
    transition has just played. The heading and frame establish the slide during the handoff:
    the panel fades and rises a short distance (`rise.lean`) while the heading is already set,
    then marks begin. Keep `addFrameEntrance`'s signature and return value so every data
    template picks this up without edits.
  - Drawing a line: a series' end label arrives as the line tip lands (at the point the snap
    ease has visibly finished, about 30% of the wipe), not at the end of the wipe's duration.
    Earlier labels still make room only when the new label arrives.
  - Shifting attention: the baseline and surrounding labels stay still; the takeaway swap from
    phase 1 is unchanged.
- Tests: `handoff.test.tsx` (dom, controlled `tick`): at the moment the line's wipe reaches the
  landing point the end label is visible and before it is not; the panel's entrance never sets
  a `clip-path`. `e2e/chart-handoff.spec.ts`: from the slide before `line-trend` in
  `examples/data-templates`, record the panel's and label's opacity per frame from the key press
  to settle (motion-recorder fixture) and assert the shape (no frame where the panel is hidden
  after the transition ends; the label is visible before settle). `--repeat-each=5` and once at
  6x CPU throttling.
- Mutations: the label still timed to the wipe's end; the panel still clip-wiped.
- Out of scope: column and bar timing beyond what `addFrameEntrance` changes, stat-burst (2/d).

#### Lane 2/d brief: a count the viewer can read while it changes

- Goal: in stat-burst the caption identifies the number while it counts.
- Behavior: the caption appears with the count's start, not at `slow - quick`; the unit (prefix
  and suffix) stays still while the digits change; the value's box reserves the width of the
  widest value so nothing shifts; the stat and caption centre as a group in the frame; the count
  never overshoots.
- Tests: `stat-burst.test.tsx` (dom, controlled `tick`): at the first tick after the entrance
  starts the caption is visible; mid-count the rendered unit text equals the final unit; the
  reserved width element carries the final value. A Playwright check that the value's box width
  does not change across a recorded count.
- Mutations: caption still delayed; the suffix rendered inside the counting text so it moves.
- Out of scope: other templates.

### Phase 3: a short route to a verified edit

Demo: `bun run decks check` on a deck whose `clicks:` stops before a comparison names the slide
and the fix; `bun run decks film` on a boundary whose passes disagree writes stills and says
what is unverified; `bun run decks inspect --every-click` reports a problem on an intermediate
click.
Depends on: phase 1
Scaffold: 2700d306201171230ecc0f92cd67d455011b91cb
Tag: motion-and-visualization-phase-3
Phase branch: deliver/motion-viz-p3 (no new contracts; the scaffold is phase 1's tag).

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/cli/commands/check.ts, packages/node/src/cli/commands/check-reach.ts, packages/node/src/cli/commands/check-reach.test.ts, packages/node/src/mdx/clicks.ts, packages/node/src/mdx/clicks-reach.test.ts | | | opus | merged | deliver/motion-viz-3a | |
| b | S | packages/node/src/dev/film-capture.ts, packages/node/src/cli/commands/film.ts, packages/node/src/cli/commands/film-fallback.test.ts | | | opus | merged | deliver/motion-viz-3b | |
| c | S | packages/node/src/cli/commands/inspect.ts, packages/node/src/cli/commands/inspect-every-click.test.ts | | | opus | merged | deliver/motion-viz-3c | |

Known for 3/a: `decks check` is static and never runs a
slide's data imports, so a `steps` build whose list prop is imported cannot be counted. Check
reports those as unverified (a note naming the slide, the template and the remedy: set
`build="focus"` or `"together"` for a fixed count, or run `decks inspect --every-click`), never
as a pass and never as an error. A declared `clicks:` below a countable last beat is an error.
3/a owns `clicks.ts` to expose a counter that reports uncountable templates instead of throwing.

#### Lane 3/a brief: a declared click count that misses the last reveal

- Goal: `decks check` says when a slide's declared `clicks:` stops before a template's last
  beat, in the speaker's terms, with the fix.
- Interface: `clicks.ts` exports `reachClicks(source, file, motionNames, remarkPlugins)`
  returning `{ clicks: number; uncounted: readonly { template: string; prop: string; line: number }[] }`:
  the same walk as `countClicks`, but a template list prop that is not an array literal adds the
  template to `uncounted` (and counts the beats it can: a `focus` or `together` build is always
  countable) instead of throwing. `countClicks` keeps its behavior. `check-reach.ts` turns a
  slide's declared count and `reachClicks` result into findings; `check.ts` calls it for slides
  whose frontmatter sets `clicks:`.
- Behavior: declared below the counted last beat: a problem (fails check), for example
  `notes: slides/04-ferry.mdx declares clicks: 1, but its line-trend shows its last beat on
  click 2. Raise clicks to 2 and add a [click] note cue, or set build="together" to show it on
  arrival.` Declared above: no finding (an author may hold clicks for their own steps).
  Uncounted templates: a note line on stdout that does not fail, naming the slide, template and
  remedy (`set build="focus" or "together" for a fixed count, or run decks inspect --every-click`).
  The existing note-cue check is unchanged.
- Tests: `clicks-reach.test.ts` (unit) and `check-reach.test.ts` (real deck dirs under `.tmp/`,
  running `check` as the existing check tests do): each case above, a `build="together"` with
  an imported series counted as 1, and a slide without `clicks:` untouched.
- Mutations: uncounted templates reported as problems; declared-above reported; `focus` with an
  imported list reported as uncounted.

#### Lane 3/b brief: film that degrades to stills

- Goal: when film's two passes disagree on duration, the agent still gets the settled stills and
  a plain statement of what is unverified.
- Behavior: on the duration mismatch in `film-capture.ts`, film writes the before and after
  stills it can render (instant motion) to the output directory, prints
  `unverified: <position> motion (passes measured A ms and B ms); stills written: <paths>`, and
  exits non-zero with that message (a capture limit, never a pass). Every other film error is
  unchanged. Keep the `DeckError` message text for the mismatch inside the new output so
  existing callers matching it still match.
- Tests: `film-fallback.test.ts`: force the mismatch with a fixture slide whose motion length
  depends on a pass (look at how `film.test.ts` builds fixtures and what makes passes differ;
  if a deterministic trigger needs a production hook, stop and report instead of adding one)
  and assert the stills exist and the message names both durations.
- Mutations: stills not written; exit code zero.

#### Lane 3/c brief: inspect every click

- Goal: `decks inspect --every-click` checks layout at arrival and every click, not just the
  last.
- Behavior: the flag runs `layoutFindings` for clicks 0..`meta.clicks` of every slide, reusing
  the page per slide by navigating the hash; findings are prefixed `slide N click C`. Without
  the flag output is unchanged. Unknown flags keep failing as today.
- Tests: `inspect-every-click.test.ts` with a fixture deck whose overflow appears only at click 1
  of 2: found with the flag, not without.
- Mutations: the flag ignored; click 0 skipped.

### Phase 4: documentation and the Desktop review tool

Demo: a search of the guide for "ranking" finds `bar-board`; the intent lookup answers "show
before and after"; the visualization and deck-motion skills name `build`, `compare`,
`highlight` and `takeaway` with a copyable example each; in Claude Desktop, the review tool
returns arrival, each settled click and the check findings for one slide.
Depends on: phase 2, phase 3
Scaffold: 3f6ea06 (landing branch after phases 2 and 3 merged; no new contracts)
Tag: motion-and-visualization-phase-4

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | docs/guide/, plugins/decks/skills/, CHANGELOG.md | | | opus | merged | deliver/motion-viz-4a | |
| b | S | packages/node/src/mcp/server.ts, packages/node/src/mcp/capture.ts, packages/node/src/mcp/server-review.test.ts, packages/decks/mcpb/manifest.json, scripts/mcpb-e2e.mjs | | | opus | merged | deliver/motion-viz-4b | |

4/b shells out to the CLI through `runDecks` like
the other capture tools, so it builds on 3/b and 3/c. 4/b changes a public MCP tool schema:
`review: lane`.

#### Lane 4/a brief: the guide, the skills and the changelog

- Goal: an agent or author finds the right template by intent, and every new prop and tool from
  phases 1 to 3 is documented with a copyable example, in the user guide (shipped in the
  package) and in the plugin skills agents load.
- Read first: the plan's Spec and Contracts; the merged code for the props (data-template-props.ts,
  motion-template-props.ts) and the CLI/MCP changes; `docs/guide/data-templates.md`,
  `docs/guide/motion-templates.md`, `docs/guide/cli.md`, `docs/guide/claude-desktop.md`,
  `docs/guide/agents.md`; `plugins/decks/skills/visualization/SKILL.md` and its
  `references/data-templates.md`, `plugins/decks/skills/deck-motion/SKILL.md` and its
  `references/motion-templates.md`, `plugins/decks/skills/building-a-deck/SKILL.md`.
- Behavior:
  - `data-templates.md`: `build`, `compare` and `takeaway` on line-trend and column-growth,
    each with an example that imports its figures from the deck's data (the pattern the
    deck-data skill teaches), the click count each build takes, the comparison rules (same
    series or same x, ties, small gaps, skipped axis labels, change kinds and the zero-baseline
    rule) and the exact error an agent sees for an absent or duplicated name.
  - `motion-templates.md`: `highlight` and `build` on bar-board; the placement frame (standalone,
    overlay, bleed, and that an author's layout wins); the legibility changes in one line each.
  - One lookup by intent across both families: extend "Which chart for which point" into a
    section both guides link to (both directions), so "ranking" finds `bar-board` and "before
    and after" lists stat-compare, slope, comparison-split and ChartSteps with what to confirm,
    as the product spec's table shows. Each entry names the required data, supported edits,
    limits, placement and what the audience sees on arrival and each press.
  - `cli.md`: the new `decks check` reach finding and its unverified note, `decks film`'s
    fallback to stills, `decks inspect --every-click`. `claude-desktop.md`: the review tool.
  - Skills: the visualization and deck-motion skills and their references gain the new props
    and when to reach for each (a speaker asking to change the comparison changes `compare`, not
    the component); building-a-deck's verify step names `decks check`, `inspect --every-click`
    and the review tool; the agent's hand-off line from the spec ("Both routes appear together.
    One click shows the June gap. I updated the note and kept the source and scale.") as the
    model for reporting a revision.
  - `CHANGELOG.md` under `## Unreleased`: one entry per user-visible change, in the file's style.
- Prose rules: `ce:writer` and `ai-slop-writing`; the repo's prose hooks deny error-level
  patterns; plain, specific, no em dashes. Examples must run: paste each MDX example into a
  scratch deck under `.tmp/` and run `bun run decks check <dir>` and `bun run decks build <dir>`.
- Done when: `rr rd-test tests/ packages/node/src/mcp/guide.test.ts` passes (guide and package
  tests read these docs), `bun run lint`, every example built, check-lane clean.

#### Lane 4/b brief: the Desktop review tool

- Goal: a chat agent in Claude Desktop gets the same review outcome as a CLI agent for one
  slide: arrival, each settled click and the check findings, plus what could not be verified.
- Interface: a new MCP tool `review_slide` in `server.ts` with `{ deck, slide }`, returning one
  image per click (0..clicks) and a text block with that slide's `decks check` findings and
  `inspect --every-click` findings. It shells out through `runDecks` like the other capture
  tools (`capture.ts`), so it reuses `decks shot` and `decks inspect --every-click` from phase
  3; no capture logic is duplicated in `mcp/`.
- Behavior: a slide number out of range is the same error `screenshot_slide` gives; a capture
  that fails for one click returns the clicks that worked and names the failed one as
  unverified (never a silent pass); cancellation works like the other tools.
- Tests: `server-review.test.ts` in the style of `server-capture.test.ts`: a fixture deck with a
  two-click slide returns three images and the check text; an out-of-range slide errors; one
  failing click is reported as unverified with the others returned.
- Review: `lane` (a public MCP tool schema).

## Log

- Plan critique (Gemini 4 Neon, devils-advocate definition), 2026-12-19. Applied: (1) build
  checked before template family let `<DataTemplate template="bar-board" build>` compile; the
  scaffold now runs the family check first, and the error model names render-time validation
  for slides with `clicks:`. (2) MCP capture shells out to the CLI, so the MCP review tool moved
  to phase 4 after film and inspect. (3) static check cannot count imported lists; 3/a reports
  them as unverified and owns `clicks.ts`. (4, second half) `note` and explicit `focus={0}`
  under `compare` defined. (5) `No change` versus the existing `0%` tests, precision for
  relative and points, all-zero columns: lane b brief updated and owns the two tests.
  (6) frame must exclude runtime layouts; guide stylesheet keeps rules for its non-template
  slides. (7) at > 0, aria-current per build, reload, interruption, print and build-beat drift
  added to the briefs. (8) phase 2 stat-burst and phase 3 film/inspect split into their own
  lanes; bar-board added to the phase 1 demo; 4/b marked `review: lane`.
- Rejected (4, first half): the takeaway does not show on click 0. It renders with inline
  `opacity: 0` and the timeline owns opacity only from the swap; `chart-frame-takeaway.test.tsx`
  asserts `"0"` at arrival and after Back.
- Rejected (8, review marks on phase 1): the public prop shapes are fixed in the scaffold,
  which no lane edits, and phase 1's review blocks its tag, so a per-lane review adds a round
  without covering a contract the lanes can change.
- Lane 1/c merged. Accepted choices: with `build="together"` the emphasis starts once the bars
  land; a non-string `highlight` gets `resolveLabel`'s "must be one of" message.
- Lane 1/b merged. Accepted: without `compare` the first column still steps back (pinned by
  existing tests; a named `from` stays forward); `points` drops the `%` suffix; relative from a
  zero first column keeps the old `columns[0].value` message. Fixed after merge: the layout's
  `change` field, kept only because read-only tests pinned it, is removed with those
  assertions; `column-compare.test.ts` covers the arithmetic.
- Lane 1/a merged after one send-back (file split, permanent 6x-throttle test removed, last-x
  point labels print values only). Accepted: gap labels in a column toward the plot's middle,
  labels on a panel background, smallest step printed `<0.0001k`, `focus` with `compare` is an
  error, in `together` the emphasis follows the wipe on the same beat.
- Phase 1 review (opus): 6 findings, all hold. Fixed inline: (1, block) a focus/together build
  with an imported list failed to compile because the list rule ran first; the fixed count now
  wins after the family check. (3) a misspelt template with `build` read as "only ... take a
  build"; the build is now checked after the family. (4) duplicate-label messages say
  `2 series`/`2 rows`, per the error model. Sent to a fixer: (2, block) same-series point labels
  overlap on a dense axis; (6, upgraded to block: tests that cannot fail) interruption e2e tests
  did not pin the second key mid-motion. (5) follow-up below.
- Phase 1 gate (first run): 4546 passed, 1 failed: `packages/node/src/dev/film-capture.test.ts`
  "counts motion started by an animation's finished promise", a `browser.close()` hook timing out
  at 10 s under suite load. The file passes alone three times and the run does not touch it.
- Phase 1 fixer merged: dense-axis point labels stack apart with a leader (leader drawing wired
  inline in `line-compare.tsx`); interruption e2e tests now pause `motionClock` mid-motion.
- Phase 1 tagged `motion-and-visualization-phase-1` after the gate passed (unit 4551, e2e 665,
  tarball, mcpb; the earlier film-capture timeout did not recur). QA checkout:
  `.claude/worktrees/qa-motion-viz-p1`.
- Phase 2 spec concerns from lanes, accepted: 2/b owns the three bar-board test files to replace
  whole-row opacity reads with bar and text opacity (compositing makes a row read below 1 while
  its text is at 0.6); 2/c owns `line-trend.test.tsx` and `heat-grid.test.tsx` to change the two
  assertions that pin the old label timing and the clip-path entrance.

## Follow-ups

- `decks inspect examples/data-templates` reports stacked-bars values clipped by 4px at its last click (slide 13). Present before this run (phase 1 tag, no stacked-bars changes since main); found while exercising inspect.

- `review_slide` builds the deck once per click through `decks shot`; a multi-click `shot` (one build, one browser) would cut it to one build. Measure the result size of a many-click slide in Claude Desktop and cap clicks per call if it is over the limit (4/b review finding 11).

- `addFrameEntrance` picks its start opacity from whether the timeline has a `beat0` label (a `useTimeline` naming detail). Have `useTemplateMotion` or the caller pass arrival vs click instead (15 callers; review finding 5).
- `check` reach: an uncounted template still has a lower bound (`at`), so `clicks: 1` with `at={3}` is a certain shortfall that only gets a note (review finding 6; the spec says uncounted is a note).

- `check` reach: the suggested `build="together"` fix can be wrong when the template already has it or its `at` is past the declared count; a slide with both an uncounted template and an unreadable construct gets no note (3/a note).

- `film`: if rendering a fallback still fails, that error replaces the unverified message (3/b note).
- `inspect --every-click` prints a static finding once per click, so a slide with many clicks repeats it (3/c note).

- A motion template inside a runtime layout (`Center`) keeps the layout's type scale, so a title-reveal there renders at body size (2/a screenshot). Pre-existing; decide whether layouts should give templates display type.
- The Inlet Press SVG in guide-demos has low contrast on light backgrounds (2/a note).
- `packages/kit/src/story/entrance.ts`: Next during an entrance completes it at once
  (`tl.progress(1)`), so the pose jumps from about 0.97 to 1 before the emphasis plays. The
  spec asks that a second advance "go directly toward the requested state"; continuing the
  entrance instead of snapping is a runtime change outside this run's lanes.
- A stacked same-series point label near the top of the plot can rise above it; nothing clamps
  stacked labels into the plot yet (`line-compare-layout.ts`).
- `line-compare-text.ts:88-108` and `column-compare.ts:125-155` each implement the precision rule
  (and copy `numberFormat`'s digit rule); one shared pure module would keep them in step.
- `packages/kit/src/data-templates/line-trend.tsx` is 297 lines (288 before the run); moving
  prop validation into its own module would bring it under 250.
- The note anchor under `compare` has no test of its position (jsdom shows it only as an
  inline style); the e2e spec is the place for it.
- 2026-12-19: 2/b, 2/c, 2/d merged into p2. At merge: stat-burst `prefix` moved into the stat-burst props type (the lane had widened the component's prop type inline); `addFrameEntrance`'s arrival opacity floor uses `max(0.6, text-step-back)` instead of a module-load theme read. 3/b and 3/c dispatched.
- 2026-12-19: 2/a merged into p2. Phase 2 lanes all merged; p2 gate next.
- 2026-12-19: 3/b and 3/c merged into p3 (checkout ../motion-viz-p3).
- 2026-12-19: 3/a merged into p3. At merge: the shortfall problem prefix is `clicks:` instead of the brief's `notes:` (it read as a speaker-notes problem). `reachClicks` also returns `reachedBy` so the message can name the template. Slides the counter cannot read get no reach finding (four example decks set `clicks:` for that reason). Phase 3 lanes all merged; p3 gate waits for the p2 gate to free the runners.
- 2026-12-19: p3 gate: 4566 passed, 1 failed: cli.test.ts "reports an invalid config edit and recovers after the next valid save" (config watcher, untouched by phase 3; ran beside the p2 gate). The file passed alone three times. e2e and tarball did not run; the landing-branch gate after merging p2 and p3 covers them.
- 2026-12-19: p2 gate green (4561 unit, 674 e2e, tarball 24, mcpb 13).
- 2026-12-19: p2 and p3 merged into the landing branch (3f6ea06); landing gate running. Phase 4 lanes dispatched from 3f6ea06 ahead of the phase tags (they touch docs and mcp only). 4/b also owns the mcpb manifest and the e2e tool-count line. Review of phases 2 and 3 dispatched (background).
- 2026-12-19: review of phases 2 and 3: 10 findings. Accepted: 1 (reach message's cue advice makes check fail again), 2 (charts inside runtime layouts lose display type: a regression this plan's 2/a brief caused; fix by giving the template wrapper the frame's type size inside a layout, no padding), 3 and 4 (chart-handoff and stat-count specs pass on the old code), 7 (reach problem names a line), 8 (inspect's hashchange wait can hang), 10 (process-flow and donut emphasis cuts instead of moving with the click). Rejected: 9 (the brief asked to keep the mismatch DeckError text in the output for existing matchers). Deferred to follow-ups: 5, 6.
- 2026-12-19: staging branch deliver/motion-viz-stage (checkout ../motion-viz-p3) holds landing + node and kit review fixes + 4/a + 4/b. Lane review of 4/b: 11 findings. Accepted 1-10: report logic moves out of server.ts (review.ts, review-report.ts, check.ts); `decks inspect --slide N` added so one slide's review is not hostage to another slide's capture failure and costs one slide; progress notifications per step; anchored check filter and "did not finish" as unverified; lint warnings out; `isError` false on a completed review with a verdict line; out-of-range thrown in-process; unit tests on recorded output; instructions and description name the tool and its cost. Deferred 11 (payload size in Desktop) to follow-ups.
- 2026-12-19: landing gate green at 3f6ea06 (4577 unit, 674 e2e, tarball 24, mcpb 13). Tagged phase 2 (8715b9d) and phase 3 (3f6ea06).
- 2026-12-19: final review (phase 4 and post-review fixes): 9 findings, all accepted and fixed on the landing branch. review_slide's verdict counts a check note on the slide as `click count unverified`; the uncounted note's remedy is `decks shot` at the declared click (inspect never visits beats past the declared count); guide corrections on layout type size, build validation with `clicks:`, check's reach with imported data, deck CSS needing `!important` against the kit frame, `build="focus"` in the intent table, the per-click line cap, and `--slide` in the skill and changelog. Site tests (517) pass against the changed docs.
- 2026-12-19: final gate green at 872b454 (4599 unit, 675 e2e, tarball 24, mcpb 13). Phase 4 tagged. Merged to main.
