---
name: building-a-deck
description: Use when creating a conventional or story deck with @steamfield/decks, or revising a deck's structure, to scaffold, source, author, inspect and deliver it.
---

# Building a deck

Load `decks:working-with-decks` first and read the installed guide. A conventional deck uses MDX for claims, lists, tables and charts. A story deck keeps one visualization pinned per slide, changes it on clicks, and puts visible prose in a React stage's `COPY` array.

Read [workflow and definition of done](references/workflow.md). Follow this order:

1. Establish audience, talk length, desired decision and available evidence. Honor the requested slide count. Write an arc of claim headlines before building layouts.
2. Load `decks:writing-slides` and `decks:deck-design`. For story decks or motion, load `decks:deck-motion`. For numbers, load `decks:deck-data`; for charts or Ink marks, load `decks:visualization` too. Do this before writing copy or figures.
3. Scaffold with `decks new <alias> [dir]`, adding `--story` for a story deck and `--theme spot` for a theme other than Planes. Keep an existing deck's conventions when revising it.
4. Source the figures and record provenance. Build the cover and one representative slide to establish the visual direction; review their rendered appearance before repeating the design.
5. Author one MDX file per slide. A story slide names a stage component and explicitly sets `clicks: COPY.length - 1`. Keep motion paced by clicks and every beat reversible.
6. Verify throughout: `decks check` (it fails a declared `clicks:` that stops before a template's last beat, and notes templates it cannot count), `decks lint <deck>`, `decks inspect <deck> --every-click` and a `decks shot` of every click of each changed slide, then `decks build <deck>`. In Claude Desktop, `review_slide` returns one slide's arrival, every click and its findings in one call. Fix problems and repeat the affected checks. A capture that failed (a `film` that printed `unverified:`, a click `review_slide` could not take) is reported as unverified, never as passed.
7. Before delivery, review all visible strings and notes for prose defects; run the fact-check in `decks:deck-data` on every data-driven deck. Finish with the checks, screenshots and PDF inspection in the definition of done.
8. Give a new deck, or one whose argument changed, an [audience review](references/workflow.md#audience-review): a fresh agent reads it as someone in the room and says where it lost the thread. Fix what holds up before you report.
9. Report a revision in the speaker's terms: what arrives, what each click shows, what you kept. For example: "Both routes appear together. One click shows the June gap. I updated the note and kept the source and scale." Name anything left unverified.

For a conventional slide, start with a copyable pattern in [slide recipes](references/recipes.md).

Do not invent a fact because the outline needs it. Missing or contradictory evidence changes the claim, the visual or the outline. Tell the author what is unresolved.

A clean linter and a successful build do not establish presentation quality. Read the rendered slides at audience size, and walk the talk in both directions.
