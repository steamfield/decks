---
name: working-with-decks
description: Use when starting work in a project using @steamfield/decks, finding the installed framework documentation, running the CLI, or choosing a Decks authoring skill.
---

# Working with Decks

Start here before creating or editing a deck. Use the project's installed version.

1. Read `node_modules/@steamfield/decks/package.json` for the version and public exports.
2. Read `node_modules/@steamfield/decks/docs/README.md`, then the relevant files in that directory. These are the installed version's guide.
3. If local docs are missing or insufficient, use the documentation in the [Decks GitHub repository](https://github.com/steamfield/decks) at the release tag matching that exact version. Do not substitute the default branch or a guessed tag. If no matching tag exists, use the installed declarations and CLI help and report the documentation gap.
4. Check signatures against the installed `.d.ts` files selected by the package's exports. Do not use private, deprecated or experimental APIs. When docs and the implementation differ, confirm the installed behavior and report the discrepancy.

This package uses MDX slides and React components; a Slidev/Vue deck with `slides.md`, `pages/` or `slidev-addon-decks` needs migration before these workflows apply.

Read [project layout and CLI](references/project.md) for file discovery, imports and commands. Run the CLI as `npx -p @steamfield/decks decks <command>`, or `bunx -p` with Bun. A local install does not put `decks` on PATH, and the package named `decks` on npm is unrelated. These skills write it as `decks <command>` for short. Run from the project directory containing `decks.json`. A deck argument can also be a directory.

## With the Decks tools

In Claude Desktop or Cowork with the Decks extension, the tools `create_deck`, `write_file`, `check_deck`, `preview_deck`, `screenshot_slide`, `review_slide` and `export_deck` are available. Use them instead of the `decks` CLI and your own file tools: they work in the user's Decks folder, where the steps above about `node_modules` do not apply. Read the skills below through `decks_guide` with the skill's name as the topic. Run `check_deck` after each change, and call `review_slide` (arrival, every click and that slide's findings) or `screenshot_slide` to see every slide you changed before saying it is done. Report any click it names as unverified. `export_deck` saves an HTML file (the default) or a PDF when the user wants to share the deck.

## Load the skill for the work

These are plugin skills, invoked as `decks:<name>`. Follow their linked references before authoring the relevant part.

| Request | Load next, in order |
| --- | --- |
| Make a deck or change its structure | `decks:building-a-deck`, which routes the full workflow |
| Write, shorten or revise visible text | `decks:writing-slides` |
| Choose a layout, typography, theme or visual hierarchy | `decks:deck-design` |
| Add reveals, transitions, demos or story beats, or film a step to check its motion | `decks:deck-motion` |
| Add a motion graphic: an animated title, stat, timeline, quote, section break, kinetic type or 3D | `decks:deck-motion`, its motion-templates reference first |
| Add a live 3D scene, a physics simulation, particles or a shader background, or find out why one is blank | `decks:deck-motion`, then `decks:deck-scenes` |
| Add or edit a chart, table, map or Ink visualization | `decks:visualization`, then `decks:deck-data` before writing any figure |
| Change what a chart compares, highlights or shows on each click | `decks:visualization` ("Change the comparison, not the chart") |
| Add numbers, refresh evidence or fact-check | `decks:deck-data` |
| Check that slides fit the canvas, or review rendered layout | `decks:deck-design`, then `decks inspect <deck> --every-click` ([CLI](references/project.md#cli)) |
| Present a talk, or read notes and control it from an iPad, phone or second laptop | [presenting controls](references/project.md#presenting-controls), then the installed presenting guide |

For a six-slide story about Q3 numbers: load `building-a-deck`, then `writing-slides`, `deck-design`, `deck-motion`, and `deck-data`; load `visualization` before selecting marks or writing a chart spec. Source the actual Q3 data before drafting numeric claims. Finish the building workflow, including `decks check`, `decks lint`, visual QA and the fact-check in `deck-data`.

For a churn-by-month chart: load `visualization` and `deck-data` before entering values; define the churn denominator, time window and missing-month treatment, then select and encode the chart. Finish with the relevant checks and a fact-check of the new claims.
