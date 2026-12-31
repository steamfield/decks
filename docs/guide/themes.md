# Themes

Switching themes requires Decks 1.7.0 or later. With 1.6.0, use `decks new my-talk` to start a deck in the default style.

A theme sets a deck's fonts, colours, slide layouts and motion. Name one in the deck's `theme.json`:

```json
{ "extends": "spot" }
```

To switch themes, change the name. The slides stay as they are, because a slide only says what it contains (a cover, a list, a chart) and the theme has a design for each.

## Built-in themes

<!-- demo: theme-switch -->

| Theme | Look | Font |
| --- | --- | --- |
| `planes` | Large overlapping blocks of colour that run off the slide's edges, on near-black violet. | Mona Sans |
| `spot` | A yellow disc on deep green. The disc changes size and position from slide to slide. | Hanken Grotesk |
| `classic` | The kit's look before themes existed: thin lines and panels on near-black. A deck installs it in `setup.ts`; see [Decks without a theme](#decks-without-a-theme). | Inter |

`decks new` writes `"extends": "planes"`, and `decks new <alias> --theme spot` starts a deck in Spot. A `theme.json` with no `extends`, or a deck with no `theme.json`, has no theme and looks as it did before 1.6.

A theme also loads the kit's styles, so a deck that names one needs no `setup.ts` and no `@import` of the kit's stylesheet. A built deck contains only its own theme's styles and fonts.

To compare themes on real slides, run `examples/theme-sample`, which has one slide of each common kind, and change `extends` in its `theme.json`.

## Slide types

The theme works out what kind of slide it has from the Markdown, layout or template you write. You don't need class names.

| You write | Kind of slide |
| --- | --- |
| `<Cover>` with a heading, then up to two `<small>` lines: who, then where or when | `cover` |
| `<Section>` with a heading | `section` |
| A heading alone, or with a paragraph | `statement` |
| A heading and a list. With `<Steps>`, each click adds an item. | `list` |
| `<TwoCol>` | `split` |
| `<ImageSide>` | `picture` |
| A block quote | `quote` |
| A motion template, such as `stat-burst`, `process-flow` or `team-grid` | The template's own: `number`, `steps`, `grid` |
| A data template | `chart` |

Two more kinds come from motion templates: `change` from `stat-compare` (one figure before and after), and `close` from `end-card` (the last slide).

In this cover, `planes` puts the first `<small>` line under the title and the second on the block behind it. `spot` puts the title on the disc and both lines in the corner.

```mdx
<Cover>
  <h1>The night bus now reaches every district.</h1>
  <small>Priya Natarajan</small>
  <small>Transit review, October</small>
</Cover>
```

The theme lays out a `Cover`, `Section` or `Center` that holds text, with or without a picture or a link. If it holds a list, the slide is drawn as a `list`.

A slide with a chart, code, a `div` or your own component in it gets the theme's fonts and colours but no layout. For your own chart or diagram, use `<div className="od-slide">` with an `<h1 className="od-h2">` above it.

If the theme picks the wrong kind, set `composition` in the slide's frontmatter to one of the kinds above. Any other value fails the build and prints the valid ones.

```mdx
---
composition: statement
---
```

## Customize a theme

Add tokens beside `extends` to override the theme's. This turns the disc and charts in `spot` orange:

```json
{
  "extends": "spot",
  "ramps": { "amber": ["#c2410c", "#f2701d", "#ff8a3d", "#ffc49b"] }
}
```

[kit.md](kit.md#themejson) lists every token and the rules for each. While `decks dev` runs, a change to a token reloads the page and a change to `extends` restarts the server.

For anything the tokens don't cover, write CSS in `styles/index.css`. It loads after the theme, so your rule wins over a theme rule of the same specificity.

To make your own components follow the theme, read colours with `ink()` and `theme()` in JavaScript and the `--od-*` variables in CSS.

If the deck has a `setup.ts`, it runs after the theme is installed and can read it.

## Decks without a theme

A deck with its own design leaves out `extends`. It installs the kit's classic tokens in `setup.ts`, overrides the ones it wants to change, and imports the kit's stylesheet; [kit.md](kit.md#setup) shows both files. Upgrading the package does not restyle these decks.

To move one to a theme:

1. Add `"extends": "planes"` or `"extends": "spot"` to `theme.json`.
2. Delete `@import "@steamfield/decks/kit/styles.css"` from `styles/index.css`. The build stops and names the line if it is still there.
3. Delete `setup.ts` if all it did was install the theme.
4. Look at every slide. Tokens left in `theme.json` from the old design still apply, and CSS written for the old layout may conflict with the theme's.

## Errors

| Message | Cause |
| --- | --- |
| `theme.json: no theme is named "spto". Themes: planes, spot, classic.` | A name that does not exist. |
| `styles/index.css:1:1: delete this import of @steamfield/decks/kit/styles.css. ...` | The deck names a theme and also imports the kit's stylesheet, which would load the kit's rules again over the theme's. |
| `theme: "spot" is not loaded. Name it in the deck's theme.json ...` | `resolveTheme({ extends: "spot" })` in a deck whose `theme.json` does not name it. A theme is a stylesheet as well as tokens, and the build loads it from `theme.json`. |

While `decks dev` runs, a broken theme file leaves the last valid deck on screen and shows the message.
