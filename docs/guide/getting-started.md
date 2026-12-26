# Getting started

Install Decks, create a deck, then run it with `decks dev <deck>` and build it with `decks build <deck>`.

A local install does not put `decks` on PATH; [Commands](#commands) shows how to run it. To have a coding agent write the deck, start with [Working with an agent](agents.md).

## Deck files

A deck is a directory with a `deck.config.ts` and a `slides/` folder:

```
my-deck/
  deck.config.ts        required: export default defineDeck({ title: "..." })
  package.json          the deck's dependencies
  slides/01-cover.mdx   required: one .mdx file per slide
  slides/02-point.mdx
  components/*.tsx      optional: components every slide can use without importing
  layers/above.tsx      optional: drawn over every slide
  layers/below.tsx      optional: drawn under every slide
  layers/credit.tsx     optional: replaces the built-in credit
  theme.json            optional: names the deck's theme, with your changes to it
  setup.ts              optional: runs once before the deck mounts
  styles/index.css      optional: loaded once, after the framework's styles
  public/               optional: static files served at the site root
```

The framework generates `index.html` and the slide list, so you don't write either.

| Path | Rules |
| --- | --- |
| `deck.config.ts` | Must have a default export. See [config.md](config.md). |
| `slides/*.mdx` | Only `.mdx` files directly under `slides/` are slides. Subdirectories and `.md` files are ignored. |
| `components/*.tsx` | Only `.tsx` files directly under `components/` are scanned. Each named export is available in every slide under its name, and a default export under the file's basename. See [slides.md](slides.md). |
| `layers/` | Only `above.tsx`, `below.tsx` and `credit.tsx` are allowed. Any other `.tsx` file there is an error. See [config.md](config.md). |
| `theme.json` | `"extends"` names a built-in theme, and any other key changes one of its tokens. See [themes.md](themes.md). |
| `setup.ts` | Imported for its side effects before any component module. A deck that uses the kit without a built-in theme installs its tokens here. |
| `styles/index.css` | The one stylesheet the framework loads for you. Import others from it. |
| `public/` | Vite's public directory. `public/field.svg` is served as `field.svg`. `public/favicon.svg`, `.png` or `.ico` becomes the page icon; without one, the page uses the Decks mark. `public/og.png` or `og.jpg` becomes the link preview image when `url` is set. |

You can add any other files and folders, such as `data/` or `scene/`, and import them from components or slides.

Use Node 22.12 or later. In your project directory, install the package and its React peers:

```bash
bun add @steamfield/decks react react-dom
```

With npm, use `npm install @steamfield/decks react react-dom`. This one package contains the runtime, motion, kit and Node APIs. You import the last three from `@steamfield/decks/motion`, `/kit` and `/node`.

## Slide order

Slides are sorted by filename, compared as plain strings, so number them with a fixed width: `01-cover.mdx`, `02-steps.mdx`, `10-end.mdx`. To reorder slides, rename the files.

A slide's id is its filename without `.mdx` (`02-steps`). Its number is its 1-based position among visible slides. A slide with `hide: true` in its frontmatter is dropped before numbering, so the slides after it move up by one.

## Commands

`@steamfield/decks` installs the `decks` command. Run it from the project directory that holds `decks.json`. Keep the `-p @steamfield/decks` part, because npm has an unrelated package named `decks` that the runner could fetch instead:

```bash
bunx -p @steamfield/decks decks dev hello
npx -p @steamfield/decks decks build hello
```

You can also add scripts to `package.json` (`"dev": "decks dev hello"`, `"build": "decks build hello"`), which use the installed command, and run `bun run dev` or `npm run dev`. The rest of the guide writes the command as `decks` for short.

### `decks dev <deck> [--port <n>] [--open] [--live-term]`

Serves the deck with live updates and prints its URL.

| Flag | Default | Meaning |
| --- | --- | --- |
| `--port <n>` | first free port from 3030 up | A whole number from 0 to 65535. If the port you give is taken, the command fails instead of trying another. `0` lets the OS pick. |
| `--open` | off | Open the deck in a browser. |
| `--live-term` | off | Run real shells in the deck's `LiveTerm` panes, on macOS and Linux. See [terminal.md](terminal.md). `decks build` and the other commands reject it. |

What an edit does while `dev` runs:

| Change | Result |
| --- | --- |
| A slide's body | That slide hot-updates. If the edit changes the slide's counted click total, the page reloads. |
| A slide's frontmatter; a slide added, removed or renamed | The page reloads at the same slide and click, which are stored in the URL. |
| A component file edited | Hot update. If the edit changes which names the file exports, the page reloads. |
| A file added to or removed from `components/` or `layers/` | The page reloads. |
| `setup.ts`, or a token in `theme.json` | The page reloads. |
| `extends` in `theme.json` | The server restarts with the other theme. |
| `deck.config.ts` | The server restarts. If the config is invalid, the server keeps using the last valid one and shows the error. |

### `decks build <deck> [--out <dir>] [--base <path>]`

Writes a static site. Navigation uses the URL hash, so the output needs no server rewrites.

| Flag | Default | Meaning |
| --- | --- | --- |
| `--out <dir>` | `dist/{name}`, or `_config.outDir` from `decks.json` | Output directory. `{name}` is replaced with the deck's name. |
| `--base <path>` | `./`, or `_config.base` from `decks.json` | Base URL of the built site. The default `./` works from any path. |

`build` empties the output directory first, so it refuses to run when `--out`:

- is the deck directory or the working directory, or contains either;
- exists, is not empty, and was not written by `decks build`;
- is a file, a dangling symlink, or not writable.

Set the base with `--base` or `_config.base`. They override a `base` inside the deck's `vite` option.

`decks`, `decks dev --help` and `decks build --help` print usage. An unknown command or option is an error.

## Register a deck

`<deck>` is either an alias from `decks.json` in the working directory, or a path to a deck directory.

```json
{
  "_config": {
    "outDir": "dist/{name}",
    "base": "./"
  },
  "basic": { "dir": "examples/basic" },
  "motion": { "dir": "examples/motion" }
}
```

- Each key that does not start with `_` is an alias. Its `dir` is resolved against the working directory.
- `_config.outDir` and `_config.base` are the defaults for `decks build`. Both are optional.
- With no `decks.json`, or for a deck that is not in it, pass the directory: `decks dev ./my-deck`.

The deck's name is the alias, or the directory's basename when you pass a path. It replaces `{name}` in the output path. It is also part of the name of the channel that keeps a deck's windows in sync, so two decks served from one origin do not control each other.

## Minimal example

Create these five files under `decks/hello/`, then register the directory in the project's `decks.json`:

```json
{"hello":{"dir":"decks/hello"}}
```

`deck.config.ts`:

```ts
import { defineDeck } from "@steamfield/decks/node";

export default defineDeck({ title: "Hello" });
```

`theme.json` names the theme, which also loads the kit's styles and a font (see [themes.md](themes.md)):

```json
{ "extends": "planes" }
```

`components/ImportedStep.tsx`:

```tsx
import { Step } from "@steamfield/decks/motion";

export function ImportedStep() {
  return <Step at={2}><p>Imported step appears.</p></Step>;
}
```

`slides/01-cover.mdx`:

```mdx
---
title: Hello
clicks: 2
---

import { StoryCard } from "@steamfield/decks/kit";

# Hello, decks.

<Step at={1}><p>Provided step appears.</p></Step>

<ImportedStep />

<StoryCard lead="The kit loads too." />
```

`slides/02-end.mdx`:

```mdx demo="guide-demos/inline-story"
---
clicks: 1
---

import { StoryCard, StoryStage, useStage } from "@steamfield/decks/kit";

export function Story() {
  const { copy, clicks, beats } = useStage({
    copy: [{ lead: "A story starts here." }, { lead: "The story advances." }],
    beats: (_tl, beat) => { beat(0); beat(1); },
  });
  return <StoryStage beats={beats} click={clicks}
    overlay={<h1 className="od-story-head">Ready to present.</h1>}
    card={<StoryCard lead={copy.lead} />} />;
}

<Story />
```

Press ArrowRight twice to reveal both steps, then once more to reach slide 2.

`<Step>` needs no import in MDX. A component of your own, such as `ImportedStep`, imports it from `@steamfield/decks/motion` and is available in MDX under its export name. The first slide sets `clicks: 2` because the compiler cannot count the step inside that component's body.

To copy from a working deck, start with `examples/basic` (the smallest) or `examples/motion` (one slide per motion component, transition and layout). `examples/tides-slide` and `examples/building-for-agents` are story decks that use the kit.
