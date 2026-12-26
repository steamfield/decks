# Data templates

Data templates are fourteen ready-made charts for slides. You pass one your figures and a title, and it builds the chart on clicks.

Colours, type and timing come from the deck's theme and motion tokens, so there is no chart spec,
CSS, scale or timeline code to write.

Put the tag on a slide by itself, as in the examples below, and the kit stylesheet sets the
slide's padding and text size. In a runtime layout (`Center`, `TwoCol` and the rest) the template
keeps the layout's padding and flow and still gets display-size type. Inside an `od-slide` wrapper
it uses that wrapper's frame and text size.

```mdx
import { DataTemplate } from "@steamfield/decks/kit";

<DataTemplate
  template="column-growth"
  title="Ferry trips more than doubled from 2021 to 2025."
  columns={[
    { label: "2021", value: 20 },
    { label: "2025", value: 50 },
  ]}
  suffix="k"
  source="Annual harbor ferry trips"
/>
```

Every template takes the same four props besides its data:

- `title`: the main point of the chart, as a sentence of up to 70 characters, shown as the
  panel's heading. Leave it out only when the slide's own headline already says it.
- `source`: the credit line under the chart, up to 60 characters. It is required.
- `at`: the click the chart starts on. `0`, the default, starts it when the slide arrives,
  after the slide transition.
- `accent`: the highlight colour, as a theme hue (`cyan`, `amber`, `rose`, `emerald`, `violet`,
  `slate`), never a raw colour. The default is the theme's `data.accent`.

Templates that print values also take `prefix` and `suffix`, up to 8 characters each (`"$"`,
`"k"`, `"%"`).

A template adds its marks first. It finishes by turning one mark to the highlight colour, dimming
the others and showing the label or note that explains it. Colour is used only for that highlight
and for what a sign means (a rise, a fall). There are no legends, gridlines or drop shadows, and
every label sits beside the thing it names. Bars, fills and counters never overshoot, so a chart
never shows a number the data does not have.

Like every motion component, a template steps with clicks and reverses when you go back. The
presenter window, the overview, print, PDF export and instant motion all show the finished state
for the click. A screen reader gets each mark's label and value, and the highlighted mark is
announced as current.

## Template reference

<!-- demo: template-gallery -->

| Template | Use it for | What the audience sees | Props |
| --- | --- | --- | --- |
| `line-trend` | Change over time, one to four series | Labelled lines on one axis, ending with one series highlighted or two points compared | `x` (2 to 24 labels), `series` (`{ label, values }[]`, 1 to 4), `focus?`, `note?` (`{ x, text }`), `compare?`, `build?`, `takeaway?`, `prefix?`, `suffix?` |
| `column-growth` | Growth across a few periods | Columns over time, ending with the change between two of them | `columns` (`{ label, value }[]`, 2 to 8, in time order), `compare?`, `build?`, `takeaway?`, `prefix?`, `suffix?` |
| `waterfall` | How a start becomes an end | An opening total, the changes to it and the closing total | `start` (`{ label, value }`), `changes` (`{ label, value }[]`, 1 to 6, signed), `end` (the closing label), `prefix?`, `suffix?` |
| `stacked-bars` | A total and its mix across groups | Stacked columns, ending with one segment's values highlighted | `groups` (2 to 6 labels), `segments` (`{ label, values }[]`, 2 to 5), `normalize?`, `focus?`, `prefix?`, `suffix?` |
| `data-table` | Exact values with one that matters | A full-width table with one cell or row highlighted | `columns` (2 to 6 headings), `rows` (2 to 7 rows of text cells), `highlight` (`{ row, column? }`; `column` from 1, since column 0 is the row label; leave it out to highlight the row) |
| `slope` | Before and after across categories | Two columns of values joined by lines, with one row highlighted | `from`, `to` (the two headings), `rows` (`{ label, from, to }[]`, 2 to 7), `focus?`, `prefix?`, `suffix?` |
| `funnel` | Drop-off through stages | A centred bar per stage, with the share kept at each step | `stages` (`{ label, value }[]`, 2 to 6, never increasing), `prefix?`, `suffix?` |
| `quadrant` | Position on two dimensions | Named points on a two-by-two grid, with one highlighted | `x`, `y` (`{ low, high }`), `items` (`{ label, x, y }[]`, 2 to 8, `x` and `y` from 0 to 1), `focus?`, `quadrants?` (four names) |
| `scatter` | Relationship between two measures | Points on two axes, ending with a trend line and up to five named points | `x`, `y` (the measures' names), `points` (`{ x, y, label? }[]`, 3 to 40, at most 5 labelled), `trend?` |
| `gantt` | Tasks over time | A bar per task on a shared time axis, with today marked and one task highlighted | `ticks` (2 to 12 column labels), `tasks` (`{ label, start, end }[]`, 2 to 7, in tick units), `today?`, `focus?` |
| `heat-grid` | A pattern across a grid | A grid of cells tinted by value, with one cell ringed | `columns` (2 to 8 headings), `rows` (`{ label, values }[]`, 2 to 7), `focus` (`{ row, column }`), `prefix?`, `suffix?` |
| `progress-goal` | Actual against a target | A bar filling toward a goal marker, with the value and its share of the goal | `label`, `value`, `goal`, `prefix?`, `suffix?` |
| `market-size` | Orders of magnitude, nested | Nested circles sized by area, one per click | `markets` (`{ label, value }[]`, 2 or 3, largest first), `prefix?`, `suffix?` |
| `mekko` | Size and mix together | Columns as wide as their share of the whole, split by mix, with one cell highlighted | `segments` (2 to 4 names), `columns` (`{ label, values }[]`, 2 to 5), `focus` (`{ column, segment }`), `prefix?`, `suffix?` |

Keep the figures in the deck's `data/*.ts` and their query in `data-sources.md`, as for every
other figure on a slide.

### Clicks

| Template | Clicks, from `at` |
| --- | --- |
| `line-trend` | one per series, then the highlight; `build="focus"` 2, `build="together"` 1 |
| `column-growth` | 2; `build="together"` 1 |
| `waterfall` | 3 |
| `stacked-bars` | one per segment, then the highlight |
| `data-table` | 2 |
| `slope` | 2 |
| `funnel` | 2 |
| `quadrant` | 2 |
| `scatter` | 2 |
| `gantt` | 2 |
| `heat-grid` | 2 |
| `progress-goal` | 1 |
| `market-size` | one per market |
| `mekko` | 2 |

When `template` and its lists are written as literals in the MDX, the deck counts these clicks
itself. This works whether the slide imports `DataTemplate` directly or from a file in
`components/` that re-exports it from `@steamfield/decks/kit`. A `build` of `"focus"` or
`"together"` has a fixed count, so the deck counts it even when `series` or `columns` comes from
a data module.

In other cases, when the data comes from a data module or the template sits inside a deck
component, set `clicks:` in the slide's frontmatter. `decks check` fails if that number is lower
than the template needs. It can't count an imported list on the default `steps` build, so there it
prints a note, which means the number is unverified (see [cli.md](cli.md#decks-check)).

### Limits

Each template refuses data it cannot draw well and says which value was wrong: too many rows, a
label past its limit, a negative where the chart starts at zero, or a `focus` that points at
nothing. The main limits are in the table above, and the exact ones are in the types
(`DataTemplateProps`). Three can affect which template you pick:

- Labels on a shared axis have to be shorter when there are more columns: 12 characters at two or
  three columns, 5 or 6 at eight.
- `quadrant` and `scatter` place a name beside its point and do not move names apart. If two named
  points sit close together, shorten the names or remove one.
- The frame is a fixed size. A viewer's text-size setting above the default, or values that format
  very wide (`"$1,250,000.00"`), can crowd a chart. Round the figures and put the unit in the
  suffix.

## Change the comparison

`line-trend` and `column-growth` take three props that change what the audience sees and when,
without touching the data:

- `build` sets how many clicks the chart takes.
- `compare` names the two values the last click compares.
- `takeaway` is the heading that replaces `title` on that click.

To show a different comparison ("finish on the June gap", "compare against 2021"), change
`compare` and `takeaway` and keep the template, the data and the source. `bar-board` takes `build`
and `highlight` ([motion-templates.md](motion-templates.md#bar-board)).

### `build`

| `build` | What the audience sees | Clicks, from `at` |
| --- | --- | --- |
| `"steps"` (the default) | The template's own build: one line per click on `line-trend`, or the columns then the highlight on `column-growth` | `line-trend`: one per series, then 1; `column-growth`: 2 |
| `"focus"` | All the data on the first click (every line draws at once, each name at its final place), then the highlight on the next | 2 |
| `"together"` | The data and the highlight on the same click | 1 |

With the default `at={0}`, `"together"` takes no key press and `"focus"` takes one. On
`column-growth`, `"focus"` is the same as the default.

The same chart in each build, from an empty slide (`at={1}`):

```mdx demo="guide-options/build-steps" option="build: steps"
<DataTemplate
  template="line-trend"
  at={1}
  build="steps"
  title="Harbour ferry ridership fell after its spring peak."
  x={["Jan", "Feb", "Mar", "Apr", "May", "Jun"]}
  series={[
    { label: "Harbour", values: [10, 18, 50, 50, 46, 42] },
    { label: "River", values: [0, 14, 21, 27, 31, 35] },
  ]}
  suffix="k"
  note={{ x: 2, text: "Spring timetable" }}
  source="Monthly ferry boardings (000s). Illustrative figures"
/>
```

```mdx demo="guide-options/build-focus" option="build: focus"
<DataTemplate
  template="line-trend"
  at={1}
  build="focus"
  title="Harbour ferry ridership fell after its spring peak."
  x={["Jan", "Feb", "Mar", "Apr", "May", "Jun"]}
  series={[
    { label: "Harbour", values: [10, 18, 50, 50, 46, 42] },
    { label: "River", values: [0, 14, 21, 27, 31, 35] },
  ]}
  suffix="k"
  note={{ x: 2, text: "Spring timetable" }}
  source="Monthly ferry boardings (000s). Illustrative figures"
/>
```

```mdx demo="guide-options/build-together" option="build: together"
<DataTemplate
  template="line-trend"
  at={1}
  build="together"
  title="Harbour ferry ridership fell after its spring peak."
  x={["Jan", "Feb", "Mar", "Apr", "May", "Jun"]}
  series={[
    { label: "Harbour", values: [10, 18, 50, 50, 46, 42] },
    { label: "River", values: [0, 14, 21, 27, 31, 35] },
  ]}
  suffix="k"
  note={{ x: 2, text: "Spring timetable" }}
  source="Monthly ferry boardings (000s). Illustrative figures"
/>
```

### `compare` on `line-trend`

`compare` takes two points, each a series label and an x label, by name:

- One series at two x labels draws the change between them: a dot and a label at each point
  (`Apr 50k`, `Jun 42k`), only the segment between them in the highlight colour, and the signed
  change beside it (`−8k`). The other series dim.
- Two series at one x label draws the gap: a dot and a value label on each, a short bracket
  joining them and the unsigned gap beside it (`7k gap`). Neither of the two series dims.

The difference is `to` minus `from`. Equal values print `No change` on one series and `Tied`
across two, with both dots still shown. A difference that rounds to zero at the values' precision
takes up to two more decimal places, then prints as `<` the smallest step (`<0.01k`), so a real
difference never reads as zero.

If the gap is too small for its bracket, the chart drops the bracket and uses a callout with a
leader line to the middle of the gap. The scale never stretches to make room. Point labels that
would overlap are stacked, with leader lines to their dots. When the axis skips the x label a point
sits on (a twelve-month axis prints only some months), the point label names it.

`compare` replaces `focus`, and setting both is an error, even `focus={0}`. You can still set a
`note`. It goes on the `compare.from` series and appears with the comparison.

The ferry deck's figures live in `data/ferry.ts`, with their source recorded in
`data-sources.md`:

```ts
// Monthly boardings by route, January to June, in thousands.
// Illustrative figures; query and date in data-sources.md, "Ferry routes".
export const FERRY_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
export const FERRY_ROUTES = [
  { label: "Harbour", values: [10, 18, 50, 50, 46, 42] },
  { label: "River", values: [0, 14, 21, 27, 31, 35] },
];
export const FERRY_SOURCE = "Monthly ferry boardings (000s). Illustrative figures";
```

The slide shows both routes on arrival and the June gap on one click:

```mdx
---
title: Harbour peaked in spring as River kept growing.
---

import { DataTemplate } from "@steamfield/decks/kit";
import { FERRY_MONTHS, FERRY_ROUTES, FERRY_SOURCE } from "../data/ferry";

<DataTemplate
  template="line-trend"
  build="focus"
  title="Harbour peaked in spring as River kept growing."
  takeaway="Harbour led River by 7,000 boardings in June."
  x={FERRY_MONTHS}
  series={FERRY_ROUTES}
  compare={{ from: { series: "Harbour", x: "Jun" }, to: { series: "River", x: "Jun" } }}
  suffix="k"
  source={FERRY_SOURCE}
/>

<Notes>
Both routes are on screen: Harbour climbs to its spring peak, River grows every month.

[click]
In June Harbour still carried 7,000 more boardings than River.
</Notes>
```

To show how far Harbour fell after April instead, change the two props and the cue:

```mdx
  takeaway="Harbour lost 8,000 boardings from April to June."
  compare={{ from: { series: "Harbour", x: "Apr" }, to: { series: "Harbour", x: "Jun" } }}
```

### `compare` on `column-growth`

`compare` takes the labels of two columns, `from` before `to`, and a `change`. Without it the
chart compares the first and last columns as a relative change. The last click turns the `to`
column to the highlight colour, leaves the `from` column at full strength and dims the rest, so
every period stays in view. The callout reads `<change> <from> to <to>`.

| `change` | Prints | Rule |
| --- | --- | --- |
| `"relative"` (the default) | `+150%`, a whole percent | `from` must be above 0: growth from zero is undefined |
| `"absolute"` | `+18k`, with the chart's `prefix` and `suffix` | Any values |
| `"points"` | `+4.2 pts` | Needs `suffix="%"` |

Equal values print `No change`, with or without `compare`. A change that rounds to zero gets up
to two more decimal places (`1000` to `1001` prints `+0.1%`), then `<` the smallest step
(`+<0.01%`). A decline keeps the fall colour.

A first column of 0 is allowed when the change is absolute or points, or when `from` names a later
column. It is an error if every column is 0.

A service that started from nothing needs an absolute change:

```mdx
---
title: The night ferry grew from nothing in four years.
---

import { DataTemplate } from "@steamfield/decks/kit";
import { NIGHT_SOURCE, NIGHT_TRIPS } from "../data/night-ferry";

<DataTemplate
  template="column-growth"
  build="focus"
  title="The night ferry grew from nothing in four years."
  takeaway="The night ferry carried 18,000 more trips in 2025 than in 2021."
  columns={NIGHT_TRIPS}
  compare={{ from: "2021", to: "2025", change: "absolute" }}
  suffix="k"
  source={NIGHT_SOURCE}
/>

<Notes>
The night service started in 2022, so 2021 carried no trips.

[click]
Four years on it carries 18,000 trips a year.
</Notes>
```

For values that are already percentages, compare in points. `build="together"` shows the change
on arrival:

```mdx
import { DataTemplate } from "@steamfield/decks/kit";
import { ON_TIME, ON_TIME_SOURCE } from "../data/on-time";

<DataTemplate
  template="column-growth"
  build="together"
  title="On-time departures rose 4.2 points after 2022."
  columns={ON_TIME}
  compare={{ from: "2022", to: "2025", change: "points" }}
  suffix="%"
  source={ON_TIME_SOURCE}
/>
```

### `takeaway`

`takeaway` is the heading shown with the comparison, up to 70 characters. On the last click it
rises and pushes `title` out of the same reserved space, so the plot does not move. Going back
restores the title. Without a `title` it rises into the empty heading space. With
`build="together"` it is the heading from the start and `title` never shows. The presenter window,
print and PDF show the heading for the click they are on.

Use `title` for what the chart shows before the comparison and `takeaway` for the conclusion. Make
the slide's frontmatter `title` and its `[click]` note cue match them.

### Errors

Names must match a label exactly. If a name matches nothing, the error lists the valid labels. If
two entries share the label, it asks you to rename one:

```text
line-trend compare.to.series must be one of "Harbour", "River", got "Ferry"
line-trend compare.from.x must be one of "Jan", "Feb", "Mar", "Apr", "May", "Jun", got "Dec"
column-growth compare.to must name one column, but "2023" labels 2 columns; rename one
```

The other errors name the rule they break:

| Mistake | Error |
| --- | --- |
| Both points differ in series and in x | `line-trend compare must be one series at two x labels, or two series at one x label, got ...` |
| Both points are the same | `line-trend compare must name two different points, got ...` |
| `focus` set with `compare` | `line-trend focus must be left out when compare is set, got 0` |
| `to` before or equal to `from` | `column-growth compare.to must name a column after compare.from "2023", got "2021"` |
| A relative change from a 0 column | `column-growth compare.change must be "absolute" when the from column is 0 (relative growth from zero is undefined), got "relative"`; for the first column, `column-growth columns[0].value must be a finite number above 0, got 0` |
| `points` without a percent suffix | `column-growth suffix must be "%" when compare.change is "points", got "k"` |
| An unknown change kind | `column-growth compare.change must be one of relative, absolute, points, got "percent"` |
| A build that does not exist | `line-trend build must be one of steps, focus, together, got "fast"` |
| `build` or `takeaway` on another template | `slope takeaway must be left out: only line-trend and column-growth take it, got ...` |

These show in the slide's error state. Some `build` mistakes also fail `decks build`,
`decks check` and the dev overlay with the slide's file and line: a value that is not a literal
string or not one of the three, or a `build` on a template without builds. That happens only on a
slide without `clicks:` in its frontmatter. The deck does not count a slide that sets `clicks:`, so
there only the error state reports it.

## Examples

On the docs site each example below plays live above its code; the slides are in
`examples/data-templates/slides/`.

### `line-trend`

The axis and the first line appear, then one more line per click. Each line draws from left to right with its name at its end. The last click highlights one series, dims the others and adds the `note` at a point on it. With `compare` set, it draws that comparison instead of highlighting a series.

```mdx demo="data-templates/line-trend"
<DataTemplate
  template="line-trend"
  at={0}
  title="Harbour ferry ridership fell after its spring peak."
  x={["Jan", "Feb", "Mar", "Apr", "May", "Jun"]}
  series={[
    { label: "Harbour", values: [10, 18, 50, 50, 46, 42] },
    { label: "River", values: [0, 14, 21, 27, 31, 35] },
  ]}
  suffix="k"
  note={{ x: 2, text: "Spring timetable" }}
  source="Monthly ferry boardings (000s). Illustrative figures"
/>
```

### `column-growth`

The columns grow from the baseline in time order with their values counting above them. The next click highlights the last column and prints the change from the first. With `compare` set, it prints the change between the two columns you name.

```mdx demo="data-templates/column-growth"
<DataTemplate
  template="column-growth"
  at={0}
  accent="violet"
  title="Ferry trips more than doubled from 2021 to 2025."
  columns={[
    { label: "2021", value: 20 },
    { label: "2022", value: 24 },
    { label: "2023", value: 29 },
    { label: "2024", value: 41 },
    { label: "2025", value: 50 },
  ]}
  suffix="k"
  source="Annual harbor ferry trips. Illustrative figures"
/>
```

### `waterfall`

The opening total appears first. The next click adds each change as a floating step joined to the one before, with rises in the highlight colour and falls in the theme's fall colour. The last click adds the closing total and dims every change but the largest.

```mdx demo="data-templates/waterfall"
<DataTemplate
  template="waterfall"
  at={0}
  title="Stock used half the cash float."
  start={{ label: "Opening", value: 160 }}
  changes={[
    { label: "Stock", value: -80 },
    { label: "Refunds", value: 35 },
    { label: "Postage", value: -20 },
  ]}
  end="Closing"
  prefix="$"
  source="School fair petty cash. Illustrative figures"
/>
```

### `stacked-bars`

Each click stacks one segment onto every column, from the bottom up, and names it once at the right. The last click highlights one segment and prints its value in each column.

```mdx demo="data-templates/stacked-bars"
<DataTemplate
  template="stacked-bars"
  at={0}
  title="Weekend riders drove the rise in ferry boardings."
  groups={["2022", "2023", "2024", "2025"]}
  segments={[
    { label: "Weekday", values: [52, 53, 52, 54] },
    { label: "Weekend", values: [18, 23, 34, 46] },
  ]}
  focus={1}
  suffix="k"
  source="Annual harbour ferry boardings. Illustrative figures"
/>
```

### `data-table`

The rows appear one after another. The next click highlights one cell, or one row, and dims the other rows.

```mdx demo="data-templates/data-table"
<DataTemplate
  template="data-table"
  at={0}
  title="South shipped 99.1% of orders on time."
  columns={["Region", "Orders", "On time"]}
  rows={[
    ["North", "8,420", "97.4%"],
    ["South", "10,850", "99.1%"],
    ["East", "6,740", "96.8%"],
    ["West", "9,220", "98.3%"],
  ]}
  highlight={{ row: 1, column: 2 }}
  source="October shipping log. Illustrative figures"
/>
```

### `slope`

The two columns appear and the lines between them draw from left to right. The next click highlights one row and prints its change beside its right-hand value.

```mdx demo="data-templates/slope"
<DataTemplate
  template="slope"
  at={0}
  title="The Harbour ferry gained 28 daily riders."
  from="2024"
  to="2025"
  rows={[
    { label: "Harbour", from: 28, to: 56 },
    { label: "Lake", from: 69, to: 65 },
    { label: "River", from: 44, to: 43 },
    { label: "Island", from: 18, to: 20 },
  ]}
  source="Average daily ferry ridership. Illustrative figures"
/>
```

### `funnel`

The bars appear in order, each centred under the last, with the share kept from the stage before printed in the gap between them. The next click highlights the step that kept the smallest share.

```mdx demo="data-templates/funnel"
<DataTemplate
  template="funnel"
  at={0}
  title="Only 40% of started applications were submitted."
  stages={[
    { label: "Registered", value: 2500 },
    { label: "Started", value: 1800 },
    { label: "Submitted", value: 720 },
    { label: "Approved", value: 612 },
  ]}
  source="City permit applications. Illustrative figures"
/>
```

### `quadrant`

Two midlines cross, then every item but the `focus` one moves out from the crossing to its place, where its name appears. The next click sends out the `focus` item in the highlight colour and dims the others.

```mdx demo="data-templates/quadrant"
<DataTemplate
  template="quadrant"
  at={0}
  title="Only live chat pairs high effort with high impact."
  x={{ low: "Lower effort", high: "Higher effort" }}
  y={{ low: "Lower impact", high: "Higher impact" }}
  items={[
    { label: "FAQ refresh", x: 0.19, y: 0.69 },
    { label: "Email macros", x: 0.15, y: 0.25 },
    { label: "Call routing", x: 0.86, y: 0.32 },
    { label: "Callback", x: 0.13, y: 0.57 },
    { label: "Live chat", x: 0.9, y: 0.76 },
  ]}
  focus={4}
  quadrants={["Quick wins", "Major projects", "Fill-ins", "Low return"]}
  source="Support planning exercise. Illustrative figures"
/>
```

### `scatter`

Two axes appear with a round number printed at each end, then the points drop onto their values from left to right. The next click draws the trend line if `trend` is set, turns the labelled points to the highlight colour, shows their names and dims the rest.

```mdx demo="data-templates/scatter"
<DataTemplate
  template="scatter"
  at={0}
  title="Longer ferry routes usually cost more."
  x="Route distance (km)"
  y="One-way fare (USD)"
  points={[
    { x: 2, y: 4 },
    { x: 4, y: 7 },
    { x: 6, y: 5 },
    { x: 8, y: 10 },
    { x: 10, y: 8 },
    { x: 11, y: 13 },
    { x: 13, y: 9 },
    { x: 15, y: 16 },
    { x: 17, y: 13 },
    { x: 19, y: 20 },
    { x: 20, y: 15 },
    { x: 23, y: 22 },
    { x: 25, y: 18 },
    { x: 28, y: 24 },
    { x: 30, y: 12, label: "Island Express" },
  ]}
  trend
  source="Regional ferry routes. Illustrative figures"
/>
```

### `gantt`

Each task has a row, and the bars grow along the time axis in order. The next click draws a line at `today`, if you set it, and highlights one task.

```mdx demo="data-templates/gantt"
<DataTemplate
  template="gantt"
  at={0}
  title="Sea trials are the next task to start."
  ticks={["May 4", "May 11", "May 18", "May 25", "Jun 1", "Jun 8"]}
  tasks={[
    { label: "Design review", start: 0, end: 1.75 },
    { label: "Dock work", start: 1.5, end: 3.5 },
    { label: "Sea trials", start: 3, end: 4.5 },
    { label: "Crew training", start: 4.1, end: 5.25 },
    { label: "Service launch", start: 5.5, end: 6 },
  ]}
  today={2.75}
  focus={2}
  source="Ferry commissioning schedule. Illustrative figures"
/>
```

### `heat-grid`

Each cell is tinted by where its value falls between the lowest and the highest in the data. The tints appear from the highest cell outward. The next click rings one cell and dims everything else except its row and column headings.

```mdx demo="data-templates/heat-grid"
<DataTemplate
  template="heat-grid"
  at={0}
  title="Riverside draws the most riders on Saturdays."
  columns={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]}
  rows={[
    { label: "Market", values: [102, 112, 126, 145, 174, 208] },
    { label: "Library", values: [92, 103, 114, 134, 155, 187] },
    { label: "Oak Park", values: [84, 97, 116, 133, 168, 202] },
    { label: "East Pier", values: [72, 86, 102, 121, 152, 192] },
    { label: "Riverside", values: [78, 88, 108, 133, 176, 248] },
  ]}
  focus={{ row: 4, column: 5 }}
  source="Boardings by stop and day. Illustrative figures"
/>
```

### `progress-goal`

The bar fills toward the goal marker while the value and the share of the goal count up with it. The marker briefly lengthens when the goal is met and shortens when it is not.

```mdx demo="data-templates/progress-goal"
<DataTemplate
  template="progress-goal"
  at={1}
  title="Ferry trips reached 84% of the monthly goal."
  label="Ferry trips"
  value={840}
  goal={1000}
  source="June ferry operations. Illustrative figures"
/>
```

### `market-size`

Each click grows a circle out of the middle of the one before, with its name and value beside it on a leader line. The last and smallest is in the highlight colour.

```mdx demo="data-templates/market-size"
<DataTemplate
  template="market-size"
  at={0}
  title="Harbor commutes are 10% of ferry trips."
  markets={[
    { label: "All ferry trips", value: 900 },
    { label: "Harbor crossings", value: 360 },
    { label: "Harbor commutes", value: 90 },
  ]}
  suffix="k"
  source="Annual ferry boardings. Illustrative figures"
/>
```

### `mekko`

The columns appear, each as wide as its share of the whole and split into cells by its own mix. The next click highlights one cell and prints its share of its column.

```mdx demo="data-templates/mekko"
<DataTemplate
  template="mekko"
  at={0}
  title="Commuters take 67% of Harbor trips."
  segments={["Commuters", "Visitors", "Other"]}
  columns={[
    { label: "Harbor", values: [48, 18, 6] },
    { label: "River", values: [12, 24, 6] },
    { label: "Island", values: [8, 15, 5] },
  ]}
  focus={{ column: 0, segment: 0 }}
  suffix="k"
  source="Ferry trips by route, 2025. Illustrative figures"
/>
```

## Choose a template

Choose by the sentence in the slide's headline rather than by the shape of the data, because a
presentation chart makes one point. This table covers the data templates here and the
[motion templates](motion-templates.md) that show a figure, so `bar-board` is listed under
rankings even though it is a motion template.

A data template and most motion templates take a slide on their own, and the kit frames that slide
([placement](motion-templates.md#placement)). `lower-third` sits over its slide and `photo-reveal`
fills it. The last column assumes `at={0}`; a higher `at` moves every step later by that many
clicks.

| The headline says | Use | Data it needs | What you can change | Limits | On arrival, then each press |
| --- | --- | --- | --- | --- | --- |
| It went up, down or flat over time; compare two months, or two series in one month | `line-trend` | `x` labels, `series` | `compare`, `build`, `takeaway`, `focus`, `note` | 1 to 4 series, 2 to 24 x labels, 8 printed | The axis and first line, then one line per press, then the highlight. `build="focus"`: every line, then the highlight |
| It grew this much across a few periods; what changed after 2023 | `column-growth` | `columns` in time order | `compare` (any two columns, relative, absolute or points), `build`, `takeaway` | 2 to 8 columns; a relative change needs a `from` above 0 | The columns grow, then the change prints |
| This one leads the ranking; a runner-up, a leaderboard, a scoreboard of rows | `bar-board` | `rows` largest first, `source` | `highlight` (any row by name), `build` | 2 to 6 rows, values at least 0 | The bars grow, then the leader, or the row `highlight` names, is highlighted. `build="together"`: both on arrival |
| One number changed from before to after | `stat-compare` | `from`, `to`, `label` | `suffix` | One pair, same unit | The before value, an arrow, the after value counting up with the signed change |
| These groups changed between two moments | `slope` | `from`, `to` headings, `rows` | `focus` | 2 to 7 rows | Both columns and their lines, then the `focus` row and its change |
| Two ways of working, side by side | `comparison-split` | `left`, `right` | the points | Up to 4 points a side | The left side, then the divider and the right side |
| The same chart, before and after the data changed | `ChartSteps` ([kit.md](kit.md)) | an OpenChart spec per step | anything the spec encodes | Stable identities, compatible encodings | The first spec, then the next data per press |
| This is how last year's number became this year's | `waterfall` | `start`, `changes`, `end` | the changes | 1 to 6 changes, totals at least 0 | The opening total, then the changes, then the closing total and the largest change highlighted |
| The total moved, and this part of it is why | `stacked-bars` | `groups`, `segments` | `focus`, `normalize` | 2 to 6 groups, 2 to 5 segments | The first segment, then one per press, then the `focus` segment |
| This segment of this group is the biggest part | `mekko` | `segments`, `columns` | `focus` | 2 to 5 columns, 2 to 4 segments | The columns and their mix, then the `focus` cell |
| These parts make one whole | `donut-build` | `segments` | `prefix`, `suffix` | 2 to 5 segments | The first arc, then one arc per press, each named on the ring |
| This one number is the main point | `stat-burst` | `value`, `label` | `prefix`, `suffix` | One number | The number counts up inside a ring, which stops at the value for a percentage |
| A short scoreboard of results | `metric-grid` | `metrics` | each metric's `suffix` | 2 to 4 tiles | Every tile counts up |
| One in four people | `icon-array` | `filled`, `total`, `label` | | Up to 100 icons | The icons, with the first `filled` in the highlight colour |
| We are this far toward the target | `progress-goal` | `label`, `value`, `goal` | | One measure | The goal marker, then the bar fills |
| This is where people drop out | `funnel` | `stages` | | 2 to 6 stages, never increasing | The stages, then the step that kept the smallest share |
| These are the exact figures, and this one matters | `data-table` | `columns`, `rows`, `highlight` | `highlight` | 2 to 7 rows, 14 characters a cell | The rows, then the highlighted cell or row |
| The pattern peaks here | `heat-grid` | `columns`, `rows`, `focus` | `focus` | 2 to 8 columns, 2 to 7 rows | The grid fills, then one cell is ringed |
| These two measures move together, except here | `scatter` | `x`, `y`, `points` | `trend`, point labels | 3 to 40 points, 5 labelled | The points, then the trend line and named points |
| Only this option is in the best corner | `quadrant` | `x`, `y`, `items` | `focus`, `quadrants` | 2 to 8 items | Every item but the `focus` one, then that item |
| This task is next, or late | `gantt` | `ticks`, `tasks` | `today`, `focus` | 2 to 7 tasks | The tasks, then today and the `focus` task |
| The part of the market we can reach is this big | `market-size` | `markets` | | 2 or 3 markets | One circle per press, the smallest in the highlight colour |
| A process or a history the speaker walks through | `process-flow`, `timeline-sweep` | `steps` or `events` | | Up to 5 steps, 6 events | One step or event per press; `process-flow` highlights the newest step |
| A map, a flow between stages, small multiples, a dense cloud | `OpenChart` ([kit.md](kit.md)) | an OpenChart spec | anything the spec encodes | | The finished chart |

"Show before and after" depends on what changed:

| What you have | First suggestion | What to confirm |
| --- | --- | --- |
| A single measure at two dates | `stat-compare` | The same unit and denominator; the signed difference |
| Several groups at two dates | `slope` | The same groups, a shared scale, the group to highlight |
| Two alternative workflows | `comparison-split` | Matched points; the left first and the right on the next press |
| Two snapshots of the same chart | `ChartSteps` | Stable identities and compatible encodings |
| One series at two dates inside a longer trend | `line-trend` with `compare` | Both dates are in `x`; the other months stay visible |
| Two periods out of several | `column-growth` with `compare` | Absolute, relative or points; a relative change from 0 is undefined |

Use a data template to make one point in a few clicks. Use `OpenChart` or `ChartSteps` for a chart
you show whole or step through by filter: anything with a legend, more than four series, a map, a
sankey or data too dense to label directly. Build a custom stage only for a one-off scene.

Give a chart its own slide. State its main point in `title` or in the slide's headline, not both,
and time the last click to the sentence where the speaker says it. Two data templates in a row are
fine, but five in a row are too many for a talk.

## Theme tokens

Every colour, weight and dimming level a template uses is a token in the theme's `data` group. Set
them in the deck's `theme.json` to restyle all fourteen templates at once, with no CSS and no
change to any slide:

```json
{
  "data": {
    "accent": "violet",
    "neutral": "slate",
    "radius": "14px",
    "title-weight": "600",
    "step-back": "0.3"
  }
}
```

The defaults are the `planes` theme's, with those of a deck that names no theme in brackets where
they differ.

| Token | What it styles | Default |
| --- | --- | --- |
| `accent` | The highlight hue when a template has no `accent` prop | `cyan` |
| `neutral` | The hue of tinted fills that are not highlighted (stack segments, mekko cells) | `slate` |
| `panel` | The panel's background | the canvas, so no panel shows (the theme's surface) |
| `radius` | The panel's corner | `0` |
| `title`, `title-weight` | The title's colour and weight | the chart title colour, `780` (`800`) |
| `value`, `value-weight` | Printed values | the primary text colour, `720` (`700`) |
| `label`, `label-weight` | Category names, axis ticks and row labels | the chart text colour, `560` (`500`) |
| `source` | The credit line | the muted text colour |
| `mark` | Bars, lines and dots before the highlight | a grey violet (the muted text colour) |
| `fall` | A falling step in `waterfall` | the rose ramp |
| `rule`, `baseline` | Hairlines and the axis line | the theme's rule and chart axis |
| `mark-width`, `mark-cap` | How much of its slot a column fills, and the widest it gets, in `em` | `72%`, `7em` (`44%`, `5.5em`) |
| `mark-radius` | The corners of a column's free end | `0.3em` (`0`) |
| `line-weight` | How much heavier than the classic line the highlighted line is drawn, as a number | `1.5` (`1`) |
| `step-back` | The opacity of dimmed marks: the other marks once one is highlighted, and `market-size`'s outer circles throughout | `0.45` (the theme's `dim`) |
| `text-step-back` | The opacity of dimmed text: their values and labels, and `quadrant`'s axis ends and corner names throughout | `0.72` (`0.6`) |

A value may point at another token (`"{text.primary}"`, `"{ramps.rose.3}"`), and the two hues
take a hue name. Each token is also a CSS variable, `--od-data-<token>`, which a deck component
can use to match the charts.

The charts also follow the rest of `theme.json`: the fonts, the six ramps and a light or dark
surface. [kit.md](kit.md) covers the theme file, and [themes.md](themes.md) the built-in themes.

## Check the slide

- `decks shot <deck> <slide> <click>` writes a still of one click.
- `decks film <deck> <slide> [click]` writes a contact sheet of the motion on one click.
- `decks inspect <deck> --every-click` reports text that overflows at arrival and at every click,
  not only the last.

[cli.md](cli.md) covers all three. Look at every click from across the room. On arrival you should
be able to read the data and its names without explanation. On the last click you should be able to
read the main point, the highlighted mark and its value, with nothing else competing with them.

## Write a custom template

Each template is a few readable files, and the package ships their sources in
`docs/data-templates/`, next to this page. When no template fits:

1. Copy the closest one into the deck's `components/data-templates/`, with its CSS and the shared
   files it imports with `./` (`chart-frame`, `validate`, `value-plot` and the rest).
2. Copy what it imports from `../motion-templates/` into `components/motion-templates/`.
3. Change the copy. It runs as it is, because every other import is already a public one.

Every template times its motion with `useTemplateMotion(at, entrance, steps)`. The entrance plays
on click `at` or on arrival, and each step plays on the next click. Write every tween as a
`fromTo`. Read colours from `theme().data` in a timeline and from the `--od-data-*` variables in
CSS, so the copy still follows the theme. [motion.md](motion.md) covers the pieces.

