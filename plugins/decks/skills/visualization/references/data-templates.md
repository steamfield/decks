# Data templates

Import `DataTemplate` from `@steamfield/decks/kit` to put a ready-made chart on a slide.
Pick a `template`, supply its data and a required `source` credit (up to 60 characters),
and state the finding in either the slide headline or `title` (up to 70 characters).
The chart builds one beat per click starting at `at` (0 plays on arrival) and ends on a
focus that takes the optional `accent` theme hue. Each template's source ships in the
package at `docs/data-templates/<name>.tsx`.

## Which template for which point

| The claim | Template |
| --- | --- |
| One or more series changed over time. | `line-trend` |
| The value grew or fell by this much across a few periods. | `column-growth` |
| These gains and losses drove the change from A to B. | `waterfall` |
| These groups gained or lost between two dates. | `slope` |
| This part makes up more of the total in some groups. | `stacked-bars` |
| This group is bigger, and its mix differs. | `mekko` |
| This market is a fraction of the larger one. | `market-size` |
| We reached this share of the target. | `progress-goal` |
| The largest share of people dropped out at this stage. | `funnel` |
| This task starts next or runs past today. | `gantt` |
| This option sits in the high-impact, low-effort quadrant. | `quadrant` |
| These two measures move together, with a few exceptions. | `scatter` |
| This exact value is the one to read. | `data-table` |
| The pattern across rows and columns peaks here. | `heat-grid` |
| This one leads the ranking, or this runner-up matters. | `bar-board` (motion template, `highlight` names the row) |
| One number changed from before to after. | `stat-compare` (motion template) |
| These parts make one whole. | `donut-build` (motion template) |
| The talk turns on one number. | `stat-burst` (motion template) |
| The same chart changes between two snapshots. | `ChartSteps` |

For "show before and after", match the input: one measure at two dates is `stat-compare` (confirm the same unit and denominator), several groups at two dates is `slope` (same groups, shared scale), two alternative workflows is `comparison-split` (matched points), two snapshots of one chart is `ChartSteps` (stable identities), and two points inside a longer trend is `line-trend` or `column-growth` with `compare`. The installed guide's "Find a template by intent" section in `docs/guide/data-templates.md` lists data, edits, limits and what each press shows for every template.

The examples use illustrative figures. On a deck, take the figures from `data/*.ts` and
record the query in `data-sources.md`. Use a theme hue for `accent` (`cyan`, `amber`, `rose`,
`emerald`, `violet` or `slate`). The default comes from `data.accent` in the theme. Where a
template prints numeric values, `prefix` and `suffix` can each be up to 8 characters.

Click totals below include the first beat, which can play on arrival. The last beat plays at
`at + beats - 1`. The deck counts inline tags with a literal `template` and, for variable builds,
a literal `series`, `segments` or `markets` list. A `build="focus"` or `"together"` has a fixed
count and needs no literal list. Otherwise set `clicks:` in the slide frontmatter when one of
those counted lists comes from a data module or the tag lives inside a deck component; `decks
check` then fails a `clicks:` below a countable last beat and prints a note for a list it cannot
count.
Indexes start at zero. Keep numbers finite and labels nonblank. Values outside a template's
limits throw an error naming the offending prop.

## Trends and changes

| Template | When to use it and what to supply | Example |
| --- | --- | --- |
| `line-trend` | Show change over time. Give `x` 2–24 ordered labels. At most eight are printed and they share the axis: 12 characters at 3 shown, 10 at 4, 6 at 6, 5 at 7 or 8. Give `series` 1–4 `{ label, values }` entries with labels up to 16 characters and one nonnegative value per `x` label. At least one value must be positive. Optional `focus` picks the series (default 0) and `note` gives an `x` index and up to 40 characters of `text`. Optional `compare`, `build` and `takeaway` are below. One beat per series, then focus (2–5 beats); `build="focus"` 2, `"together"` 1. | `<DataTemplate template="line-trend" title="Harbour ferry ridership fell after its spring peak." x={["Jan", "Feb", "Mar", "Apr", "May", "Jun"]} series={[{ label: "Harbour", values: [10, 18, 50, 50, 46, 42] }, { label: "River", values: [0, 14, 21, 27, 31, 35] }]} suffix="k" note={{ x: 2, text: "Spring timetable" }} source="Monthly ferry boardings (000s). Illustrative figures" />` |
| `column-growth` | Show the first-to-last change across a few periods. Give `columns` 2–8 `{ label, value }` entries in time order with nonnegative values and a positive first value. Labels fit up to 12 characters at 3 columns, 10 at 4 and 5 at 8. The exact limit is `min(12, floor(40 / column count))`. Optional `compare` picks the two columns and the change kind; a zero first column is then allowed unless the change is relative from it. Two beats, columns then net change; `build="together"` 1. | `<DataTemplate template="column-growth" accent="violet" title="Ferry trips more than doubled from 2021 to 2025." columns={[{ label: "2021", value: 20 }, { label: "2025", value: 50 }]} suffix="k" source="Annual harbor ferry trips. Illustrative figures" />` |
| `waterfall` | Show how a total changed. Give `start` a `{ label, value }` with a positive value, `changes` 1–6 signed nonzero entries of that shape and `end` the computed total's label. Keep every running total at least zero. Label length follows the `column-growth` limit, counting the opening and closing columns too (10 characters at 4 columns, 5 at 8). Three beats, opening total, changes, then closing total and largest driver. | `<DataTemplate template="waterfall" title="Stock used half the cash float." start={{ label: "Opening", value: 160 }} changes={[{ label: "Stock", value: -80 }, { label: "Refunds", value: 35 }]} end="Closing" prefix="$" source="School fair petty cash. Illustrative figures" />` |
| `slope` | Compare the same groups at two points in time. Give `from` and `to` headings of up to 12 characters each and `rows` 2–7 `{ label, from, to }` entries with labels up to 14 characters and nonnegative values. Optional `focus` picks the row (default 0). Two beats, both ends and their lines, then the focus row and its change. | `<DataTemplate template="slope" title="The Harbour ferry gained 28 daily riders." from="2024" to="2025" rows={[{ label: "Harbour", from: 28, to: 56 }, { label: "Lake", from: 69, to: 65 }]} source="Average daily ferry ridership. Illustrative figures" />` |

## Mix, scale and targets

| Template | When to use it and what to supply | Example |
| --- | --- | --- |
| `stacked-bars` | Compare totals and mix. Give `groups` 2–6 labels (12 characters at 2 groups, 6 at 6, with the `column-growth` limit) and `segments` 2–5 `{ label, values }` entries with labels up to 16 characters and one nonnegative value per group. Each group needs a positive total and the `focus` segment (default 0) needs a positive value. Use `normalize` for whole percentages of each group's total. One beat per segment, then focus (3–6 beats). | `<DataTemplate template="stacked-bars" title="Weekend riders drove the rise in ferry boardings." groups={["2022", "2025"]} segments={[{ label: "Weekday", values: [52, 54] }, { label: "Weekend", values: [18, 46] }]} focus={1} suffix="k" source="Annual harbour ferry boardings. Illustrative figures" />` |
| `mekko` | Show size by column width and mix within each column. Give `segments` 2–4 names of up to 14 characters and `columns` 2–5 `{ label, values }` entries with labels up to 10 characters and one nonnegative value per segment. Each column needs a positive total. Required `focus` takes a `{ column, segment }` for a positive cell. Two beats, widths and fills, then the focus cell. | `<DataTemplate template="mekko" title="Commuters take 67% of Harbor trips." segments={["Commuters", "Visitors", "Other"]} columns={[{ label: "Harbor", values: [48, 18, 6] }, { label: "River", values: [12, 24, 6] }]} focus={{ column: 0, segment: 0 }} suffix="k" source="Ferry trips by route, 2025. Illustrative figures" />` |
| `market-size` | Compare nested markets as circles sized by area. Give `markets` 2 or 3 `{ label, value }` entries with labels up to 20 characters and positive values, each smaller than the previous one. One beat per market (2 or 3 beats), with the smallest accented on the last beat. | `<DataTemplate template="market-size" title="Harbor commutes are 10% of ferry trips." markets={[{ label: "All ferry trips", value: 900 }, { label: "Harbor commutes", value: 90 }]} suffix="k" source="Annual ferry boardings. Illustrative figures" />` |
| `progress-goal` | Compare one actual value with a target. Supply a `label` of up to 24 characters, a nonnegative `value` and a positive `goal`. One beat for the goal marker and the fill to the actual value. | `<DataTemplate template="progress-goal" at={1} title="Ferry trips reached 84% of the monthly goal." label="Ferry trips" value={840} goal={1000} source="June ferry operations. Illustrative figures" />` |

## Stages and schedules

| Template | When to use it and what to supply | Example |
| --- | --- | --- |
| `funnel` | Show where people drop out. Give `stages` 2–6 `{ label, value }` entries in process order with labels up to 16 characters and positive values that never increase. Two beats, stages and step rates, then the largest percentage drop between stages. | `<DataTemplate template="funnel" title="Only 40% of started applications were submitted." stages={[{ label: "Registered", value: 2500 }, { label: "Started", value: 1800 }, { label: "Submitted", value: 720 }]} source="City permit applications. Illustrative figures" />` |
| `gantt` | Show tasks along a shared schedule. Give `ticks` 2–12 labels of up to 6 characters and `tasks` 2–7 `{ label, start, end }` entries with labels up to 18 characters and `0 <= start < end <= ticks.length`. Optional `today` ranges from 0 to `ticks.length`. All three positions use tick units. Optional `focus` picks the task (default 0). Two beats, tasks then today and focus. | `<DataTemplate template="gantt" title="Sea trials are the next task to start." ticks={["May 4", "May 11", "May 18", "May 25", "Jun 1"]} tasks={[{ label: "Dock work", start: 1.5, end: 3.5 }, { label: "Sea trials", start: 3, end: 4.5 }]} today={2.75} focus={1} source="Ferry commissioning schedule. Illustrative figures" />` |

## Relationships

| Template | When to use it and what to supply | Example |
| --- | --- | --- |
| `quadrant` | Place options along two low-to-high dimensions. Give `x` and `y` each a `{ low, high }` with names up to 14 characters. Give `items` 2–8 `{ label, x, y }` entries with labels up to 14 characters and coordinates from 0 to 1. Optional `quadrants` takes four names up to 16 characters in top-left, top-right, bottom-left, bottom-right order. Two beats, axes and comparison items, then the `focus` item (default 0). | `<DataTemplate template="quadrant" title="Only live chat pairs high effort with high impact." x={{ low: "Lower effort", high: "Higher effort" }} y={{ low: "Lower impact", high: "Higher impact" }} items={[{ label: "FAQ refresh", x: 0.19, y: 0.69 }, { label: "Live chat", x: 0.9, y: 0.76 }]} focus={1} source="Support planning exercise. Illustrative figures" />` |
| `scatter` | Show how two measures relate. Name `x` and `y` in up to 24 characters each. Give `points` 3–40 `{ x, y, label? }` entries with at least two distinct values per axis and at most five labels of up to 14 characters. Set `trend` to `true` when every point is unlabeled. Two beats, axes and points, then the named points and optional least-squares line. | `<DataTemplate template="scatter" title="Longer ferry routes usually cost more." x="Route distance (km)" y="One-way fare (USD)" points={[{ x: 2, y: 4 }, { x: 8, y: 10 }, { x: 15, y: 16 }, { x: 28, y: 24 }, { x: 30, y: 12, label: "Island Express" }]} trend source="Regional ferry routes. Illustrative figures" />` |

## Grids and exact values

| Template | When to use it and what to supply | Example |
| --- | --- | --- |
| `data-table` | Show exact values and highlight a row or cell. Give `columns` 2–6 headings and `rows` 2–7 lists with one text cell per column. Headings and cells have a 14-character limit. Give `highlight` a `row` and optionally a `column` from 1 to the last column (column 0 holds the row label). Two beats, rows then highlight. | `<DataTemplate template="data-table" title="South shipped 99.1% of orders on time." columns={["Region", "Orders", "On time"]} rows={[["North", "8,420", "97.4%"], ["South", "10,850", "99.1%"]]} highlight={{ row: 1, column: 2 }} source="October shipping log. Illustrative figures" />` |
| `heat-grid` | Show a pattern across two categories. Give `columns` 2–8 headings of up to 6 characters and `rows` 2–7 `{ label, values }` entries with labels up to 12 characters and one nonnegative value per column. Required `focus` takes a `{ row, column }`. Two beats, grid fill then focus cell. | `<DataTemplate template="heat-grid" title="Riverside draws the most riders on Saturdays." columns={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]} rows={[{ label: "Market", values: [102, 112, 126, 145, 174, 208] }, { label: "Riverside", values: [78, 88, 108, 133, 176, 248] }]} focus={{ row: 1, column: 5 }} source="Boardings by stop and day. Illustrative figures" />` |

## Change the comparison

Edit these props when the speaker asks for a different comparison or pacing; keep the template,
data, source and scale. Names resolve by exact label. An absent name throws an error listing the
valid labels (`line-trend compare.to.series must be one of "Harbour", "River", got "Ferry"`); a
label two entries share throws `... must name one series, but "Harbour" labels 2 series; rename
one`. Ask the speaker which entry they mean rather than renaming data on your own.

| Prop | Templates | Behavior |
| --- | --- | --- |
| `build` | `line-trend`, `column-growth`, `bar-board` | `"steps"` (default) keeps the template's beats. `"focus"` shows all evidence on the first beat and the emphasis on the next (2 beats). `"together"` shows both on the first beat (1 beat). With `at` 0 that is one key press or none. Must be a literal string in MDX. |
| `compare` | `line-trend` | `{ from: { series, x }, to: { series, x } }`. One series at two x labels draws a signed change (`−8k`, `No change` on a tie) on the segment between two labelled dots. Two series at one x label draws a bracket and an unsigned gap (`7k gap`, `Tied`). Different series and different x labels throw. Replaces `focus`; setting both throws. `note` anchors to the `from` series. |
| `compare` | `column-growth` | `{ from, to, change? }` by column label, `from` first. `change` is `"relative"` (default, `+150%`), `"absolute"` (`+18k`, with prefix and suffix) or `"points"` (`+4.2 pts`, needs `suffix="%"`). A relative change from 0 throws; use absolute. Every other column stays in view, stepped back. |
| `takeaway` | `line-trend`, `column-growth` | Up to 70 characters. Swapped in for `title` on the emphasis beat in reserved space, so the plot stays still; Back restores `title`. With `"together"` it is the heading from the start. |
| `highlight` | `bar-board` | One row by label accents on the emphasis beat, even when tied or last; without it the leader rule applies. Order, ties and the zero baseline are unchanged. |

A difference never prints as zero: one that rounds to zero gains up to two decimal places, then
prints as `<` the smallest step. A gap too small for its bracket becomes a callout with a leader.
Point labels name an x label the crowded axis skips.

`data/ferry.ts` holds the figures with a provenance header, and the slide imports them:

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

A column comparison from a zero baseline:

```mdx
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
```

A ranking with a named runner-up, emphasis on arrival:

```mdx
<MotionTemplate
  template="bar-board"
  build="together"
  highlight="Eastgate N4"
  rows={NIGHT_ROUTES}
  source={NIGHT_ROUTES_SOURCE}
/>
```

Report a revision in the speaker's terms: what arrives, what each click shows, what you kept.
"Both routes appear together. One click shows the June gap. I updated the note and kept the
source and scale."

## Theming

Set keys such as `accent`, `neutral`, `title-weight` and `step-back` in the `data` group of the
deck's `theme.json`. Each key is emitted as `--od-data-<key>` for components that need to match
the charts. Restyle templates through the theme so their CSS and timelines use the same tokens.

## Authoring limits

Names can overlap when points are close in `quadrant` or `scatter`. Shorten the names, drop an
optional `scatter` label, or use a chart that lets you move labels independently of the points.
`quadrant` requires a name for each item. Six `stacked-bars` groups can crowd when their labels
and value affixes are long. Check the rendered slide and shorten the text or put the shared
unit in the title or source.

## When another chart fits

Use the kit's `OpenChart` when a chart or layer spec needs more data than a template can draw,
and `ChartSteps` when the chart's data changes per click. Use OpenChart's dedicated renderers for
maps, networks and Sankey. [Charts on slides](presentation.md)
