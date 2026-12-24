# RFC 0013: Themes

Status: Accepted, 2026-12-23. Landed for 1.7: phase 1, and from phase 3 `decks new --theme`, the
guide page, the `deck-design` skill, the inspection of the sample decks in the gate and a switch on
the landing page. Still to do: the other themes, and the `/themes/` page once there are four. Spec: `plans/specs/2026-12-23-themes.md`. Build plan:
`plans/2026-12-23-themes-build.md`. Spike: branch `spike/themes`, which is evidence and not code to
merge.

## TL;DR

A theme is one folder: tokens, one stylesheet and its fonts. It never edits a template, and no
template names a theme. That works because every slide publishes the same small set of facts about
itself: what kind of slide it is, what each part of it is for, and where the important part sits. A
theme designs the thirteen kinds of slide once and every template that is one of those kinds
follows.

The spike built three themes this way: Spot, Transit and Planes itself. Each needed one stylesheet
and no edits to any template's stylesheet. Planes as built today needs its own rules in 33.

At 1.7 only the setting is public: `"extends": "planes"`. The facts stay internal until four themes
have used them, so 1.7 commits to one key and not to the whole contract.

## Problem

Planes, the new default look on `design/slop-pass`, is wired by name. `<html>` gets
`data-od-look="planes"`, and each template's stylesheet carries a block for it. That is 33 of the 44
template stylesheets, `slidePlane()` calls in 14 templates, and `theme().look === "planes"` branches
in three components. Every deck downloads every look's styles and fonts.

Nine more themes built that way are about 300 more blocks, and each new template needs styling ten
times. The setting's name and the way a theme is packaged also become public at 1.7, so the shape
has to be settled before then, even if only Planes ships in it.

## Evidence

The spike is on `spike/themes`, on top of a snapshot of the Planes work.

| Check | Result |
| --- | --- |
| Ten-slide sample deck in Spot and Transit | All ten kinds detected from the MDX. No template stylesheet edited. |
| 35 slides neither theme was drawn for: 19 motion templates, 12 data templates, 4 layouts | The 12 data templates follow from tokens. The others needed a shared fix in the contract, not a rule per template. A few still need design work, listed below. |
| Planes redrawn on the contract, ten slides, beside today's | Same composition on all ten, from one stylesheet of about 150 lines and two shapes. Small differences in position and size. The column chart's bar width and corners are not reachable. |
| Planes before and after the framework changes, 45 slides | No visible change. The largest difference was 415 pixels in one slide, each by one level in 255. |
| Films of the sample deck in both themes | The disc and the line travel between clicks and between slides. |

What the 35 slides taught us, all now in the design below:

- A kind of slide has to promise a structure. `timeline-sweep` and `process-flow` were both "steps"
  but only one had a marker per item, so the timeline drew off the slide. `stat-compare` and
  `metric-grid` were both "number" and broke, which is why `change` and `grid` are kinds of their own.
- A theme needs working defaults underneath it. With a readable default size and place for every
  part, a slide the theme did not foresee looks plain and still reads.
- CSS anchor positioning looked ideal for putting the disc on the current step, and failed on film.
  In our Chromium the anchor followed the element while GSAP was still moving it, so the disc
  drifted or blinked out. The runtime now measures where the part comes to rest.
- The theme has to load after the kit's components as well as its styles. Loaded before them, template
  CSS won wherever specificity tied.
- A slide opened directly was measured before its module had loaded, so its shapes had no position.
  Measuring has to happen when the slide's content mounts.
- GSAP writes `translate: none` on anything it animates, so a theme cannot use `translate` to place a
  template's parts.
- The slide transition treated a whole template as one figure, which left old text on screen under
  the new slide. Under a theme its pieces are now the named parts.

The suite fails 37 tests on the spike and 33 on the Planes snapshot it started from. The four new ones
are the spike's unregistered sample decks, hex values in its stylesheets, one expected new manifest
field, and the part naming that the design now limits to decks with a theme.

Not proven: Planes beyond those ten slides, story cards and stages, and slides with an overlay. Only
settled frames of the 35 slides were looked at, and the published package build does not carry the
theme files yet.

## Options

| | A. Rules by theme name (today) | B. Facts plus one stylesheet (recommended) | C. A theme supplies components |
| --- | --- | --- | --- |
| Adding a theme | Edit about 33 stylesheets | Write one stylesheet | Reimplement templates in React |
| Adding a template | Style it once per theme | Say which kind it is and name its parts | Every theme implements it or falls back |
| What a theme can change | Anything | Placement, size, colour, shapes, movement. Not the markup. | Anything |
| Cost | Themes times templates | A contract to keep stable | Ten sets of components and their tests |

Slidev works like C. It gives a theme the most freedom, and it is the reason Slidev themes support
different sets of layouts. B is enough if CSS can draw all ten ideas. On paper it can, with one
addition for Ledger (see phase 2).

## Design

```mermaid
flowchart TB
  subgraph deck[Your deck]
    choice[theme.json]
    slide[Slide MDX]
  end
  subgraph build[Decks build]
    plugin[Theme loader]
    compiler[MDX compiler]
  end
  subgraph theme[One theme folder]
    tokens[Colours and type]
    sheet[theme.css and fonts]
  end
  page[Slide on screen]
  choice --> plugin
  plugin --> tokens
  plugin --> sheet
  slide --> compiler
  compiler --> page
  tokens --> page
  sheet --> page
  %%@relay 1
  %%@view themes "How a theme reaches a slide"
  %%@summary "The deck names one theme, the build loads only that theme, and the theme styles the facts each slide publishes."
  %%@subtitle choice "extends: spot"
  %%@subtitle plugin "loads one theme"
  %%@subtitle compiler "names the composition"
  %%@subtitle tokens "tokens"
  %%@subtitle page "facts plus style"
  %%@poster styled
  %%@step named "The deck names a theme in theme.json"
  %%@send choice -> plugin "spot"
  %%@state plugin running
  %%@step loaded "The build loads that theme and no other"
  %%@send plugin -> tokens
  %%@send plugin -> sheet
  %%@state plugin done
  %%@step read "The compiler reads what kind of slide this is"
  %%@send slide -> compiler "MDX"
  %%@state compiler running
  %%@step facts "The slide publishes facts, and no theme name"
  %%@send compiler -> page "steps"
  %%@state compiler done
  %%@state page waiting "Not styled yet"
  %%@step styled "The theme decides what a steps slide looks like"
  %%@send tokens -> page "colours"
  %%@send sheet -> page "disc"
  %%@state page done
```

### Choosing a theme

```json
{ "extends": "spot", "accents": { "amber": "#ffb000" } }
```

`extends` names a built-in theme, and the deck's own tokens apply on top, which is what the word
means in `tsconfig.json`. The Vite plugin reads it, and the generated entry imports, in this order:
the kit's components and styles, that theme's `theme.css`, its tokens, then the deck's `setup.ts` and
`styles/index.css`. Import order is the cascade, so a deck's CSS wins over its theme without `!important`
or layers. Only the named theme is imported. Today `kit/styles.css` also loads Inter and Mona Sans, and the
spike's Spot build carries both, so those imports move into the themes that use them. After that a
built deck has only its own theme's fonts and styles.

A deck that names no theme is classic and does not change. The compiler does no classifying or part
naming for it: in the spike, doing so handed a deck's own `h1` component a prop it had not asked for.

`installTheme(resolveTheme(deckTheme))` in an existing `setup.ts` keeps working. The base is installed
by a small virtual module the entry imports ahead of `setup.ts`, because a statement in the entry
itself would run after every import, `setup.ts` included. `setup.ts` can then read the theme and
override it. This replaces "There is no theme module" in architecture section 6.

In dev, a change to `extends` restarts the server the way a change to `deck.config.ts` does, and a
change to a token updates like any module. The plugin watches neither today. New decks need neither
that call nor the kit's `@import`.

| Mistake | What happens |
| --- | --- |
| Unknown name | The build fails with the value and the list of themes |
| `extends` is not a string | The build fails with the value |
| `styles/index.css` still imports `@steamfield/decks/kit/styles.css` | The build fails naming the file and line, because the import would load the kit's rules again over the theme's |
| `resolveTheme({ extends: "spot" })` in a deck whose `theme.json` does not name it | Throws: name the theme in `theme.json`, where the build can load its styles |

The third row means an existing deck changes two lines and not one. The alternative is dropping that
import silently, which needs a custom resolver.

### What a slide publishes

This is internal in 1.7: written up in `docs/architecture.md` as an Outline section, absent from the
guide, and free to change in a minor release. It becomes Final, in section 3, when the fourth theme
ships. The two things an author can type, `extends` and frontmatter `composition`, are public from the
start.

Every slide of a deck that names a theme gets `data-deck-themed` on its root, whatever its kind and
whether or not the theme has shapes. The defaults in `contract.css`, the variables and the
transition's use of parts all depend on that attribute.

`data-deck-composition` on the slide root is the kind of slide:

| Kind | Required parts | Optional parts |
| --- | --- | --- |
| `cover`, `section`, `close` | title | label, support |
| `statement` | none | title, before, support |
| `quote` | title | support |
| `number` | value | support |
| `change` | before, value | delta, support |
| `list` | items, item | title, marker, a current item |
| `steps` | items, item, and in each item a marker and a label | support |
| `grid` | items, item | media, value, label, support |
| `split` | two sides, or a title and support | items |
| `picture` | media | title, caption, support |
| `chart` | none | panel, title, source, finding |

The MDX compiler works it out. A template has one kind, listed in `core`. A layout has one. Markdown
is read by shape: a heading alone or with paragraphs is `statement`, a heading and a list is `list`, a
block quote is `quote`. An ordered list is `list` too, because Markdown has no current step to mark.
Overlays such as `lower-third` are skipped, so a chart with a lower third is still a `chart`.

A slide it cannot classify, such as a custom component, publishes no kind. It gets the theme's
tokens, type sizes and frame, and no shapes. Story cards and stages keep their own `od-*` vocabulary,
which each theme styles directly, as Planes does now in `planes-story.css`.

Frontmatter `composition: list` sets the kind by hand, and a value outside the table fails the build.
The kind is stored in the manifest beside the click count, so an edit that changes it reloads the page
in dev, as changing the click count does now. Other text edits still update in place.

`data-deck-part` names what an element is for, using the words in the table. Templates write it, and
the compiler writes it for Markdown and for the kit's type classes. A decorative element a template
draws for the classic look is `rule` or `mark`, and themes hide those.

On the slide root, as CSS variables:

- `--deck-no`, `--deck-slides`, `--deck-click`, `--deck-clicks`.
- `--deck-title-*`, `--deck-value-*`, `--deck-current-*` and `--deck-finding-*`, each with `x`, `y`,
  `w` and `h`: where the title, the figure, the current item's marker and the chart's finding come to
  rest. `x` and `y` are the top left corner in canvas pixels, as in section 4.3's `Box`. They are
  measured when the slide's content mounts, on each click, when fonts finish loading, and when a
  direct child of the slide or a named part changes size. Transforms are ignored, because entrances animate them, so a
  template places these parts without `transform` or `translate`.

Every template's wrapper carries `data-deck-template` with its name. A motion template's also has
`--deck-accent`, the colour of its `accent` or the theme's, so a theme can paint its own surfaces in it.

A template says what is being talked about now, since only it knows which click it starts on:
`aria-current` on a step or a row, and an empty `data-deck-current` on a side of a comparison or on a
finding, from the click that shows it. A theme selects on those and never on the click number.

`--deck-arrive` runs from 1 to 0 as a template enters, so a theme can bring its own surfaces in.

### Shapes that travel

`"shapes": 4` in a theme's `theme.json` gives every slide four empty elements, numbered by
`data-deck-shape`. The theme places them per kind of slide. Between clicks they transition. Between
slides, `carry` moves shape 1 on the old slide to where shape 1 is on the new one, so the audience
sees one object. A shape that exists on only one of the two slides leaves towards
`--deck-shape-away`, or fades.

```mermaid
flowchart TB
  press[Next click] --> host[Slide host]
  host --> parts[Named parts]
  parts --> measure[Settled positions]
  measure --> shape[The disc]
  press --> carry[Slide change]
  carry --> shape
  %%@relay 1
  %%@view shapes "How the disc follows the talk"
  %%@summary "Between clicks a shape transitions to the current part. Between slides the same shape travels from its old place to its new one."
  %%@subtitle parts "current step"
  %%@subtitle measure "ignores animation"
  %%@subtitle carry "old slide to new"
  %%@poster landed
  %%@step click "The presenter moves to the next step"
  %%@send press -> host
  %%@state host running
  %%@step mark "The template marks the new step as current"
  %%@send host -> parts "step 3"
  %%@state host done
  %%@step place "The runtime publishes where that part comes to rest"
  %%@send parts -> measure
  %%@then
  %%@send measure -> shape "x, y"
  %%@state shape running "Gliding"
  %%@step landed "The disc is on the new step"
  %%@state shape done
  %%@step next "On the next slide the same disc travels on"
  %%@send press -> carry
  %%@then
  %%@send carry -> shape "travels"
```

In presenter, overview, print and instant motion the shapes are in place with no movement. In a
transition other than `carry`, they change with their slide.

### A theme's files

```
packages/kit/src/themes/
  contract.css         readable defaults for every kind and part
  spot/theme.json      tokens, and "shapes": 1
  spot/theme.css       imports ../contract.css and ./fonts.css, then the design
  spot/fonts/          woff2 subsets and the licence
```

The published package exports only the files the generated entry imports, and not the folder.

Rules for `theme.css`, each checked by a test in `tests/`: no hex values, no raw durations, no class
names from a template's CSS module. A rule that serves one template must say so with
`data-deck-template`, and a theme may name at most eight. That is the spec's phase 1 limit, moved to
where it can be counted. A selector can still single out a template by its structure, as the spike's
Spot does three times with `:has()` and `:empty`. A test cannot catch that, so review does.

Chart marks are not parts. The things Planes changes about them (bar width, corner radius, line
weight) become keys in the `data` token group, which every data template already reads.

### Where the code goes

| Package | Gets |
| --- | --- |
| `core` | The list of kinds and the template table; `SlideMeta.composition` |
| `node` | Classification and part naming in `mdx/`; the theme loader in `dev/` |
| `runtime` | The attribute, variables, shape elements, settled positions; parts as transition pieces |
| `motion` | Shapes in `carry`; `arrive()` |
| `kit` | Part names in templates; `themes/` |
| `decks` | Theme files copied into the published package, and a `./themes/*` export |

The runtime imports nothing from the kit. It receives the shape count through the generated entry.

## Plan

Each phase stops for a look at rendered slides before the next starts.

**Phase 1. The contract, with Planes and Spot.** Lands on top of the finished Planes work.

1. Contract, loader and errors as above, written into architecture sections 3, 4.3, 6.2 and 7.1.
   Done when a deck with only `"extends": "spot"` builds from the packed tarball, each error above has
   a test, a `setup.ts` that reads and overrides the theme works, and no other theme's font or CSS is in the output. One of those tests names a part whose template rule
   ties with the theme's, in a production build, and expects the theme's.
2. Planes is redrawn in `themes/planes/`, starting from the spike's. Its rules cannot be moved across
   as they stand: they select class names that CSS Modules hash. Done when no template stylesheet or
   component names a look, and Riley has compared `recipes` and `data-templates` side by side with
   today's Planes and approved every slide that differs. Its planes may now travel, so films too.
3. Spot finished on every layout, story card and template, with and without an overlay. Done when it passes the spec's quality bar.
4. A kit test renders every template and fails if it lacks a part its kind requires. Done when
   removing one `data-deck-part` turns it red.
5. The custom example decks are pixel-compared. Done when none changes.

Stop if Spot or Planes needs more than eight named templates, or if redrawing Planes keeps asking for
a new fact per template. Either would mean B has failed and we choose between A with fewer themes, and C.

**Phase 2. Draw the other eight** on the same ten slides. Transit is mostly drawn. Ledger lines its
figures up on the decimal point, so number templates will need the integer and fraction as separate
parts. Listing's focus bar needs a current item in every clicked list, and only `agenda` marks one
today. Quilt draws its blocks as item backgrounds, since items have no published positions. Those are
settled here, while the contract is still internal. Done when Riley has kept, redirected or dropped each one.

**Phase 3. First release.** Planes, Spot and two more; `decks new --theme`; the `/themes/` page; the
guide page; the `deck-design` skill. Done when `decks inspect` reports nothing for the sample deck,
`recipes` and `data-templates` in all four themes, in the gate. The gate copies each deck to a
temporary folder with a `theme.json` naming the theme, so the CLI needs no theme flag. The site builds
the sample deck once per theme, and the page loads the chosen build. The spec's single build that reads
its theme from the URL is dropped, because a build carries one theme.

**Phase 4. The rest**, in batches of up to three. The contract becomes Final when the fourth theme
ships.

1.7 needs phase 1. 1.6.0 shipped Planes as a built-in look, before this contract.

## Scope

In: the setting, the contract, the loader, shapes, ten themes, the page, the guide and the skill.

Out: themes from npm or a deck's own folder, light and dark variants, changing theme while a deck
runs, a theme editor, and per-theme React components. The page switches theme by reloading.

## Risks

| Risk | What we do |
| --- | --- |
| The contract will need new kinds or parts | It is internal until four themes have used it. After that, adding one is a minor release, because `contract.css` gives it a default in every theme. |
| Themes converge because they style the same thirteen kinds | The greyscale thumbnail check in the spec, in phase 2, before anything is built |
| Long titles and missing parts break an absolute layout | Themes lay out in flow where a part is optional; `decks inspect` runs in every theme |
| Classification guesses wrong | Frontmatter overrides the kind, which is on the slide root as `data-deck-composition` |

Known design work left in the spike: the heat grid's last row touches its source line in both themes,
Spot's struck-out myth slide keeps its pink, and a list with no title leaves an empty corner.

## Verification

`bun run check`, plus: contact sheets of every template at every click per theme, films of the sample
deck forward and back, the pixel comparisons in phase 1, and a deck built from the tarball outside
the repo.

## Decided

1. The setting is `extends`, and it is the only public part besides the theme names and frontmatter
   `composition`.
2. A deck that names no theme is classic, including one that calls `resolveTheme()` with no argument.
   `decks new` writes `"extends": "planes"`, so a new deck still starts on Planes. This reverses
   the default 1.6.0 shipped with.
3. 1.7 ships with Planes and Spot. The themes page opens at four themes.
4. Planes may shift slightly as it is redrawn. Riley approves each slide that differs.
