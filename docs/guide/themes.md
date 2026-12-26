# Themes

A theme decides how a whole deck looks: type, colour, where things sit on each kind of slide, and how they move. You name one in the deck's `theme.json`, and no slide has to change:

```json
{ "extends": "spot" }
```

Change the name, and every slide is redrawn in the other theme. Slides name what they contain (a cover, a list, a chart), and the theme designs each kind.

## The themes

<!-- demo: theme-switch -->

| Theme | What you get | Font |
| --- | --- | --- |
| `planes` | Solid planes that overlap and run off the slide's edges, with one large claim per slide, on near-black violet. | Mona Sans |
| `spot` | One yellow disc on deep green. It grows, shrinks and travels to whatever the slide is about. | Hanken Grotesk |
| `classic` | The look the kit had before themes: hairlines and panels on near-black. The deck installs it itself, see [Decks without a theme](#decks-without-a-theme). | Inter |

`decks new` writes `"extends": "planes"`, and `decks new <alias> --theme spot` starts a deck in Spot. A `theme.json` with no `extends`, or a deck with no `theme.json`, has no theme and looks as it did before 1.6.

A built deck contains the styles and fonts of its own theme only. The theme loads the kit's styles too, so a deck that names one needs no `setup.ts` and no `@import` of the kit's stylesheet.

`examples/theme-sample` has one slide of each common kind. Run it, change `extends` in its `theme.json`, and the page reloads in the other theme.

## What you write, and what the theme draws

Write the content with plain Markdown, a layout or a template. No class names are needed.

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

There are two more kinds, `change` (one figure before and after, from `stat-compare`) and `close` (the last slide, from `end-card`).

Here is a cover. Planes puts the first `<small>` line under the title and the second on the plane behind. Spot sets the title on its disc and both lines in the corner.

```mdx
<Cover>
  <h1>The night bus now reaches every district.</h1>
  <small>Priya Natarajan</small>
  <small>Transit review, October</small>
</Cover>
```

A `Cover`, `Section` or `Center` has its own composition when it holds text, with or without a picture or a link. With a list in it, the slide is drawn as a `list`. With a chart, code, a `div` or a component of your own in it, the slide gets the theme's type and colours and no composition, and so does a slide built from your own components. For a chart or a diagram of your own, use `<div className="od-slide">` with an `<h1 className="od-h2">` above it.

When a slide is read as the wrong kind, name the right one in its frontmatter. The value is one of the kinds above, and any other value fails the build with the list.

```mdx
---
composition: statement
---
```

## Change a theme's colours and type

Tokens written beside `extends` go on top of the theme. This one turns Spot's disc and its charts orange:

```json
{
  "extends": "spot",
  "ramps": { "amber": ["#c2410c", "#f2701d", "#ff8a3d", "#ffc49b"] }
}
```

[kit.md](kit.md#a-decks-themejson) lists every token and the rules for each. While `decks dev` runs, a change to a token reloads the page and a change to `extends` restarts the server.

For anything a token does not cover, write CSS in `styles/index.css`. It loads after the theme, so your rule wins over a theme rule of the same specificity.

In a component, read the theme with `ink()` and `theme()` and in CSS with the `--od-*` variables, and the component follows whichever theme the deck names.

A deck's `setup.ts` runs after its theme is installed, so it can read the theme. Most themed decks do not have one.

## Decks without a theme

A deck with a design of its own names no theme. It installs the kit's classic tokens in `setup.ts`, with its own on top, and imports the kit's stylesheet itself. [kit.md](kit.md#setting-up-a-deck) shows both files. Upgrading the package does not restyle these decks.

To move one to a theme:

1. Add `"extends": "planes"` or `"extends": "spot"` to `theme.json`.
2. Delete `@import "@steamfield/decks/kit/styles.css"` from `styles/index.css`. The build stops and names the line if it is still there.
3. Delete `setup.ts` if all it did was install the theme.
4. Look at every slide. Tokens left in `theme.json` from the old design still apply, and CSS written for the old layout may now fight the theme.

## When something is wrong

| Message | Cause |
| --- | --- |
| `theme.json: no theme is named "spto". Themes: planes, spot, classic.` | A name that does not exist. |
| `styles/index.css:1:1: delete this import of @steamfield/decks/kit/styles.css. ...` | The deck names a theme and also imports the kit's stylesheet, which would load the kit's rules again over the theme's. |
| `theme: "spot" is not loaded. Name it in the deck's theme.json ...` | `resolveTheme({ extends: "spot" })` in a deck whose `theme.json` does not name it. A theme is a stylesheet as well as tokens, and the build loads it from `theme.json`. |

While `decks dev` runs, a broken theme file leaves the last valid deck on screen and shows the message.
