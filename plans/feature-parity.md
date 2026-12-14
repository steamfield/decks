# Feature parity with mainstream presentation apps

Status: in progress. Items 2, 3 and 4 shipped 2026-12-14. Start the next session at "Progress and next" below.
Date: 2026-12-14.

This file ranks the gaps between Decks and the presentation apps people already know
(PowerPoint, Google Slides, Keynote) and its closest code-first peers (Slidev, reveal.js,
Marp, Spectacle), and gives each gap a product spec detailed enough to turn into an RFC under
`docs/rfcs/` and then a delivery plan. Each spec says who it is for, what the user does and
sees, the rules for every render context and export, what is out of scope, and how we will
know it worked. Implementation choices are left to the RFC except where a product
requirement forces one.

## Progress and next

Updated 2026-12-14, main at 49f66d0 (CI green, docs live on decks.steamfield.io).

| Rank | Gap | State |
| --- | --- | --- |
| 1 | Editable PPTX export | Not started. No RFC yet (next free number: `docs/rfcs/0013-...`). |
| 2 | Math and Mermaid diagrams | Shipped 2026-12-14. Record: `plans/done/feature-parity-2-4.md`. |
| 3 | `Video` component | Shipped 2026-12-14. Same record. |
| 4 | Presenter basics | Shipped 2026-12-14. Same record. |
| 5 | Review comments | Not started. Needs discovery before any build. |
| 6 | Notes handouts, alt-text check | Not started. Approved scope: the spec below. |
| 7 | Skip slides | Not started. Approved scope: the spec below. |
| 8 | Several languages | Deferred. |

Next, in order:

1. Items 6 and 7 as one `ce:deliver` run, the second half of the cheap batch. They are
   independent of each other, so they can be parallel lanes. The specs below are the input;
   convert them to a plan under `plans/` as items 2 to 4 were.
2. In parallel with 1, write the RFC for item 1 (PPTX export) and get it reviewed before any
   build. It is the one-way door described under the ranked list.
3. Item 5: gather the cheap signal first (questions Decks users have asked, workarounds in the
   example decks) before an RFC.

Open follow-ups from the items 2 to 4 run, each small enough to fold into the next run that
touches the file (details in `plans/done/feature-parity-2-4.md`, Follow-ups):

- Pace timing has two owners (`deck.tsx` and `presenter-clock.tsx`'s `useTiming`); with
  storage blocked, returning from the overview measures pace from the wrong slide.
- `?motion=instant` is parsed in three places; export one helper from `motion-mode.ts`.
- A talk length set in the presenter window does not reach the remote (kept on purpose: the
  remote uses config `duration`; revisit only if a remote user asks).
- `LiveTerm.test.ts:119` flakes under full-suite load.

## How the ranking was made

A research pass on 2026-12-14 looked at vendor docs, G2, Capterra and Trustpilot reviews,
Hacker News and Reddit threads, and the issue trackers of Slidev, reveal.js, marp-cli and
Spectacle, sorted by reactions. The evidence is thin, and every rank should be read with that
in mind:

- No public source measures how often presenters use a given feature. The only hard telemetry
  found is Microsoft's 2007 list of PowerPoint's most clicked commands.
- Reaction counts on peer trackers are small. The top organic open Slidev request (universal
  magic move, #1527) has 30; most requests sit between 3 and 15. Those users are a
  self-selected audience of developers.
- We have no usage data from Decks users. Before committing to the two expensive items (1 and
  5), the cheapest stronger signal is our own: questions people have asked about Decks, and the
  workarounds the example decks needed.

Rank combines three things: how often the gap recurs across trackers, reviews and threads;
how much it matters for Decks' positioning (agent-authored, animated data storytelling,
handed to people who did not write it); and an estimate of cost.

## Already covered (not gaps)

The research flagged several features as possible gaps that Decks already has:

| Feature | Peer demand | Decks today |
| --- | --- | --- |
| Element-level magic move | Slidev #1527 (30 reactions), reveal.js auto-animate | `<Morph name>` across slides, and between clicks with `morphSteps: true` |
| Single-file HTML export | reveal.js #788 (13), Slidev #2581 (5) | `decks export --html`, fonts and `public/` files inlined |
| Presenter view, remote, two-window sync | Slidev #1987, #2258; reveal.js #3391 | Presenter window, `decks dev --remote`, BroadcastChannel sync |
| Code line emphasis, code morphing | reveal.js #2371 (22) | Info-string options, magic move for code |
| Per-click PDF | Slidev #1732 (7) | `decks export` prints one page per click; `--final` for one per slide |
| Math | reveal.js #3661 (11), Slidev #2157 (7) | Possible today through `mdx.remarkPlugins` and `mdx.rehypePlugins` in config, but not built in (see item 2) |
| Hidden slides (dropped) | Slidev #816 | `hide: true` drops a slide entirely; the PowerPoint-style "skip" is item 7 |

## The ranked list

| Rank | Gap | Cost | Recommendation |
| --- | --- | --- | --- |
| 1 | Editable PPTX export | High | RFC now; build after the cheap batch |
| 2 | Built-in math and Mermaid diagrams with click steps | Low to medium | Cheap batch |
| 3 | A `Video` component that respects the render contexts | Low | Cheap batch |
| 4 | Presenter basics: countdown, blank screen, laser pointer | Low | Cheap batch |
| 5 | Review comments from people who do not code | High | Discovery first |
| 6 | Notes handouts in PDF, and an alt-text check | Low | Cheap batch, second half |
| 7 | Skip slides (kept, but passed over when presenting) | Low | Cheap batch, second half |
| 8 | One deck in several languages | Medium | Deferred |

Items 2, 3, 4, 6 and 7 are independent of one another and can run as parallel lanes. Item 1
is the one-way door (a file format other tools read, and promises about fidelity that are hard
to walk back), so its RFC should be written and reviewed while the cheap batch is built.

---

## 1. Editable PPTX export

### TL;DR

`decks export <deck> --pptx` writes a PowerPoint file that looks like the deck at each
slide's last click and whose text can be edited in PowerPoint, Keynote and Google Slides. It
is for the moment a deck leaves its author: a manager who wants to change a number, a client
whose template is PowerPoint, a conference that collects `.pptx`. It is the most repeated
request across code-first tools and the most cited reason people return to PowerPoint.

### Problem

Who. Two people. The author is a developer or an agent working for one, who built the deck
in Decks. The recipient is a colleague, client, manager or event organizer who works in
PowerPoint, Keynote or Google Slides and will never run `bun install`.

What. The recipient cannot change anything in a Decks deck. The HTML export plays but cannot
be edited; the PDF can be read but not edited. Today the author makes every change, or someone
rebuilds the deck by hand in PowerPoint, which throws away the reason for using Decks.

Evidence. reveal.js #1702 "Export to .odp or .ppt" (15 reactions); Spectacle #1003 "Make
compatible with PowerPoint" (8); Slidev #213 and vendor posts noting Slidev's PPTX is one
flat image per slide, which users treat as not editable; Gamma's most discussed export
complaint is PPTX fidelity (ideas.gamma.app); the HN thread 45809225 names "non-technical
stakeholders can't edit" as a reason to leave reveal.js and Slidev. The counts are small, but
the theme appears in every tool examined.

Why now. The Claude Desktop extension puts Decks in front of people who are not developers,
and those decks go to other people who are not developers. The handoff is now the common case.

### Jobs to be done

When I have to hand my deck to someone who works in PowerPoint, I want to give them a file
they can open and edit without asking me, so I can stop being the bottleneck on small
changes and still keep the deck I built.

When I receive a deck, I want it to look like what I was shown and let me fix a typo or a
figure in place, so I can do my part without rebuilding anything.

### Core experience

Entry points:

- CLI: `decks export <deck> --pptx [--out file.pptx]`. The default path is `<name>.pptx` beside
  the build directory, the same rule as the PDF.
- Claude Desktop and the MCP server: the export tool accepts a PowerPoint format; asking
  Claude for "a PowerPoint" produces it in the `Exports` folder.
- The guide's export section and the plugin's `building-a-deck` skill name it as the handoff
  format for editors.

Happy path:

1. The author runs `decks export talk --pptx`.
2. Decks builds the deck, opens every visible slide at its last click in Chromium, waits for
   `settled()`, and writes the file.
3. The terminal prints the path and a per-slide summary: how many text boxes are editable, and
   which elements were placed as pictures and why (for example "slide 4: chart placed as a
   picture").
4. The recipient opens the file in PowerPoint. Each slide looks like the deck at its last
   click. Clicking a heading, paragraph, list item or table cell lets them edit it in place.
   Charts, motion graphics and illustrations are pictures they can move, resize or replace.
   The speaker notes are in PowerPoint's notes pane.

What each slide contains:

| Deck content | In the PPTX |
| --- | --- |
| Slide title (frontmatter `title`, else the first heading) | The slide's title, so PowerPoint's outline, slide sorter and screen readers see it |
| Headings, paragraphs, list items, blockquotes, links | Editable text boxes at the same position and size, with font family, size, weight, style, colour, alignment and line spacing from the rendered page; links stay links |
| Markdown tables and the `data-table` template | Native editable tables |
| Code blocks | Should have: editable text box in a monospace font with each token's colour as a text run. Must have: a picture |
| Images | Pictures, with their `alt` as the picture's alt text |
| Charts, data templates, motion templates, SVG, canvas, WebGL, `Scene3D` | Pictures at twice the slide's resolution, at their on-slide position and size, with an alt text from the element's accessible name |
| Slide background, decorative layers, the theme's surfaces | One background picture per slide rendered with the editable text removed, so nothing appears twice |
| Speaker notes | Notes pane text; `[click]` markers become a blank line between segments |
| The "Created with Decks" credit | Included when the deck shows it, as on screen |

Slide size follows the deck's canvas aspect (16:9 decks become PowerPoint's 13.333 in by
7.5 in widescreen).

Fonts. The PPTX names the theme's fonts. A recipient without them gets the app's substitute,
which can rewrap text. The export prints each font the deck uses that is not commonly
installed, with a line telling the author to send the fonts or pick a system font in
`theme.json`. Embedding fonts is out of scope (see below).

Error states:

| Error | User sees | Recovery |
| --- | --- | --- |
| No Chromium for `playwright-core` | Exit 1 with `npx playwright install chromium`, as `decks export` does today | Install and rerun |
| A slide fails to build or render | Exit 1 naming the slide and file, same as the PDF path | Fix the slide |
| An element cannot be mapped to native text | Not an error: it becomes a picture and is listed in the summary | Optional: simplify the element if it must be editable |
| Text likely to overflow its box in PowerPoint (font metrics differ) | A warning naming slide and text, like `decks inspect` | Widen the box or shorten the text |
| `--pptx` with `--final` or `--html` | Refused with a message: PPTX is always one slide per slide at its last click in v1 | Drop the extra flag |
| `--out` points at a directory | Refused, as for the other formats | Give a file path |

### What this is not

- Not PPTX import. Reading `.pptx` into MDX is a separate and much larger feature.
- Not a round trip. Edits made in PowerPoint do not flow back into the MDX.
- Not animation. Click builds, transitions, motion templates and `Morph` are not converted;
  the PPTX shows each slide's end state.
- Not native PowerPoint charts in v1 (see Won't have).

### Research

| Product | Approach | Strength | Weakness |
| --- | --- | --- | --- |
| Slidev | `slidev export --format pptx`, each slide a screenshot | Looks exact | Nothing is editable; users treat it as not PPTX |
| Marp | `marp --pptx`, images by default; an experimental editable mode reported | Simple | Editable mode is limited and not the default |
| Gamma | Native export of its card model | Editable text | Fidelity complaints are its top export issue: broken layouts, lost fonts |
| Google Slides, Keynote | Native PPTX export | Editable, good fidelity | Their own documents only |

Users expect "export to PowerPoint" to mean the text is editable. A picture per slide is
read as a failure. They tolerate charts arriving as pictures if text, tables and notes are
right.

### Scope

Must have (v1):

- [ ] `decks export --pptx` and the PowerPoint format in the MCP export tool and Desktop.
- [ ] One PPTX slide per visible slide at its last click, slide size from the canvas aspect.
- [ ] Editable text boxes for headings, paragraphs, lists, blockquotes and links, with
      position, size, font, colour, weight, alignment and line spacing from the rendered page.
- [ ] Native tables for markdown tables and `data-table`.
- [ ] Pictures for every other visual, at twice resolution, with alt text.
- [ ] A background picture per slide with the editable text removed.
- [ ] Slide titles set, speaker notes in the notes pane.
- [ ] Per-slide summary of what was rasterized; font and overflow warnings.
- [ ] Opens without a repair prompt in current PowerPoint for Mac and Windows, Keynote, and
      Google Slides import.

Should have (v1 if time, else v1.1):

- [ ] Code blocks as editable monospace text with per-token colour runs.
- [ ] `fade`, `push`, `cut` and `wipe` slide transitions mapped to the PowerPoint equivalent.
- [ ] `--steps`: one PPTX slide per click, for presenters who want builds as separate slides.

Won't have (this version):

- [ ] Native, editable PowerPoint charts from `DataTemplate` rows. High value, since the rows
      are literal props, but each template needs its own mapping; plan it as v2 once v1 shows
      the demand.
- [ ] Click animations as PowerPoint animations: a different animation model, low fidelity.
- [ ] Font embedding: PowerPoint embeds only on some platforms and fonts.
- [ ] PPTX import, Google Slides API export, Keynote-native export.

### Success criteria

| Metric | Target | Measurement |
| --- | --- | --- |
| Opens cleanly | Every example deck opens with no repair prompt in PowerPoint (Mac), Keynote and Google Slides | Manual check per release; automated open in LibreOffice headless in CI |
| Editable text | At least 90% of visible text characters in the example decks land in editable text boxes or tables | Count characters in the DOM versus text in the PPTX XML |
| Visual match | Each slide, rendered by LibreOffice, is close to `decks shot` at the last click | Pixel diff per slide with a threshold set from the first run, reviewed as screenshots |
| Adoption | PPTX becomes a requested export in Desktop usage | Ask early Desktop users; we have no telemetry |

### Assumptions and risks

| Assumption | Confidence | Validation |
| --- | --- | --- |
| Recipients mostly change text and numbers, not layout | Medium | Ask three people who received a Decks deck |
| Charts as pictures are acceptable in v1 | Medium | Same interviews; Gamma and Slidev complaints focus on text |
| Rendered DOM boxes map well enough to absolute text boxes | Medium | Spike on `building-for-agents` and `texas-2026` before the RFC is final |

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Font metric differences rewrap text and overflow boxes | High | Medium | Overflow warnings; slack on box width; no autofit surprises |
| Story stages (pinned visual plus card) export as mostly pictures | Medium | Medium | Card text stays editable; say so in the guide |
| Text layered over a picture appears twice | Medium | High | Background capture hides the exported text nodes |
| Users read "PowerPoint export" as a promise of animation | Medium | Low | Guide and summary say "last click of each slide" |

### Open questions

- [ ] Library: PptxGenJS is the maintained, typed option for writing PPTX; it needs the user's
      approval as a new dependency of `packages/node`.
- [ ] Is LibreOffice headless acceptable in CI for the open-and-render check, or is that a
      manual release step?
- [ ] Should the background picture be per slide, or should theme surfaces become a PowerPoint
      master so recipients can add slides that match?

---

## 2. Built-in math and Mermaid diagrams with click steps (shipped)

### TL;DR

Technical talks need equations and box-and-arrow diagrams, and both are requested repeatedly
in Slidev and reveal.js. Decks can already take remark and rehype plugins, but the author has
to find the plugins, install them, import the stylesheet and set `clicks` by hand, and a
diagram cannot build up one step at a time. This makes both first-class: math with one config
switch, and `mermaid` code fences that render themed diagrams and can reveal nodes on clicks.

### Problem

Who. Authors of technical and teaching decks, and the agents writing for them: architecture
reviews, conference talks, lectures, the kind of deck `building-for-agents` is.

What. An author who wants a flowchart either draws SVG by hand (slow, and agents do it badly)
or pastes a screenshot from another tool (not themed, not animated, not editable). An author
who wants an equation has to know which plugins to install and where KaTeX's CSS goes.

Evidence. Slidev #1498 "Mermaid click animation" (10 reactions); reveal.js #3661 "Typst
instead of LaTeX" (11); Slidev #2157 (7) and #2115 (4) for math options; reveal.js #3786
(math in Markdown fails, 7 comments). Mermaid is built into Slidev and GitHub's Markdown, so
authors arrive expecting the fence to work.

### Jobs to be done

When I explain a system, I want to write the diagram as text and have it appear in my deck's
style, one part per click, so I can walk the room through it without drawing anything.

When I show a formula, I want to type LaTeX and have it render crisply in every view and
export, so the math looks like math.

### Core experience: math

Entry point: `math: true` in the deck config. Off by default, because data decks are full of
dollar amounts and a math parser on single dollars turns "$4.2M to $6M" into an equation.

- Block math: `$$ ... $$` on its own lines renders as display math, centred.
- Inline math: `\( ... \)`, or `$$ ... $$` inside a line. Single `$` is never math, in any
  configuration.
- Rendering is KaTeX. Its stylesheet and fonts are included by Decks, not imported by the
  author, and are inlined by `decks export --html`.
- Math takes the surrounding text colour and scales with slide text sizing (`Cmd +`).
- Inside `Step`, `TextReveal` and other step components it reveals like any other child.
- In speaker notes, math shows as its source text.
- An invalid expression renders KaTeX's error in place with the offending source, and
  `decks check` reports it with the slide file and line. It never blanks the slide.
- An author who already configured `remark-math` and `rehype-katex` under `mdx` keeps working:
  with `math: true` also set, `decks check` reports the duplicate and says which to remove.

### Core experience: diagrams

Entry point: a fenced code block with the language `mermaid`. Nothing to install or import.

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

- The diagram renders as SVG, laid out to fit the space the fence occupies, centred.
- Colours, fonts, line weights and corner radius come from the deck's `theme.json` tokens.
  No hex values, no Mermaid theme to pick. Light and dark themes both work.
- Click steps: a line containing only `%% step` splits the diagram. Everything before the
  first marker shows at click 0; each later block adds its nodes and edges on its own click.
  Nodes already shown never move when later steps appear: layout is computed once for the
  whole diagram, and unrevealed parts are hidden, not absent.
- The static click counter counts the markers, so the slide's click total and the presenter's
  "click 2 of 3" are right without `clicks:` in frontmatter.
- Revealed parts fade in with the deck's motion tokens; going back hides them; motion
  `instant` shows the end state for the click immediately.
- Every render context shows the right subset: presenter at the deck's click, preview at the
  next click, overview at the last click, print at the frame's click. `decks export` prints one
  page per diagram step.
- `settled()` waits for the diagram, so `decks shot`, `film`, `inspect` and export capture it.
- A Mermaid syntax error shows the parser's message and the line in place of the diagram and
  is reported by `decks check` with the slide file. It never blanks the slide.
- Diagram code is only loaded on slides that use a `mermaid` fence.

Diagram types: flowchart and sequence diagrams are supported with steps in v1, since they
are the most common in talks. Other Mermaid types render without steps; a `%% step` marker in
one is reported by `decks check` as unsupported.

### What this is not

- Not a diagram editor, and not draw.io or Excalidraw files.
- Not Morph between two diagrams on neighbouring slides.
- Not Typst. Revisit if requests arrive from Decks users.
- Not single-dollar math, ever.

### Scope

Must have:

- [ ] `math: true` config, `$$` and `\(` delimiters, KaTeX bundled and inlined in HTML export.
- [ ] `mermaid` fences rendered, themed from tokens, correct in all five contexts and exports.
- [ ] `%% step` click steps for flowchart and sequence diagrams, counted statically.
- [ ] Error reporting in place and in `decks check` for both.
- [ ] Guide sections in `slides.md` and `code-blocks.md`; the plugin's `visualization` and
      `deck-motion` skills say when to use a diagram fence rather than a custom SVG.

Should have:

- [ ] Highlighting a step's nodes as "current" (the rest dimmed to the theme's step-back
      opacity), matching how `data-templates` focus their last beat.
- [ ] `decks inspect` reports a diagram whose layout is too small to read at presentation
      distance (text under the deck's minimum size).

Won't have:

- [ ] Steps for class, state, ER, Gantt and other diagram types.
- [ ] Per-node step numbers inside the Mermaid source (for example `A:::step2`). Markers are
      simpler for agents to write correctly.

### Success criteria

| Metric | Target | Measurement |
| --- | --- | --- |
| Zero-setup | A new deck shows a stepped flowchart and an equation with no install and one config line | Example deck plus a tarball test case |
| Correct in exports | Per-click PDF pages and `decks shot` match the play view at each click | E2E screenshots |
| Agent success | The `deck-author` agent produces a stepped diagram from a prompt on the first build | Run against three prompts before release |

### Risks

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Mermaid's bundle size slows decks that do not use it | Medium | Medium | Load only on slides with a fence |
| Mermaid layout differs run to run, breaking screenshot tests | Low | Medium | Deterministic layout settings; baseline screenshots |
| Theming Mermaid from tokens fights its own theme system | Medium | Low | Spike first; the RFC records the mapping |

### Open questions

- [ ] Render in the browser or at build time? The product rule is "identical in every context
      and export, no flash"; the RFC picks the mechanism.
- [ ] Is `math` a config key or a frontmatter key per slide? Recommendation: config.

---

## 3. A `Video` component (shipped)

### TL;DR

Every mainstream app plays video on a slide, and product demos and talks need it. In Decks an
author can write a raw `<video>`, but a slide renders in up to five places at once, so a raw
video plays in the presenter window, the preview and the overview at the same time, plays its
audio more than once, and prints blank in the PDF. `<Video>` plays only where the audience
sees it and shows a still everywhere else.

### Problem

Who. Authors of product demos, launch talks and anything with a screen recording.

What. A raw `<video>` breaks the five-context rule from `slides.md`: it is not the only
instance, and it animates outside the `slide` context. The author has no good way to start
a video on a click, show a still in the PDF, or control playback from the presenter window.

Evidence. No frequency data was found; video is standard in PowerPoint, Slides, Keynote,
Pitch and Canva, and Capterra complaints about sound not carrying over from PowerPoint to
Slides show people rely on it. The case for this item is mainly that Decks' own rules make the
naive approach wrong.

### Jobs to be done

When my talk includes a demo recording, I want it to start when I get to it and show a
sensible frame everywhere else, so I do not fumble with a player on stage or ship a PDF with
a blank hole.

### Core experience

Entry point: `<Video>` available in MDX without an import, like the other built-in
components.

```mdx
<Video src="/demo.mp4" label="Checkout flow, recorded" start="0:04" end="0:52" at={1} />
```

Props:

| Prop | Meaning | Default |
| --- | --- | --- |
| `src` | A file in the deck's `public/` (`/demo.mp4`) or a relative import | required |
| `label` | Accessible name; also the alt text in PDF and PPTX | required (see item 6) |
| `poster` | Image shown before playing and in every non-playing context | The frame at `start` |
| `start`, `end` | Trim, as seconds or `m:ss` | Whole file |
| `at` | The click on which playback starts; it adds to the slide's click count | Plays when the slide becomes active |
| `loop` | Loop between `start` and `end` | `false` |
| `muted` | No sound | `false` |

Behaviour by context:

| Context | Shows | Plays | Sound |
| --- | --- | --- | --- |
| `slide`, active | The video | When the slide becomes active, or on click `at` | Yes, unless `muted` |
| `slide`, neighbour (mounted, hidden) | Poster | No; preloaded so it starts instantly | No |
| `presenter` | Poster, plus a progress line "0:42 / 1:30" and a play or pause button | Never itself | No |
| `preview`, `overview` | Poster | No | No |
| `print` (PDF, PPTX) | Poster | No | No |
| Motion `instant` or reduced motion | Poster with a play button | Only when pressed | Yes |

Controls while presenting:

- Next and previous keep their meaning: arrow keys and Space move through clicks and slides,
  never pause the video. A presenter's clicker must stay predictable.
- `k` toggles play and pause on the current slide's video (the YouTube convention). Clicking
  the video does the same.
- The presenter window's play or pause button and the remote presenter's button control the
  audience window's video.
- Leaving the slide pauses the video. Coming back resumes from `start` (a fresh visit), so a
  rehearsal does not leave it half played.

Exports:

- `decks export` (PDF) and PPTX show the poster.
- `decks export --html` inlines the video so the single file still plays offline. When the
  inlined videos exceed 50 MB in total the export warns with each file's size, because email
  and chat tools reject large attachments.
- `decks shot` and `film` show the poster, so captures are deterministic.

Error states:

| Error | User sees | Recovery |
| --- | --- | --- |
| `src` not found | Build error naming the slide file and the path | Fix the path |
| Format the browser cannot play | In place: "This browser can't play <file>; use H.264 MP4 or WebM" | Re-encode |
| `start` after `end` or past the duration | Error naming the prop and value | Fix the prop |
| Autoplay with sound blocked by the browser | The video starts muted with a "Sound off, press k" notice on the presenter, not the audience | Press `k` or click once in the audience window before the talk |

### What this is not

- Not YouTube, Vimeo or other remote embeds (they fail offline and leak viewers to third
  parties); a separate `<Embed>` can be specced if asked for.
- Not an `<Audio>` component.
- Not video editing beyond trimming.
- Not frame-accurate sync with click animations.

### Scope

Must have:

- [ ] `<Video>` with `src`, `label`, `poster`, `start`, `end`, `at`, `loop`, `muted`.
- [ ] The context table above, including sound only in the audience window.
- [ ] `k` and click to toggle; leaving the slide pauses.
- [ ] Poster in PDF, PPTX, shot and film; inlined in `--html` with the size warning.
- [ ] Click counter knows `at`.
- [ ] Guide section in `slides.md`; `building-a-deck` skill mentions it for demos.

Should have:

- [ ] Presenter and remote play or pause control and progress line (needs a play-state message
      in the sync and remote protocols).

Won't have:

- [ ] Remote embeds, audio-only, captions tracks (revisit with accessibility work).

### Success criteria

| Metric | Target | Measurement |
| --- | --- | --- |
| One instance plays | With presenter, preview and overview open, exactly one element plays and only the audience window makes sound | E2E test counting playing media elements per window |
| Clean exports | PDF and PPTX pages show the poster, never blank | E2E and export tests |
| Clicker-safe | Arrow keys and Space never pause or seek | E2E |

### Open questions

- [ ] Two audience windows (a projector and a mirrored laptop) would both play sound. Is that
      acceptable, or should only the most recently focused audience window be audible?
- [ ] Is 50 MB the right warning threshold for `--html`?

---

## 4. Presenter basics: countdown, blank screen, laser pointer (shipped)

### TL;DR

Three small presenting features every PowerPoint and Keynote user expects: a talk timer that
counts down to a target and shows overtime, a key that blanks the audience screen, and a
laser pointer the room can see. Each is small, and their absence is noticed the first time a
presenter reaches for one on stage.

### Problem

Who. A presenter giving a live talk with a time slot, often from the presenter window or the
remote presenter.

What. The presenter timer counts up only, so a speaker with a 20 minute slot does mental
arithmetic. There is no way to blank the projector during a discussion. There is no way to
point at a part of a chart for the room.

Evidence. reveal.js #779 and #1618 (timer); Slidev #2509 and #320, Spectacle #927 (laser
pointer, 0 to 3 reactions). Low demand in code-first trackers, but PowerPoint (B, W, Ctrl+L,
rehearse timings) and Keynote both ship all three, and presenters coming from them expect them.
No usage data found.

### 4a. Countdown and pace

Entry points: `duration: 20m` in the deck config, or "Set talk length" in the presenter
window's status bar (the value is remembered per deck in the browser).

- With a duration set, the presenter status bar shows time remaining ("12:40 left") instead
  of elapsed time. Elapsed time stays available on hover or focus.
- At 5 minutes and at 1 minute remaining the timer changes to the theme's warning token, then
  the error token. No sound, no flashing, nothing on the audience screen.
- Past zero it shows overtime ("+01:12") in the error token.
- Without a duration, the timer behaves as today (counts up).
- The remote presenter shows the same remaining time and colours.
- The timer survives a reload of the presenter window, as the remote's already does. "Reset
  timer" keeps its current meaning.
- Should have: pace. With `duration` set and optional per-slide `time: 2m` frontmatter, the
  status bar shows "on pace", "1:30 behind" or "1:00 ahead" against the planned time at the
  current slide. Slides without `time` share the remaining budget evenly.

### 4b. Blank the audience screen

- `b` or `.` toggles a black screen; `w` or `,` toggles a white screen (PowerPoint's keys).
  The white screen uses the theme's light surface token, the black one its darkest.
- The key works in the play view and in the presenter window. Pressed in the presenter
  window, it blanks every audience window; the presenter's own boxes stay visible with a
  banner "Audience screen is black. Press b to show it."
- While blank, a navigation key first removes the blank and does not move, so a presenter
  never skips a slide by accident. The next key press moves as usual.
- The remote presenter has a "Blank screen" button with the same behaviour.
- A blank screen is not in the URL and does not survive a reload.
- The control tray gains no button for it (keyboard and presenter only, as in PowerPoint).

### 4c. Laser pointer

- `l` toggles laser mode. In the presenter window, moving the mouse over the current slide
  box shows a dot at the same canvas position on every audience window. In the play view
  (the mirrored-laptop case), the mouse cursor becomes the dot.
- The dot uses the theme's accent token, sized relative to the canvas so it reads on a
  projector, with a short fading trail so the room can follow movement.
- Positions are canvas units, so windows of different sizes and aspects place the dot on the
  same spot.
- The dot disappears when the pointer leaves the slide box, when laser mode is turned off, or
  on a slide change.
- Not drawn in print, overview, preview, `shot` or `film`.

### What this is not

- Not drawing or ink on slides (Slidev has it; demand is near zero). Revisit if asked.
- Not rehearsal recording of per-slide timings (PowerPoint's "Rehearse Timings").
- Not auto-advance.

### Scope

Must have:

- [ ] Countdown with `duration`, warning colours, overtime, presenter and remote, survives reload.
- [ ] `b`, `.`, `w`, `,` blanking, synced from presenter to audience, unblank-first navigation.
- [ ] `l` laser pointer from presenter or play view, in canvas units.
- [ ] Keys listed in `presenting.md`; key help in the go-to dialog or a `?` overlay if one exists.

Should have:

- [ ] Per-slide `time` and the pace indicator.
- [ ] Laser from the remote presenter (touch on a slide thumbnail). This needs slide images on
      the remote, which it does not have today; likely v1.1.

### Success criteria

| Metric | Target | Measurement |
| --- | --- | --- |
| Correct sync | Blank and laser reach every audience window within one frame of the presenter's change under normal load | E2E with two windows, asserted on the audience DOM |
| No accidental skips | A navigation key while blank never changes the slide | E2E |
| Timer survives reload | Remaining time after reload is within one second of before | DOM test with fake timers |

### Spec concerns

- Blank state and laser position need new sync messages. Laser position is high frequency and
  must not go through the ordered `state` channel or it will crowd out navigation; it should
  be a separate, lossy message that a late joiner does not replay.
- Which window wins when presenter and audience both toggle blank at once? Recommendation:
  last writer wins through the existing stamp ordering.

---

## 5. Review comments from people who do not code

### TL;DR

Let someone who received a Decks deck leave comments on specific slides and elements, and
hand those comments to the author or agent as a file they can act on. No server, no
account. Comments are where Google Slides wins most clearly, and "stakeholders can't edit
code" is the standard reason teams give up on code-first decks. In an agent workflow the
reviewer does not need to edit at all: they need to point and say what to change.

### Problem

Who. The reviewer: a manager, client, co-presenter or subject expert who gets the deck as an
HTML file or link. The author: a developer or an agent session that will make the changes.

What. Today review happens in Slack or email: "slide 7, the second number, should be 4.1 not
4.3". The reviewer describes locations in words, the author maps them back to files, and
comments get lost between versions.

Evidence. Collaboration and comments are Google Slides' most praised strength in Capterra and
Jotform reviews; HN 45809225 and several competitor write-ups name non-coder review as where
code-first tools fail. No direct requests in peer trackers, likely because those tools'
users are their own reviewers. This item needs discovery before it is built.

### Jobs to be done

When I review a deck someone sent me, I want to click on the thing that is wrong and say
what to change, so I do not have to describe where it is.

When I get review feedback, I want each comment tied to a slide, a click and an element in my
source, so I or my agent can fix all of them in one pass and know which are done.

### Core experience

Entry point for the reviewer: an HTML export built with `decks export --html --review`, or
the Desktop "send for review" export. The file opens with a "Review" button in the control
tray.

1. The reviewer opens the file, presses Review, and enters their name once (kept in the
   browser).
2. They click anywhere on a slide. A comment box opens anchored to that element, recording
   the slide, the click, the element and its text.
3. Comments show as numbered pins on the slide and in a side list for the whole deck.
   The reviewer can edit or delete their own comments, and reply to existing ones.
4. "Send comments" downloads `<deck>.review.json`, which they send back by any channel.
   Comments are also kept in the browser so closing the file loses nothing.

Entry point for the author:

1. The author drops the file in the deck folder, or hands it to Claude Desktop.
2. `decks review <deck> [file]` lists open comments: number, reviewer, slide and click, the
   slide's source file, the element's text, and the comment. The MCP server exposes the same
   list as a tool, so an agent can read and work through them.
3. The author or agent fixes them and marks each resolved (`decks review <deck> --resolve 3`,
   or the MCP tool), with an optional reply. The next review export carries the resolved
   state and replies, so the reviewer sees what changed.

Anchoring rules: a comment records the slide's id (not just its number), the click, and the
element's text and position. When the deck changes, `decks review` matches by slide id and
text; a comment whose element can no longer be found is listed as "unanchored" with its
original slide, never dropped.

Error states:

| Error | User sees | Recovery |
| --- | --- | --- |
| Review file from a different deck | `decks review` refuses, naming both decks | Use the right file |
| Element no longer exists | Comment listed as unanchored with the old text | Resolve by hand |
| Browser storage cleared before sending | Comments lost; the Review panel warns at open that comments live in this browser until sent | Send early |

### What this is not

- Not real-time co-editing or presence.
- Not hosting, links or accounts in v1. A hosted review link is the v2 question once the file
  flow shows demand.
- Not suggested edits applied automatically. The agent decides how to apply a comment.

### Scope

Must have:

- [ ] `--review` HTML export with the Review mode, pins, side list, replies.
- [ ] `.review.json` download, persisted locally until sent.
- [ ] `decks review` list, resolve and reply; the MCP tool.
- [ ] Anchoring by slide id, click and element text, with unanchored fallback.

Won't have:

- [ ] Hosted review links, notifications, permissions.
- [ ] Comments on speaker notes.

### Success criteria

| Metric | Target | Measurement |
| --- | --- | --- |
| Reviewer completes | A non-developer leaves three anchored comments and sends them without help | Hallway test with three people |
| Agent closes the loop | An agent session resolves all comments from a review file in one pass on an example deck | Scripted run |
| Anchors survive edits | Comments stay anchored after typical text edits to their slide | Unit tests on the matcher |

### Open questions

- [ ] Is a file round trip acceptable to reviewers, or is a link the minimum? Ask before
      building; this decides whether v1 needs a server.
- [ ] Should review mode be on every HTML export, or only with `--review`? Recommendation: only
      with the flag, so a deck sent to an audience has no Review button.

---

## 6. Notes handouts in PDF, and an alt-text check

### TL;DR

Two small export and accessibility additions. `decks export --handout` writes a PDF with each
slide above its speaker notes, the "notes pages" every presentation app can print. `decks
lint` and `decks check` warn when an image, video or picture-taking template has no text
alternative.

### 6a. Notes handouts

Evidence: marp-cli #261 "PDF with presenter notes (handouts)" (6 reactions); PowerPoint and
Keynote both print notes pages.

- `decks export <deck> --handout [--paper letter|a4] [--out file.pdf]`.
- One portrait page per visible slide: the slide at its last click at the top, its full speaker
  notes below in the theme's body font at a readable print size, the deck title and page
  number in the footer.
- `[click]` markers become paragraph breaks.
- Notes longer than the page continue on a following page headed "Slide 7, continued".
- A slide without notes still gets a page, with the space left empty for handwriting.
- Paper defaults to letter; `--paper a4` for A4.
- Refuses `--final`, `--html` and `--pptx` in the same command.
- Should have: PDF bookmarks (outline) from slide titles, for the normal PDF too.

### 6b. Alt-text check

Evidence: Slidev #2426 "Tagged PDFs" (3). No usage data. The case is that agents write
`<img>` without `alt` easily, and the PPTX and PDF exports carry alt text only if it exists.

- `decks lint` and `decks check` report, as warnings with the slide file and line:
  - a markdown image with empty alt text and an `<img>` with no `alt`;
  - `<Video>` without `label`;
  - motion templates that take images (`photo-reveal`, `team-grid`, `logo-reveal`,
    `device-mockup`, `spotlight`) given an image without alt text.
- An explicit `alt=""` means decorative and passes.
- The `deck-design` and `building-a-deck` skills tell agents to write alt text, and the prose
  hooks' lint picks the warning up at write time.
- Won't have: colour contrast checks, tagged PDF. Check whether Playwright's PDF options can
  produce a tagged PDF cheaply before ruling it out for good.

### Success criteria

| Metric | Target | Measurement |
| --- | --- | --- |
| Handout readable | Notes text at 10 pt or larger, no clipped notes | Export test on `texas-2026` notes |
| Alt coverage | Every example deck passes the check with no warnings | `decks check` in the examples test project |

---

## 7. Skip slides

### TL;DR

PowerPoint's "Hide slide" and Google Slides' "Skip slide": a slide that stays in the deck and
the overview but is passed over when presenting, for backup and Q&A slides. Decks' existing
`hide: true` removes a slide completely, which is a different job.

### Problem

A presenter keeps backup slides for likely questions. With `hide` they are gone; without it
they are in the flow and the presenter has to step over them on stage.

Evidence: Slidev #816 (13 comments, 1 reaction), which quotes PowerPoint's behaviour.

### Core experience

Frontmatter `skip: true`.

- Next and previous in the play view, presenter and remote pass over skipped slides.
- A skipped slide keeps its number, so "go to 14" and `#/14` stay stable and match what the
  presenter rehearsed. The position shows its number as usual ("14 / 20") when on it.
- Reachable on purpose: the go-to dialog, the overview, a `Link`, the remote's slide list and
  a URL all open it. From a skipped slide, next goes to the following slide (skipped or not
  does not matter once you are there; next from slide 14 goes to 15).
- The overview shows skipped slides dimmed with a "Skipped" label; the go-to dialog and the
  remote's list mark them.
- The presenter's "Next" preview shows the next slide that next will actually reach.
- `<Toc />` leaves skipped slides out.
- With no slide in the URL, the deck opens on the first slide that is not skipped.
- Exports: PDF and PPTX leave skipped slides out by default; `--include-skipped` puts them
  in. `--html` includes them (reachable through go-to, as when presenting).
- A deck where every slide is skipped or hidden is an error, as for `hide` today.
- `skip` and `hide` together on one slide is an error naming the file: pick one.

### Success criteria

| Metric | Target | Measurement |
| --- | --- | --- |
| Navigation | Next and previous never land on a skipped slide; go-to and links do | Unit tests in `core/navigation` and one E2E |
| Exports | Default PDF excludes skipped slides; the flag includes them | Export test |

---

## 8. One deck in several languages (deferred)

Evidence: Slidev #1125 "multilingual slides", the most discussed enhancement there (21
comments) but almost no reactions. It touches slide order, notes and every export, and no
Decks user has asked. Deferred until someone does.

What it would be, for the record: a slide file may have language variants beside it
(`intro.mdx`, `intro.es.mdx`); `?lang=es` or a config default picks the language; a missing
variant falls back to the default language's slide and `decks check` lists the gaps; notes
follow the same rule; `decks export --lang es` exports one language; the presenter can show
the audience one language and the notes in another.

---

## Considered and not planned

| Feature | Why not |
| --- | --- |
| Visual (WYSIWYG) editor | The top reason people go back to PowerPoint, and the opposite of Decks' model: an agent writes the source. Review comments (item 5) and PPTX export (item 1) cover the "someone else needs to change it" job. |
| PPTX import | Large, and the demand found was about export. Revisit after item 1 ships. |
| Audience polls and Q&A | Demand lives in meeting tools (Slido, Mentimeter); Slidev #477 has no reactions. |
| Live captions | Provided by the meeting or OS (PowerPoint's own captions run on Microsoft's speech service). No requests found. |
| View analytics, password-protected links | Features of a hosting product; Decks has no hosting. |
| Two-dimensional slide grid (reveal.js stacks) | Slidev #1187 (18) asked for it, but it works against the linear, click-driven story model and every export assumes one order. |
| Drawing on slides while presenting | Near-zero demand in trackers that offer or request it; the laser pointer covers pointing. |
| Recording the talk with a camera bubble | Slidev #2304 (3); screen recorders do this better. |

## Sources

- Hacker News thread on reveal.js, Slidev and Quarto: https://hn.svelte.dev/item/45809225
- Microsoft's most used PowerPoint commands (2007 telemetry): https://learn.microsoft.com/en-us/archive/blogs/officerocker/the-jelly-effect-and-the-top-10-most-used-powerpoint-commands
- Canva survey of 4,000 workers on AI and presentations: https://www.canva.com/newsroom/news/ai-presentation-study/
- Gamma ideas board and the PPTX export thread: https://ideas.gamma.app/ideas, https://ideas.gamma.app/ideas/p/improve-powerpoint-export-behavior
- G2 and Capterra reviews: https://g2.com/products/pitch-pitch/reviews, https://www.capterra.com/p/178686/Google-Slides/reviews/, https://www.g2.com/products/Keynote/reviews
- Issue trackers, reaction counts read 2026-12-14: https://github.com/slidevjs/slidev/issues, https://github.com/hakimel/reveal.js/issues, https://github.com/marp-team/marp-cli/issues, Spectacle's issues on GitHub
