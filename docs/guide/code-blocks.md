# Code blocks

Fenced code blocks in a slide are syntax-highlighted at compile time. Fence options add a title, line numbers, a maximum height and line emphasis.

````mdx demo="guide-demos/code-block"
---
title: Types make the boundary readable.
---

# Types make the boundary readable.

```ts {3-6} at=1 lines=10 title="session.ts"
type Session = { name: string; role: "speaker" | "guest" };

export function welcome(session: Session) {
  const greeting = `Welcome, ${session.name}`;
  return session.role === "speaker" ? `${greeting}. You're on.` : greeting;
}
```
````

This is `examples/motion/slides/24-code.mdx`. Lines 3 to 6 are emphasized from click 1, numbering starts at 10, and the block is captioned `session.ts`.

## Options

Options go on the opening fence after the language, separated by spaces, in any order. Each may appear once.

| Option | Meaning |
| --- | --- |
| `{...}` | Lines to emphasize, in steps. See below. |
| `at=<n>` | The click at which the first step shows. A whole number, default 0. |
| `lines` | Show line numbers starting at 1. |
| `lines=<n>` | Show line numbers starting at `n` (1 or greater). |
| `title="..."` | A caption above the block, usually a filename. The text cannot contain a double quote. |
| `maxHeight=<n>` | Maximum height in canvas pixels (1 or greater). A taller block scrolls, and the emphasized lines are kept in view. |

An option that does not parse is a compile error naming the file and the option. That covers an unknown key, a repeated key, a reversed range such as `5-2`, a line number past the end of the block, and a value that is not a whole number.

## Line emphasis

Inside the braces, commas separate lines and ranges, and `|` separates steps. Write it without spaces.

| Written | Meaning |
| --- | --- |
| `{3}` | One step: line 3. |
| `{2,4-5}` | One step: lines 2, 4 and 5. |
| `{2\|4-5\|all}` | Three steps: line 2, then lines 4 and 5, then every line. |
| `all` | Every line emphasized. |
| `none` | Every line dimmed. |

Line numbers in the braces count from 1 within the block, whatever `lines=<n>` says.

During a step, its lines are at full strength and the others are dimmed. Before click `at`, nothing is emphasized and nothing is dimmed. Each `|` adds one more click, and the last step stays for any later click. Going back a click reverses it.

This block plays live above its code on the docs site (`examples/guide-demos/slides/85-line-emphasis.mdx`):

````mdx demo="guide-demos/line-emphasis"
```ts {3-4|5|6|8} at=1 lines title="fetch-with-retry.ts"
export async function fetchWithRetry(url: string, attempts = 3) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const response = await fetch(url);
    if (response.ok) return response;
    if (!isRetryable(response.status)) throw new HttpError(response);
    await sleep(250 * 2 ** attempt);
  }
  throw new Error(`${url} failed after ${attempts} attempts`);
}
```
````

At click 0 no line is emphasized. Clicks 1 to 4 emphasize lines 3 and 4, then line 5, then line 6, then line 8.

A block with `k` steps adds `at + k - 1` to the slide's click total, so the slide above has four clicks with no `clicks:` in its frontmatter. A block without braces uses no clicks. See [motion.md](motion.md) for how the total is counted.

## Magic move

A magic-move fence morphs one code block into the next on a click: tokens that stay move to their new place, removed ones fade out and new ones fade in. To write one, open with four backticks, the language `md` (or `markdown`) and `magic-move`, then put ordinary code fences inside, one per version. The syntax is Slidev's, so you can paste a Slidev fence in unchanged unless it uses `{*}` emphasis, which is not supported; use `{all}`.

This one plays live above its code on the docs site (`examples/guide-demos/slides/54-magic-move.mdx`):

`````mdx demo="guide-demos/magic-move"
````md magic-move "grade.ts" {lines: true}
```ts {1}
const passing = score >= 60;
```

```ts {1|2}
const passing = (score: number) => score >= 60;
passing(72);
```

```ts {all}
export function passing(score: number, cutoff = 60) {
  return score >= cutoff;
}
```
````
`````

Two things can follow `magic-move`, both optional:

- A title, either quoted (`"grade.ts"`) or in brackets (`[grade.ts]`).
- An options object with `at` (the click of the first version, default 0) and `lines` (line numbers, default off).

Each inner fence can have its own `{...}` line emphasis, as in a plain block, and its own `lines`.

Each version stays for as many clicks as it has emphasis steps, at least one, and the next click morphs to the next version. The slide above shows version 1 at click 0, version 2 with line 1 then line 2 emphasized at clicks 1 and 2, and version 3 at click 3. The click total is `at` plus every version's step count, minus 1, so this slide has 3 clicks with no `clicks:` in the frontmatter.

The morph plays only on a forward step in the play view with live motion. Going back, jumping, reloading, the presenter window, the overview and print show the version for the click at once, and each printed click page shows its own version.

A fence that does not parse is a compile error naming the slide and the line.

## Diagrams

A fence whose language is `mermaid` draws a [Mermaid](https://mermaid.js.org) diagram in the deck's colours instead of showing the code. There is nothing to install or import.

````mdx
```mermaid
flowchart LR
  A[Request] --> B{Cached?}
%% step
  B -- yes --> C[Return]
%% step
  B -- no --> D[Fetch] --> C
```
````

A line that reads `%% step` splits the diagram into click steps. Everything before the first marker shows from the start. Each block after a marker adds its nodes and edges on its own click, and going back hides them again. The newest step is drawn at full strength and earlier steps are dimmed, as in the data templates. The whole diagram is laid out once, so nodes already on screen never move when later ones appear.

Steps work in flowcharts (`flowchart` or `graph`) and sequence diagrams (`sequenceDiagram`). Other diagram types draw whole, and a `%% step` in one is a compile error naming the type. The step that shows each part depends on the diagram:

- In a flowchart, a node belongs to the first step that mentions it, as a declaration or either end of an edge. An edge belongs to the step of its line. A subgraph's frame appears with the step that opens it.
- In a sequence diagram, a message, note or activation belongs to the step of its line, a participant to the first step that mentions it, and a `loop`, `alt` or `opt` frame to the step that opens it.
- `style`, `classDef` and `linkStyle` lines apply from the start, wherever they are.

The click total counts the steps, so the slide needs no `clicks:` in its frontmatter. The only fence option is `at=<n>`, the click on which the first step shows (1 by default): ```` ```mermaid at=3 ````. Any other option, `at=0`, or an empty step is a compile error naming the slide file and the fence.

A diagram Mermaid cannot parse shows Mermaid's error in its place. `decks check` does not catch these, because Mermaid needs a browser, so look at the slide or run `decks shot`.

Outside the play view (the presenter, the overview, print, `decks shot`) a diagram shows the state for its click with no animation. `settled()`, which resolves when the deck has stopped moving, waits for the diagram. Mermaid is loaded only by slides with a diagram, so a deck without one does not include it.

Diagrams take their colours and font from CSS variables you can set in the deck's `styles/index.css`. By default the colours follow the slide's text colour, except for the note fill.

| Variable | Sets |
| --- | --- |
| `--deck-diagram-text` | Text. |
| `--deck-diagram-line` | Lines. |
| `--deck-diagram-node-fill` | The fill of a node. |
| `--deck-diagram-node-stroke` | The outline of a node. |
| `--deck-diagram-group-fill` | The fill of subgraphs and sequence frames. |
| `--deck-diagram-note-fill` | The fill of notes. By default a tint of `--deck-code-constant`. |
| `--deck-diagram-label-fill` | The box behind an edge label. By default the colour behind the diagram. |
| `--deck-diagram-font` | The font. By default the slide's font. |
| `--deck-diagram-step-back` | The opacity of earlier steps, `0.6` by default. |

## Languages

The language is the first word on the fence, and any language Shiki bundles works. A block with no language is plain text. An unknown language is rendered as plain text and logs a warning naming the file.

Inline code (single backticks) is not highlighted.

## Colors and font

Code colors come from CSS variables, which have dark defaults. Override them in the deck's `styles/index.css`.

| Variable | Colors |
| --- | --- |
| `--deck-code-background` | The block's background. |
| `--deck-code-foreground` | Plain text and parameters. |
| `--deck-code-keyword` | Keywords. |
| `--deck-code-string` | Strings and links. |
| `--deck-code-comment` | Comments. |
| `--deck-code-constant` | Constants. |
| `--deck-code-function` | Function names. |
| `--deck-code-punctuation` | Punctuation. |
| `--deck-code-caption` | The title and the line numbers. |
| `--deck-code-dim` | Opacity of a dimmed line. A number, default `0.35`. |

```css
:root {
  --deck-code-background: #1c1029;
  --deck-code-keyword: #ff86b5;
  --deck-code-dim: 0.25;
}
```

Code is set in the system monospace font at 32px with a line height of 1.6, and the title at 24px. Both sizes follow the viewer's text scale. The framework's styles are in the CSS layer `react-decks`, so any rule in the deck's own stylesheet overrides them:

```css
[data-deck-slide] pre code {
  font-family: "JetBrains Mono Variable", ui-monospace, monospace;
  font-size: calc(28px * var(--deck-text-scale, 1));
}
```

To select lines in CSS or tests, use their attributes. Each line is a `span` with `data-line="<number>"`, and `data-line-state="active"` or `"dim"` during a step. A numbered line also has `data-line-number`.

## `CodeBlock`

`CodeBlock`, exported by `@steamfield/decks/motion`, is the component a fenced block renders as. The framework maps the `pre` element to it for every slide. Don't write it by hand, because its input is the highlighted markup and `data-*` attributes the compiler produces, not a string of code.

What it does:

- Renders a `figure` with an optional `figcaption` (the title) and the `pre`.
- Reads the slide's click from `useSlide()` and marks each line active or dim.
- With `maxHeight`, scrolls the block itself (never the page) so the first emphasized line of the step is in view.
- Makes a block that scrolls focusable, so it can be reached by keyboard.
- Outside the play view, changes lines with no transition.

Limits:

- Arrow keys navigate the deck even while a scrolling block has focus.
- With `maxHeight`, only the first emphasized line of a step is guaranteed to be visible.
- A code block inside `<Notes>` is not highlighted and adds no clicks.
