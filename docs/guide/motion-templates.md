# Motion templates

A motion template is one of twenty-six finished motion graphics you fill in: pick one, write its words, and it
takes its colours, type and timing from the deck's theme and motion tokens. It needs no CSS, no
timeline code and no durations.

```mdx
import { MotionTemplate } from "@steamfield/decks/kit";

<MotionTemplate template="title-reveal" title="Agents read your docs first." subtitle="Write them for that reader." />
```

Every template takes two optional props besides its content:

- `at`: the click its entrance plays on. `0`, the default, plays it when the slide arrives,
  after the slide transition.
- `accent`: a theme hue (`cyan`, `amber`, `rose`, `emerald`, `violet`, `slate`) for the accent
  colour. Never a raw colour. The default is the named theme's `data.accent`, or `cyan` in a deck
  that names none. `photo-reveal` has no accent mark and ignores it, and so does `logo-reveal` in
  the `planes` theme. In `spot` the accent is the disc, which has one colour for the whole deck, so
  these templates ignore `accent` too: `title-reveal`, `section-wipe`, `quote-card`, `stat-burst`,
  `stat-compare`, `agenda`, `process-flow`, `comparison-split`, `logo-reveal` and `end-card`. The
  `ramps.amber` tokens recolour the disc.

Like every motion component, a template steps with clicks and reverses when you go back. The
presenter window, the overview, print, PDF export and instant motion all show its finished pose
for the click. Its text stays real text, so it is read once, as a sentence, by a screen reader.

## The templates

<!-- demo: template-gallery -->

| Template | What the audience sees | Props |
| --- | --- | --- |
| `title-reveal` | The headline's words rise through their masks one after another, leaning and settling upright; with a subtitle, an accent rule draws under them and the subtitle rises | `title`, `subtitle?` |
| `lower-third` | A name and role slide out from behind an accent block in the lower third, over whatever else is on the slide | `name`, `role` |
| `stat-burst` | A number counts up while a ring draws around it, its label arriving with it. A percentage stops its ring at the value; any other number closes the circle | `value`, `label`, `prefix?`, `suffix?` |
| `stat-compare` | The before value, then an arrow draws out of it and the after value counts from one to the other, with the signed change landing last | `from`, `to`, `label`, `suffix?` |
| `metric-grid` | Two to four tiles deal out from the left, each counting up to its value in the accent | `metrics` (`{ value, label, suffix? }[]`) |
| `list-cascade` | One item per click, rising behind a marker that draws beside it; earlier items move back and dim | `items` (up to 6) |
| `quote-card` | Quote marks draw, the quote appears word by word, the source follows | `quote`, `source` |
| `section-wipe` | An accent panel wipes across the canvas; the section number lands large, then the title | `number`, `title` |
| `agenda` | The talk's sections, earlier ones checked off, the current one highlighted | `items` (up to 7), `current` (1-based) |
| `end-card` | The closing title rises, a rule draws, a link types on beneath it | `title`, `link?` |
| `timeline-sweep` | One dated event per click: a dot draws the line on to the date and sets its label down | `events` (`{ date, label }[]`, up to 6) |
| `process-flow` | Steps left to right; each slides out of the connector from the last one on its click, and earlier steps step back | `steps` (up to 5) |
| `comparison-split` | The left side lands, then a divider opens and pushes the two sides apart as the right side lands | `left`, `right` (`{ title, points }`, up to 4 points) |
| `myth-fact` | The myth appears; on the next click a strike draws through it and the fact rises below | `myth`, `fact` |
| `spotlight` | The light comes up on a whole image, then closes in on one point; a ring and a leader lead to its label | `src`, `alt`, `x`, `y` (0 to 1), `label` |
| `device-mockup` | A laptop, phone or browser frame tips upright and its screen wakes on a screenshot | `src`, `alt`, `device`, `caption?` |
| `photo-reveal` | A frame opens from a slit onto a full-bleed photo with a slow push in; a caption and credit rise over it | `src`, `alt`, `caption`, `credit?` |
| `logo-reveal` | A logo unfolds from its left edge, an accent rule draws beneath it, and a tagline drops out of the rule | `src`, `alt`, `tagline?` |
| `icon-array` | A grid of person icons; the first `filled` of `total` fill with the accent ("1 in 4") | `filled`, `total` (up to 100), `label` |
| `team-grid` | Two to six cards deal out, each with a photo or initials, a name and a role | `people` (`{ name, role, src? }[]`) |
| `venn-overlap` | Two or three circles grow and drift together; the shared region lights as they meet and its label lands there | `sets` (2 or 3 labels), `overlap` |
| `word-swap` | A fixed lead rises; the last phrase sits on a plate and swaps on each click, the next plate pushing the old one up and out; plates take the theme's hues and the last lands in the accent | `lead` (1 or 2 lines, up to 18 characters), `words` (2 to 5, up to 16 characters), `tone?` (`palette`, the default, or `neutral` for grey plates) |
| `bar-board` | A ranked board wipes across, bars grow one after another with their values counting beside them; the next click turns the leader, or the `highlight` row, to the accent and quiets the other bars | `rows` (`{ label, value }[]`, 2 to 6, largest first, labels up to 16 characters), `source` (up to 60), `highlight?` (a row's label), `build?`, `prefix?`, `suffix?` (up to 8 each) |
| `command-line` | A command bar wipes across and the command types on into it | `command` (up to 48 characters) |
| `scramble-text` | A word decodes from random glyphs into place, left to right | `text` (up to 16 characters), `label?` (up to 40) |
| `donut-build` | A ring draws one segment per click while the centre counts the running total; the newest segment is named on the ring and marked in the legend | `segments` (`{ label, value }[]`, 2 to 5, labels up to 16 characters), `prefix?`, `suffix?` (up to 8 each) |

### Clicks

Most templates use one click, at `at`. `list-cascade`, `timeline-sweep`, `process-flow`,
`word-swap` and `donut-build` take one click per item, from `at`; `comparison-split`, `myth-fact`
and `bar-board` take two, `at` and `at + 1`. `bar-board` with `build="together"` takes one.
With a literal `template` and a literal list in the MDX the deck counts these clicks itself,
whether the slide imports `MotionTemplate` or a file in `components/` re-exports it from
`@steamfield/decks/kit`. When the list comes from a data module, or the template sits inside a
deck component, set `clicks:` in the slide's frontmatter. `bar-board`'s count does not depend on
its rows, so imported rows need no `clicks:`.

### Placement

The kit stylesheet places a template by what kind it is, so a template on a fresh `decks new`
deck looks the same as in these examples, with no CSS of your own:

| Placement | Templates | What the slide gets |
| --- | --- | --- |
| Standalone | every template but the two below | The slide becomes a padded column (88px by 112px) at display type size, scaled by the viewer's text size, so a title gets its margin and a stat, ring or board fills the frame. A Markdown `##` headline above the template gets headline size |
| Overlay | `lower-third` | Nothing changes about the slide: the name and role sit at its bottom left, over whatever else is there |
| Bleed | `photo-reveal` | The photo covers the whole slide, edge to edge |

Your own layout wins. Inside a runtime layout (`Center`, `TwoCol` and the rest) the slide
keeps that layout's padding and flow, and the template alone gets display type, so it is the
same size as on a slide of its own. Inside an `od-slide` wrapper the story frame applies. The kit's
frame sets padding, font size and line height with `!important`, so a deck's own
`[data-deck-slide]` rule needs `!important` on those three to override it; inside a layout, a
deck sizes a template by targeting `.od-motion-template` or `.od-data-template` itself.

### Legibility at every click

- `bar-board`: on the emphasis beat the other bars step back to the theme's `step-back` level
  while their names and values stay at `text-step-back` (0.6 by default), so every row stays
  readable.
- `donut-build`: the ring is larger and the legend's values sit in a column. The newest
  segment gets a label and leader on the ring, and its legend row takes the heading weight and a marker,
  so two equal segments are told apart in a monochrome print. The emphasis moves with the
  click: the previous row eases back as the new arc draws.
- `process-flow`: the newest step holds the accent, and the previous step eases back as the new
  box arrives; earlier steps keep their labels at 0.6 or above.
- `stat-burst`: the label arrives while the number counts, the prefix and suffix hold still, and
  the number's box is as wide as the final value, so nothing shifts.

## Template by template

On the docs site each example below plays live above its code; the slides are in
`examples/guide-demos/slides/`. Every one uses `at={1}`, so the template enters on the first click.

### `title-reveal`

The headline's words rise through their masks one after another, leaning and settling upright; with a subtitle, an accent rule draws under them and the subtitle rises.

```mdx demo="guide-demos/title-reveal"
<MotionTemplate
  template="title-reveal"
  at={1}
  title="Night buses now reach every district."
  subtitle="Riverton Transit, 2026 service review"
/>
```

### `lower-third`

A name and role slide out from behind an accent block in the lower third, over whatever else is on the slide.

```mdx demo="guide-demos/lower-third"
<MotionTemplate template="lower-third" at={1} name="Priya Natarajan" role="Head of network planning" />
```

### `stat-burst`

A number counts up while a ring draws around it; the label slides in under it. With `suffix="%"` and a value from 0 to 100 the ring stops at the value, over a faint full circle.

```mdx demo="guide-demos/stat-burst"
<MotionTemplate template="stat-burst" at={1} value={94} suffix="%" label="Night trips that left on time in October" />
```

### `stat-compare`

The before value, then an arrow draws out of it and the after value counts from one to the other, with the signed change landing last.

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

Two to four tiles deal out from the left, each counting up to its value in the accent.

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

One item per click, rising behind a marker that draws beside it; earlier items move back and dim.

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

Quote marks draw, the quote appears word by word, the source follows.

```mdx demo="guide-demos/quote-card"
<MotionTemplate
  template="quote-card"
  at={1}
  quote="I stopped checking the timetable once the bus came every ten minutes."
  source="Night shift nurse, Eastgate rider survey"
/>
```

### `section-wipe`

An accent panel wipes across the canvas; the section number lands large, then the title.

```mdx demo="guide-demos/section-wipe"
<MotionTemplate template="section-wipe" at={1} number="02" title="What the pilot changed" />
```

### `agenda`

The talk's sections, earlier ones checked off, the current one highlighted.

```mdx demo="guide-demos/agenda"
<MotionTemplate
  template="agenda"
  at={1}
  items={["The pilot routes", "What riders told us", "Operating cost", "The 2027 proposal"]}
  current={2}
/>
```

### `end-card`

The closing title rises, a rule draws, a link types on beneath it.

```mdx demo="guide-demos/end-card"
<MotionTemplate template="end-card" at={1} title="Read the full service review." link="riverton.example.org/night-review" />
```

### `timeline-sweep`

One dated event per click: a dot draws the line on to the date and sets its label down.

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

Steps left to right; each slides out of the connector from the last one on its click.

```mdx demo="guide-demos/process-flow"
<MotionTemplate
  template="process-flow"
  at={1}
  steps={["Upload the scan", "Model flags a lesion", "Radiologist reviews", "Report goes to the GP"]}
/>
```

### `comparison-split`

The left side lands, then a divider opens and pushes the two sides apart as the right side lands.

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

The myth appears; on the next click a strike draws through it and the fact rises below.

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

The light comes up on a whole image, then closes in on one point; a ring and a leader lead to its label.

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

A laptop, phone or browser frame tips upright and its screen wakes on a screenshot. The
screenshot fills the screen from its top edge, so give the phone a portrait one.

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

A frame opens from a slit onto a full-bleed photo with a slow push in; a caption and credit rise over it.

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

A logo unfolds from its left edge, an accent rule draws beneath it, and a tagline drops out of the rule.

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

A grid of person icons; the first `filled` of `total` fill with the accent ("1 in 4").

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

Two to six cards deal out, each with a photo or initials, a name and a role.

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

Two or three circles grow and drift together; the shared region lights as they meet and its label lands there.

```mdx demo="guide-demos/venn-overlap"
<MotionTemplate template="venn-overlap" at={1} sets={["Nurses", "IT staff", "Patients"]} overlap="Design review" />
```

### `word-swap`

A fixed lead rises; the last phrase sits on a plate and swaps on each click, the next plate pushing the old one up and out; plates take the theme's hues and the last lands in the accent.

```mdx demo="guide-demos/word-swap"
<MotionTemplate
  template="word-swap"
  at={1}
  lead={["The night bus", "now reaches"]}
  words={["Eastgate.", "the airport.", "every district."]}
/>
```

### `bar-board`

A ranked board wipes across, bars grow one after another with their values counting beside them; the next click turns the leader, or the `highlight` row, to the accent and quiets the other bars.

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

`highlight` names the one row the emphasis accents, by its exact label, even when it ties with
other rows or sits last. Without it the leader takes the accent, or every row tied for the lead.
Rows keep their order and values and the axis starts at zero either way. A label that matches no
row throws `bar-board highlight must be one of "Harbor Line", "Eastgate N4", "Airport N1", "Riverside N7", got "Eastgate"`;
a label two rows share throws `bar-board highlight must name one row, but "Eastgate N4" labels 2
rows; rename one`.

`build="together"` grows the bars and lands the emphasis on the same click. `"steps"` (the
default) and `"focus"` are the same two beats. With rows from the deck's data and a headline
above the board:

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

A command bar wipes across and the command types on into it.

```mdx demo="guide-demos/command-line"
<MotionTemplate template="command-line" at={1} command="npm install --save-dev @riverton/gtfs-check" />
```

### `scramble-text`

A word decodes from random glyphs into place, left to right.

```mdx demo="guide-demos/scramble-text"
<MotionTemplate template="scramble-text" at={1} text="RT-2027" label="The plan the board votes on in March" />
```

### `donut-build`

A ring draws one segment per click while the centre counts the running total.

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

## Where a motion graphic fits

A motion graphic earns its place at the moments a talk turns, not on every slide. To pick a
template for a figure (a ranking, a before and after, one number), use the lookup by intent in
[data-templates.md](data-templates.md#find-a-template-by-intent), which covers both families.

| Moment | Template |
| --- | --- |
| The opening title, or a thesis stated on its own | `title-reveal` |
| One sentence whose ending changes ("we ship monthly, weekly, daily") | `word-swap` |
| A ranking whose leader, or one named row, is the point | `bar-board` |
| The parts of one whole, added one at a time | `donut-build` |
| A name, code or word that should land with a flourish | `scramble-text` |
| The install line or the one command to run | `command-line` |
| Introducing a speaker or a quoted person | `lower-third` |
| The one number the talk turns on | `stat-burst` |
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
| A proportion that should feel human ("1 in 4") | `icon-array` |
| The people behind the work | `team-grid` |
| Two or three ideas that meet in one | `venn-overlap` |
| A quote that carries an argument | `quote-card` |
| The close | `end-card` |

`bar-board` and `donut-build` carry a single headline comparison, one ranking or one share,
that the slide's claim is about: at most six rows and no time axis. Anything with an axis over
time, more rows, or several steps of evidence is a sourced chart through `OpenChart` or
`ChartSteps`. Both kinds read their figures from the deck's `data/*.ts`. The motion on a value
(a bar's length, an arc, a counter) never overshoots, so the picture never shows a number the
data does not have.

Leave them out of dense data slides (a chart carries those), of slides the speaker talks over
the whole time, and of runs of consecutive slides: three motion graphics in a row read as a
reel, not a talk. A deck of twenty slides usually has three to six.

## Check it

`decks film <deck> <slide> [click]` writes a contact sheet of a template's entrance (see
[cli.md](cli.md)). Read it: every part should be readable in the last frame, and nothing should
still be moving after about a second and a half. When film cannot verify the motion it writes
the before and after stills instead and says so. `decks inspect <deck> --every-click` checks the
layout at arrival and every click.

## Writing your own

Each template is one readable file. The package ships their sources in
`docs/motion-templates/`, next to this page. When no template fits, copy the closest one into
the deck's `components/motion-templates/`, with its CSS and the files it imports with `./`, and
change it. `bar-board` also imports three files from `../data-templates/`; copy those from
`docs/data-templates/` into `components/data-templates/`. Every other import is already a public
one. `useTemplateMotion(at, entrance, steps)` is the rule every template uses: the entrance on
click `at` or on arrival, each step on the next click, every tween a `fromTo`. The pieces it uses are public: `useTimeline` and gsap's
registered plugins (`SplitText`, `MorphSVGPlugin`, `MotionPathPlugin`, `DrawSVGPlugin`,
`CustomEase`) from `@steamfield/decks/motion`, `Camera` and `ShapeMorph` for camera moves and
morphs, and `Scene3D` from the kit for three.js. [motion.md](motion.md) covers them.
