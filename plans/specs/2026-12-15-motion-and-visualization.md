# Making Decks charts and motion easier to direct

Product proposal revised after design review · 15 December 2026 · Based on `78e0587`

**Make a copied example look ready to present, then let the speaker change what the audience
sees on the next click.** Spend most of this pass on layout, legibility and timing. Let an
agent change the comparison on an existing chart while keeping the evidence in place.
Concentrate the new editing choices on `line-trend`, `column-growth` and `bar-board`.
Defer new graphics until the full authoring and rehearsal experience works on these three.

## A chart conversation becomes a slide

Start in a chat with a source and a table, before a deck exists. Use the illustrative
figures from the [ferry example](../../examples/data-templates/slides/10-line-trend.mdx).
The speaker has already chosen Harbour and River, January through June, monthly boardings
in thousands and a common scale starting at zero.

> Keep both routes visible. Give me one click to show how far Harbour fell after April.

The agent carries those decisions into the deck, records the source and imports the figures
from the deck's data. It shows the speaker the arrival and the one planned reveal.

| State | What the audience sees |
| --- | --- |
| Arrival | “Harbour peaked in spring as River kept growing.” Both lines have names. The heading sets up the comparison without disclosing the difference. |
| One press | “Harbour lost 8,000 boardings from April to June.” Dots mark April at 50k and June at 42k. Only the segment between them takes the accent. A −8k label sits beside it. River stays legible. |
| Back | The opening headline and the two unaccented lines return. The comparison labels clear and the speaker sees the opening note again. |

Later the speaker opens the saved deck in a fresh session.

> Actually, finish on the gap between the routes in June.

**After the edit**, arrival and Back still look the same. One press now reveals “Harbour led
River by 7,000 boardings in June.” A short bracket joins Harbour at 42k and River at 35k.
The heading changes in place, with room reserved so the plot stays still. The final PDF page
includes the takeaway and the labelled comparison.

The agent updates the slide title used in the outline, the visible takeaway and the matching
speaker cue. It removes the superseded April comparison. When adapting the existing example,
it also retires the March timetable note unless the speaker asked to keep it. The source,
filters, units, scale, slide position and one-press pacing survive the edit. The speaker
never has to name a component or re-explain the earlier chat.

## What works today and where it breaks down

Decks already has [14 data templates](../../docs/guide/data-templates.md),
[26 motion graphics](../../docs/guide/motion-templates.md) and
[12 built-in slide transitions](../../docs/guide/motion.md#slide-transitions) including cut.
The kit adds a story transition. Keep the direct labels, theme colours, reversible clicks and
the distinction between showing a figure and building a custom scene. Keep the masked type
and decisive change of emphasis in `word-swap`. The stationary lead makes the edit easy to follow.

| What I checked | What it means for the speaker or agent |
| --- | --- |
| I rendered identical title, stat, ranking and donut examples with the [starter stylesheet](../../packages/node/templates/conventional/styles/index.css) and the [guide stylesheet](../../examples/guide-demos/styles/index.css). The guide adds its own frame and heading rules. With starter styles the title hugs the corner, the dial sits at the top and the ranking occupies a shallow strip. | Copying a working example can leave the agent debugging layout. `decks inspect` flagged the title alone. Fitting inside the canvas says little about scale. |
| In a nine-frame capture of `data-templates 1 1`, the second line looks complete by 192 ms. Its name first appears in the 671 ms sample. In `motion-reel 3 0`, the count reads 26 at 294 ms and the caption first appears at 489 ms. | The viewer sees a shape or value and waits to learn what it means. Times refer to sampled frames. |
| [BarBoard](../../packages/kit/src/motion-templates/bar-board.tsx) dims entire rows to 40%. [Data templates](../../packages/kit/src/data-templates/step-back.ts) treat marks and text separately. The ranking always accents the leader or tied leaders. | A runner-up can be both the subject of the talk and one of the hardest rows to read. |
| In the [donut example](../../examples/guide-demos/slides/35-donut-build.mdx), Maintenance and Security each cost $1M. [DonutBuild](../../packages/kit/src/motion-templates/donut-build.tsx) accents the latest arc without marking its legend row. | Someone viewing the final frame has to reconstruct the order of the animation to identify the highlighted expense. |
| [LineTrend](../../packages/kit/src/data-templates/line-trend.tsx) adds one series per beat, then focuses one series with an optional point note. The [build-time example](../../examples/agent-hero/components/TrendStage.tsx) uses a custom stage, chart specs and copy to tell a more directed story. | The speaker's preferred number of pauses can differ from the number of series. Even a two-point comparison can exceed the template. |
| [Inspect](../../docs/guide/cli.md) checks the last click. The [Desktop tools](../../packages/node/src/mcp/server.ts) can capture individual clicks. CLI film worked for the beats above, but rejected arrival captures for `data-templates 2 0`, `motion-reel 6 0` and `agent-hero 8 0` when its two passes disagreed on duration. | An agent can miss an intermediate problem or have no motion evidence. The capture errors leave playback quality at those boundaries unverified. |

## Recommended scope

### 1. Match the guide's placement and improve legibility

A standalone graphic should look the same in a fresh deck and in the updated guide, without
extra styling in the demo. Preserve the author's frame inside an existing layout. Keep overlays such as a
lower third anchored to their host and let a full-bleed photo reach the edge. Give agents a
working example of each placement.

Judge clarity separately. A viewer arriving at any click should be able to connect the
emphasised mark to its name and value without seeing the previous click.

- Give a title a generous left margin and balanced lines. Centre a standalone stat with
  its caption. Keep the chart heading and credit in stable positions.
- Enlarge the donut and align its values in a column. Identify the active arc with a direct
  label or leader and emphasise the matching row. In the example, Security must be identifiable
  even in a monochrome printout with two equal slices.
- In rankings, quiet the bars separately from the text so viewers can still read every
  comparison. In a process, move emphasis to the active step and retain earlier labels.
  Keep secondary text at or above 60% opacity and judge contrast in both light and dark themes.

### 2. Make one advance feel like one action

| Moment | Direction |
| --- | --- |
| Entering evidence | Let the heading and frame establish the slide during the handoff. Avoid a full slide wipe followed by another panel wipe. Keep the existing fade for ordinary boundaries. Reserve a large move for a change of section. |
| Drawing a line or counting | Let the eye follow the line through the middle of its travel. Bring the name in as the tip lands. Let the caption identify the number while it changes. Keep the unit still and reserve room for the widest value. Value-bearing marks never overshoot. |
| Shifting attention | Keep the baseline and surrounding labels still. Move emphasis directly to the new target. Change the takeaway in its reserved space without replaying the entrance. |
| Changing slides | Use the existing story transition for a recurring frame and `Morph` for a deliberately shared object. A section wipe can carry the handoff by itself. Leave explicit transition choices intact. |
| Reversing or skipping | Back restores the previous meaning. A second advance during motion goes directly toward the requested state. A jump, reload or reduced-motion view needs no replay to explain it. |

Keep the reel's quick entrances for short type and accents. Judge the handoff by watching
the last beat of one slide through the first beat of the next. For example, when a ranking
follows a section break, the heading and row names should already orient the viewer as the bars
grow. Avoid an empty beat in between. A universal speed change would also disturb the beats
that already read well.

### 3. Let agents change the comparison

Start with `line-trend`, `column-growth` and `bar-board`. Keep the existing builds as the
default. Offer two concise directions alongside them. **Show together** presents the complete
finding at the starting beat. **Focus on click** shows all the evidence at the starting beat
and adds emphasis on the next advance. With the usual start on arrival, those cost zero and
one key press respectively. Changing the pace leaves the data alone.

| Speaker asks | The agent can specify |
| --- | --- |
| “Compare April with June” or “Compare both routes in June” | Two named observations on the same scale. Show their values and a derived difference, anchored to those points. |
| “Show what changed after 2023” | Choose the start and end columns explicitly. Keep all other years in view. Distinguish an absolute change, a relative change and a difference in percentage points. |
| “Keep the ranking, highlight Eastgate N4” | Name the row. Preserve order, ties and the zero baseline. With no named row the current leader rule still applies. |

**Keep the comparison honest when the data changes.** The [time axis](../../packages/kit/src/data-templates/axis-labels.ts)
can skip April and June on a twelve-month chart. A [column series](../../packages/kit/src/data-templates/column-growth.tsx)
can include zero after its first period. Both cases matter once the speaker can choose endpoints.

| Situation | Expected result |
| --- | --- |
| A selected date is absent from the axis, or end labels crowd together | Label both selected dates and values directly. Connect displaced labels to the right marks without moving the scale. |
| Values tie or nearly tie | Name both observations. State a tie explicitly. For a small gap, use readable precision and a separate callout if the bracket would disappear. Never stretch the gap. |
| The selected baseline is zero | Show the absolute change with units. If asked for relative growth, explain why it is undefined. |
| Rows reorder, a label repeats or a target disappears | Follow the same named item after a reorder. Use available context to resolve duplicates. If still ambiguous or absent, name the issue and offer valid choices before changing focus. |
| An observation is missing or the measures use different denominators | Preserve the gap or explain why the comparison is invalid. Offer a compatible chart or table. Never invent a zero or silently filter a period. |

### 4. Give the agent a short route to a verified edit

Keep the existing skills and live examples. Extend the [chart guide's cross-references](../../docs/guide/data-templates.md)
into one lookup by intent across both families. A search for “ranking” should find
`bar-board` even though it lives in motion.
Each result should show the required data, supported edits, limits, placement and what the
audience sees at arrival and on each press. Include a copyable example with imported data,
explicit click totals where needed and matching notes. Reserve `ChartSteps` for changing
data, OpenChart for richer encodings and custom stages for bespoke scenes.

For example, the answer to “show before and after” depends on what changed.

| Input | First suggestion | What to confirm |
| --- | --- | --- |
| A single measure at two dates | `stat-compare` | Same unit and denominator, signed difference |
| Several groups at two dates | `slope` | Same groups, shared scale, named group to emphasise |
| Two alternative workflows | `comparison-split` | Matched points, left first and right on the next press |
| Two snapshots of the same chart | `ChartSteps` | Stable identities and compatible encodings |

Give CLI and chat agents the same practical review outcome for a changed slide. Show its
arrival, each settled click and the transition into the changed state. Flag mismatches between
the intended ending, reachable clicks and note cues. Today the declared count and notes can
agree while both miss the last reveal. A useful diagnostic would say “Slide 4 stops after the
second line. The June comparison needs one more advance. Increase the click count and add a
note cue, or show both lines on arrival.”

If motion capture fails, return the available stills and identify what remains unverified.
The handoff to the speaker can be short. “Both routes appear together. One click shows the
June gap. I updated the note and kept the source and scale.”

## Deferred additions

Keep both additions out of the current scope. Revisit them after the three chart edits pass
on both authoring surfaces, using requests that still force agents into custom work.

My first motion addition would be **a guided spotlight**. Extend the existing
single-point spotlight to two or three labelled stops on one screenshot. Keep the image still,
move the ring and replace the caption in a reserved area. A person can say “Point to the
filter, then the total” without composing a camera move. Keep `Camera` for actual zooms.

**Signed variance bars** are my first follow-up for visualization. Show independent gains and
losses around a common zero, then pick out one contributor. A waterfall implies a running
total, and the ranking board only accepts nonnegative values. Validate demand with real prompts
before adding this chart. Keep intervals, a larger transition gallery and cross-chart morphs
out of this pass. Preserve existing decks' click counts, intentional framing and custom motion.

## How to judge the result

These are proposed acceptance targets. Evidence so far comes from the repo and rendered
examples. We have no measured agent success rate or audience study.

### Can an agent deliver the revision?

Run the same ten tasks before and after, once with a coding agent and once through the chat
tools. For the nine chart cases, start with the speaker's table, source and earlier decisions.
Create the deck using imported data, then reopen it in a fresh session for the edit. Check
the [source record](../../plugins/decks/skills/deck-data/SKILL.md), visible claims, outline
title, annotations, click count and notes together. The tenth case tests when to stop.

| Cases | Task |
| --- | --- |
| 3 trend edits | Switch the ferry comparison, select dates omitted from a crowded axis, then try a tie or near-tie. |
| 3 column edits | Change the baseline year, compare against zero, then distinguish percentage points from relative change. |
| 3 ranking edits | Highlight a runner-up, keep focus after a reorder, then handle a missing or ambiguous row. |
| 1 incomplete source | Start with a screenshot lacking exact values. Ask for the missing evidence and leave unsupported numbers out. |

Target at least nine successful tasks out of ten **on each surface**. A chart edit passes
when the first revision shows the requested comparison, preserves the agreed context and
works without custom CSS or timeline code. A precise request for genuinely missing evidence
or an ambiguous target counts as success. Invented values, silent changes to filters or
units, lost targets and unrelated edits fail the review regardless of the score.

### Can viewers read the graphic without the headline?

Show five people the June comparison once without narration, masking the headline for this
exercise. Ask them to point to the two compared observations, name the month and each route's
value, and say who led by how much. At least four should answer all parts correctly. Repeat
with fresh viewers and the final still. Restore the full headline for presentation and export.
Also check that viewers can identify the active $1M donut slice and read a non-leading row.

### Does the motion feel better at speaking speed?

Show five viewers each pair of clips at normal speed, varying which version plays first
and hiding which version is new. Match the content and presenter cues. Watch a section
break into a ranking, a line reveal, a stat count and a focus change interrupted by Back.
Include two identical `word-swap` clips as a control. Ask viewers where their eyes went,
when the value made sense and whether anything paused or replayed.

For each changed sequence, aim for four of five viewers to find the revised version easier
to follow and to identify the intended target. Record ties. Rework any sequence where
multiple viewers report the same distracting pause, late label or loss of focus. Use frame
captures to diagnose what they saw. If the control draws a strong preference, check the
presentation order and setup before drawing conclusions.

### Does it hold up outside the demo?

Check all 40 existing examples in a fresh deck against their advertised placement without
private styling. Review the three selected charts and representative motion sequences at
every click, including long labels, narrow previews and light and dark themes. Compare
forward, Back, interruption, jump and reload with the intended settled state. Verify reduced
motion, presenter, preview, overview and both PDF modes. A screen reader should convey the
comparison and units once. Mark any boundary with no usable playback evidence as unverified.

## Recommendation for alignment

Approve the four improvements as one polish pass. Keep existing author choices and default
click counts intact. Reserve new graphics, public API decisions and technical planning for
separate review.

The closest precedents are [Keynote’s delivery choices](https://support.apple.com/en-kz/guide/keynote/tan72234bb6/mac),
[Flourish’s edits to a shared visualization](https://helpcenter.flourish.studio/hc/en-us/articles/8761559998351-Creating-a-story)
and [reveal.js’s explicit object matching](https://revealjs.com/auto-animate/). Decks can
express those choices in the language of a speaker's revision and show the resulting clicks.
