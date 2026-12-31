# Working with an agent

Set up a coding agent to write and check a deck in your repo. This page covers installation, the commands the agent runs, and example prompts.

## Set up

To have the agent do the setup, paste this into it from the project that will hold the deck:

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

With npm, use `npm install` and `npx -p`.

`decks init` enables the Decks Claude Code plugin, copies its skills to `.agents/skills/` for Codex, and adds a Decks section to `AGENTS.md`. See [`decks init`](cli.md#decks-init---force) for what it writes. The same skills work in Claude Code and Codex, and Codex needs no other setup.

To make the skills available to Codex in every project, including ones that don't depend on `@steamfield/decks`, install them as a Codex plugin:

```sh
codex plugin marketplace add steamfield/decks
codex plugin add decks@steamfield
```

Don't use the Codex plugin in a project where you ran `decks init`, or Codex loads each skill twice. The Codex plugin contains only the skills. The `deck-author` agent and the prose hooks come with the Claude Code plugin.

Any other agent that can read files and run commands can follow the `AGENTS.md` section, which gives the path to the installed docs, the command to run and the skill names. The skills are plain Markdown in `.agents/skills/`. If your agent doesn't read `AGENTS.md` by itself, name the file in your first prompt.

The agent loads each skill when it needs it:

| Skill | Used for |
| --- | --- |
| `working-with-decks` | Starting work in a project; loaded first |
| `building-a-deck` | Scaffolding and structuring a talk |
| `writing-slides` | Slide prose |
| `deck-data` | Any figure on a slide |
| `deck-motion` | Builds and transitions |
| `deck-scenes` | A slide with a live 3D scene, simulation or shader |
| `deck-design`, `visualization` | Layout and charts |

## Commands

The `decks` command comes with the package, but a local install does not put it on PATH. Run it through the package, from the directory that holds `decks.json`:

```sh
npx -p @steamfield/decks decks new my-talk --story
npx -p @steamfield/decks decks check
```

`bunx -p` works the same way, and `--help` lists the commands. Keep the `-p @steamfield/decks` part: `npx decks` fetches an unrelated package with that name. The rest of this guide writes the command as `decks` for short.

The live scene commands `shot --live`, `film --seconds` and `stress` require Decks 1.7.0 or later. On 1.6.0, use `decks dev` to watch the scene.

| When the agent needs to | It runs |
| --- | --- |
| Start a talk | `decks new <alias>`, with `--story` for a story deck |
| Let you watch while it works | `decks dev <deck>` |
| Find a broken deck, slide or note | `decks check` |
| See a slide | `decks shot <deck> <slide> [click]`, which writes a PNG it can open |
| Find text that overflows, is cut off or is too faint to read | `decks inspect <deck> --every-click` |
| Find a step that stalls, jumps, overlaps or runs long | `decks inspect <deck> --motion` |
| See how a step moves | `decks film <deck> <slide> [click]`, which writes the frames as one PNG, or an mp4 with `--video` |
| See a 3D scene or simulation running | `decks shot <deck> <slide> --live`, then `decks film <deck> <slide> --seconds 5` for frames over time |
| Find out how a scene fails on other machines | `decks stress <deck> <slide> [click]`, which writes a sheet for each click and a line for each condition. `--all` does the whole deck |
| Catch AI-sounding prose | `decks lint <deck>` |
| Produce the finished talk | `decks build <deck>` for a website, `decks export <deck>` for a PDF |

`shot`, `inspect`, `film`, `stress` and `export` drive a headless Chromium. If the browser is missing, the command prints how to install it.

This guide ships inside the package at `node_modules/@steamfield/decks/docs/`, so the agent reads the pages for the version you have installed. Before the package is installed, it can start from [llms.txt](https://decks.steamfield.io/llms.txt), which lists every page as Markdown.

## Workflow

1. Describe the talk: who it is for, what it has to show, and the data it comes from.
2. Watch it with `decks dev <deck>` while the agent works. Slides reload as files change.
3. Ask for changes in plain sentences, one at a time. Name the slide and the result you want.
4. Check the figures before you present. The `deck-data` skill requires every number on a slide to have a row in `data-sources.md` and a constant in `data/`.

## Example prompts

These examples come from one scripted session on the repo's `examples/agent-hero` deck. The team and its figures are made up.

### Create a deck from data

Give the agent the data file and say what the talk has to show. Include the audience and a target slide count to keep the first draft short.

```text transcript="agent-hero/draft"
> Turn build-times.csv into a 5-slide talk for Thursday's all-hands: our builds went from 14 minutes to 4.
Skill building-a-deck, deck-data
Read data/build-times.csv
Write data-sources.md, slides/02-cover.mdx … 06-close.mdx
Bash decks check
  ✓
Done. Five slides from the CSV: a cover, the weekly trend in three steps, the drop, the three changes and a close.
```

The agent records where each figure came from in `data-sources.md` before it writes a slide that shows one. A first draft from your own data takes longer than this scripted example, because the agent has to read the data, plan the story and check each slide.

### Add a motion template

Quote the exact words you want on screen. The agent picks a motion template for the effect and uses your words verbatim.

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

### Change an animation

Say what the slide should do differently, and name a style if you have one in mind. Asking for "scoreboard style" gets you the `bar-board` template, and asking for a word swap gets you `word-swap`.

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

### Write a custom animation

If no template fits, describe what moves and what the audience should understand from it, and say that you want the animation written for this slide.

```text
> On slide 4, show the lock filling: the water rises, the boat rises with it, and the gate opens only when the levels match. Write this one yourself instead of using a template, then film it and fix what looks stiff.
```

The agent can write a component with gsap, CSS or Web Animations, or a custom slide transition with `defineTransition`. [Custom motion](motion.md#custom-motion) covers what the deck needs from either one. The agent then checks its work and repeats:

1. `decks inspect <deck> --slide 4 --motion` plays the slide's arrival, every click and every step back, and names the steps that stall, jump, overlap or run long.
2. `decks film <deck> 4 2` writes the frames of click 2 as one image. The agent reads them in order and looks for the first frame where the movement goes wrong.
3. It fixes that frame and films again. `--back` films the same step in reverse.

Agents read still frames well but judge playback speed poorly, so watch the motion yourself before you approve it, either in the live deck or in an mp4 (ask for `--video`).

### Change a chart's comparison

Say what the audience should see on the click, in the words the talk uses. The agent changes the chart's `compare` and `takeaway` (and `highlight` on a ranking), then updates the slide title and the note cue to match. The template, data, source and scale stay the same. [Data templates](data-templates.md#change-the-comparison) covers the props.

```text
> Actually, finish on the gap between the routes in June.
```

When it finishes, the agent should tell you what each click shows and what didn't change, for example: "Both routes appear together. One click shows the June gap. I updated the note and kept the source and scale."

### Check the slides

Ask for a check at presenter size before you rehearse. The agent has three commands for this:

- `decks inspect` reports content that overflows the canvas or its own box at 1920x1080. It checks the last click only, unless you add `--every-click` to check arrival and every click. It also notes text that is too faint to read.
- `decks shot` screenshots a slide so the agent can look at the fix.
- `decks lint` reports AI-rhetoric patterns in the prose.

For motion, `decks inspect --motion` lists the steps to look at and `decks film` shows them. `film` takes one click, a whole slide if you leave the click out, or the whole deck with `--all`. When it can't verify a step, it says so and writes stills from before and after the step.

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

## Checks

| Check | What it catches |
| --- | --- |
| `decks check` | The deck registry, configs, slide names, error-level prose, note cues that miss a click, and a declared `clicks:` that is too low to reach a chart's last step |
| `decks lint` | AI-rhetoric patterns in slide prose, components and story cards |
| `decks shot`, `decks film` | What a slide looks like at presenter size, and how a click, a slide or the whole deck moves |
| `decks stress` | A slide that goes blank without WebGL, on a slow machine, in a hidden window, on a slow network or after a resize |
| `decks inspect` | Content that overflows the canvas or its own box, at the last click or, with `--every-click`, at every click. Notes text with too little contrast |
| `decks inspect --motion` | Steps that do nothing, start late, run long, jump, put text over text or go back slowly |
| The prose hooks | Error-level patterns in an edit to deck prose. The hook, which `decks init` sets up, blocks the edit and the agent rewrites the sentence |
| `data-sources.md` | Every figure on a slide, with its source, query and date, as `deck-data` requires |

See the [CLI reference](cli.md) for each command's flags.
