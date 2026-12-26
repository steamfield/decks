# Motion templates

Motion templates are twenty-six ready-made animated graphics for slides. You fill in the words and figures, and the template handles the animation.

Colours, type and timing come from the deck's theme and motion tokens, so there is no CSS,
timeline code or duration to write.

```mdx
import { MotionTemplate } from "@steamfield/decks/kit";

<MotionTemplate template="title-reveal" title="Agents read your docs first." subtitle="Write them for that reader." />
```

Every template takes two optional props besides its content:

- `at`: the click the template appears on. `0`, the default, plays it when the slide arrives,
  after the slide transition.
- `accent`: the highlight colour, as a theme hue (`cyan`, `amber`, `rose`, `emerald`, `violet`,
  `slate`), never a raw colour. The default is the named theme's `data.accent`, or `cyan` in a
  deck that names none.

Some templates ignore `accent`. `photo-reveal` has nothing in the highlight colour, and neither
does `logo-reveal` in the `planes` theme. In `spot` the highlight is the disc, which has one colour
for the whole deck, so these ignore it too: `title-reveal`, `section-wipe`, `quote-card`,
`stat-burst`, `stat-compare`, `agenda`, `process-flow`, `comparison-split`, `logo-reveal` and
`end-card`. To recolour the disc, set the `ramps.amber` tokens.

Like every motion component, a template steps with clicks and reverses when you go back. The
presenter window, the overview, print, PDF export and instant motion all show the finished state
for the click. The words stay real text, so a screen reader reads them once, as a sentence.

## Template reference

<!-- demo: template-gallery -->

| Template | What the audience sees | Props |
| --- | --- | --- |
| `title-reveal` | A headline, with an optional subtitle under a rule | `title`, `subtitle?` |
| `lower-third` | A name and role in the lower third, over whatever else is on the slide | `name`, `role` |
| `stat-burst` | One number counting up inside a ring, with a label under it | `value`, `label`, `prefix?`, `suffix?` |
| `stat-compare` | A before value and an after value, with the signed change | `from`, `to`, `label`, `suffix?` |
| `metric-grid` | Two to four tiles, each with a number and a label | `metrics` (`{ value, label, suffix? }[]`) |
| `list-cascade` | A list that adds one item per click | `items` (up to 6) |
| `quote-card` | A quote with quote marks and its source | `quote`, `source` |
| `section-wipe` | A large section number and a title | `number`, `title` |
| `agenda` | The talk's sections, with the current one highlighted | `items` (up to 7), `current` (1-based) |
| `end-card` | A closing title, with an optional link | `title`, `link?` |
| `timeline-sweep` | Dated events along a line, one per click | `events` (`{ date, label }[]`, up to 6) |
| `process-flow` | Steps from left to right, one per click | `steps` (up to 5) |
| `comparison-split` | Two sides, each with a title and points | `left`, `right` (`{ title, points }`, up to 4 points) |
| `myth-fact` | A myth, then the fact that corrects it | `myth`, `fact` |
| `spotlight` | An image with one point lit and labelled | `src`, `alt`, `x`, `y` (0 to 1), `label` |
| `device-mockup` | A screenshot in a laptop, phone or browser frame | `src`, `alt`, `device`, `caption?` |
| `photo-reveal` | A full-bleed photo with a caption and an optional credit | `src`, `alt`, `caption`, `credit?` |
| `logo-reveal` | A logo over a rule, with an optional tagline | `src`, `alt`, `tagline?` |
| `icon-array` | A grid of person icons with some highlighted ("1 in 4") | `filled`, `total` (up to 100), `label` |
| `team-grid` | Two to six cards, each with a photo or initials, a name and a role | `people` (`{ name, role, src? }[]`) |
| `venn-overlap` | Two or three overlapping circles, with the overlap labelled | `sets` (2 or 3 labels), `overlap` |
| `word-swap` | A fixed opening whose last phrase changes on each click | `lead` (1 or 2 lines, up to 18 characters), `words` (2 to 5, up to 16 characters), `tone?` (`palette`, the default, or `neutral` for grey plates) |
| `bar-board` | A ranked bar chart with one row highlighted | `rows` (`{ label, value }[]`, 2 to 6, largest first, labels up to 16 characters), `source` (up to 60), `highlight?` (a row's label), `build?`, `prefix?`, `suffix?` (up to 8 each) |
| `command-line` | A command typed into a command bar | `command` (up to 48 characters) |
| `scramble-text` | A word that resolves out of random characters | `text` (up to 16 characters), `label?` (up to 40) |
| `donut-build` | A ring that adds one segment per click, with a running total in the centre | `segments` (`{ label, value }[]`, 2 to 5, labels up to 16 characters), `prefix?`, `suffix?` (up to 8 each) |

### Clicks

Most templates use one click, at `at`. The exceptions:

| Templates | Clicks |
| --- | --- |
| `list-cascade`, `timeline-sweep`, `process-flow`, `word-swap`, `donut-build` | one per item, from `at` |
| `comparison-split`, `myth-fact`, `bar-board` | two, `at` and `at + 1`; `bar-board` with `build="together"` takes one |

When `template` and its list are written as literals in the MDX, the deck counts these clicks
itself. This works whether the slide imports `MotionTemplate` directly or from a file in
`components/` that re-exports it from `@steamfield/decks/kit`.

When the list comes from a data module, or the template sits inside a deck component, set
`clicks:` in the slide's frontmatter. `bar-board`'s count does not depend on its rows, so imported
rows need no `clicks:`.

### Placement

The kit stylesheet sizes and positions each template, so on a fresh `decks new` deck it looks the
same as in these examples with no CSS of your own. There are three placements:

| Placement | Templates | What the slide gets |
| --- | --- | --- |
| Standalone | every template but the two below | The slide becomes a padded column (88px by 112px) at display type size, scaled by the viewer's text size, so a title gets its margin and a stat, ring or board fills the frame. A Markdown `##` headline above the template gets headline size |
| Overlay | `lower-third` | Nothing changes about the slide: the name and role sit at its bottom left, over whatever else is there |
| Bleed | `photo-reveal` | The photo covers the whole slide, edge to edge |

If you put a template in a layout, the layout's own spacing is used. Inside a runtime layout
(`Center`, `TwoCol` and the rest) the slide keeps that layout's padding and flow, and only the
template gets display-size type, so it is the same size as on a slide of its own. Inside an
`od-slide` wrapper, that wrapper's frame applies.

The kit's frame sets padding, font size and line height with `!important`, so a deck's own
`[data-deck-slide]` rule needs `!important` on those three to override it. Inside a layout, size a
template by targeting `.od-motion-template` or `.od-data-template` itself.

### Readability

- `bar-board`: when one row is highlighted, the other bars dim to the theme's `step-back` level.
  Their names and values dim only to `text-step-back` (0.72 in `planes` and `spot`, 0.6 in a deck
  with no theme) and never below 0.6, so every row stays readable.
- `donut-build`: the ring is larger and the legend's values sit in a column. The newest segment
  gets a label and leader line on the ring, and its legend row takes the heading weight and a
  marker, so two equal segments can be told apart in a monochrome print. The previous row dims as
  the new arc draws.
- `process-flow`: the newest step is in the highlight colour, and the previous step dims as the new
  box arrives. Earlier steps keep their labels at an opacity of 0.6 or above.
- `stat-burst`: the prefix and suffix stay still while the number counts, and the number's box is
  as wide as the final value, so nothing shifts.

## Examples

On the docs site each example below plays live above its code; the slides are in
`examples/guide-demos/slides/`. Every one uses `at={1}`, so the template appears on the first click.

### `title-reveal`

The headline's words rise from behind a mask one after another, tilted at first and then straightening. With a subtitle, a rule in the highlight colour draws under them and the subtitle rises.

```mdx demo="guide-demos/title-reveal"
<MotionTemplate
  template="title-reveal"
  at={1}
  title="Night buses now reach every district."
  subtitle="Riverton Transit, 2026 service review"
/>
```

### `lower-third`

The name and role slide out from behind a block in the highlight colour.

```mdx demo="guide-demos/lower-third"
<MotionTemplate template="lower-third" at={1} name="Priya Natarajan" role="Head of network planning" />
```

### `stat-burst`

The number counts up while a ring draws around it, and the label appears during the count. With `suffix="%"` and a value from 0 to 100 the ring stops at the value, over a faint full circle. Any other number closes the circle.

```mdx demo="guide-demos/stat-burst"
<MotionTemplate template="stat-burst" at={1} value={94} suffix="%" label="Night trips that left on time in October" />
```

### `stat-compare`

The before value appears, an arrow draws out of it, and the after value counts from one to the other. The signed change appears last.

```mdx demo="guide-demos/stat-compare"
<MotionTemplate
  template="stat-compare"
  at={1}
  accent="amber"
  from={14}
  to={6}
  suffix=" min"
  label="Average wait at Harbor Street, 6 to 7 a.m."
/>
```

### `metric-grid`

The tiles appear one after another from the left, each counting up to its value in the highlight colour.

```mdx demo="guide-demos/metric-grid"
<MotionTemplate
  template="metric-grid"
  at={1}
  metrics={[
    { value: 312, label: "Soil cores logged" },
    { value: 18, label: "Field sites" },
    { value: 4, suffix: " yrs", label: "Of seasonal records" },
  ]}
/>
```

### `list-cascade`

Each new item rises while a marker draws beside it. Earlier items shift slightly to the left and dim.

```mdx demo="guide-demos/list-cascade"
<MotionTemplate
  template="list-cascade"
  at={1}
  items={[
    "The disk alert fired at 02:14 and paged nobody.",
    "The rota still listed an engineer who had left.",
    "The status page stayed green for 40 minutes.",
    "Recovery began when a customer emailed support.",
  ]}
/>
```

### `quote-card`

The quote marks draw, the quote appears word by word, then the source appears.

```mdx demo="guide-demos/quote-card"
<MotionTemplate
  template="quote-card"
  at={1}
  quote="I stopped checking the timetable once the bus came every ten minutes."
  source="Night shift nurse, Eastgate rider survey"
/>
```

### `section-wipe`

A panel in the highlight colour wipes across the canvas, then the number appears, then the title.

```mdx demo="guide-demos/section-wipe"
<MotionTemplate template="section-wipe" at={1} number="02" title="What the pilot changed" />
```

### `agenda`

All the sections appear on one click. The ones before `current` are checked off.

```mdx demo="guide-demos/agenda"
<MotionTemplate
  template="agenda"
  at={1}
  items={["The pilot routes", "What riders told us", "Operating cost", "The 2027 proposal"]}
  current={2}
/>
```

### `end-card`

The title rises, a rule draws, and the link types on beneath it.

```mdx demo="guide-demos/end-card"
<MotionTemplate template="end-card" at={1} title="Read the full service review." link="riverton.example.org/night-review" />
```

### `timeline-sweep`

On each click a dot moves to the next date, drawing the line behind it, and the event's label drops into place.

```mdx demo="guide-demos/timeline-sweep"
<MotionTemplate
  template="timeline-sweep"
  at={1}
  events={[
    { date: "Jan 2025", label: "Prototype on one ward" },
    { date: "Jun 2025", label: "Pilot at two hospitals" },
    { date: "Nov 2025", label: "Regulator approves" },
    { date: "Mar 2026", label: "Live in 40 clinics" },
  ]}
/>
```

### `process-flow`

On its click, each step slides out of the connector from the last one, and the earlier steps dim.

```mdx demo="guide-demos/process-flow"
<MotionTemplate
  template="process-flow"
  at={1}
  steps={["Upload the scan", "Model flags a lesion", "Radiologist reviews", "Report goes to the GP"]}
/>
```

### `comparison-split`

The left side appears first. On the next click a divider opens and pushes the two sides apart as the right side appears.

```mdx demo="guide-demos/comparison-split"
<MotionTemplate
  template="comparison-split"
  at={1}
  left={{
    title: "Weekly releases",
    points: ["One deploy every Thursday", "A fix waits up to six days", "Rollback reverts the whole week"],
  }}
  right={{
    title: "On every merge",
    points: ["Each merge ships within an hour", "A fix reaches users the same day", "Rollback reverts one change"],
  }}
/>
```

### `myth-fact`

The myth appears first. On the next click a line draws through it and the fact rises below.

```mdx demo="guide-demos/myth-fact"
<MotionTemplate
  template="myth-fact"
  at={1}
  accent="rose"
  myth="Riders drive because the bus is slow."
  fact="Riders in our survey named missed connections three times as often as speed."
/>
```

### `spotlight`

The whole image lights up, then the light closes in on one point. A ring draws around the point, and a leader line runs from it to the label.

```mdx demo="guide-demos/spotlight"
<MotionTemplate
  template="spotlight"
  at={1}
  src="field.svg"
  alt="Six transit routes converging on one interchange"
  x={0.54}
  y={0.5}
  label="Central Square interchange"
/>
```

### `device-mockup`

The frame tips upright and the screenshot fades in on its screen. The screenshot fills the screen
from its top edge, so give the phone a portrait one.

```mdx demo="guide-demos/device-mockup" option="device: browser"
<MotionTemplate
  template="device-mockup"
  at={1}
  device="browser"
  src="./trail-desk.svg"
  alt="Trail Desk showing the lake and ridge patrols at North Inlet station"
  caption="Both patrol crews read the handoff before they leave the station."
/>
```

```mdx demo="guide-demos/device-laptop" option="device: laptop"
<MotionTemplate
  template="device-mockup"
  at={1}
  device="laptop"
  src="./trail-desk.svg"
  alt="Trail Desk showing the lake and ridge patrols at North Inlet station"
  caption="Both patrol crews read the handoff before they leave the station."
/>
```

```mdx demo="guide-demos/device-phone" option="device: phone"
<MotionTemplate
  template="device-mockup"
  at={1}
  device="phone"
  src="./trail-desk-phone.svg"
  alt="Trail Desk showing the lake and ridge patrols at North Inlet station"
  caption="Both patrol crews read the handoff before they leave the station."
/>
```

### `photo-reveal`

A frame opens from a slit to the whole photo while the photo slowly zooms in. The caption and credit rise over it.

```mdx demo="guide-demos/photo-reveal"
<MotionTemplate
  template="photo-reveal"
  at={1}
  src="./north-inlet.svg"
  alt="Pines along the North Inlet shoreline in morning fog"
  caption="The survey starts at North Inlet, where the fog lifts by mid-morning."
  credit="Field sketch by Tomas Varga"
/>
```

### `logo-reveal`

The logo unfolds from its left edge, a rule in the highlight colour draws beneath it, and the tagline drops out of the rule.

```mdx demo="guide-demos/logo-reveal"
<MotionTemplate
  template="logo-reveal"
  at={1}
  src="./inlet-press.svg"
  alt="Inlet Press"
  tagline="Publisher of the North Inlet field guides since 2019"
/>
```

### `icon-array`

The grid has `total` icons, and the first `filled` of them fill with the highlight colour.

```mdx demo="guide-demos/icon-array"
<MotionTemplate
  template="icon-array"
  at={1}
  filled={7}
  total={20}
  label="Seven in twenty night riders are travelling to a hospital shift."
/>
```

### `team-grid`

The cards appear one after another. Leave out `src` to show a person's initials instead of a photo.

```mdx demo="guide-demos/team-grid"
<MotionTemplate
  template="team-grid"
  at={1}
  people={[
    { name: "Ada Reed", role: "Survey lead", src: "./ada-reed.svg" },
    { name: "Tomas Varga", role: "Field ecologist" },
    { name: "Lena Okafor", role: "Data engineer" },
    { name: "Jun Park", role: "Community liaison" },
  ]}
/>
```

### `venn-overlap`

The circles grow and drift together. As they meet, the shared region lights up and its label appears there.

```mdx demo="guide-demos/venn-overlap"
<MotionTemplate template="venn-overlap" at={1} sets={["Nurses", "IT staff", "Patients"]} overlap="Design review" />
```

### `word-swap`

The opening (`lead`) rises, and the first phrase appears on a coloured plate. On each click the next plate pushes the old one up and out. The plates take the theme's hues, and the last one is in the highlight colour.

```mdx demo="guide-demos/word-swap"
<MotionTemplate
  template="word-swap"
  at={1}
  lead={["The night bus", "now reaches"]}
  words={["Eastgate.", "the airport.", "every district."]}
/>
```

### `bar-board`

The board wipes across, and the bars grow one after another with their values counting beside them. The next click highlights the leader, or the `highlight` row, and dims the other bars.

```mdx demo="guide-demos/bar-board"
<MotionTemplate
  template="bar-board"
  at={1}
  accent="violet"
  highlight="Eastgate N4"
  rows={[
    { label: "Harbor Line", value: 1840 },
    { label: "Eastgate N4", value: 1310 },
    { label: "Airport N1", value: 960 },
    { label: "Riverside N7", value: 520 },
  ]}
  source="Nightly boardings, October. Illustrative figures"
/>
```

`highlight` picks the one row to highlight, by its exact label, even when it ties with other rows
or sits last. Without it the leader is highlighted, or every row tied for the lead. Rows keep their
order and values and the axis starts at zero either way. A label that matches no row throws
`bar-board highlight must be one of "Harbor Line", "Eastgate N4", "Airport N1", "Riverside N7", got "Eastgate"`;
a label two rows share throws `bar-board highlight must name one row, but "Eastgate N4" labels 2
rows; rename one`.

`build="together"` grows the bars and highlights the row on the same click. `"steps"` (the
default) and `"focus"` both take two clicks and look the same. With rows from the deck's data and a
headline above the board:

```mdx
import { MotionTemplate } from "@steamfield/decks/kit";
import { NIGHT_ROUTES, NIGHT_ROUTES_SOURCE } from "../data/night-routes";

## Eastgate N4 carries the second most riders at night.

<MotionTemplate
  template="bar-board"
  build="together"
  highlight="Eastgate N4"
  rows={NIGHT_ROUTES}
  source={NIGHT_ROUTES_SOURCE}
/>
```

### `command-line`

The bar wipes across and the command types on into it.

```mdx demo="guide-demos/command-line"
<MotionTemplate template="command-line" at={1} command="npm install --save-dev @riverton/gtfs-check" />
```

### `scramble-text`

The random characters change into the word from left to right.

```mdx demo="guide-demos/scramble-text"
<MotionTemplate template="scramble-text" at={1} text="RT-2027" label="The plan the board votes on in March" />
```

### `donut-build`

The total counts up as each segment draws. The newest segment is named on the ring and marked in the legend.

```mdx demo="guide-demos/donut-build"
<MotionTemplate
  template="donut-build"
  at={1}
  prefix="$"
  suffix="M"
  segments={[
    { label: "Driver wages", value: 5 },
    { label: "Fuel and power", value: 2 },
    { label: "Maintenance", value: 1 },
    { label: "Security", value: 1 },
  ]}
/>
```

## Choose a template

Use a motion graphic at a few important moments in a talk, not on every slide. To pick a template
for a figure (a ranking, a before and after, one number), use the table in
[data-templates.md](data-templates.md#choose-a-template), which covers both kinds of template.

| Moment | Template |
| --- | --- |
| The opening title, or a thesis stated on its own | `title-reveal` |
| One sentence whose ending changes ("we ship monthly, weekly, daily") | `word-swap` |
| A ranking whose leader, or one named row, is the point | `bar-board` |
| The parts of one whole, added one at a time | `donut-build` |
| A name, code or word to draw attention to | `scramble-text` |
| The install line or the one command to run | `command-line` |
| Introducing a speaker or a quoted person | `lower-third` |
| The most important number in the talk | `stat-burst` |
| A before and after, a change over time | `stat-compare` |
| A short scoreboard of results | `metric-grid` |
| Where the talk is going, or where it is now | `agenda` |
| A break between parts | `section-wipe` |
| A process or a history the speaker walks through | `process-flow`, `timeline-sweep` |
| A belief to correct | `myth-fact` |
| Two options weighed | `comparison-split` |
| A point in a screenshot, photo or map | `spotlight` |
| The product, shown on the device it runs on | `device-mockup` |
| A photograph that sets the scene | `photo-reveal` |
| A company, sponsor or project mark | `logo-reveal` |
| A proportion of people ("1 in 4") | `icon-array` |
| The people behind the work | `team-grid` |
| What two or three groups or ideas share | `venn-overlap` |
| A quote that supports an argument | `quote-card` |
| The close | `end-card` |

Use `bar-board` or `donut-build` when the slide's claim is about one ranking or one share, with at
most six rows and no time axis. For an axis over time, more rows or several steps of evidence, use
a sourced chart through `OpenChart` or `ChartSteps`. Both kinds read their figures from the deck's
`data/*.ts`. Bars, arcs and counters never overshoot, so the picture never shows a number the data
does not have.

Don't use motion graphics on dense data slides (use a chart there), on slides the speaker talks
over the whole time, or on runs of consecutive slides, where three in a row is already too many. A
deck of twenty slides usually has three to six.

## Check the slide

`decks film <deck> <slide> [click]` writes a contact sheet of a template's entrance (see
[cli.md](cli.md)). In the last frame every part should be readable, and nothing should still be
moving after about a second and a half. When film cannot verify the motion it writes the before
and after stills instead and says so.

`decks inspect <deck> --every-click` checks the layout at arrival and every click.

## Write a custom template

Each template is one readable file, and the package ships their sources in
`docs/motion-templates/`, next to this page. When no template fits:

1. Copy the closest one into the deck's `components/motion-templates/`, with its CSS and the files
   it imports with `./`.
2. For `bar-board`, also copy the three files it imports from `../data-templates/`. They are in
   `docs/data-templates/` and go in `components/data-templates/`.
3. Change the copy. Every other import is already a public one.

Every template times its motion with `useTemplateMotion(at, entrance, steps)`. The entrance plays
on click `at` or on arrival, and each step plays on the next click. Write every tween as a
`fromTo`.

The pieces the templates use are public, and [motion.md](motion.md) covers them:

- From `@steamfield/decks/motion`: `useTimeline`, gsap's registered plugins (`SplitText`,
  `MorphSVGPlugin`, `MotionPathPlugin`, `DrawSVGPlugin`, `CustomEase`), and `Camera` and
  `ShapeMorph` for camera moves and morphs.
- From the kit: `Scene3D` for three.js.
