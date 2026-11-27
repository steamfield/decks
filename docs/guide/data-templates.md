# Data templates

A data template is one of fourteen finished presentation charts you fill in: pick one, give it
the figures and the finding, and it builds the chart on clicks and finishes on the one mark the
slide is about. It takes its colours, type and timing from the deck's theme and motion tokens.
It needs no chart spec, no CSS, no scales and no timeline code. Put the tag on a slide by
itself, as in the examples below: the kit stylesheet frames a slide around it. Inside an
`od-slide` wrapper it keeps that layout's frame instead and renders small.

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

- `title`: the finding the chart supports, as a sentence of up to 70 characters, shown as the
  panel's heading. Leave it out only when the slide's own headline already says it.
- `source`: the credit line under the chart, up to 60 characters. It is required.
- `at`: the click its first beat plays on. `0`, the default, plays it when the slide arrives,
  after the slide transition.
- `accent`: a theme hue (`cyan`, `amber`, `rose`, `emerald`, `violet`, `slate`) for the focus.
  Never a raw colour. The default is the theme's `data.accent`.

Templates that print values also take `prefix` and `suffix`, up to 8 characters each (`"$"`,
`"k"`, `"%"`).

Every template has the same shape in time. Build beats add the marks. The last beat is the
focus: one mark holds the accent, the others step back, and the label or note that says why
lands. Colour is kept for the focus and for what a sign means (a rise, a fall), and there are no legends, gridlines or drop
shadows: every label sits beside the thing it names. A value's mark (a bar, a fill, a counter)
never overshoots, so the picture never shows a number the data does not have.

Like every motion component, a template steps with clicks and reverses when you go back. The
presenter window, the overview, print, PDF export and instant motion all show its finished pose
for the click. Each mark is named for a screen reader with its label and value, and the focus
mark is announced as current.

## The templates

| Template | Use it for | What the audience sees | Props |
| --- | --- | --- | --- |
| `line-trend` | Change over time, one to four series | An axis and one line per click, each wiping in from the left with its name at its end. The last click turns one series to the accent, steps the others back and lands a note at a point on it. | `x` (2 to 24 labels), `series` (`{ label, values }[]`, 1 to 4), `focus?`, `note?` (`{ x, text }`), `prefix?`, `suffix?` |
| `column-growth` | Growth across a few periods | Columns grow from the baseline in time order with their values counting above them. The next click turns the last column to the accent and prints the change from the first to the last. | `columns` (`{ label, value }[]`, 2 to 8, in time order), `prefix?`, `suffix?` |
| `waterfall` | How a start becomes an end | The opening total stands. The next click adds each change as a floating step joined to the one before, rises in the accent and falls in the theme's fall colour. The last click lands the closing total and steps every change but the largest back. | `start` (`{ label, value }`), `changes` (`{ label, value }[]`, 1 to 6, signed), `end` (the closing label), `prefix?`, `suffix?` |
| `stacked-bars` | A total and its mix across groups | One segment per click stacks onto every column from the bottom, named once at the right. The last click turns one segment to the accent and prints its value in each column. | `groups` (2 to 6 labels), `segments` (`{ label, values }[]`, 2 to 5), `normalize?`, `focus?`, `prefix?`, `suffix?` |
| `data-table` | Exact values with one that matters | A full-width table whose rows arrive in a cascade. The next click turns one cell, or one row, to the accent and steps the other rows back. | `columns` (2 to 6 headings), `rows` (2 to 7 rows of text cells), `highlight` (`{ row, column? }`; `column` from 1, since column 0 is the row label; leave it out to highlight the row) |
| `slope` | Before and after across categories | Two columns of values joined by lines that draw from left to right. The next click turns one row to the accent and prints its change beside its right-hand value. | `from`, `to` (the two headings), `rows` (`{ label, from, to }[]`, 2 to 7), `focus?`, `prefix?`, `suffix?` |
| `funnel` | Drop-off through stages | Bars for each stage arrive in order, each centred under the last, with the share that carried through printed in the gap between them. The next click turns the step that kept the smallest share to the accent. | `stages` (`{ label, value }[]`, 2 to 6, never increasing), `prefix?`, `suffix?` |
| `quadrant` | Position on two dimensions | Two midlines, the axis ends and the quadrant names, then every item but one. The next click lands the last item in the accent and steps the others back. | `x`, `y` (`{ low, high }`), `items` (`{ label, x, y }[]`, 2 to 8, `x` and `y` from 0 to 1), `focus?`, `quadrants?` (four names) |
| `scatter` | Relationship between two measures | Two axes with their round ends printed, then the points. The next click draws the trend line and names up to five points in the accent while the rest step back. | `x`, `y` (the measures' names), `points` (`{ x, y, label? }[]`, 3 to 40, at most 5 labelled), `trend?` |
| `gantt` | Tasks over time | A row per task, its bar growing along a shared time axis in order. The next click drops a line at today and turns one task to the accent. | `ticks` (2 to 12 column labels), `tasks` (`{ label, start, end }[]`, 2 to 7, in tick units), `today?`, `focus?` |
| `heat-grid` | A pattern across a grid | A table of cells that fill row by row, each tinted by its value from the lowest to the highest in the data. The next click rings one cell and lifts its row and column headings. | `columns` (2 to 8 headings), `rows` (`{ label, values }[]`, 2 to 7), `focus` (`{ row, column }`), `prefix?`, `suffix?` |
| `progress-goal` | Actual against a target | The goal marker and its caption appear, then a bar fills toward it while the value and the share of the goal count up. | `label`, `value`, `goal`, `prefix?`, `suffix?` |
| `market-size` | Orders of magnitude, nested | One circle per click, each inside the one before and sized by area, with its name and value on a leader beside it. The last and smallest takes the accent. | `markets` (`{ label, value }[]`, 2 or 3, largest first), `prefix?`, `suffix?` |
| `mekko` | Size and mix together | Columns as wide as their share of the whole, each split into cells by its own mix. The next click turns one cell to the accent and prints its share of its column. | `segments` (2 to 4 names), `columns` (`{ label, values }[]`, 2 to 5), `focus` (`{ column, segment }`), `prefix?`, `suffix?` |

The figures come from the deck's `data/*.ts`, with their query in `data-sources.md`, the same
as every other figure on a slide.

### Clicks

| Template | Clicks, from `at` |
| --- | --- |
| `line-trend` | one per series, then the focus |
| `column-growth` | 2 |
| `waterfall` | 3 |
| `stacked-bars` | one per segment, then the focus |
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

With a literal `template` and literal lists in the MDX the deck counts these clicks itself,
whether the slide imports `DataTemplate` or a file in `components/` re-exports it from
`@steamfield/decks/kit`. When the data comes from a data module, or the template sits inside a
deck component, set `clicks:` in the slide's frontmatter.

### Limits

A slide has room for only so much, so each template refuses data it cannot draw well and says
which value was wrong: too many rows, a label past its limit, a negative where the chart starts
at zero, a focus that points at nothing. The limits are in the table above and, exactly, in the
types (`DataTemplateProps`). Three are worth knowing before you pick:

- Labels on a shared axis get shorter as the columns multiply: 12 characters at two or three
  columns, 5 or 6 at eight.
- `quadrant` and `scatter` place a name beside its point and do not move names apart. Two named
  points that sit close together need shorter names or one name fewer.
- The frame is fixed. A viewer's text-size setting above the default and values that format very
  wide (`"$1,250,000.00"`) can crowd a chart; round the figures and put the unit in the suffix.

## Template by template

On the docs site each example below plays live above its code; the slides are in
`examples/data-templates/slides/`.

### `line-trend`

An axis and one line per click, each wiping in from the left with its name at its end. The last click turns one series to the accent, steps the others back and lands a note at a point on it.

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

Columns grow from the baseline in time order with their values counting above them. The next click turns the last column to the accent and prints the change from the first to the last.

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

The opening total stands. The next click adds each change as a floating step joined to the one before, rises in the accent and falls in the theme's fall colour. The last click lands the closing total and steps every change but the largest back.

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

One segment per click stacks onto every column from the bottom, named once at the right. The last click turns one segment to the accent and prints its value in each column.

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

A full-width table whose rows arrive in a cascade. The next click turns one cell, or one row, to the accent and steps the other rows back.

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

Two columns of values joined by lines that draw from left to right. The next click turns one row to the accent and prints its change beside its right-hand value.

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

Bars for each stage arrive in order, each centred under the last, with the share that carried through printed in the gap between them. The next click turns the step that kept the smallest share to the accent.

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

Two midlines, the axis ends and the quadrant names, then every item but one. The next click lands the last item in the accent and steps the others back.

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

Two axes with their round ends printed, then the points. The next click draws the trend line and names up to five points in the accent while the rest step back.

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

A row per task, its bar growing along a shared time axis in order. The next click drops a line at today and turns one task to the accent.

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

A table of cells that fill row by row, each tinted by its value from the lowest to the highest in the data. The next click rings one cell and lifts its row and column headings.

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

The goal marker and its caption appear, then a bar fills toward it while the value and the share of the goal count up.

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

One circle per click, each inside the one before and sized by area, with its name and value on a leader beside it. The last and smallest takes the accent.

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

Columns as wide as their share of the whole, each split into cells by its own mix. The next click turns one cell to the accent and prints its share of its column.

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

## Which chart for which point

A presentation chart makes one point. Pick the template by the sentence the slide's headline
makes, not by the shape of the data.

| The headline says | Use |
| --- | --- |
| It went up, down or flat over time | `line-trend` |
| It grew this much across a few periods | `column-growth` |
| This is how last year's number became this year's | `waterfall` |
| The total moved, and this part of it is why | `stacked-bars` |
| These are the exact figures, and this one matters | `data-table` |
| This one changed most between two moments | `slope` |
| This is where people drop out | `funnel` |
| Only this option sits in the good corner | `quadrant` |
| These two measures move together, except here | `scatter` |
| This task is next, or late | `gantt` |
| The pattern peaks here | `heat-grid` |
| We are this far toward the target | `progress-goal` |
| The slice we can reach is this big | `market-size` |
| This segment of this group is where the size is | `mekko` |
| This one leads the ranking | `bar-board` (a [motion template](motion-templates.md)) |
| These parts make one whole | `donut-build` |
| One number, or one before and after | `stat-burst`, `stat-compare`, `metric-grid` |
| One in four people | `icon-array` |
| A map, a flow between stages, small multiples, a dense cloud | `OpenChart` ([kit.md](kit.md)) |

A data template carries one finding with a build. `OpenChart` and `ChartSteps` carry a chart you
show whole or step through by filter: anything with a legend, more series than four, a map, a
sankey or data too dense to label directly.

Give a chart its own slide, state the finding in `title` or in the slide's headline (not both),
and let the last click be the one the speaker lands their sentence on. Two data templates in a
row is a section of evidence; five is a report.

## Theming data templates

Every colour, weight and step-back level a template uses is a token in the theme's `data`
group, so a deck restyles all fourteen at once from its `theme.json`, with no CSS and no change
to any slide:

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

| Token | What it styles | Default |
| --- | --- | --- |
| `accent` | The hue the focus takes when a template has no `accent` prop | `cyan` |
| `neutral` | The hue of tinted fills that are not the focus (stack segments, mekko cells) | `slate` |
| `panel` | The panel's background | the theme's surface |
| `radius` | The panel's corner | `0` |
| `title`, `title-weight` | The finding's colour and weight | the chart title colour, `800` |
| `value`, `value-weight` | Printed values | the primary text colour, `700` |
| `label`, `label-weight` | Category names, axis ticks and row labels | the chart text colour, `500` |
| `source` | The credit line | the muted text colour |
| `mark` | Bars, lines and dots before the focus | the muted text colour |
| `fall` | A falling step in `waterfall` | the rose ramp |
| `rule`, `baseline` | Hairlines and the axis line | the theme's rule and chart axis |
| `step-back` | The opacity quiet marks sit at: the other marks on the focus beat, and `market-size`'s outer circles throughout | the theme's `dim` |
| `text-step-back` | The opacity quiet text sits at: their values and labels, and `quadrant`'s axis ends and corner names throughout | `0.6` |

A value may point at another token (`"{text.primary}"`, `"{ramps.rose.3}"`), and the two hues
take a hue name. Each token is also a CSS variable, `--od-data-<token>`, for a deck component
that should match. The rest of the theme carries through as well: the fonts, the six ramps and
a light or dark surface set once in `theme.json` restyle the charts with everything else.
[kit.md](kit.md) covers the theme file.

## Check it

`decks shot <deck> <slide> <click>` writes a still of one click and `decks film <deck> <slide>
[click]` a contact sheet of a beat (see [cli.md](cli.md)). Look at the last click from across
the room: the finding, the accent mark and its value should be readable, and nothing else
should compete with them.

## Writing your own

Each template is a few readable files. The package ships their sources in
`docs/data-templates/`, next to this page. When no template fits, copy the closest one into the
deck's `components/` together with the shared files it imports from the same folder
(`chart-frame`, `validate`, `value-plot` and the rest, each with its CSS) and
`docs/motion-templates/format-number.ts`. Import `DataProps` from `@steamfield/decks/kit`
in place of `data-template-props`, `useSlide` from `@steamfield/decks`, and the rest from
`@steamfield/decks/kit` and `@steamfield/decks/motion`, then change it. `useTemplateMotion(at, entrance, steps)` is the rule
every template uses: the first beat on click `at` or on arrival, each step on the next click,
every tween a `fromTo`. Read colours from `theme().data` in a timeline and from the
`--od-data-*` variables in CSS, so the copy stays themeable. [motion.md](motion.md) covers the
pieces.

