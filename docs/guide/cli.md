# CLI reference

This page covers every `decks` command except `dev` and `build`: its flags, what it writes and when it fails.

`new --theme`, `shot --live`, `film --seconds`, `stress` and `inspect --built` require Decks 1.7.0 or later. On 1.6.0, start with `decks new my-talk` and use the [1.6.0 CLI reference](https://github.com/steamfield/decks/blob/v1.6.0/docs/guide/cli.md).

The `decks` command ships in `@steamfield/decks`. Run it from the directory that holds `decks.json` as `npx -p @steamfield/decks decks <command>`, or `bunx -p` with Bun. Keep the `-p` part, because `npx decks` alone fetches an unrelated package. `decks --help` lists the commands and `decks <command> --help` lists the flags of one.

`decks dev` and `decks build` are in [getting-started.md](getting-started.md), `decks dev --live-term` is in [terminal.md](terminal.md) and `decks dev --remote` is in [presenting.md](presenting.md#remote-presenter). If you are a coding agent, start with [Working with an agent](agents.md#commands), which says which command answers which question.

Every command that takes a deck accepts an alias from `decks.json` or a directory. A bare name that is neither is looked up under `_config.decksDir` (default `decks/`).

## `decks new <alias> [dir] [--story] [--theme spot] [--author "Name"] [--url example.com]`

Creates a deck under `decksDir` and registers it in `decks.json`, keeping every other key in the file.

| Argument | Meaning |
| --- | --- |
| `dir` | The deck's directory name. Defaults to the alias. |
| `--story` | Create a story deck: a cover, a first stage built on `StoryStage`, `StoryCard` and `useStage`, a data module with a provenance comment, and a `data-sources.md` skeleton. Without it you get a conventional deck, with a cover and one three-point slide. |
| `--theme` | The theme to name in the deck's `theme.json`. Default `planes`; [themes.md](themes.md) lists the others. |
| `--author` | The author's name, for the deck's config and cover. |
| `--url` | The brand URL to add to `theme.json`. |

The command writes nothing and fails if the alias is already registered or starts with `_`, if `dir` contains a slash or already exists, or if there is no theme with that name. An alias and another deck’s directory name must also differ.

## `decks check`

Checks the whole project and exits 1 if anything is wrong. It prints one problem per line:

| Problem | Meaning |
| --- | --- |
| `unregistered: <dir>` | A directory under `decksDir` holds a `deck.config.ts` but has no `decks.json` entry. |
| `missing: <alias> -> <dir>` | An entry points at a directory with no `deck.config.ts`. |
| `alias collision` | An alias equals another deck's directory name. |
| `<alias>: <message>` | The deck's config failed to load. |
| `no slides: <alias>` | The deck has no visible slides (`dev` and `build` would refuse it). |
| `<alias>: slide name: <file> (<reason>)` | A slide file is not `NN-slug.mdx`, or two share a number; the reason says which. |
| `<alias>: notes: <file> has [click] cues for N click(s), but the slide has M` | A visible slide's notes use `[click]` markers, and they cover a different number of clicks than the slide has, so the wrong cue would be highlighted. Notes with no markers are not checked. |
| `<alias>: clicks: <file>:<line> declares clicks: N, but its <template> shows its last beat on click M. ...` | The slide's `clicks:` is too low for its template, so the slide ends before the template's last reveal (its "last beat"). See below for the fix. |
| `<alias>: math: <file>:<line> <message>` | The deck sets `math: true` and KaTeX cannot parse an expression on a visible slide. |
| `<alias>: media: <file>:<line>:<col>: <Video src="...">: no file at public/<path>` | A `<Video>` on a visible slide names a local file that is not in the deck's `public/` folder. |
| `N error-level prose hit(s)` | `decks lint` finds error-level patterns. |

The `clicks:` message names the element that needs the most clicks, and ends with the fix. Raise `clicks` to M and, when the notes use `[click]` cues, give them M cues. On `line-trend`, `column-growth` and `bar-board` you can set `build="together"` instead, which shows the last beat on arrival. A `clicks:` higher than the template needs passes, since you may want the extra clicks for steps of your own.

For example, this slide still had `clicks: 1` after its line chart gained a June comparison on the default build:

```text
ferry: clicks: decks/ferry/slides/04-ferry.mdx:9 declares clicks: 1, but its line-trend shows its last beat on click 2. Raise clicks to 2, or set build="together" to show it on arrival.
```

`decks check` reads slides without running them, so it cannot count the clicks of a template whose list (`series`, `rows`, `segments` and the like) is imported from a data module. If the slide sets `clicks:`, it prints a note on standard output for each such template. A note never fails the check, but it does mean the count is unverified:

```text
ferry: note: decks/ferry/slides/05-routes.mdx:9 declares clicks: 2, but its line-trend series is not an array literal, so check cannot count its beats. Set build="focus" or "together" for a fixed count, or check with decks shot at click 2 that its last beat shows.
```

To verify it, run `decks shot` at the last declared click, and raise `clicks:` until that shot shows the last reveal. `decks inspect --every-click` cannot tell you, because it visits only the declared clicks.

A slide whose steps `decks check` cannot read at all (a computed `at`, a step inside an expression) gets neither the problem nor the note.

## `decks lint [alias...] [--stdin]`

Scans deck prose for AI-rhetoric patterns. It reads MDX prose, JSX text and literal props in `slides/`, `components/` and `layers/`, and story-card `COPY` arrays. Code blocks are not scanned. With no aliases it lints every registered deck, and with `--stdin` it lints MDX read from standard input.

Each hit prints as `file:line:col severity pattern-id text`, and any error-level hit exits 1. To keep a line that a pattern flags, put `lint-allow: <pattern-id>` in a comment on that line (`{/* lint-allow: not-just-reveal */}` in JSX).

## `decks hook lint|prompt`

Runs one of the hooks for coding agents. `decks init` and the Decks Claude Code plugin set these up, so you rarely run them by hand.

- `hook lint` reads a Claude Code PreToolUse payload or a Codex `apply_patch` payload on standard input, and denies a write that adds an error-level pattern to deck prose.
- `hook prompt` adds the deck-writing reminder when a prompt asks to write or revise a deck.

## `decks export <deck> [--out file.pdf] [--final] [--html]`

Builds the deck and exports it as a PDF, or as a single HTML file with `--html`.

| Flag | Meaning |
| --- | --- |
| `--out` | The file to write. Defaults to `<name>.pdf` or `<name>.html` beside the build directory (`dist/<name>.pdf` with the default `outDir`), where `decks build` never deletes it. An existing directory is refused. |
| `--final` | PDF only: print one page per slide, at its last click. |
| `--html` | Write a self-contained HTML file instead of a PDF. Cannot be combined with `--final`. |

The PDF is printed from the deck's print view (`#/print`) in Chromium. It has one page per click of every visible slide, each showing the slide after its animations have finished. This needs a Chromium for `playwright-core`; without one the command exits 1 and prints `npx playwright install chromium`.

The HTML file plays offline when opened from disk, so you can send it on its own. It needs no browser to export. Scripts, styles and fonts are inlined, and so are the files in the deck's `public/` that the deck references as `"/<path>"` in quotes or in `url()`. If a `public/` file is still referenced after inlining, a warning names it.

## `decks shot <deck> <slide> [clicks] [--live] [--out file.png] [--width 1920] [--height 1080]`

Builds the deck and saves one frame as a PNG, after its animations have finished. The default file is `slide-<n>-c<clicks>.png`. It needs Chromium, as PDF export does.

A plain `shot` turns motion off, so a slide with a 3D scene or a simulation is shown with whatever still picture stands in for it. `--live` leaves motion on. It waits up to 10 s for the slide's canvas to draw and for the deck to settle, takes the picture and says what the canvas is doing:

| Answer | Meaning | Exit |
| --- | --- | --- |
| `live` | The canvas is drawing a picture | 0, or 1 if the page logged an error |
| `still` | The canvas draws nothing or has left the slide, so the picture shows only what is around it | 1 |
| `blank` | The canvas draws a single colour, has lost its graphics context, or draws nothing on an empty slide. Or something covers all of it, or the slide threw an error | 1 |

When the scene isn't live, the command also prints the first line of each warning and error on the page. The picture is written in every case. A still made from the same scene looks right in a picture, which is why the answer is separate. To find out what a canvas draws, `shot` hides everything else on the slide for a moment, so it works with any library: three.js, a physics engine, plain WebGL or a 2D canvas. If a slide has a 3D canvas, its 2D canvases don't count. A slide with no canvas is refused.

## `decks film <deck> [slide] [click] [--all] [--back] [--frames 6] [--video] [--out film.png] [--width 1280] [--height 720]`

Films a step and writes a contact sheet, a single image of frames from the motion. Use it to check that a transition, a chart step or part of a timeline reads well before anyone watches it.

A step is the motion of arriving at `slide` and `click` from the position before it. That is the previous click or, when `click` is 0, the previous slide's last click, which films the slide transition. Slide 1 click 0 has nothing before it and is refused.

| Flag | Meaning |
| --- | --- |
| `--all` | Film every step in the deck. Give no slide. |
| `--back` | Film the same steps in reverse, as the left arrow plays them. |
| `--frames` | How many frames the sheet has, from 2 to 24. Default 6. Cannot be combined with `--video`. |
| `--video` | Write an mp4 instead of a sheet. |
| `--out` | The file to write for one step (default `film.png`, or `film.mp4` with `--video`), or the directory for several (default `film/`). |
| `--width`, `--height` | The frame size. Default 1280 by 720. |

Frames are taken where the picture changes most, so a short burst of motion gets several of them. Each is labelled with its time in milliseconds, and the last one shows the finished step. Time is virtual, so the same step gives the same sheet on any machine. Decoration that loops forever appears frozen. Filming needs Chromium, as PDF export does.

To film a whole slide, arrival included, leave out `click`. To film the whole deck, pass `--all`. Either way the deck is built once, four steps are filmed at a time, and the output is a directory with these files:

- `<slide>-<click>.png`, one sheet per step, with the slide number in two digits (`02-1.png`). With `--video` it is an `.mp4`.
- `<slide>-<click>-settled.png`, the step's last frame at full size.
- `index.json`, which lists every step with its span and its state: `filmed`, `instant` (the picture changed with no motion), `no motion` or `unverified`.

Here `--out` names the directory, so a name ending in `.png` or `.mp4` is refused. A slide with only one step writes a single sheet to `--out`, as if you had named the click.

If a step fails, the failure is recorded in `index.json`, the other steps still run, and the command exits 1. A step that makes no progress for 60 s is abandoned.

With `--video` the same motion is written as a 60 fps H.264 mp4 that stays on the last frame for half a second. `ffmpeg` must be on your PATH. When you film one step, `--out` must end in `.mp4`. An odd width or height is padded by a pixel. The file appears only if the whole capture succeeds.

Film plays each step twice, once to measure it and once to take the frames. If the two passes measure different durations, the frame times would be wrong, so film writes no sheet. It writes two stills beside `--out` instead: `<out stem>-before.png` (the position before the step) and `<out stem>-after.png` (the step itself). It also prints which motion is unverified on standard error, and exits 1:

```text
decks film: unverified: slide 2 click 1 motion (passes measured 300 ms and 600 ms); stills written: /work/talk/film-before.png, /work/talk/film-after.png
slide 2 click 1 measured 300 ms in the first pass and 600 ms in the second pass.
```

The stills show only the start and end of the step. To check the motion between them, watch it live in `decks dev`.

### Film a running scene with `--seconds`

Plain `film` stops when the slide settles. A scene that keeps drawing goes on after that, so film it for a set time instead, from 1 to 30 seconds: `decks film <deck> <slide> [click] --seconds 5`. The frames are evenly spaced and labelled with their time.

Without a click, it opens the slide directly and starts at the first frame the canvas draws. It doesn't film the change from the slide before: for that, use plain `decks film <deck> <slide> 0`. With a click, it opens the slide one click earlier, which needs a canvas too, lets the scene run for two seconds, presses the key and films from there.

`--frames`, `--out`, `--width` and `--height` work as usual. `--all`, `--back` and `--video` can't be combined with it. If the canvas hasn't drawn after 10 seconds, the command says so and exits 1.

A frame where the canvas draws nothing says so in its caption, and the command lists those times and exits 0, since a scene may clear on purpose. If the canvas leaves the slide or the slide itself fails while it is filmed, the sheet is still written, and the command says when it happened and why, and exits 1.

The page's clock moves only when film moves it, so the same scene gives the same frames, as long as everything in it follows that clock. A scene that uses `Math.random` without a seed won't repeat, and a worker keeps its own time. CSS animations that loop forever look frozen here too.

A scene that repeats can also look frozen. Ten frames in ten seconds of a pendulum that swings once a second all catch it at the same point. Before you call a scene still, film it again with another `--frames` or `--seconds`.

## `decks stress <deck> [slide] [click] [--all] [--out stress.png]`

Runs a slide's scene under conditions your machine doesn't have, and shows what the audience would see. It writes one labelled sheet with a picture for each, and prints a line per picture as soon as it has it:

```text
slide 19  normal                     live     60 fps
slide 19  after a press              live     60 fps
slide 19  after quick presses        live     60 fps
slide 19  hidden, then shown         live     60 fps
slide 19  slow load, still loading   still  
slide 19  slow load, loaded          live     60 fps
slide 19  on the CPU                 live     2 fps, drawing 640x360
slide 19  no WebGL                   still  
slide 19  context lost               blank    the canvas is on the slide with a lost context
slide 19  1920x1080                  live     60 fps
```

| Condition | What it stands for |
| --- | --- |
| After a press, after quick presses | The way the audience gets there. The slide is opened a step earlier and the key is pressed once, then Back and forward again without waiting: two clicks back and two forward from click 2 on |
| Hidden, then shown | A window that opens behind another one, and a tab you leave and come back to. The page is hidden for 5 s while it opens, and once more after the scene is running |
| Slow load | A bad network. Scripts, fetches and models the slide asks for are held for 4 s. Images aren't, so a still can load |
| On the CPU | A laptop without a usable graphics card |
| No WebGL | A browser that refuses to open a 3D canvas |
| Context lost | The browser taking the graphics context away partway through the talk |
| 1920x1080, 1024x768, 390x844 | A window that changes size. Each has a picture at once and another a second later |

| Answer | Meaning | Exit |
| --- | --- | --- |
| `live` | The canvas draws a picture. The frame rate is beside it, with `not moving` if the scene moves normally and has stopped here, and with the canvas's size if it draws fewer pixels for its size than in the normal run, to keep up or because it ignored a new window size | 0 |
| `still` | The canvas draws nothing, and the slide shows something it doesn't show in the normal run | 0 |
| `blank` | The canvas is showing a lost context or a single colour, or nothing is left on the slide. Or the slide threw an error | 1 |
| `check` | The canvas draws nothing and nothing new appeared, but there is something else on the slide. It may be a picture that was behind the canvas all along, or a missing scene. Or the canvas was empty in the first picture after the window changed size, which the audience sees as a flash. Or the slide ended up looking different when it was reached by a press than when it is opened at that click. Look at the sheet | 0 |
| `skipped` | The condition couldn't be applied, and the reason is beside it. A 2D canvas has no WebGL context to lose | 0 |

An error on the page that nothing caught also exits 1. Errors written to the console are printed and don't fail the command, because three.js writes one when WebGL is missing even if your slide handles that well. A low frame rate doesn't fail it either, but a `live` at 2 frames a second is worth fixing. If the scene doesn't run in the normal run, there's nothing to compare with. The command says so, prints the page's warnings and errors, and exits 1.

To stress every click of a slide, leave out `click`. To stress the whole deck, pass `--all`. The deck is built once, each click takes about a minute, and the output is a directory (`stress/`, or what `--out` names) with a sheet for each, such as `02-1.png` for slide 2 click 1. A slide without a canvas is passed over. When something fails, the other clicks still run and the command exits 1 at the end, saying what failed.

Look at the sheet even when every line is fine. Stress takes a few pictures of each condition, so it misses a single black frame, a fault at one particular window width, a graphics card that refuses a texture format, and a slide that reports itself settled too early.

## `decks inspect <deck> [--every-click | --motion [--json]] [--slide N] [--built <dir>] [--width 1920] [--height 1080]`

Builds the deck and reports text and elements that don't fit: each element whose box leaves the canvas, and each box that clips its own text. It also notes text that is hard to read against what is behind it. By default it opens every visible slide at its last click. It exits 1 when there are findings, and it needs Chromium, as PDF export does.

| Flag | Meaning |
| --- | --- |
| `--every-click` | Check each slide on arrival and at every click. |
| `--motion` | Report on movement instead of layout. Cannot be combined with `--every-click`, since it already covers every click. |
| `--json` | With `--motion`, print the report as JSON. |
| `--slide N` | Inspect only slide N. Works with every other flag. A number past the last slide fails as it does in `decks shot` (`Unknown slide 9. Use 1 through 8.`). |
| `--built <dir>` | Inspect the folder `decks build` wrote instead of building the deck again. Decks checks which deck the folder belongs to and serves it at the base used for the build. It leaves the folder untouched. Rebuild after editing the deck, moving its source directory or switching checkouts. Older builds without this information also need rebuilding. |
| `--width`, `--height` | The viewport size. Default 1920 by 1080. |

A visible image that fails to load or decode gets a finding with its source. `review_slide` includes that finding with the screenshot.

Each overflow finding is one line with the slide, its file, a short selector, the start of the text and the overflow in pixels. At most ten lines are printed per slide (per click with `--every-click`), but the summary counts all of them.

Some things are never reported: screen-reader-only text, the inside of an SVG, `aria-hidden` decoration with no text, and anything cropped by an ancestor with `overflow: clip` (a `Camera` viewport, a text mask). Use `overflow: clip` when you crop something on purpose. Crops from `hidden`, `auto` and `scroll` are reported, so read each line before fixing it.

Text with too little contrast is printed as a note, which doesn't change the exit code:

```text
note: slide 5 (05-split.mdx): contrast 1.1:1, needs 4.5:1: a.rd-credit "Created with"
note: slide 9 (09-panels.mdx): contrast 2.1:1, needs 4.5:1: div.label "Script" and 2 more
```

It compares pictures of the slide and not CSS colours, so it works on gradient text, over photos, and on the "Created with Decks" credit. The number is for the worst stretch of a line, next to WCAG's minimum: 4.5:1, or 3:1 for text of 24 canvas px and up (18.66 if bold). Texts that share a selector are one note, and the same text is noted once for the deck. A slide that dims what you have finished talking about gets notes too, so decide whether the room still needs to read it. The last note counts text it could not measure: transparent text that a picture draws, and text over something that moves.

Use `--every-click` to find a problem that is gone by the last click, such as a label that crowds the plot until the next click moves it, or a heading that wraps before the takeaway replaces it. Its lines name the click, as `slide 4 click 1 (04-ferry.mdx): ...`, and a problem present on every click is printed once per click.

`--motion` plays the arrival at each slide, every click and every click back, on the same virtual clock as `decks film`. It prints how long each step took, how many elements moved, and what looks wrong:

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
| `overlap` | Two pieces of text overlap while both can be read. |
| `together` | Three or more elements start on the same frame. |
| `jump` | An element covers more than a third of its path in one frame. |
| `same-time` | The states before and after the click are set at the same moment, so the change cannot animate. Not reported on a slide with a canvas, which may be what moved. |

A finding is not always a fault, since a slide may need a long step. Film the step (`decks film <deck> 4 2`) and judge it by eye. A canvas is listed as `drawn surface, motion not measured`, because inspect cannot tell what moved inside it. If a step cannot be traced, the report says so in its place, the rest still run, and the command exits 1.

`--json` prints one array with an entry per step, for a script or an agent to read. Each entry holds the findings and every moving element's path (time, box, opacity, text, colours). A step that could not be traced has an `error` instead.

## `decks init [--force]`

Sets a project up for coding agents. It does three things:

- Enables the Decks Claude Code plugin in `.claude/settings.json`, pinned to the installed version.
- Copies the plugin's skills to `.agents/skills/` for Codex.
- Adds a Decks section to `AGENTS.md`.

Your other settings are kept. If you have edited a skill file or the `AGENTS.md` section since the last run, it is not overwritten unless you pass `--force`. Each collaborator then runs this once:

```sh
claude plugin install decks@steamfield --scope project
```

Codex reads the copied skills from `.agents/skills/`. To install them as a Codex plugin instead, see [Working with an agent](agents.md#set-up).

## `decks mcp [--folder <dir>]`

Serves the Decks tools over MCP on standard input and output, for a client such as Claude Desktop. Claude Desktop starts it through the Decks extension ([Decks in Claude Desktop](claude-desktop.md)), so you don't run it yourself there.

The tools create, edit, check, preview, screenshot and export decks in one folder. That is `--folder` if you pass it, then the `DECKS_FOLDER` environment variable, then `Documents/Decks` in your home directory. The folder is a Decks project, set up on the first tool call, with each deck at `<folder>/<name>/` and exports in `<folder>/Exports/`. The first screenshot or PDF installs Playwright's Chromium if it is missing.

## Link preview image

`decks build` writes `og.png` into the build when the deck has no `public/og.png`, so link previews show the cover. The image is slide 1 at its last click, at 1200x630. Without a Chromium the build prints one warning and skips it.
