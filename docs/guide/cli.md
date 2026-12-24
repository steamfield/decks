# The decks command

The `decks` command ships in `@steamfield/decks`. Run it from the directory that holds `decks.json` as `npx -p @steamfield/decks decks <command>`, or `bunx -p` with Bun. `npx decks` without the `-p` part fetches an unrelated package. `decks --help` lists the commands and `decks <command> --help` the flags of one. A coding agent should start with [Working with an agent](agents.md#how-the-agent-runs-decks), which says which command answers which question.

`decks dev` and `decks build` are in [getting-started.md](getting-started.md); `decks dev --live-term` is in [terminal.md](terminal.md) and `decks dev --remote` in [presenting.md](presenting.md#remote-presenter). This page covers the rest. Every command that takes a deck accepts an alias from `decks.json` or a directory, and a bare name that is neither resolves under `_config.decksDir` (default `decks/`).

## `decks new <alias> [dir] [--story] [--theme spot] [--author "Name"] [--url example.com]`

Scaffolds a deck under `decksDir` and registers it in `decks.json`, keeping every other key in the file. `dir` defaults to the alias. Without `--story` you get a conventional deck: a cover and one three-point slide. With `--story` you get a story deck: a cover, a first stage built on `StoryStage`, `StoryCard` and `useStage`, a data module with a provenance comment, and a `data-sources.md` skeleton. Both come with a `theme.json` that names a theme: `planes`, or the one given with `--theme` ([themes.md](themes.md) lists them). `--url` adds the brand URL to it. The command refuses an alias that is already registered, an alias starting with `_`, a `dir` with a slash, a directory that exists, or a theme that does not, and writes nothing in those cases.

## `decks check`

Checks the whole project and exits 1 if anything is wrong, one problem per line:

| Problem | Meaning |
| --- | --- |
| `unregistered: <dir>` | A directory under `decksDir` holds a `deck.config.ts` but has no `decks.json` entry. |
| `missing: <alias> -> <dir>` | An entry points at a directory with no `deck.config.ts`. |
| `alias collision` | An alias equals another deck's directory name. |
| `<alias>: <message>` | The deck's config failed to load. |
| `no slides: <alias>` | The deck has no visible slides (`dev` and `build` would refuse it). |
| `<alias>: slide name: <file> (<reason>)` | A slide file is not `NN-slug.mdx`, or two share a number; the reason says which. |
| `<alias>: notes: <file> has [click] cues for N click(s), but the slide has M` | A visible slide's notes use `[click]` markers, and they cover a different number of clicks than the slide has, so cues would highlight on the wrong step. Notes with no markers are not checked. |
| `<alias>: clicks: <file>:<line> declares clicks: N, but its <template> shows its last beat on click M. ...` | A slide sets `clicks:` in its frontmatter below the click its template's last beat plays on, so the presenter runs out of clicks before the last reveal. The line names the element that reaches furthest and ends with the fix: raise `clicks` to M (and, when the notes use `[click]` cues, give them M cues), or, on `line-trend`, `column-growth` and `bar-board`, set `build="together"` to show it on arrival. A count above the last beat passes, since the author may hold clicks for steps of their own. |
| `<alias>: math: <file>:<line> <message>` | The deck sets `math: true` and KaTeX cannot parse an expression on a visible slide. |
| `<alias>: media: <file>:<line>:<col>: <Video src="...">: no file at public/<path>` | A `<Video>` on a visible slide names a local file that is not in the deck's `public/` folder. |
| `N error-level prose hit(s)` | `decks lint` finds error-level patterns. |

For example, a slide that keeps `clicks: 1` after its line chart gained a June comparison on the default build:

```text
ferry: clicks: decks/ferry/slides/04-ferry.mdx:9 declares clicks: 1, but its line-trend shows its last beat on click 2. Raise clicks to 2, or set build="together" to show it on arrival.
```

`decks check` reads slides without running them, so it cannot count a template whose list (`series`, `rows`, `segments` and the like) is imported from a data module. On a slide that sets `clicks:` it prints a note on standard output for each such template instead. A note never fails the check, and it is not a pass either. `decks inspect --every-click` cannot settle it, because it visits only the declared clicks; take `decks shot` at the declared last click and raise `clicks:` until that shot shows the last beat:

```text
ferry: note: decks/ferry/slides/05-routes.mdx:9 declares clicks: 2, but its line-trend series is not an array literal, so check cannot count its beats. Set build="focus" or "together" for a fixed count, or check with decks shot at click 2 that its last beat shows.
```

A slide whose steps check cannot read at all (a computed `at`, a step inside an expression) gets neither line.

## `decks lint [alias...] [--stdin]`

Scans deck prose for AI-rhetoric patterns: MDX prose, JSX text and literal props in `slides/`, `components/` and `layers/`, and story-card `COPY` arrays. Code blocks are not scanned. Each hit prints as `file:line:col severity pattern-id text`; any error-level hit exits 1. With no aliases it lints every registered deck. `--stdin` lints MDX read from standard input. To keep a line a pattern flags on purpose, put `lint-allow: <pattern-id>` in a comment on that line (`{/* lint-allow: not-just-reveal */}` in JSX).

## `decks hook lint|prompt`

The agent hooks. `hook lint` reads a Claude Code PreToolUse payload or a Codex `apply_patch` payload on standard input and denies a write that adds an error-level pattern to deck prose. `hook prompt` adds the deck-writing reminder when a prompt asks to write or revise a deck. `decks init` and the Decks Claude Code plugin wire them up; you rarely run them by hand.

## `decks export <deck> [--out file.pdf] [--final] [--html]`

Builds the deck, opens its print view (`#/print`) in Chromium and writes a PDF with one page per click step of every visible slide, each settled. `--final` prints one page per slide at its last click. The default path is `<name>.pdf` beside the build directory (`dist/<name>.pdf` with the default `outDir`), so `decks build` never deletes it. It needs a Chromium for `playwright-core`; without one it exits 1 and prints `npx playwright install chromium`.

`--html` writes the deck as one self-contained HTML file instead (default `<name>.html` in the same place; `--out` names another). Scripts, styles and fonts are inlined, and so are the files in the deck's `public/` that it references as `"/<path>"` in quotes or in `url()`, so the file plays offline when opened from disk and can be sent on its own. A `public/` file still referenced after inlining is named in a warning. `--html` needs no browser and refuses `--final`. `--out` pointing at an existing directory is refused for either format.

## `decks shot <deck> <slide> [clicks] [--out file.png] [--width 1920] [--height 1080]`

Builds the deck and captures one frame, settled, as a PNG (default `slide-<n>-c<clicks>.png`). Same browser requirement as `export`.

## `decks film <deck> [slide] [click] [--all] [--back] [--frames 6] [--video] [--out film.png] [--width 1280] [--height 720]`

Films one step and writes a contact sheet: the motion of arriving at `slide` and `click` from the position before it (the previous click, or the previous slide's last click when `click` is 0, which films the slide transition). The frames are chosen where the picture changes most, so a short burst gets several of them, and each is labelled with its time in milliseconds; the last frame is the settled state. Time is virtual, so the same step gives the same sheet on any machine. Use it to check that a transition, a chart step or a timeline beat reads well before anyone watches it. Slide 1 click 0 has nothing before it and is refused; `--frames` takes 2 to 24. Decoration that loops forever shows frozen. Same browser requirement as `export`.

Leave out `click` to film the whole slide, arrival included, or pass `--all` with no slide to film every step in the deck. `--out` then names a directory, so a `.png` or `.mp4` name is refused. Either one builds the deck once, films four steps at a time and writes a directory (default `film/`) with one sheet per step, named `<slide>-<click>.png` with the slide number in two digits (`02-1.png`), its last frame at full size as `<slide>-<click>-settled.png`, and `index.json`, which lists every step with its span and whether it was `filmed`, `instant` (the picture changed with no motion), `no motion` or `unverified`. A slide with only one step writes a single sheet to `--out` as if you had named the click. A step that fails is recorded there and the rest carry on; the command then exits 1. A step that stops making progress for 60 s is given up. `--back` films the same steps in reverse, as the left arrow plays them.

`--video` writes the same motion as a 60 fps H.264 mp4 (default `film.mp4`) with the last frame held for half a second. It takes no `--frames`, `--out` must end in `.mp4` when it names one step's file, and `ffmpeg` must be on your PATH. Width or height is padded by a pixel when it is odd. The file appears only when the whole capture succeeded.

Film plays the step twice, once to measure it and once to take the frames. When the two passes measure different durations no sheet can be labelled, so film writes two settled stills beside `--out` instead, `<out stem>-before.png` (the position before the step) and `<out stem>-after.png` (the step itself), prints which motion is unverified on standard error and exits 1:

```text
decks film: unverified: slide 2 click 1 motion (passes measured 300 ms and 600 ms); stills written: /work/talk/film-before.png, /work/talk/film-after.png
slide 2 click 1 measured 300 ms in the first pass and 600 ms in the second pass.
```

The stills show the poses; the motion between them is still unchecked, so watch it live in `decks dev`.

## `decks inspect <deck> [--every-click | --motion [--json]] [--slide N] [--width 1920] [--height 1080]`

Builds the deck, opens every visible slide at its last click, or with `--every-click` at arrival and at every click, and prints each element whose box leaves the canvas and each box that clips its own text, one line per finding with the slide, its file, a short selector, the start of the text and the overflow in pixels. At most ten lines per slide are printed (per click with `--every-click`); the summary counts all of them. It exits 1 when there are findings. Screen-reader-only text, the inside of an SVG, textless `aria-hidden` decoration and anything cropped by an ancestor with `overflow: clip` (a `Camera` viewport, a text mask) are not findings. Use `overflow: clip` for a deliberate crop; `hidden`, `auto` and `scroll` are reported, so read each line before fixing it. Same browser requirement as `export`.

A problem can show on one click and be gone by the last: a label that crowds the plot until the next beat moves it, or a heading that wraps before the takeaway replaces it. `--every-click` finds those. Its lines name the click, as `slide 4 click 1 (04-ferry.mdx): ...`, and a problem that holds on every click is printed once per click.

`--slide N` inspects only slide N, with or without `--every-click`, and a number past the last slide fails the way `decks shot` does (`Unknown slide 9. Use 1 through 8.`).

`--motion` reports on movement instead of layout. It plays the arrival at each slide, every click and every click back, on film's virtual clock, and prints how long each took, how many elements moved, and what looks wrong:

```text
slide 4 click 2: 700 ms, 3 moved
  delay 0–317 ms: div "Alpha" #3, div "Beta" #4, div "Gamma" #5. Start a visible change within 200 ms.
  together 317–317 ms: div "Alpha" #3, div "Beta" #4, div "Gamma" #5. Stagger the entrances to guide attention.
```

| Finding | Meaning |
| --- | --- |
| `still` | The key press changed nothing you can see. |
| `delay` | Nothing visible starts for more than 200 ms. |
| `long` | The step takes more than 1.5 s. |
| `slow-back` | Going back takes more than 0.3 s. |
| `overlap` | Two pieces of text sit on top of each other while both can be read. |
| `together` | Three or more elements start on the same frame. |
| `jump` | An element covers more than a third of its path in one frame. |
| `same-time` | The before and after poses share one moment, so the change cannot animate. |

A finding is something to look at, not always a fault: a long beat can be the point of the slide. Film the step (`decks film <deck> 4 2`) and judge it by eye. A canvas is listed as `drawn surface, motion not measured`, because its pixels say nothing about what moved. A slide that cannot be traced is reported in its place and the rest carry on. It exits 1 when there are findings.

`--json` prints one array with an entry per step, holding every moving element's path (time, box, opacity, text, colours) beside the findings, for a script or an agent to read. A slide that could not be traced has an `error` instead. `--slide N` works with `--motion`; `--every-click` does not, since motion already covers every click.

## `decks init [--force]`

Sets a project up for coding agents. It enables the Decks Claude Code plugin in `.claude/settings.json`, pinned to the installed version, copies the plugin's skills to `.agents/skills/` for Codex, and adds a Decks section to `AGENTS.md`. It keeps your other settings and never overwrites a skill file or the `AGENTS.md` section you edited since the last run unless `--force` is given. Each collaborator then runs, once:

```sh
claude plugin install decks@steamfield --scope project
```

Codex reads the copied skills from `.agents/skills/`. To install them as a Codex plugin instead, see [Working with an agent](agents.md#set-up).

## `decks mcp [--folder <dir>]`

Serves the Decks tools over MCP on standard input and output, for a client such as Claude Desktop, which starts it through the Decks extension ([Decks in Claude Desktop](claude-desktop.md)). The tools create, edit, check, preview, screenshot and export decks in one folder: `--folder`, else the `DECKS_FOLDER` environment variable, else `Documents/Decks` in your home directory. The folder is a Decks project with each deck at `<folder>/<name>/`; it is set up on the first tool call, and exports go to `<folder>/Exports/`. The first screenshot or PDF installs Playwright's Chromium if it is missing.

## Share image

`decks build` writes `og.png` (slide 1 at its last click, at 1200x630) into the build when the deck has no `public/og.png`, so link previews show the cover. Without a Chromium the build prints one warning and skips it.
