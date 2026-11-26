---
name: visualization
description: Use when choosing, building or reviewing a data template (DataTemplate) or OpenChart chart on a Decks slide, or Ink marks in a React story stage. Covers line-trend, column-growth, waterfall, stacked-bars, data-table, slope, funnel, quadrant, scatter, gantt, heat-grid, progress-goal, market-size and mekko.
---

# Visualization

Load `decks:working-with-decks`, then `decks:deck-data` before writing any figure. Start with `DataTemplate` from the kit for fourteen common presentation charts that build on clicks and end on a focus. Use OpenChart for charts beyond those templates. For Ink scenes read [story marks](references/ink.md) and load `decks:deck-motion`.

## Choose the chart

| Task | Reference |
| --- | --- |
| Choose and fill a chart template | [data templates](references/data-templates.md) |
| Choose and encode an OpenChart chart | [chart selection](references/chart-selection.md), [encodings and formats](references/encoding-channels.md), [color](references/color-strategy.md) |
| OpenChart lines, bars, areas or scatter | [mark behavior](references/marks.md) |
| OpenChart callouts, thresholds and series labels | [annotations and labels](references/annotations.md) |
| Honest comparisons and rendered review | [charts on slides](references/presentation.md) |
| Persistent SVG scenes | [story marks](references/ink.md) |

Write the finding and identify the comparison the audience should make. Choose the chart for that comparison. Use position on a common scale when precision matters. Keep one main finding per slide. Split an overloaded chart before shrinking its labels.

Bars encode length and must start at zero. Line and scatter domains can be tight when appropriate, with explicit bounds and enough context to prevent exaggeration. Preserve missing values and uncertainty. Do not crop a range, filter rows or change a denominator to strengthen a headline. Show source, period and units and derive all rows and callouts from sourced constants.

## Write an OpenChart spec

Read the declarations selected by the installed `@opendata-ai/openchart-core` and `@steamfield/decks/kit` package exports. Use the installed public types for chart and layer specs, marks, encodings, annotations and themes. Do not guess a field from another chart library. If you cannot find the matching types, report that gap before calling the spec validated. [VENDORED.md](references/VENDORED.md) records the source and version of these references.

Use the kit's slide-aware `OpenChart` for chart and layer specs and `ChartSteps` when the data changes per click. Use OpenChart's dedicated public renderers for maps, networks, Sankey, tilemaps and OpenChart tables. Check their scale and behavior in each slide context. Choose a map or network only when geography or relationships carry the claim. [ChartSteps](references/presentation.md#chartsteps)

Finish with `decks lint <deck>`, `decks check`, a build and rendered inspection. Apply the `decks:deck-data` fact-check to the new or changed claims. A valid spec can still be unreadable or misleading.
