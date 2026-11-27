# RFC 0012: Data templates

Status: Done. Built on `deliver/data-templates` (plan: `plans/done/data-templates.md`) and merged to main on 2026-11-26.

## TL;DR

`<DataTemplate>` is to charts what `<MotionTemplate>` is to title cards: an agent picks a
template by name, gives it rows of numbers and a source line, and gets a chart that builds on
clicks and then points at its one finding. Fourteen templates cover the chart needs that show up
most in presentations and that the kit does not already have. They are Decks SVG and HTML on
seekable GSAP timelines, because a build the presenter steps through, forward and back, is
choreography a slide framework owns. OpenChart moves to 9.2, gains the animation hooks any
embedder needs, and stays the tool for maps, flows and dense or exploratory charts.

## Problem

### Who

An agent (or a person) writing a deck with `@steamfield/decks` that has a number to argue with:
a pitch, a quarterly review, a conference talk, a data story.

### What

The author has two choices today and both fall short. `<OpenChart>` draws any chart, but it
plays one fixed entrance at mount and can only morph data between clicks, so the presenter
cannot build a chart in the order they talk about it, and stepping back snaps. A React story
stage with Ink marks can do anything, but it is a hundred lines of timeline code per chart,
which an agent gets wrong in ways only a browser shows. The motion templates proved the middle
path: `bar-board` and `donut-build` are the two charts agents use most reliably, and they are
the only two.

### Evidence

Research for this RFC ranked chart needs in presentations from Storytelling with Data's own
usage shares, Datawrapper's yearly counts, think-cell's and Beautiful.ai's catalogs and a
pitch-deck survey. No source measures a slide corpus, so the ranking is a synthesis. Well
supported: horizontal bars, lines, a single big number, columns, stacked bars, tables. Supported
by one or two practitioner or vendor sources: timeline, pie or donut, waterfall, Gantt, funnel,
slopegraph, 2x2 matrix. Placed mostly by judgement: scatter, market size, maps, progress to goal,
pictogram, Mekko, heat grid.

On animation the sourced findings are narrower than the folklore. Building a chart from an empty
frame one component at a time under the presenter's control helps (Knaflic). Transitions between
states of one chart help tracking (Heer and Robertson 2007). Staggering shows no measured benefit
(Chevalier 2014), animated trends are worse than small multiples for analysis (Robertson 2008),
and bar chart races and morphs between chart types are entertainment. One or two graphical cues
per slide is the ceiling (think-cell).

OpenChart 9.0.0, audited for this RFC: no per-series, per-mark or per-annotation reveal; a CSS
entrance that cannot be sought or reversed; no completion signal (the kit guesses with a timer);
no waterfall, funnel, bullet, Mekko or treemap. The local checkout is at 9.2.1.

### Why now

The motion templates landed and agents use them. Charts are the other half of a data story and
the part where a wrong build is most visible.

## Solution

### Job to be done

When I have a figure that carries a slide, I want to name the chart and hand over the numbers,
so the audience watches it build in the order I say it and ends looking at the one mark that
makes my point.

### Experience qualities

Obvious: one component, a name, plain rows. Every prop is a literal an agent can type; nothing
takes a scale, a domain or a pixel. Safe: a template refuses data it cannot draw honestly (an
unsorted funnel, a seventh series) with an error naming the value, at build time where the click
counter can see it and at render otherwise. Guided: every template ends on a focus beat, so the
author has to say what the finding is.

Obvious and powerful pull against each other here, and obvious wins. A chart that needs an
option a template lacks is an `<OpenChart>` spec or a story stage, and the guide says so.

### The grammar every template shares

- `<DataTemplate template="name" ... />`, imported from `@steamfield/decks/kit`.
- `at` (default 0): the click the first beat plays on; 0 plays it on arrival.
- `accent` (default `"cyan"`): the theme hue the focus takes. Nothing else is coloured.
- `title` (optional, up to 70 characters): the finding the chart supports, as a sentence, shown
  as the panel's heading. A chart without a stated finding is a picture of numbers; leave it out
  only when the slide's own headline says it.
- `source` (required, up to 60 characters): the credit line under the chart.
- `prefix`, `suffix` (up to 8 characters each) where the template prints values.
- Build beats, then one focus beat. A build beat adds marks in the muted ink. The focus beat
  turns one thing to the accent, steps the other marks back to 40% (their values and labels to
  60%, so they still read from the back of a room) and lands the label or note that says why. `progress-goal` and `market-size` are the exceptions, named below.
- Per-click builds only where the items are separate arguments (the series of a line chart, the
  segments of a stack, nested markets). A sequence that is one argument (the steps of a
  waterfall, the stages of a funnel, columns over time) cascades inside one beat.
- Values are never decorated: bars, columns, fills and counters move on `ease.snap` and cannot
  overshoot. Labels are direct; there are no legends, gridlines or drop shadows.

### The templates

Beats are clicks from `at`. "focus" props are 0-based indexes into the named list.

| Template | Job | Data | Beats |
| --- | --- | --- | --- |
| `line-trend` | Change over time, one to four series | `x: string[]` (2 to 24), `series: { label, values }[]` (1 to 4, drawn in order), `focus?` (default 0), `note?: { x, text }` | one per series, then focus |
| `column-growth` | Growth across a few periods | `columns: Datum[]` (2 to 8, in time order) | 2: columns grow; last column and the first-to-last change |
| `stacked-bars` | A total and its mix across groups, as stacked columns | `groups: string[]` (2 to 6), `segments: { label, values }[]` (2 to 5), `normalize?`, `focus?` | one per segment, then focus |
| `data-table` | Exact values with one that matters | `columns: string[]` (2 to 6), `rows: string[][]` (2 to 7), `highlight: { row, column? }` | 2: rows cascade; highlight |
| `waterfall` | How a start becomes an end | `start: Datum`, `changes: Datum[]` (1 to 6, signed), `end: string` | 3: start; changes with connectors; end and the largest driver |
| `funnel` | Drop-off through stages | `stages: Datum[]` (2 to 6, never increasing) | 2: stages with step rates; the worst step |
| `slope` | Before and after across categories | `from: string`, `to: string`, `rows: { label, from, to }[]` (2 to 7), `focus?` | 2: both ends and the lines; focus and its change |
| `quadrant` | Position on two dimensions | `x: { low, high }`, `y: { low, high }`, `items: { label, x, y }[]` (2 to 8, 0 to 1), `focus?`, `quadrants?` | 2: axes and the others; the focus lands |
| `scatter` | Relationship between two measures | `x: string`, `y: string`, `points: { x, y, label? }[]` (3 to 40, at most 5 labelled), `trend?` | 2: axes and points; trend line and named points |
| `gantt` | Tasks over time | `ticks: string[]` (2 to 12), `tasks: { label, start, end }[]` (2 to 7), `today?`, `focus?` | 2: bars in order; today line and focus |
| `progress-goal` | Actual against a target | `value`, `goal`, `label` | 1: goal marker, then the fill counts to the value |
| `market-size` | Orders of magnitude, nested | `markets: Datum[]` (2 or 3, largest first) | one per market; the last takes the accent |
| `heat-grid` | Pattern across a grid | `columns: string[]` (2 to 8), `rows: { label, values }[]` (2 to 7), `focus: { row, column }` | 2: cells fill by row; the focus cell |
| `mekko` | Size and mix together | `segments: string[]` (2 to 4), `columns: { label, values }[]` (2 to 5), `focus: { column, segment }` | 2: widths then fills; the focus cell |

Already in the kit and cross-listed in the catalog, not duplicated: ranked horizontal bars
(`bar-board`), parts of a whole (`donut-build`), one big number (`stat-burst`, `stat-compare`,
`metric-grid`), a countable proportion (`icon-array`), a timeline (`timeline-sweep`). Maps,
flows, small multiples and dense scatters are `<OpenChart>`; the guide carries a recipe for a
choropleth and a tile map.

### Design

Direction: data and analysis, with the motion reel's boldness. The chart is the slide's argument,
so it gets a quiet frame and one loud mark.

- Frame: a plain surface panel with the finding as its heading and the source line under it at
  0.6em. No coloured edge or stripe on the panel (an accent left border reads as a generic
  generated card), no shadow, no gradient; the corner is the theme's `data.radius`, square by
  default.
- Theme: every colour, weight and opacity a template uses is a token in the theme's `data`
  group (`accent`, `panel`, `radius`, `title`, `title-weight`, `value`, `value-weight`, `label`, `label-weight`,
  `source`, `mark`, `fall`, `rule`, `baseline`, `step-back`, `text-step-back`, and `neutral`, the hue stacked segments draw from), whose defaults
  alias the rest of the theme. CSS reads them as `--od-data-<key>`; a timeline reads
  `theme().data`. A deck restyles every template from its `theme.json` and never edits a
  component, the way a Tailwind theme restyles utilities. A template file holds no colour,
  weight or step-back opacity of its own, and its `accent` prop defaults to `data.accent`.
- Ink: marks are `theme().text.muted` until the focus beat. The focus is `ink(accent, 3)`.
  A second colour appears only where the data has a sign: in a `waterfall` a rise is the accent
  and a fall is the theme's `data.fall` from the moment the changes arrive, and the focus beat steps
  the other changes back without changing any hue, so a loss never reads as a gain. `heat-grid` shades its cells with the accent ramp's four steps, because there the
  shade is the value. The segments of a stack and of a `mekko` take steps of the theme's `data.neutral` ramp (slate by default) so
  neighbours can be told apart, and only the focus takes the accent. No categorical palette: series are told apart by direct labels and by order of arrival.
- Type: `--od-font-sans`. Values 700 with tabular figures, labels 500, axis ticks 0.8em muted.
  Text is HTML sized in em so it follows the slide's type scale in any layout; nothing is SVG
  text.
- Geometry: text and round marks are HTML positioned in percent. Lines and polygons are an SVG
  stretched over the plot (`viewBox="0 0 100 100"`, `preserveAspectRatio="none"`,
  `vector-effect: non-scaling-stroke`) and are revealed with a `clip-path` wipe, never a dash
  offset: a dash on a stretched non-scaling stroke paints wrong (found building `Mark`). A
  stroke on the plot's edge (a peak at the axis ceiling, a zero on the baseline) hangs half
  outside the box, so the SVG has `overflow: visible` and the wipe's inset reaches past the box
  on the sides it is not wiping. `PlotLines` is the one module that knows this.
- Axes: `slope` and `scatter` encode position, so their scales run from the smallest value to
  the largest; every template that encodes length starts at zero. A value axis starts at zero and ends on a nice tick above the largest value, at most six
  ticks, from one shared module, with a faint rule across the plot at each tick and no vertical
  axis line. A template whose every mark prints its own value (`column-growth`, `waterfall`)
  drops the ticks and keeps only the baseline. A category label on a band axis may be as long
  as its band has room for: 5 characters at eight bands, 10 at four, never more than 12. A time or category axis prints every label when at most eight
  fit, else the first, the last and evenly spaced ones between.

### Motion

Tokens only (`duration`, `ease`, `stagger`, `rise` from the motion package). The frame wipes
across on `ease.slam` while the source line rises; marks start once the wipe has cleared them and
overlap inside one spread of at most `duration.base`, so six rows land as fast as two; a line
draws left to right in `duration.slow`; counters run with their marks. The focus beat takes
`duration.base`. Every tween is a `fromTo`, so any click can be sought forward or back, and
outside the live slide or in instant mode the pose for the click shows with no animation.

### Error states

| Error | Seen as | Recovery |
| --- | --- | --- |
| Unknown template name | `decks build`, `check` and the dev overlay: the message lists the valid names | Pick a listed name |
| `template` or a counted list is not a literal | Same places: "must be an array literal of known length. To compute it, set clicks: in the frontmatter." | Inline the literal or set `clicks:` |
| Data a template cannot draw (too many rows, a negative where none is allowed, an unsorted funnel, a label over its limit, a focus out of range) | The slide's error state at render: `<template> <prop> must ..., got <value>` | Fix the value named |
| A template name the click counter never saw, on a slide that sets `clicks:` | The slide's error state at render: `DataTemplate template must be one of <names>, got <value>` | Pick a listed name |
| An accent that is not a theme hue | Type error, and the kit's existing hue error at render | Use a hue name |

### What this leaves out

- A charting library: no scales, domains, legends, tooltips, hover, zoom or free layout.
- Morphing between chart types, bar chart races and autoplay over time.
- Chart choreography inside OpenChart: which mark arrives on which click stays in Decks.
- Light-theme work beyond what the theme already resolves.
- Moving the five existing data-ish motion templates.

## OpenChart

Where a capability lives follows one rule. OpenChart owns what any application embedding a chart
would want and what needs no idea of a slide, a click or a deck theme. Decks owns the staging:
which mark arrives on which click, the focus beat, and the tokens the motion runs on. A missing
chart type goes to OpenChart when it is a chart a dashboard would also draw from a spec and Decks
would show it whole; it stays a Decks template when its point is the build.

Under that rule this build changes OpenChart in two ways, in the OpenChart repository:

- A completion signal. A chart instance reports when its entrance or an update has finished
  (`settled()` returning a promise, and the React handle exposing it). Any embedder that
  screenshots, exports or sequences a chart needs it; the kit's `chart-entrance.ts` guesses with
  a timer today and is wrong by the stagger.
- A documented contract for the mark attributes that already exist (`data-series`, `data-key`,
  `data-mark-id`), so outside code may select marks without reading the source.

Decks then moves to the release that carries them (9.2.x today brings update tweens for ten more
marks, sankey, bar list and map transitions, and a seekable playback), replaces the timer with
the signal and passes the deck's durations through the `duration` and named `ease` inputs 9.2
already has. A free cubic-bezier ease is left out: OpenChart generates its entrance CSS, its GIF
frames and its canvas entrance from one table of named curves, and a fourth path for arbitrary
curves costs more than the difference between `snappy` and the deck's `ease.snap` is worth. 9.1 turned motion on by default and plays the entrance
when the chart becomes visible, so `open-chart.tsx` keeps forcing `animation: false` outside the
live slide, and the chart browser specs are the check. Decks can only depend on a published
OpenChart, so the kit's adoption of the signal lands after that release.

Left for a later OpenChart change, because it touches every mark renderer: a step index per
series, mark or annotation, so a spec can say what arrives when, and a seekable entrance to match
`beginManualUpdate`. With both, `line-trend` and `stacked-bars` could become thin specs.

## Scope

Must: the fourteen templates above with the click counter knowing each; the guide page with a
live demo per template; the agent catalog in the plugin's visualization skill; the three
OpenChart changes and the upgrade; a section on the landing page.

The demos live in their own deck, `examples/data-templates`, one template per slide; played
whole it is the reel of every template.

Won't, this version: combo bar-and-line, small multiples, box plots, radar, treemap, gauge dials,
per-template light themes, CSV or query inputs.

## Success

| Outcome | Target | Measured by |
| --- | --- | --- |
| An agent picks and fills a template without reading source | Each template's guide example is one element with literal props and no other imports | The guide and its drift test |
| A build is watchable from any click | Every template steps forward and back and renders its end state in print | Each template's tests and the browser spec |
| The picture and the numbers agree | Lengths, areas and positions are computed from the values in one place per template | Geometry tests on the pure layout functions |
