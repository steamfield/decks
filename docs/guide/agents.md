# Working with an agent

Decks is built for coding agents: you describe a talk, the agent writes it as MDX and React files in your repo, checks its own work, and you refine it by asking. This page covers setup, the commands an agent runs, the loop, how to prompt for five common jobs, and what keeps the result honest. The examples are turns from one scripted session, played on the repo's `examples/agent-hero` deck, whose team and figures are illustrative.

## Set up

You can hand the setup to the agent. Paste this into any coding agent, in the project that will hold the deck:

```text
Install @steamfield/decks with react and react-dom.
Run `npx -p @steamfield/decks decks init`, then read AGENTS.md
and node_modules/@steamfield/decks/docs/README.md before you write a slide.
```

To do it yourself, install the package, run `decks init` once in the project, then have each Claude Code collaborator install the plugin:

```sh
bun add @steamfield/decks react react-dom
bunx -p @steamfield/decks decks init
claude plugin install decks@steamfield --scope project
```

With npm, use `npm install` and `npx -p`. `decks init` enables the Decks Claude Code plugin, copies its skills to `.agents/skills/` for Codex, and adds a Decks section to `AGENTS.md`. The same skills work in Claude Code and Codex, and Codex needs no step past `decks init`. See [`decks init`](cli.md#decks-init---force) for what it writes.

Codex can also install the skills as a plugin, which makes them available in every project, including ones that don't depend on `@steamfield/decks`:

```sh
codex plugin marketplace add steamfield/decks
codex plugin add decks@steamfield
```

Use one or the other in a project. With both, Codex loads each skill twice. The Codex plugin carries the skills only; the `deck-author` agent and the prose hooks are Claude Code's.

Any other agent that can read files and run commands works from the `AGENTS.md` section, which gives the path to the installed docs, the command to run and the skill names. The skills are plain Markdown in `.agents/skills/`. If your agent doesn't read `AGENTS.md` by itself, name the file in your first prompt.

The plugin's skills load as the agent needs them: `working-with-decks` first, `building-a-deck` to scaffold and structure a talk, `writing-slides` for slide prose, `deck-data` for any figure, `deck-motion` for builds and transitions, `deck-design` and `visualization` for layout and charts.

## How the agent runs Decks

The `decks` command comes with the package, and a local install does not put it on PATH. Run it from the directory that holds `decks.json`, through the package:

```sh
npx -p @steamfield/decks decks new my-talk --story
npx -p @steamfield/decks decks check
```

`bunx -p` works the same way, and `--help` lists the commands. Keep the `-p @steamfield/decks` part: `npx decks` fetches an unrelated package with that name. The rest of this guide writes the command as `decks` for short.

| When the agent needs to | It runs |
| --- | --- |
| Start a talk | `decks new <alias>`, with `--story` for a story deck |
| Let you watch while it works | `decks dev <deck>` |
| Find a broken deck, slide or note | `decks check` |
| See a slide | `decks shot <deck> <slide> [click]`, which writes a PNG it can open |
| Find text that overflows or is cut off | `decks inspect <deck> --every-click` |
| Find a step that stalls, jumps, overlaps or drags | `decks inspect <deck> --motion` |
| See how a step moves | `decks film <deck> <slide> [click]`, which writes the frames as one PNG, or an mp4 with `--video` |
| Catch AI-sounding prose | `decks lint <deck>` |
| Hand over the talk | `decks build <deck>` for a website, `decks export <deck>` for a PDF |

`shot`, `inspect`, `film` and `export` drive a headless Chromium. If the browser is missing, the command prints how to install it.

The guide ships inside the package at `node_modules/@steamfield/decks/docs/`, so the agent reads the pages for the version you have installed. Before anything is installed, it can start from [llms.txt](https://decks.steamfield.io/llms.txt), which lists every page as Markdown.

## The loop

1. Describe the talk: who it is for, what it has to show, and the data it comes from.
2. Watch it with `decks dev <deck>` while the agent works. Slides reload as files change.
3. Ask for changes in plain sentences, one at a time. Name the slide and the result you want.
4. Before you present, check the figures: every number on a slide traces to a row in `data-sources.md` and a constant in `data/`, which `deck-data` requires.

## Create a deck from data

Hand the agent the data file and say what the talk has to show. A target slide count and the audience keep the first draft short.

```text transcript="agent-hero/draft"
> Turn build-times.csv into a 5-slide talk for Thursday's all-hands: our builds went from 14 minutes to 4.
Skill building-a-deck, deck-data
Read data/build-times.csv
Write data-sources.md, slides/02-cover.mdx … 06-close.mdx
Bash decks check
  ✓
Done. Five slides from the CSV: a cover, the weekly trend in three steps, the drop, the three changes and a close.
```

The agent records where each figure came from in `data-sources.md` before it writes a slide that shows one. A real first draft from your own data takes longer than this scripted turn: the agent reads the data, plans the story and checks each slide.

## Add a reel graphic

Quote the exact words you want on screen. The agent picks a motion template for the effect and keeps your words verbatim.

```text transcript="agent-hero/reel"
> Open with a reel: 'Builds were slow.', then 'flaky.', then 'fast.'
Write slides/07-reel.mdx (word-swap)
Bash decks check
  ✓
Done. The talk opens on a reel that swaps in slow., flaky. and fast.
```

```mdx demo="agent-hero/reel"
<MotionTemplate template="word-swap" accent="amber" lead={["Builds were"]} words={["slow.", "flaky.", "fast."]} />
```

See [motion templates](motion-templates.md) for every template and its limits.

## Refine an animation

Say what the slide should do differently and name a style if you have one in mind. "Scoreboard style" lands on `bar-board`; a word swap lands on `word-swap`.

```text transcript="agent-hero/chart"
> Make the drop hit harder: show what each change saved, scoreboard style.
Read data/changes.csv
Write slides/08-saved.mdx (bar-board)
Bash decks check
  ✓
Done. A scoreboard of the minutes each change saved, with cached deps leading at 5 of the 10.
```

```mdx demo="agent-hero/saved"
<MotionTemplate template="bar-board" accent="amber" rows={SAVED_ROWS} suffix=" min" source={SAVED_SOURCE} />
```

## Ask for motion of your own

The templates are a starting point. For a slide that deserves its own animation, describe what moves and what the audience should understand from it, and say that you want it written for this slide.

```text
> On slide 4, show the lock filling: the water rises, the boat rises with it, and the gate opens only when the levels match. Write this one yourself instead of using a template, then film it and fix what looks stiff.
```

The agent can write a component against gsap, CSS or Web Animations, or a slide change of its own with `defineTransition`. [Your own motion](motion.md#your-own-motion) covers what the deck needs from it. It then works in a short cycle:

1. `decks inspect <deck> --slide 4 --motion` plays the arrival, every click and every Back, and names the steps that stall, jump, overlap or run long.
2. `decks film <deck> 4 2` writes the frames of click 2 as one image. The agent reads them in order and looks for the first frame that breaks the action.
3. It fixes that frame and films again. `--back` films the same step in reverse.

Ask for `--video` when you want to judge the feel yourself. An agent reads still frames well and playback speed poorly, so watch the mp4 or the live deck before you sign off.

## Change what a chart compares

Say what the audience should see on the click, in the talk's terms. The agent changes the chart's `compare` and `takeaway` (and `highlight` on a ranking), keeps the template, the data, the source and the scale, and updates the slide title and the note cue to match. [Data templates](data-templates.md#change-what-a-chart-compares) covers the props.

```text
> Actually, finish on the gap between the routes in June.
```

A good hand-off says what each click shows and what stayed put: "Both routes appear together. One click shows the June gap. I updated the note and kept the source and scale."

## Ask the agent to check its own work

Ask for a check at presenter size before you rehearse. `decks inspect` reports content that overflows the canvas or its own box at 1920x1080 (`--every-click` checks arrival and every click, not just the last), `decks shot` screenshots a slide so the agent can look at the fix, and `decks lint` reports AI-rhetoric patterns in the prose. For motion, `decks inspect --motion` lists the steps to look at and `decks film` shows them: one click, a whole slide when you leave the click out, or the whole deck with `--all`. When `film` cannot verify a step it writes the stills before and after and says so.

```text transcript="agent-hero/check"
> Check every slide at presenter size.
Bash decks inspect agent-hero
  slide 6: clipped at the bottom
Edit slides/06-close.mdx
Bash decks shot agent-hero 6
Bash decks lint agent-hero
  ✓
Done. The close was clipped at the bottom, so it keeps three bullets and the rest moved to the notes.
```

## What keeps it honest

| Check | What it catches |
| --- | --- |
| `decks check` | The deck registry, configs, slide names, error-level prose, note cues that miss a click, and a declared `clicks:` that stops before a chart's last beat |
| `decks lint` | AI-rhetoric patterns in slide prose, components and story cards |
| `decks shot`, `decks film` | What a slide looks like at presenter size, and how a click, a slide or the whole deck moves |
| `decks inspect` | Content that overflows the canvas or its own box, at the last click or, with `--every-click`, at every click |
| `decks inspect --motion` | Steps that do nothing, start late, run long, jump, put text over text or go back slowly |
| The prose hooks | `decks init` wires a write hook that denies an edit adding an error-level pattern to deck prose, so the agent rewrites the sentence before it lands |
| `data-sources.md` | Every figure on a slide, with its source, query and date, as `deck-data` requires |

See the [CLI reference](cli.md) for each command's flags.
