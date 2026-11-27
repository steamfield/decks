# Plan: data templates

Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.claude/plugins/cache/claude-essentials/ce/6.0.6/shared/scripts/plan_graph.py
Started: 2026-11-26. Timebox: none. Landing branch: deliver/data-templates.
Gate: `rr rd-check` (about 600s). Filtered tests: `rr rd-test <path>`. Typecheck: `bun run typecheck`.
Runner: `rr` (every Vitest, Playwright and gate run; a Codex hook blocks the direct forms).
Worktree setup: `bun install` (foreman `--setup`; frozen by the lockfile, which lanes never edit).
Manifests: decks.json

Lanes are Codex runs through foreman (`gpt-6.2-sol`, high effort), one worktree each under
`.claude/worktrees/<run>`, cut from the landing branch at the phase's scaffold. Codex does not
commit: the orchestrator reviews the diff, commits it on the lane branch, runs `check-lane`,
has it reviewed, and merges. Lanes write their own tests from the behaviour list in their
contract (this repo's contract convention), so a lane's Owns includes its test files; the
scaffold carries the shared modules with their tests and the beats test that pins the click table.

## Spec

`<DataTemplate template="...">` gives a deck author fourteen click-staged charts, each a sibling
of the motion templates: literal props in, a chart that builds on clicks and ends on a focus
beat. The product spec, the template table, the design and the motion rules are
`docs/rfcs/0012-data-templates.md`; it is the contract for every lane.

In scope:
- Fourteen templates: line-trend, column-growth, waterfall (phase 1); stacked-bars, data-table,
  slope, funnel (phase 2); quadrant, scatter, gantt, heat-grid (phase 3); progress-goal,
  market-size, mekko (phase 4).
- The MDX click counter knows `<DataTemplate>` from `@steamfield/decks/kit`.
- One demo slide per template in a new deck, `examples/data-templates`, a guide page with a live demo per
  template, the agent catalog in the plugin's visualization skill, a landing-page section.
- In the OpenChart repository (`~/Projects/openchart`): a completion signal and a documented
  mark-attribute contract (9.2 already takes a duration and a named ease). In Decks: OpenChart 9.0.0 to the release
  carrying them, the kit's timer replaced by the signal, and a map recipe in the guide.

Out of scope: chart choreography inside OpenChart (step reveal, a seekable entrance), combo charts, small multiples, legends, tooltips,
light-theme work, moving the existing data-ish motion templates.

Assumptions:
- Values on a value axis are at least 0; a template that needs a signed axis is not in this set
  (waterfall's running total may not go below 0).
- Demo figures are illustrative and say so in their source line, as `bar-board`'s demo does.
- The guide page is `docs/guide/data-templates.md`; the landing section sits after the motion
  section and links to it.

Error model: a template validates its props at the top of the component and throws
`Error("<template> <prop> must <rule>, got <value>")` through the shared checks in
`validate.ts`; the slide's error boundary shows it. The click counter throws `DeckError` with the
file and position for an unknown template name, a non-literal `template`, or a counted list that
is not an array literal; those surface in `decks build`, `decks check` and the dev overlay.
Nothing is caught and defaulted.

## Contracts (scaffold commit)

    packages/core/src/data-template-beats.ts         names and the beat rule per template; the one table node and kit read
    packages/kit/src/data-templates/
      data-template-props.ts    the props union and shared row shapes; types only
      data-template.tsx         picks the component for a template name; wiring only
      validate.ts               prop checks that throw the shared error messages; pure
      value-axis.ts             a zero-based axis: ceiling and nice ticks for a largest value; pure
      axis-labels.ts            which category labels to print when not all fit; pure
      chart-frame.tsx (+css)    the panel, title and source line, and their entrance
      value-plot.tsx (+css)     a plot box with a left value axis, a category row under it, headroom and slots above and beside
      plot-lines.tsx (+css)     lines stretched over a plot and the wipe that draws them; the one place that knows the edge-clipping rule
      beats.test.tsx            renders each template and checks its last beat against the table
      <name>.tsx (+css)         one template: validation, markup, timeline
      <name>-layout.ts          that template's geometry from its data; pure
    packages/node/src/mdx/clicks.ts                  counts DataTemplate clicks from the core table
    examples/data-templates/slides/NN-<name>.mdx     one demo slide per template (two-digit prefixes; `decks check` accepts no others)

Shared modules are written in full in the scaffold with their tests; template files are stubs
that throw "not implemented". `packages/kit/src/index.ts`, `packages/core/src/index.ts`,
`packages/decks/build.mjs` and every `package.json` are the orchestrator's.

## Phases

### Phase 1: three charts build on clicks (MVP)

Demo: `bun run decks dev data-templates`, slides "Line trend", "Column growth" and "Waterfall"; step each forward and back.
Scaffold: 8938e9fbb6b6df1034f39bc7c18b9a4d2bc86e2e
Tag: data-templates-phase-1
Test cases: per lane, the behaviour list in its brief; shared modules: value-axis ticks for 42, 7, 50, 1234, 0.9, 0.11 and a throw for 0; validate messages for each check; axis-labels for 2, 8, 9 and 24 labels; chart-frame shows the source and names the figure; the beats test for the three names.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/kit/src/data-templates/line-trend.tsx, packages/kit/src/data-templates/line-trend.module.css, packages/kit/src/data-templates/line-trend-layout.ts, packages/kit/src/data-templates/line-trend.test.tsx, packages/kit/src/data-templates/line-trend-layout.test.ts, examples/data-templates/slides/10-line-trend.mdx | RFC 0012, packages/kit/src/motion-templates/bar-board.tsx, packages/kit/src/motion-templates/bar-board.test.tsx | packages/kit/src/data-templates/beats.test.tsx | sol | merged | foreman/dt-line-trend | line-trend tests and its beats row pass |
| b | M | packages/kit/src/data-templates/column-growth.tsx, packages/kit/src/data-templates/column-growth.module.css, packages/kit/src/data-templates/column-growth-layout.ts, packages/kit/src/data-templates/column-growth.test.tsx, packages/kit/src/data-templates/column-growth-layout.test.ts, examples/data-templates/slides/11-column-growth.mdx | RFC 0012, packages/kit/src/motion-templates/bar-board.tsx, packages/kit/src/motion-templates/bar-board.test.tsx | packages/kit/src/data-templates/beats.test.tsx | sol | merged | foreman/dt-column-growth | column-growth tests and its beats row pass |
| c | M | packages/kit/src/data-templates/waterfall.tsx, packages/kit/src/data-templates/waterfall.module.css, packages/kit/src/data-templates/waterfall-layout.ts, packages/kit/src/data-templates/waterfall.test.tsx, packages/kit/src/data-templates/waterfall-layout.test.ts, examples/data-templates/slides/12-waterfall.mdx | RFC 0012, packages/kit/src/motion-templates/bar-board.tsx, packages/kit/src/motion-templates/bar-board.test.tsx | packages/kit/src/data-templates/beats.test.tsx | sol | merged | foreman/dt-waterfall | waterfall tests and its beats row pass |
| d | S | packages/node/src/mdx/clicks.ts, packages/node/src/mdx/clicks-data-template.test.ts | packages/core/src/data-template-beats.ts, packages/node/src/mdx/clicks.ts | | sol | merged | foreman/dt-clicks | click counter tests pass |

#### Rules every template lane shares

- Read `docs/rfcs/0012-data-templates.md` (grammar, design, motion) and the scaffold's shared
  modules before the first edit. Use `ChartFrame`, `ValuePlot`, `valueAxis`, the `validate.ts`
  checks, `numberFormat`/`useNumberLocale` from `../motion-templates/format-number` and
  `useTemplateMotion` from `../motion-templates/use-template-motion`; do not write a second copy
  of any of them, and do not edit them. If one is missing something, ask.
- The dispatcher (`data-template.tsx`) already validates `at`, `accent`, `title`, `source`,
  `prefix` and `suffix`; a template validates only its own props, in prop order, through
  `validate.ts`, then calls the pure layout function in `<name>-layout.ts`, which returns percentages and has its own unit
  test file. The component holds markup and the timeline only.
- Every tween is `fromTo` with tokens from `@react-decks/motion`; value marks and counters use
  `ease.snap`. Marks start at the time `addFrameEntrance` returns.
- Text is HTML in em; lines go through `PlotLines` and `addLineWipe` (never a hand-made SVG
  layer or a dash offset). Marks and lines share the `ValuePlot` plot box with no padding
  between them, so a percent means the same place for both.
  Animated SVG opacity goes in an inline style (a kit guard checks it). No hex colours, no raw
  durations, no `vw`/`vh` (kit guards in `tests/`).
- Theme tokens, not literals (RFC 0012, Design, Theme): a template takes every colour, weight
  and step-back opacity from the theme's `data` group: `var(--od-data-<key>)` in CSS,
  `theme().data` in a timeline (`Number(theme().data["step-back"])`), `accent` defaulting to
  `theme().data.accent`, a fall `theme().data.fall`. `ink()` takes only `accent` or
  `theme().data.neutral` as its hue. No `ink("rose", 3)`, no `ink("slate", …)`, no `0.4`, no
  `--od-text-muted` in a template file. No coloured edge or stripe on any panel or card.
- Design rules every template follows (RFC 0012, Design): pass `title` from the props to
  `ChartFrame`; a stepped-back mark goes to 0.4 but its value and label no lower than 0.6, so
  opacity goes on the mark and the text separately; three type levels only (title 800, values
  700 to 800 with tabular figures, labels and ticks 500 muted); `ticks={false}` on `ValuePlot`
  when every mark prints its value; band-axis labels are validated with `bandLabelLimit(bands)`;
  a bar or column is about half its band and never wider than 5.5em. The demo slide uses
  `at={0}`, a `title` that states a finding, and data that makes it true. Before hand-off the
  lane screenshots every click with `bun run decks shot data-templates <slide> <click> --out <file>`
  (its slide is the last in the deck: 4 while the three phase 1 slides are the only others),
  looks at each image and fixes what a designer would not sign off: collisions, cramped or
  orphaned labels, unreadable dimmed text, slabs, dead space.
- Shared parts every template uses as the three landed templates do (read `column-growth.tsx`
  and `waterfall.tsx` first, they are the pattern): `ChartFrame` with `title`, a `label` (the
  figure's accessible name when there is no title, such as "Column chart, 5 periods") and
  `hidden` (true before the `at` click, from `useSlide().clicks`); `formatValue(value, format,
  { prefix, suffix, signed })` for every printed value; `addStepBack(tl, { marks, texts }, at,
  timing)` for the focus beat's step-back; `ValuePlot`'s `labelRow` ref when a label must be
  animated; `valueAxis(ticks)` when the template picks its own ticks.
- Accessible shape: the frame is the `figure`; each mark is `role="img"` with `aria-label`
  `"<label>: <formatted value>"` (where a brief says "list item", it means this), printed
  duplicates of that text are `aria-hidden`; the focus mark gets `aria-current="true"` once the
  focus beat is reached (`useSlide().clicks`) and loses it stepping back.
- Tests follow `bar-board.test.tsx`: hidden before `at` and built from it, reversed with
  `previous()`; mid-build values are between start and end and never overshoot; the focus beat
  marks the right item and steps the rest back, and reverses; print shows the end state; every
  validation message with `it.each`; limits accepted at their maximum. `setup()` takes
  `clicks` (default 3) for a slide with more beats. Under 300 lines per file.
- The demo slide follows `examples/guide-demos/slides/32-bar-board.mdx` (in this lane's own deck, `examples/data-templates`): `title:` frontmatter,
  the one import, one element with `at={0}`, plausible figures, and a source line ending
  "Illustrative figures".

#### Lane a brief

- Goal: `line-trend`, one to four series over an ordered category axis, drawn one series per
  click, then a focus beat.
- Interface: `LineTrend(props: DataProps<"line-trend">)` in `line-trend.tsx`;
  `lineTrendLayout(series: readonly Series[], ceiling: number)` in `line-trend-layout.ts`
  returning, per series, `path` (an SVG `d` in a 0 to 100 box, x from 0 to 100 across the points,
  y inverted so 0 is the top) and `points` (`{ left, top }` percentages).
- Behavior:
  - Limits: `x` 2 to 24 labels of up to 6 characters; `series` 1 to 4, labels up to 16
    characters, `values` the same length as `x`, each finite and at least 0, the largest above 0;
    `focus` an index into `series` (default 0); `note.x` any index into `x` (the note sits
    above its point, clear of the end label), `note.text` up to 40 characters.
  - Beat k (k from 1 to the series count) reveals series k-1 with a left-to-right clip wipe over
    `duration.slow`, then its end label (the series label, at the line's right end). Beat 1 also
    plays the frame entrance and shows the axis.
  - The focus beat (click `at` + series count): the focus series takes the accent and its end
    label gains its last value, formatted with prefix and suffix; the other series step back to
    0.4 opacity; with a `note`, a dot appears on the focus series at `note.x` and the note text
    rises beside it.
  - Category labels printed are those `shownLabels` returns.
  - End labels sit in `ValuePlot`'s `aside` at their line's last value; ones that would overlap
    are spread with `stackEndLabels` from `../geometry/scales` (work in percent of the plot,
    with a label height of 12).
  - The note sits above its dot, and below it when the dot is in the top quarter of the plot.
  - One series is valid: beat 1 draws it and beat 2 is the focus beat.
  - List items are labelled `"<label>: <first value> to <last value>"`.
- Decisions already made: straight segments between points, no smoothing; no legend; no second
  axis; negative values are refused.
- Out of scope: area fills, markers on every point, tooltips, a `stepped` or `curved` option.
- Done when: `rr rd-test packages/kit/src/data-templates/line-trend`, `rr rd-test
  packages/kit/src/data-templates/beats.test.tsx -- -t line-trend`, `rr rd-test -- tests/`,
  `bun run lint` and `bun run typecheck` pass.

#### Lane b brief

- Goal: `column-growth`, a few periods as columns that grow in order, then the last column and
  the change from first to last.
- Interface: `ColumnGrowth(props: DataProps<"column-growth">)`;
  `columnGrowthLayout(columns: readonly Datum[])` returning `ceiling`, `ticks`, `digits`,
  `heights` (percent of the plot) and `change` (percent change from the first value to the last,
  rounded to an integer).
- Behavior:
  - Limits: 2 to 8 columns, labels up to 6 characters (eight bands leave room for no more), values finite and at least 0, the first
    above 0 (the change is a ratio to it), the largest above 0.
  - Beat 1: frame entrance, then columns grow from the baseline left to right, overlapping inside
    one spread of at most `duration.base`, each value counting above its column.
  - Beat 2: the last column and its value take the accent, the others step back to 0.4, and a
    change line appears above the plot reading `"<signed change>% <first label> to <last
    label>"` with the sign from `numberFormat(change, locale, true)`, in `ValuePlot`'s `above`
    slot. A first value equal to the last reads "0%", unsigned.
  - List items are labelled `"<label>: <value>"`; the last is current after beat 2.
- Decisions already made: time runs left to right in the order given, never sorted; the change is
  always a percent.
- Out of scope: CAGR, a growth arrow drawn between columns, stacked or grouped columns.
- Done when: `rr rd-test packages/kit/src/data-templates/column-growth`, `rr rd-test
  packages/kit/src/data-templates/beats.test.tsx -- -t column-growth`, `rr rd-test -- tests/`,
  `bun run lint` and `bun run typecheck` pass.

#### Lane c brief

- Goal: `waterfall`, a start total that becomes an end total through signed changes.
- Interface: `Waterfall(props: DataProps<"waterfall">)`;
  `waterfallLayout(start: number, changes: readonly number[])` returning `ceiling`, `ticks`,
  `digits`, `end` (the final total), `steps` (per column, start and end included, `{ bottom,
  height }` percentages, with `rising: boolean` for changes) and `driver` (the index of the
  change with the largest absolute value; the first on a tie).
- Behavior:
  - Limits: `start.value` finite and above 0; 1 to 6 changes, each finite and not 0; labels up to
    12 characters; `end` is the end column's label, up to 12 characters; the running total after
    every change is at least 0, else the error names the change that takes it below.
  - Beat 1: frame entrance and the start column grows from the baseline with its value.
  - Beat 2: each change column grows from the previous running total in the direction of its
    sign, in order, overlapping inside one spread, with a hairline connector from the previous
    column's top and its signed value. The sign goes before the prefix: `+$40`, `−$25` (U+2212),
    built from the unsigned `numberFormat` of the absolute value. Falling columns are
    `theme().data.fall` and rising ones the accent from the moment they arrive.
  - Beat 3: the end column grows from the baseline to the final total with its value; the focus
    changes no hue (a loss never reads as a gain): the changes other than the driver step back,
    and start and end stay at full strength. Connectors are `PlotLines`.
  - List items are labelled `"<label>: <value>"` (signed for changes); the driver is current
    after beat 3.
- Decisions already made: columns are vertical, in the order given; the end value is computed,
  never passed; subtotals do not exist.
- Out of scope: intermediate subtotals, horizontal orientation, a negative axis.
- Done when: `rr rd-test packages/kit/src/data-templates/waterfall`, `rr rd-test
  packages/kit/src/data-templates/beats.test.tsx -- -t waterfall`, `rr rd-test -- tests/`,
  `bun run lint` and `bun run typecheck` pass.

#### Lane d brief

- Goal: the MDX click counter counts `<DataTemplate>` the way it counts `<MotionTemplate>`.
- Interface: `DATA_TEMPLATE_NAMES` and `DATA_TEMPLATE_BEATS` from `@react-decks/core`; rules are
  `{ kind: "fixed", beats }` or `{ kind: "list", prop, extra }` (list length plus `extra`).
- Behavior:
  - `DataTemplate` imported from `@steamfield/decks/kit` is a step component (same import rule as
    `MotionTemplate`); a slide's total is at least `at + beats - 1`, `at` defaulting to 0.
  - Unknown name: `DeckError` `<DataTemplate template="x">: unknown template. Valid templates:
    <names>.` Non-literal `template`, and a list prop that is not an array literal, throw the
    same messages the `MotionTemplate` branch uses, with the component's name.
  - The `MotionTemplate` branch behaves as before; share its attribute reading instead of
    copying it. The two tables keep their own rule shapes (`one | two | list` and `fixed |
    list+extra`); turn each into a beat count with its own small function and do not change
    `motion-template-beats.ts`.
- Decisions already made: the table lives in core; node does not import kit.
- Out of scope: validating data props at build time, new CLI output.
- Done when: `rr rd-test packages/node/src/mdx`, `bun run lint` and `bun run typecheck` pass; the
  new test file covers a fixed rule, a list rule with `extra`, `at`, the three errors, and one
  `MotionTemplate` case beside a `DataTemplate` on the same slide.

### Phase 2: composition and comparison

Tag: data-templates-phase-2
Demo: data-templates deck, slides "Stacked bars", "Data table", "Slope" and "Funnel".
Depends on: phase 1

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/kit/src/data-templates/stacked-bars.tsx, packages/kit/src/data-templates/stacked-bars.module.css, packages/kit/src/data-templates/stacked-bars-layout.ts, packages/kit/src/data-templates/stacked-bars.test.tsx, packages/kit/src/data-templates/stacked-bars-layout.test.ts, examples/data-templates/slides/13-stacked-bars.mdx | | | sol | merged | | |
| b | M | packages/kit/src/data-templates/data-table.tsx, packages/kit/src/data-templates/data-table.module.css, packages/kit/src/data-templates/data-table.test.tsx, examples/data-templates/slides/14-data-table.mdx | | | sol | merged | | |
| c | M | packages/kit/src/data-templates/slope.tsx, packages/kit/src/data-templates/slope.module.css, packages/kit/src/data-templates/slope-layout.ts, packages/kit/src/data-templates/slope.test.tsx, packages/kit/src/data-templates/slope-layout.test.ts, examples/data-templates/slides/15-slope.mdx | | | sol | merged | | |
| d | M | packages/kit/src/data-templates/funnel.tsx, packages/kit/src/data-templates/funnel.module.css, packages/kit/src/data-templates/funnel-layout.ts, packages/kit/src/data-templates/funnel.test.tsx, packages/kit/src/data-templates/funnel-layout.test.ts, examples/data-templates/slides/16-funnel.mdx | | | sol | merged | | |

Scaffold additions for this phase: the four names in the props union, the dispatcher, the core
table (`stacked-bars` is `list segments +1`; the others fixed 2) and the beats fixtures; stubs.
Reads, Tests and the shared rules are as in phase 1; each lane's Done-when is its own test
files, its beats row, `rr rd-test -- tests/`, lint and typecheck.

#### Lane a brief

- Goal: `stacked-bars`, a total and its mix across groups, as stacked columns built one segment
  per click, then a focus beat.
- Interface: `StackedBars(props: DataProps<"stacked-bars">)`;
  `stackedBarsLayout(segments: readonly Series[], groups: number, normalize: boolean)` returning
  the `ValueAxis` and, per segment and group, `{ bottom, height }` percentages of the plot.
- Behavior:
  - Limits: `groups` 2 to 6 labels of up to 8 characters; `segments` 2 to 5, labels up to 16
    characters, one value per group, each finite and at least 0; every group's total above 0;
    `focus` an index into `segments` (default 0).
  - Without `normalize` the axis is `valueAxis` of the largest group total. With it every column
    is 100 high, the ticks are 0, 25, 50, 75, 100 and printed values are whole percents of their
    group ending in `%` (prefix and suffix are then ignored).
  - Beat k (1 to the segment count) grows segment k-1 on top of the stack in every group at once,
    groups overlapping left to right inside one spread; its label appears in `ValuePlot`'s
    `aside` level with the last group's segment, spread with `stackEndLabels`. Beat 1 also plays
    the frame entrance.
  - Segments alternate steps 2 and 3 of the theme's neutral ramp (`ink(theme().data.neutral, 2)`
    and `3`) from the bottom with a hairline gap between them.
  - Focus beat: the focus segment takes the accent in every group and its value prints inside or
    just above each of its blocks; the other segments and their labels step back to 0.4.
  - List items, one per segment: `"<label>: <group> <value>, <group> <value>, ..."`.
- Decisions already made: columns are vertical; groups keep the order given; a zero value draws
  no block and prints no value.
- Out of scope: horizontal bars, totals above columns, sorting, a legend.

#### Lane b brief

- Goal: `data-table`, exact values in a real table whose rows arrive in order, then one cell or
  row that matters.
- Interface: `DataTable(props: DataProps<"data-table">)`; no layout module (the browser lays a
  table out).
- Behavior:
  - Limits: `columns` 2 to 6 headings and `rows` 2 to 7, each row with one cell per column; every
    heading and cell has text and at most 14 characters; `highlight.row` an index into `rows`;
    `highlight.column`, when given, an index into `columns`.
  - Markup is a `table` inside the frame: `th scope="col"` headings, the first cell of each row a
    `th scope="row"`. Columns after the first are right-aligned with tabular figures.
  - Beat 1: frame entrance, the heading row, then rows rise in top to bottom inside one spread.
  - Beat 2: with a `column`, that cell takes the accent at weight 800 and `aria-current="true"`,
    and every other body cell steps back to 0.4 (its row and column headings stay at full
    strength). Without one, the whole row takes the accent and the other rows step back.
- Decisions already made: cells are strings, already formatted by the author; no number
  formatting, sorting or totals.
- Out of scope: sparklines, cell colours by value, column groups, wrapping text.

#### Lane c brief

- Goal: `slope`, the same categories before and after, with one change that stands out.
- Interface: `Slope(props: DataProps<"slope">)`; `slopeLayout(rows)` returning, per row, `fromTop`
  and `toTop` (percent from the top of the plot, the largest value at 0 and the smallest at 100;
  all 50 when every value is equal) and `fromLabelTop`, `toLabelTop` (the same, spread apart
  with `stackEndLabels` using a label height of 12).
- Behavior:
  - Limits: `from` and `to` headings up to 12 characters; `rows` 2 to 7, labels up to 14
    characters, `from` and `to` finite and at least 0; `focus` an index into `rows` (default 0).
  - The scale runs from the smallest value to the largest, not from zero: a slope encodes
    position. There is no `ValuePlot`; the template has its own plot box with `PlotLines` across
    it and a label column each side, sharing the plot's height.
  - Beat 1: frame entrance and both headings; each row's label and `from` value on the left; the
    lines wipe left to right; the `to` values land as the wipe ends.
  - Beat 2: the focus row's line, label and both values take the accent, its signed change
    (`+12`, `−3` with U+2212, sign before the prefix, "0" unsigned) appears after its `to`
    value, and the other rows step back to 0.4.
  - List items: `"<label>: <from> to <to>"`; the focus row is current after beat 2.
- Decisions already made: rows keep the order given; the change is a difference, not a percent.
- Out of scope: more than two columns of values, a zero-based option, rank mode (a bump chart).

#### Lane d brief

- Goal: `funnel`, how many are left after each stage and where the most are lost.
- Interface: `Funnel(props: DataProps<"funnel">)`; `funnelLayout(stages: readonly number[])`
  returning `widths` (each stage as a percent of the first), `rates` (for each stage after the
  first, the whole percent of the previous stage that remains) and `worst` (the index of the
  stage with the lowest rate; the first on a tie).
- Behavior:
  - Limits: 2 to 6 stages, labels up to 16 characters, values finite and above 0 (a stage of 0
    leaves nothing to take a rate of), none larger than the one before, else the error names the
    stage that rises.
  - Stages are centred horizontal bars stacked top to bottom, widths proportional to their
    values, with the label on the left, the value on the right, and each step's rate (`68%`)
    between the two stages it joins.
  - Beat 1: frame entrance, then each stage grows from its centre outward with its value
    counting, top to bottom inside one spread; each rate appears as the stage under it lands.
  - Beat 2: the worst stage's bar and the rate above it take the accent; the other stages and
    rates step back to 0.4.
  - List items: `"<label>: <value>"`, and from the second stage `"<label>: <value>, <rate>% of
    <previous label>"`; the worst stage is current after beat 2.
- Decisions already made: bars, not trapezoids, so width alone carries the value; rates are of
  the previous stage, not of the first.
- Out of scope: an overall conversion figure, horizontal flow, split stages.

### Phase 3: position and plan

Tag: data-templates-phase-3
Demo: data-templates deck, slides "Quadrant", "Scatter", "Gantt" and "Heat grid".
Depends on: phase 2

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/kit/src/data-templates/quadrant.tsx, packages/kit/src/data-templates/quadrant.module.css, packages/kit/src/data-templates/quadrant.test.tsx, examples/data-templates/slides/17-quadrant.mdx | | | sol | merged | | |
| b | M | packages/kit/src/data-templates/scatter.tsx, packages/kit/src/data-templates/scatter.module.css, packages/kit/src/data-templates/scatter-layout.ts, packages/kit/src/data-templates/scatter.test.tsx, packages/kit/src/data-templates/scatter-layout.test.ts, examples/data-templates/slides/18-scatter.mdx | | | sol | merged | | |
| c | M | packages/kit/src/data-templates/gantt.tsx, packages/kit/src/data-templates/gantt.module.css, packages/kit/src/data-templates/gantt.test.tsx, examples/data-templates/slides/19-gantt.mdx | | | sol | merged | | |
| d | M | packages/kit/src/data-templates/heat-grid.tsx, packages/kit/src/data-templates/heat-grid.module.css, packages/kit/src/data-templates/heat-grid-layout.ts, packages/kit/src/data-templates/heat-grid.test.tsx, packages/kit/src/data-templates/heat-grid-layout.test.ts, examples/data-templates/slides/20-heat-grid.mdx | | | sol | merged | | |

Scaffold additions for this phase: the four names in the props union, the dispatcher, the core
table (all fixed 2) and the beats fixtures; stubs. Reads, Tests, shared rules and Done-when are
as in phase 2.

#### Lane a brief

- Goal: `quadrant`, a 2x2 where the others are placed first and the one that matters lands last.
- Interface: `Quadrant(props: DataProps<"quadrant">)`; no layout module.
- Behavior:
  - Limits: `x.low`, `x.high`, `y.low`, `y.high` up to 14 characters; `items` 2 to 8, labels up
    to 14 characters, `x` and `y` finite and from 0 to 1; `focus` an index into `items` (default
    0); `quadrants`, when given, exactly four names of up to 16 characters in the order top
    left, top right, bottom left, bottom right.
  - A square-ish plot with a hairline crosshair at 0.5 on both axes; `x.low` and `x.high` sit
    under the plot at its left and right ends, `y.low` and `y.high` beside it at its bottom and
    top. Quadrant names sit in their quadrant's outer corner in the muted colour.
  - An item is a dot with its label to the right, or to the left when its `x` is above 0.7.
  - Beat 1: frame entrance, the crosshair and axis labels, quadrant names, then every item but
    the focus appears inside one spread, in the order given.
  - Beat 2: the focus item lands (scale and opacity from `ease.snap`) in the accent with its
    label at weight 800; the others step back to 0.4.
  - List items: `"<label>: <x.low or x.high>, <y.low or y.high>"`, choosing each side by which
    half the item is in (0.5 counts as high); the focus is current after beat 2.
- Decisions already made: positions are the author's, so overlapping labels are the author's to
  move; no collision handling.
- Out of scope: bubbles sized by a third value, arrows between positions, more than one focus.

#### Lane b brief

- Goal: `scatter`, the relationship between two measures: the cloud first, then the trend and
  the few points worth naming.
- Interface: `Scatter(props: DataProps<"scatter">)`;
  `scatterLayout(points, trend: boolean)` returning per point `{ left, top }` (percent of the
  plot; smallest x at 0, largest at 100, largest y at top 0; 50 on an axis whose values are all
  equal), the four axis extremes, and `trend`: the least-squares line as `{ x1, y1, x2, y2 }` in
  the same percent space, clipped to the plot, or `null` when not asked for.
- Behavior:
  - Limits: `x` and `y` axis titles up to 24 characters; 3 to 40 points, `x` and `y` finite;
    `label` up to 14 characters on at most 5 points; `trend` or at least one labelled point is
    required, else beat 2 would show nothing and the error says so; `trend` with every `x` equal
    throws naming the value.
  - Scales run from the smallest value to the largest on each axis, with the plot inset so edge
    dots are not clipped. Each axis prints its title and its smallest and largest value at its
    ends; no gridlines.
  - Beat 1: frame entrance, axes and titles, then the dots appear left to right inside one
    spread, all muted.
  - Beat 2: the trend line wipes left to right in the accent (`PlotLines`); labelled points take
    the accent and their names appear (to the right, or to the left when `left` is above 70);
    unlabelled points step back to 0.4.
  - The figure's accessible name says how many points and names both measures. List items are
    the labelled points, `"<label>: <x>, <y>"`.
- Decisions already made: 40 points at most, a denser cloud is `<OpenChart>`; the trend is a
  straight least-squares line with no equation or r value printed.
- Out of scope: bubble size, colour groups, log scales, label collision handling.

#### Lane c brief

- Goal: `gantt`, tasks over time, with where today falls and the task that matters.
- Interface: `Gantt(props: DataProps<"gantt">)`; no layout module.
- Behavior:
  - Time runs from 0 to `ticks.length`; tick `i` names the column from `i` to `i + 1`.
  - Limits: `ticks` 2 to 12 labels of up to 6 characters; `tasks` 2 to 7, labels up to 18
    characters, `start` and `end` finite with `0 <= start < end <= ticks.length`; `today`, when
    given, in the same range; `focus` an index into `tasks` (default 0).
  - A label column on the left, a heading row of ticks with a hairline at each column edge, and
    one row per task with its bar from `start` to `end`.
  - Beat 1: frame entrance, the tick row and hairlines, then each task's label appears and its
    bar grows from its start to its end, top to bottom inside one spread.
  - Beat 2: with `today`, a vertical hairline grows down from the top (`scaleY` from the top edge, not the
    left-to-right line wipe) at that position with the word
    "Today" above it; the focus bar and label take the accent and the others step back to 0.4.
  - List items: `"<label>: <first tick it touches> to <last tick it touches>"`; the focus is
    current after beat 2.
- Decisions already made: tasks keep the order given; time is in tick units, the author converts
  dates.
- Out of scope: dependencies, milestones, groups, percent complete.

#### Lane d brief

- Goal: `heat-grid`, a pattern across a grid of values, then the cell that matters.
- Interface: `HeatGrid(props: DataProps<"heat-grid">)`;
  `heatGridLayout(rows: readonly (readonly number[])[])` returning a step from 1 to 4 per cell:
  the range from the smallest value to the largest cut into four equal bands, the largest value
  in step 4, and step 1 everywhere when every value is equal.
- Behavior:
  - Limits: `columns` 2 to 8 headings of up to 6 characters; `rows` 2 to 7, labels up to 12
    characters, one finite value of at least 0 per column; `focus.row` and `focus.column`
    indexes into them.
  - Markup is a `table` like `data-table`'s: `th scope="col"` headings, each row's label a
    `th scope="row"`. A cell is filled with `ink(accent, step)` and prints its value with the
    affixes, in whichever theme text colour reads against that step (check all four in a
    browser, in both themes).
  - Beat 1: frame entrance, the headings, then cells fill row by row, left to right, inside one
    spread.
  - Beat 2: the focus cell takes a ring in the theme's text colour, weight 800 and
    `aria-current="true"`; every other cell steps back to 0.4, and so do the headings that are
    not the focus cell's own row and column.
- Decisions already made: four steps, linear between the smallest and largest value; no legend,
  because every cell prints its value.
- Out of scope: diverging scales, a legend, row or column totals, sorting.

### Phase 4: size and goal, and OpenChart

Tag: data-templates-phase-4
Demo: data-templates deck, slides "Progress to goal", "Market size" and "Mekko"; the OpenChart slides in guide-demos still play.
Depends on: phase 3

OpenChart work runs beside the lanes and outside this table, because it is another repository:
one Codex run in `~/Projects/openchart` on a branch `feat/embedder-animation-hooks`, following
that repo's own `CONVENTIONS.md` and `CONTRIBUTING.md`, adding `settled()` and the documented mark-attribute contract (RFC 0012, OpenChart). Started
early as foreman run `oc-settled` (branch `foreman/oc-settled`), since nothing in Decks blocks it. The orchestrator reviews it there and leaves it unpushed for the user, who
releases OpenChart. In Decks, inline: `bun update` the two OpenChart packages to the newest
published 9.2.x, adjust `open-chart.tsx` for 9.1's on-by-default motion, and run the chart
browser specs. Replacing the timer in `chart-entrance.ts` with `settled()` waits for the
release that has it and is listed as open in the final report if that has not happened.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/kit/src/data-templates/progress-goal.tsx, packages/kit/src/data-templates/progress-goal.module.css, packages/kit/src/data-templates/progress-goal.test.tsx, examples/data-templates/slides/21-progress-goal.mdx | | | sol | merged | | |
| b | M | packages/kit/src/data-templates/market-size.tsx, packages/kit/src/data-templates/market-size.module.css, packages/kit/src/data-templates/market-size-layout.ts, packages/kit/src/data-templates/market-size.test.tsx, packages/kit/src/data-templates/market-size-layout.test.ts, examples/data-templates/slides/22-market-size.mdx | | | sol | merged | | |
| c | M | packages/kit/src/data-templates/mekko.tsx, packages/kit/src/data-templates/mekko.module.css, packages/kit/src/data-templates/mekko-layout.ts, packages/kit/src/data-templates/mekko.test.tsx, packages/kit/src/data-templates/mekko-layout.test.ts, examples/data-templates/slides/23-mekko.mdx | | | sol | merged | | |

Scaffold additions for this phase: the three names in the props union, the dispatcher, the core
table (`progress-goal` fixed 1; `market-size` is `list markets +0`; `mekko` fixed 2) and the
beats fixtures; stubs. Reads, Tests, shared rules and Done-when are as in phase 2.

#### Lane a brief

- Goal: `progress-goal`, one number against its target, in a single beat.
- Interface: `ProgressGoal(props: DataProps<"progress-goal">)`; no layout module.
- Behavior:
  - Limits: `label` up to 24 characters; `value` finite and at least 0; `goal` finite and above 0.
  - The track spans the larger of `value` and `goal`. The goal marker is a vertical tick at the
    goal with `Goal <goal>` above it; the fill runs from 0 to the value in the accent. Above the
    track, the value in display type with the label beside it and the whole percent of goal
    (`84% of goal`, `112% of goal`).
  - Beat 1, the only beat: frame entrance, the track and the goal marker, then the fill grows
    while the value and the percent count up with it.
  - The track has `role="meter"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and an
    `aria-valuetext` of `"<value> of <goal>, <percent>%"`; there is no list.
- Decisions already made: no focus beat, because there is one mark (the spec's named
  exception); past the goal, the fill passes the marker and nothing changes colour.
- Out of scope: several bars, a deadline or pace line, a ring.

#### Lane b brief

- Goal: `market-size`, two or three nested markets whose areas are true to their values, one
  click each, ending on the one the talk is about.
- Interface: `MarketSize(props: DataProps<"market-size">)`;
  `marketSizeLayout(values: readonly number[])` returning each circle's diameter as a percent
  of the largest (`100 * sqrt(value / largest)`) and its label's top, spread with
  `stackEndLabels` so the names of two close circles do not overlap.
- Behavior:
  - Limits: 2 or 3 markets, labels up to 20 characters, values finite and above 0, each smaller
    than the one before, else the error names the market that is not.
  - Circles share one bottom point, so each sits inside the last. Names and values sit in a
    column to the right, each joined to the top of its circle by a hairline.
  - Beat k grows circle k-1 from the shared bottom point with its value counting; its name and
    hairline arrive as it lands. Beat 1 also plays the frame entrance. Circles are outlines in
    `data.mark` filled with the same colour at the `step-back` opacity; the last one arrives filled in the accent, and there is
    no separate focus beat.
  - List items: `"<label>: <value>"`; the last is current once it has arrived.
- Decisions already made: area carries the value, never diameter; a very small inner market is
  drawn at its true size, however small.
- Out of scope: more than three markets, funnels between them, percentages of the parent.

#### Lane c brief

- Goal: `mekko`, how big each column is and what it is made of, then one cell.
- Interface: `Mekko(props: DataProps<"mekko">)`;
  `mekkoLayout(columns: readonly (readonly number[])[])` returning each column's `left` and
  `width` (percent of the plot, by its share of the grand total) and per cell `{ bottom,
  height }` (percent of the column) and `share` (whole percent of its column).
- Behavior:
  - Limits: `segments` 2 to 4 names of up to 14 characters; `columns` 2 to 5, labels up to 10
    characters, one finite value of at least 0 per segment, every column total above 0;
    `focus.column` and `focus.segment` indexes into them.
  - Columns stand side by side with a hairline gap, every one the full height of the plot. Under
    each: its label and its total with the affixes. Segment names sit beside the last column, level with
    its cells and spread with `stackEndLabels`. Column widths vary, so mekko builds its own plot
    box (as `slope` does) and does not use `ValuePlot`. Segments take steps of the theme's
    neutral ramp (`ink(theme().data.neutral, step)`) from the bottom, so neighbours differ.
  - Beat 1: frame entrance; the columns open to their widths left to right as outlines with
    their labels and totals; then the cells fill from the bottom up inside one spread and the
    segment names appear.
  - Beat 2: the focus cell takes the accent and prints its share (`34%`); every other cell and
    the segment names other than the focus's step back to 0.4.
  - List items, one per column: `"<label>: <total>; <segment> <share>%, ..."`; the focus
    column's item is current after beat 2.
- Decisions already made: heights are shares of the column, widths shares of the total; a cell
  of 0 draws nothing.
- Out of scope: sorting, values printed in every cell, a legend.

### Phase 5: guide, catalog and landing section

Tag: data-templates-phase-5
Demo: `make -C site dev`, then `/docs/data-templates/` and the landing page's data section.
Depends on: phase 4

The guide page, `docs/guide/README.md`, `kit.md` cross-links, the RFC index and the architecture
note are the orchestrator's inline work (only the orchestrator edits `docs/`), as is `make demo`
for the posters and recording.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | e2e/data-templates-a.spec.ts, e2e/data-templates-b.spec.ts, e2e/data-templates-c.spec.ts | | | sol | merged | | |
| b | M | site/src/components/landing/DataShowcase.tsx, site/src/components/landing/DataShowcase.test.tsx, site/src/data/data-showcase.ts, site/src/pages/index.astro, site/src/config.ts, site/src/content-drift.test.ts, site/e2e/guide-demos.spec.ts | | | sol | merged | | |
| c | S | plugins/decks/skills/visualization/, plugins/decks/skills/deck-motion/references/motion-templates.md, plugins/decks/agents/deck-author.md | | | sol | merged | | |

## Log

- Plan critique (opus, against the code), all eight findings held and were applied before the
  scaffold: demos moved to their own deck (three-digit slide prefixes fail `decks check` and
  sort between 10 and 11); `setup()` gained `clicks`; `ValuePlot` gained headroom, `above`,
  `aside` and edge-hung labels; `PlotLines` owns the edge-clipping rule; `DataTemplate` throws
  on an unknown name; phase 1 briefs gained the label, sign, tie and `at` cases; lane d keeps
  both beat-rule shapes.
- To settle when writing later briefs (from the critique): heat-grid with all values equal;
  funnel with a tie for the worst step or a stage of 0; slope labels overlapping when values are
  close; scatter labels colliding at 40 points; quadrant's focus defaulting to the last item
  where every other template defaults to 0.
- User, during planning: upgrade OpenChart where the change is a natural fit there, otherwise
  build in Decks. Recorded as the ownership rule in RFC 0012 and the OpenChart work in phase 4.
