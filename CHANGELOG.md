# Changelog

## Unreleased

### Package (`@steamfield/decks`)

- `Drift` moves a whole slide very slowly for as long as it's up. Slides take turns going in and coming out, lean to different corners, and turn back after a minute. `from`, `to`, `seconds`, `easeIn` and `easeOut` set the move. `useDrift` and `createDrift` give a canvas scene the same move for its own camera.
- `htmlAttrs: { "data-deck-drift": "off" }` in `deck.config.ts` holds every slide still, for a deck that browser tests measure.

### Plugin

- The `deck-motion` skill covers `Drift`.

## 1.7.0

### Package (`@steamfield/decks`)

- Themes. `"extends"` in a deck's `theme.json` names one, and the whole deck is drawn in it: layouts, plain Markdown slides, story cards, and the motion and data templates, with the theme's own type, colours and movement. No slide changes. `docs/guide/themes.md` covers choosing one, changing its tokens and moving an older deck to it.
- A new theme, `spot`: one yellow disc on deep green that travels to whatever the slide is about, set in Hanken Grotesk.
- `planes` is now a theme too. A few slides differ slightly from 1.6: the height of a lower third, the line spacing under a timeline's labels and in a list on `Center`, and lighter supporting text in `team-grid` and captions. A `##` that is a slide's title is now as large as a `#`, a title in `Center` is larger, and a Markdown block quote is set on paper like `quote-card`.
- A deck that names a theme needs no `setup.ts` and no `@import` of the kit's stylesheet. The build loads the theme named in `theme.json`, with its fonts, and no other.
- Breaking: a deck with `"extends": "planes"` deletes `@import "@steamfield/decks/kit/styles.css"` from its `styles/index.css`. The build stops and names the line.
- Breaking: `resolveTheme()` with no argument is the classic look again, as it was before 1.6. For Planes, write `{ "extends": "planes" }` in `theme.json`.
- Breaking: `resolveTheme({ extends: "planes" })` throws in a deck whose `theme.json` does not name the theme, because the build has not loaded its styles.
- Breaking: `theme().look` and `data-od-look` on `<html>` are gone.
- A slide's frontmatter takes `composition`, the kind of slide a theme draws it as, for one that is read as the wrong kind.
- `decks new --theme spot` starts a deck in a theme. Without it, a new deck is in Planes.
- `bar-board` no longer cuts off long values.
- `decks inspect` checks four slides at a time. A deck of 85 slides takes about a third as long.
- New `data` tokens for charts: `mark-width`, `mark-cap`, `mark-radius` and `line-weight`.
- `decks inspect` notes text with too little contrast against what is behind it, measured from pictures of the slide. Notes don't change the exit code.
- `decks inspect --built <dir>` inspects a folder `decks build` wrote, without building again. `review_slide` uses it, so a review builds the deck once, and its findings describe the build in its pictures.
- `decks build`, and every command that builds first, names the package or file when a deck imports one it can't find, and the line of a syntax error in any of the deck's scripts. An output path that can't be written is named too. All of these used to be called bugs in Decks.
- The `building-a-deck` skill ends with an audience review, where a fresh agent reads the deck as someone in the room.
- `decks shot --live` takes a picture of a slide with its canvas running and says whether it is `live`, `still` or `blank`. It works on any renderer, because it hides everything but the canvas and looks at what is left.
- `decks film --seconds 5` films a scene for a set time. Plain `film` stops when the slide settles, so it missed a scene that goes on after that.
- `decks stress <deck> <slide>` runs a slide's scene reached by a key press, hidden, on a slow network, on the CPU, without WebGL, with its context lost and at other window sizes, and says where it goes blank. Name a click for one sheet, leave it out for every click of the slide, or pass `--all` for the deck.
- `createLiveCanvas` and `useLiveCanvas`, in `@steamfield/decks/motion`, run a canvas for a scene in any library: one canvas for all the slides that use it, a still while the scene loads or when it can't run, and fewer pixels on a slow machine. They are new and may still change. The guide's section on them is in `docs/guide/motion.md`.
- The `deck-scenes` skill covers a live 3D scene, simulation or shader from the first mock to the last check, with a short Blender script for a path-traced picture to match and a script that times frames.
- `docs/guide/motion.md` lists what a canvas that keeps drawing has to handle.
- `defaultAccent()` in the kit: the hue a component uses when its author names none.
- The open presenter picks up speaker note edits without losing the current click or restarting the timer.
- `decks new` checks for conflicts between aliases and directory names before writing any files.
- Local `Video` files and posters load when a deck is served under a path such as `/talks/spring/`.
- `decks inspect --built` serves the folder at its original base and rejects builds from another deck. Rebuild after moving the source directory or switching checkouts.
- `decks inspect` and `review_slide` name broken images on the visible slide. The review keeps the screenshot. A render error on a neighbouring slide names the file that failed.
- The Planes starter credit is easier to read on the last violet panel.
- The writing reminder points to the prose and fact-checking guides installed with the Decks skills.

### Repo

- The website’s starter command works with Decks 1.6.0. The guide marks the commands that require 1.7.0.
- `examples/agent-experience` is a 15-minute talk set in one WebGL room that stays up from the first slide to the last. Slides are plain MDX: the room measures their laid-out text and lights it, so the words can still be selected, searched and read aloud. Every state has a rendered still for the PDF, the overview, reduced motion and browsers without WebGL2.
- The room in `examples/agent-experience` runs on `createLiveCanvas`, with the same pictures as before.
- In `examples/agent-experience`, words across an opening throw a shadow on the floor, standing letters are plain concrete with no seams or ties, the title is cut through a thinner wall, and a progress bar new to the wall fills as slowly as one that was already there.
- The night drive in `examples/building-for-agents` goes live after it was opened in a hidden window, and shows its still if the graphics context is lost.

## 1.6.0

### Package (`@steamfield/decks`)

- A new default look, `planes`: solid planes that overlap and run off the slide's edges, one large claim per slide, set in Mona Sans. It covers the built-in layouts, plain Markdown slides, story cards and covers, and the motion and data templates. `docs/guide/kit.md` shows what it does with each kind of slide.
- Breaking: a deck that calls `resolveTheme()` with no argument gets the new look on upgrade. To keep the old one, use `resolveTheme({ extends: "classic" })` in `setup.ts`. Do this if the deck has styles or components of its own that were drawn for the old look.
- A deck with a `theme.json` keeps the look it has. Add `"extends": "planes"` to the file to move it to the new one, with its own tokens on top.
- `theme.json` takes `extends`, `"planes"` or `"classic"`, and the file's own tokens go on top. `theme().look` is the look in use, and `installTheme` writes it to `<html>` as `data-od-look`.
- Mona Sans is bundled beside Inter, with its licence. A deck loads only the font its look uses.
- `decks new` writes a `theme.json` in both kinds of deck. The story scaffold's first stage is a small column chart that points at one column.
- `decks inspect --motion` no longer asks for a stagger on Back, where every element has the same 300 ms to return.
- `decks film` and `decks inspect --motion` no longer fail now and then with "ArrowRight reached slide 1 click 1" on a busy machine.
- `stat-burst` no longer clips the edge of its last digit, `quote-card` its final full stop, or `line-trend` its focused line. This applies to both looks.

## 1.5.0

### Package (`@steamfield/decks`)

- A new default slide change, `carry`: the slide's own content moves instead of a picture of it. Headlines leave and arrive word by word, bullets follow, a chart starts drawing while the last lines land, and a `Morph` travels to its new place. Going back retraces it, also halfway. Decks that set no `transition` get this on upgrade; `transition: "fade"` or `motion: "classic"` keeps the fade. While it plays, both slides are live: `isActive` stays true on the slide being left, for about a second, so a component that plays sound or listens for keys while `isActive` should also check `!isLeaving`.
- `defineTransition` registers a slide change of your own, written with gsap, Web Animations or anything else, on the real elements of both slides. `useSlide()` gains `isLeaving`.
- Steps move on spring curves: they pick up from rest and settle, where they used to leave at full speed. Existing decks get this on upgrade; `motion: "classic"` in `deck.config.ts` keeps the 1.4 feel.
- Going back takes at most 0.3 s for steps, `useTimeline` beats, `ChartSteps`, `morphSteps` clicks and every built-in slide change, unless the deck sets `motion: "classic"`. Pressing again mid-move carries on from the visible position at the speed it was moving, in steps, timelines and `carry`. `CountUp` counts back down.
- New motion tokens: `ease.soft`, `ease.land`, `ease.heavy` and `duration.long`, with matching CSS variables, and `spring({ bounce, duration })` for a curve of your own in gsap, CSS and Web Animations.
- `enter` and `exit` accept any name, styled by your CSS.
- `enter="mask"` and `exit="mask"`: a line rises out of a still edge and leaves through the top, with no fade.
- `Camera` stops can name an element, `{ target: ".docklands" }`, instead of coordinates. The camera now pulls back on a long move and pushes in on arrival, over up to 1.2 s. `Camera` and `ShapeMorph` turn round mid-move without a jump.
- `RouteMarker` draws an SVG line click by click with something travelling at its tip.
- The template sources in the package's `docs/` import only public names, so a template copied into a deck, with the files it sits on, runs as it is. The kit exports what they were missing: `buildBeats`, `TEMPLATE_BUILDS`, `HUE_NAMES` and the types `TemplateBuild` and `LinearScale`.
- For custom motion: `useMotionMode()`, `afterTransition()`, `arrivedByBack()`, and `useTimeline` returns a ref to its gsap timeline. `useTimeline` now throws when two beats are separated only by a zero-duration tween.
- `decks film <deck> <slide>` films every step of a slide, and `--all` the whole deck, from one build. `--back` films them in reverse. Before, leaving out the click filmed click 0 only; pass `0` for that.
- `decks inspect --motion` plays every arrival, click and Back and reports steps that do nothing, start late, run long, go back slowly, jump, or put text over text. It waits for web fonts, as `decks film` now does, so a font arriving late is not reported as motion. `--json` prints each moving element's path.
- `decks film` picks its frames where the picture changes most.
- `decks film --video` writes a step as a 60 fps mp4. It needs `ffmpeg` on your PATH.
- `decks film` gives the same timing on every run, including slide changes followed by an entrance, which used to fail as `unverified`.
- `flip` and `cube` turn over the deck's own background instead of flashing white.
- After a `fade` or `blur`, the next slide's entrance starts when the fade ends, 300 ms sooner than before.
- Moving to a slide whose code is still loading keeps the current slide on screen until it is ready, instead of showing an empty one.
- `window.__deck.settled()`, and with it `decks shot`, `export` and `inspect`, waits for the slide's images.
- All 40 motion and data templates are animated again. Type rises through a mask at full colour, cards and bars come from the edge they belong to, pieces overlap, a number and its mark are one value, and each template has a move of its own: `waterfall` starts each step from the level the last one left, `heat-grid` warms outward from its hottest cell, `device-mockup` tips upright and its screen wakes, `venn-overlap` lights where its circles meet. Every beat ends within 1.5 s, and Back within 0.3 s. Click counts and props are unchanged.
- Templates move on `ease.land`, `ease.heavy` and `ease.draw`. A deck that re-created `ease.snap`, `punch`, `leave` or `slam` to change how templates feel re-creates those three instead.
- Charts on `slideChartTheme` print their axis labels in the deck's muted text colour. They were drawn at 12% white, which nobody could read. A deck that sets `chart.axis` in its `theme.json` keeps its own colour.
- In `stat-burst`, the ring around a percentage stops at the value.
- On `line-trend` and `column-growth`, the takeaway pushes the title out, so the two never overlap and a headline is always showing.
- In `metric-grid` the figures take the accent and the tiles lose their coloured top edge. In `timeline-sweep` the line ends at the current date instead of running to the right edge.
- A click during a stage's or template's entrance hurries the rest of it. Before, it jumped to the end.
- In a deck shown in an embed, the caption during a slide change is the new slide's, and a command sent during one reports when it has settled.
- `decks build` takes `og.png` at slide 1's last click, so a title revealed by a click is in it.
- `--help` works on every command. `decks new --help` used to exit 1.

### Agent setup

- `decks new` and the section `decks init` writes to `AGENTS.md` give the command as `npx -p @steamfield/decks decks ...`, which works on a local install. The `AGENTS.md` section also names the commands an agent checks its work with. Run `decks init` again to get it in an existing project.
- The guide's [Working with an agent](docs/guide/agents.md) page has a setup prompt to paste, says which command answers which question, and covers asking for motion written for one slide. The guide's index and the CLI page now say how to run the command and point an agent there.
- The deck-motion skill is rewritten around making motion for one slide: which slides to spend it on, what leads each click, and when to write your own instead of using a template. A new reference, `checking-motion.md`, says how to read `decks inspect --motion` and a film, and how to test a second press and Back.
- The deck-design skill adds the cover test: a recurring object that explains nothing once the headline is covered is decoration.

### Repo

- `examples/how-a-key-press-moves` is a talk with a slide change and every figure written for it on the public imports. `examples/motion-stress` holds the cases that broke during this work, with a browser test over the three that depend on when a key is pressed.

## 1.4.0

### Package (`@steamfield/decks`)

- Data templates: `<DataTemplate template="..." />` from `@steamfield/decks/kit` is one of fourteen finished, animated charts (`line-trend`, `column-growth`, `waterfall`, `stacked-bars`, `data-table`, `slope`, `funnel`, `quadrant`, `scatter`, `gantt`, `heat-grid`, `progress-goal`, `market-size`, `mekko`). Each builds on clicks, ends on the mark the slide is about, takes its look from the theme's new `data` tokens, and is counted by the click counter. See `data-templates.md`.
- Math: set `math: true` in `deck.config.ts` and `$$...$$` renders with KaTeX, inline or as display math. `decks check` lists an expression KaTeX cannot parse with its slide and line.
- Diagrams: a `mermaid` fence draws a Mermaid diagram in the deck's colours, and `%% step` lines reveal a flowchart or sequence diagram one click at a time. Mermaid loads only on slides with a diagram.
- `<Video>` plays a clip from `public/` or a URL on the audience screen, with `start`, `end`, `at`, `loop`, `muted` and `poster`. Other views show the frame at `start`. `decks check`, `dev` and `build` fail a literal `src` with no file under `public/`.
- The presenter window counts down from a talk length (`duration` in `deck.config.ts`, or "Set talk length") and shows your pace per slide; a slide's `time:` sets its share. The timer and pace survive a reload of the presenter window, and the remote counts down too.
- `b` or `.` blanks the audience screen to black, `w` or `,` to white, from the play view, the presenter window or the remote, while navigation keeps working.
- `l` turns on a laser pointer that shows in every window of the talk; `k` plays or pauses the slide's video, and the presenter window shows its progress.
- `decks export --html` writes the deck as one self-contained HTML file, with scripts, styles, fonts and the `public/` files it references inlined.
- `decks mcp` serves the Decks tools (create, edit, check, preview, screenshot, export) over MCP, and `decks.mcpb`, attached to each GitHub release, installs them in Claude Desktop. See `claude-desktop.md`, which also covers Cowork, ChatGPT and Codex.
- `decks check` says why a slide file name fails.
- Motion templates lose their accent left borders.
- `line-trend`, `column-growth` and `bar-board` take `build`: `"steps"` (the default, unchanged), `"focus"` (all the evidence on the first beat, the emphasis on the next click) or `"together"` (both on the first beat). The click counter follows it, and a `"focus"` or `"together"` build is counted even when the data is imported. Existing decks keep their click counts.
- `line-trend` takes `compare`: two observations by series and x label, either one series at two x labels (a signed change on the segment between them) or two series at one x label (a gap with a bracket). Both points get value labels; ties print `No change` or `Tied`; a small gap gets a callout instead of a bracket; a nonzero difference never prints as zero; point labels name x labels the axis skips. `compare` replaces `focus`.
- `column-growth` takes `compare`: the two columns to compare by label and a `change` of `"relative"`, `"absolute"` or `"points"`. A zero first column is allowed when the change is defined from it. A change of exactly zero now prints `No change` (it printed `0%`).
- `line-trend` and `column-growth` take `takeaway`, the heading the emphasis click swaps in for `title` in reserved space, so the plot does not move.
- `bar-board` takes `highlight`, one row by label to accent in place of the leader rule, keeping order, ties and the zero baseline.
- Every name-valued prop resolves by exact label. An absent name lists the valid labels; a label two entries share asks you to rename one.
- A slide holding a standalone motion template gets the kit's slide frame, so a template in a fresh `decks new` deck looks as it does in the guide. `lower-third` overlays its slide, `photo-reveal` fills it, and an author's layout (`Center`, `TwoCol`, `od-slide`) keeps its own padding and flow, while a template inside it still gets display type.
- `bar-board` quiets the other bars to `step-back` while their names and values stay readable; `donut-build` has a larger ring, a value column, and a label on the ring and a marked legend row for the newest segment; `process-flow` moves the emphasis to the newest step, easing the previous one back as the new box arrives; `stat-burst` takes `prefix`, shows its label while it counts, and holds its units and width still.
- A chart panel fades and rises into place instead of wiping after the slide transition, and a line's name arrives as its tip lands.
- `decks check` fails a slide whose frontmatter `clicks:` stops before its template's last beat (`clicks: <file>:<line> declares clicks: 1, but its line-trend shows its last beat on click 2. ...`) and prints a `note:` that does not fail for a template whose list it cannot count.
- `decks film` writes `<out stem>-before.png` and `<out stem>-after.png`, prints `unverified: ...` and exits 1 when its two passes measure different durations; before, it failed with no stills.
- `decks inspect --every-click` checks each slide at arrival and every click; its lines read `slide N click C (file)`. `--slide N` inspects one slide.
- The Claude Desktop extension gains `review_slide`: one image per click of a slide, from arrival, and that slide's `decks check` and `inspect --every-click` findings, naming any click it could not capture. All its images come from one build of the deck.
- `decks dev` picks up every save of `deck.config.ts`; a second save within a moment of the first could be missed, leaving an error on screen after the fix. A save that lands while the last one is loading restarts the server once, not twice.
- `decks dev` keeps a separate dependency cache for `--remote` and the live terminal, so starting one beside a plain `decks dev` of the same deck no longer breaks pages loading from the other.
- `decks inspect` waits for the slide to render each click before measuring it. Each slide's root element carries the click it shows as `data-deck-click`.
- `decks check` and `decks lint` run each `deck.config.ts` once instead of twice.
- The data-templates guide has a lookup by intent across data and motion templates ("Find a template by intent"), and a section on `build`, `compare` and `takeaway`.

### Agent setup

- The visualization skill covers choosing and reviewing data templates.
- The visualization, deck-motion, building-a-deck and working-with-decks skills teach changing a chart's comparison through `compare`, `build`, `takeaway` and `highlight`, verifying every click with `decks check`, `inspect --every-click` and `review_slide`, and reporting a revision by what each click shows.
- The Decks plugin installs in Codex: `codex plugin marketplace add steamfield/decks`, then `codex plugin add decks@steamfield`. It carries the seven skills; the agent and hooks stay Claude Code's. `decks init` still copies the skills to `.agents/skills/`, so a project that ran it needs no plugin. `bun run release` bumps the new manifest, `plugins/decks/plugin.json`, and the release workflow checks it.

## 1.3.1

### Package (`@steamfield/decks`)

- A deck opened inside another page (`?embedded` or `?decks-bridge`) writes every move with `replaceState`. Before, each slide change pushed an entry into the host tab's history, so Back stepped the embedded deck instead of leaving the page.

## 1.3.0

### Package (`@steamfield/decks`)

- The embed protocol gains `show {slide, beat}`, which moves to a step with no animation, and an optional `direction` on `go` (`"forward"` or `"backward"`) that sets the transition direction for a non-adjacent move. Both are documented under "Embed protocol" in `docs/architecture.md`.
- A guide page on working with an agent, `docs/guide/agents.md`: setup, the loop, how to prompt for a first draft, a reel, a refined animation and a self-check, and the checks that keep the result honest.
- The motion templates move to the style of the landing page's motion reel: headlines rise through masks with a lean, accents overshoot once and settle, beats overlap. Their looks change; their props and clicks do not. A deck that wants the previous feel re-creates the role curves in its `setup.ts` (see "Motion tokens" in `docs/guide/motion.md`). `title-reveal` draws its accent rule only under a subtitle.
- Role curves in the motion tokens: `ease.snap`, `ease.punch`, `ease.leave`, `ease.slam`, and the `rise` constants for masked type. `ScrambleTextPlugin` is registered and exported.
- Five new motion templates: `word-swap`, `bar-board`, `command-line`, `scramble-text` and `donut-build`.

### Repo

- RFC 0011 (an agent session as the landing hero). The `agent-hero` example deck, and a landing hero that plays a scripted agent session beside that deck, with every transcript line checked against the repository.
- RFC 0010 (the motion-reel style as the kit's motion vocabulary). The motion-reel deck uses the kit's templates in place of four of its own components.

## 1.2.0

### Package (`@steamfield/decks`)

- A remote presenter: `decks dev <deck> --remote` serves a token-protected page on the local network with the notes, the current and next slide, a timer and Previous/Next/go-to, for an iPad, phone or second laptop when the laptop's screen is mirrored. The dev server itself stays on loopback. See `docs/guide/presenting.md`.
- `decks film <deck> <slide> [click]` writes a contact sheet of one step's motion on virtual time, so an agent can check a transition or animation without watching it. `decks inspect <deck>` reports content that leaves the canvas or clips its own text; `overflow: clip` marks a deliberate crop.
- Twenty-one fill-in motion graphics: `MotionTemplate` from the kit (titles, lower thirds, stats, comparisons, lists, quotes, section breaks, agendas, timelines, processes, myth and fact, spotlights, device mockups, photo and logo reveals, icon arrays, team grids, Venn overlaps, end cards). Each takes its look from the theme and ships its source in `docs/motion-templates/` as a reference. See `docs/guide/motion-templates.md`.
- Motion graphics in code: `useTimeline` builds may return a cleanup, gsap's SplitText, MorphSVG, MotionPath, DrawSVG and CustomEase are registered and exported, `Camera` tours a picture per click, `ShapeMorph` morphs an SVG path, and the kit's `Scene3D` runs a three.js scene on the click timeline. `useTemplateMotion` and `TemplateProps` are public for writing your own templates.
- `ChartSteps` changes an OpenChart's data per click through its update animation.
- Eight more slide transitions: `rise`, `cover`, `reveal`, `wipe`, `iris`, `blur`, `flip`, `cube`.
- `window.__deck.busy()` and `window.__deck.preload(slide)` are public reads for capture tools; `registerSettleProbe` takes an optional label.
- Fixes: a deck component that re-exports `ChartSteps` or `MotionTemplate` from the kit gets its clicks counted; two fast presses on a `morphSteps` slide run both live-terminal commands; capture (`film`, `shot`, `export`, `inspect`) runs animations on the main thread, so a frame never shows progress the page did not have.

### Repo

- A slide-recipes fixture deck and its reference in the building-a-deck skill; the deck-motion skill, the routing skill and the deck-author agent teach where motion graphics fit in a talk.
- RFC 0009 (remote presenter) is done.

## 1.1.0

- `decks check` reports a visible slide whose `[click]` note markers cover a different number of clicks than the slide has.
- Presenter view pins the current click's notes to the top of the notes panel on every step, scrolling smoothly unless reduced motion is set, so the speaker never scrolls them.
- The control tray draws on its own dark, translucent panel, so it stays readable on slides whose text colour matches the background.

## 1.0.0

The first stable release.

### Package (`@steamfield/decks`)

- A control tray in the play view, hidden until the pointer reaches the bottom-left corner or a tray button has focus: previous, next, a slide counter, overview, presenter, fullscreen and text size. Embedded decks and the site's deck player have none.
- `g` opens a go-to dialog in the play and presenter views (not when embedded or in the site's deck player): type a number or part of a title, then Enter. The tray's counter opens it too. `<Toc />` lists every slide as a link, and `<Link to={n}>` goes to a slide.
- `<Mark kind="underline|circle|box|strike|cross|bracket" at={n}>` draws a hand-drawn mark (roughjs) around text on a click, and un-draws it going back.
- Code morphing: a four-backtick `md magic-move` fence holding several code fences morphs from one to the next on clicks, with each step's own line highlights (Shiki Magic Move).
- A live terminal: the kit's `LiveTerm` runs a real shell on a slide under `decks dev --live-term`, one command per click, shared by every window, with a deck-supplied fallback everywhere else. `deck.config.ts` gains `term: { dirs }`. macOS and Linux only. See `docs/guide/terminal.md`.

### Repo

- The `building-for-agents` deck runs its terminals on the framework's `LiveTerm`; its own `term/` server is gone, and `DECKS_LIVE_TERM=1` is now `--live-term`.
- CI installs `zsh` so the live-shell browser tests run on Linux.

## 1.0.0-rc.1

No changes to the package's code. This release is published by the release workflow through npm trusted publishing, so it is the first version with provenance; `1.0.0-rc.0` was published by hand to create the package.

### Repo

- The release workflow gates a `v*` tag on CI having passed for that commit, builds and packs once, and publishes the built tarball. CI runs in parallel shards.
- Browser capture tests compare against a screenshot from the same Chromium instead of stored images, and the Playwright suite has Linux baselines, so the gate passes on GitHub's runners.

## 1.0.0-rc.0

Decks is now its own React framework, published as `@steamfield/decks`. It replaces `slidev-addon-decks`, the Slidev addon this repo built before (never published to npm); the last Slidev version is the git tag `slidev-final`, and `docs/guide/migrating-from-slidev.md` maps a Slidev deck onto Decks.

### Package (`@steamfield/decks`)

- One package with subpath exports: `@steamfield/decks` (runtime hooks, layouts, views, types), `/motion`, `/kit`, `/kit/styles.css` and `/node`, built to ESM with type declarations, and a `decks` bin that runs under Node 22.12+. React 19 is a peer dependency.
- Decks are MDX slides (`slides/NN-slug.mdx`) with React components, `deck.config.ts`, optional `setup.ts`, `layers/` and `styles/`. A 1920x1080 canvas scales to the window; clicks step through `Step`, `Steps`, `Stagger`, `TextReveal`, `Highlight`, `CountUp`, `Draw` and `Morph`; slide transitions, code blocks with stepped highlights, a presenter window and overview, two-window sync, text sizing, and error reporting in dev.
- The kit: theme (`theme.json`, `installTheme`), story stages (`StoryStage`, `StoryCard`, `useStage`), the Ink marks (`InkLine`, `InkBars`, `InkTimeline`, `InkRule`, `InkNumber`, `InkChip`, `InkCardRect`, `InkPing`, `UnitGrid`, `Underline`, `CodeInk`), `OpenChart` with slide chart themes, and `Graph3D` (live WebGL on the slide, an SVG still elsewhere).
- CLI: `dev`, `build`, `new` (conventional and story templates), `check`, `lint` (AI-rhetoric patterns in MDX, JSX and story copy), `hook` (Claude Code and Codex write hooks), `export` (PDF through the print view, every click step or `--final`), `shot`, and `init`. `build` writes an `og.png` share image from slide 1 when a deck has none.
- Embed protocol: a built deck in a same-origin iframe with `?decks-bridge` takes `decks:cmd` commands and reports ready, meta and settled state, for the site's deck player.
- The user guide ships in the package under `docs/`.

### Agent setup

- A Claude Code plugin, `decks@steamfield` (marketplace at `.claude-plugin/marketplace.json`): seven skills (`working-with-decks`, `building-a-deck`, `writing-slides`, `deck-design`, `deck-motion`, `visualization`, `deck-data`), a `deck-author` agent, and hooks that deny error-level AI-rhetoric patterns in deck prose as it is written.
- `decks init` enables the plugin in a project's `.claude/settings.json`, pinned to the installed version, copies the skills to `.agents/skills/` for Codex, and adds a Decks section to `AGENTS.md`, never overwriting files the user edited. Each collaborator runs `claude plugin install decks@steamfield --scope project` once.

### Repo

- The four example decks (`building-for-agents`, `opendata-pitch`, `aisd-showcase`, `texas-2026`) were ported from Slidev and match their Slidev captures frame for frame. The other seven Slidev example decks were not ported and remain in `slidev-final`.
- `bun run test:tarball` packs the package, installs it outside the repo with bun and npm, and builds and serves a deck in Chromium.

## slidev-addon-decks, unreleased (superseded by 1.0.0-rc.0)

### Package (`slidev-addon-decks`)

- `decks init [--force]` installs the Claude Code setup into a project: the `deck-author` agent, the `building-a-deck` and `fact-checking-a-deck` skills, six rules, two hooks in `.claude/settings.json`, and a marked `decks:start` block in `AGENTS.md` (or `CLAUDE.md`). Files are rendered with the project's `decksDir`, the CLI command and the installed package path. `.claude/decks.json` records what `init` wrote with a content hash: a re-run updates unedited files, skips edited ones, leaves colliding files alone, and `--force` overwrites only edited files `init` wrote. A file an earlier version wrote and this one no longer ships is removed when unedited, kept and reported when edited; hashes are taken over LF text, so a CRLF checkout isn't an edit. Without the package installed, `init` skips the hooks and exits 1 with the install command. An unparseable `decks.json`, `.claude/decks.json` or `.claude/settings.json`, or a settings file of the wrong shape, is left untouched and `init` exits 1.
- New `decks` subcommands: `lint` (AI-rhetoric scan of pages, `slides.md`, components and story-stage `COPY` arrays; `--strict`, `--errors-only`, `--stdin`), `shot`, `snap` and `snap diff`, `fact-extract`, and `hook lint` and `hook prompt`. `check` now also fails on error-level lint hits.
- The Claude Code hooks are Node (`decks hook lint`, `decks hook prompt`) behind a POSIX `sh` wrapper `init` writes to `.claude/hooks/decks.sh`, so they need no `jq` or bash. The write hook refuses the write when the scanner can't run. Without the package installed, the wrapper refuses only writes to deck prose under `decksDir` and lets every other write through.
- The pattern list ships in the package as `lint/ai-rhetoric-patterns.tsv`.
- `playwright-chromium`, `pngjs` and `pixelmatch` are optional peer dependencies for `shot`, `snap` and `snap diff`.
- Two exemplar decks ship under `agent/exemplars/` for the skills to read: `tides` (story) and `agent-experience` (conventional, with neutral branding).
- Docs: every documented command uses `bunx -p slidev-addon-decks decks ...` or `npx -p slidev-addon-decks decks ...`, because the bare `decks` name on npm is an unrelated package.

### Repo

- `.claude/` stays the source of the agent setup. `bun run render:agent` renders it into `packages/decks/agent/`, and the drift test in `bun run test` fails when the two disagree. `bun run test:tarball` packs the package and runs `init`, `lint`, `check` and the hooks in scratch projects.
- `tools/ai-rhetoric-patterns.tsv` moved to `packages/decks/lint/` (no symlink, so Windows clones work), and `tools/content-lint.sh` and `tools/content-fact-extract.mjs` are wrappers around `decks lint` and `decks fact-extract`.
- `.claude/hooks/*.sh` are thin wrappers around `decks hook`, and the hook tests run as Node (`bun run test:hooks`).

## 0.1.0 (unreleased)

First version, extracted from a private presentation repo into a standalone package and repo.

### Package (`slidev-addon-decks`)

- Story engine (`slidev-addon-decks/story`): `useStage`, beat timelines driven by Slidev clicks, story cards, and visuals that carry over between slides.
- Ink mark components, slide chrome (`OdCoverHead`, `OdFooter`, `OdLogo`, `OdByline`, `OdQrCard`) and layout CSS.
- `OpenChart` wrapper and `Graph3D` for OpenChart 9.0.0-rc.2, with a shared slide chart theme (`slidev-addon-decks/chart-theme`).
- Audience-view viewer: text resizing on `Cmd/Ctrl +/-`, trackpad pinch zoom, reset on `Cmd/Ctrl 0`.
- Single theme source: `theme/default.json`, with a per-deck `theme.json` override merged at build time and exposed as `--od-*` CSS variables and as `slidev-addon-decks/theme` in JS. The default brand is neutral ("Decks", no URL, no logo).
- `decks` CLI: `new` (conventional or `--story`, with `--author`, `--brand`, `--url`), `dev` (extra flags such as `--port` go to Slidev), `build`, `build --all`, `export`, `list`, `check`. It reads a `decks.json` registry from the current directory; `new` creates one if missing, and its directory argument defaults to the alias.
- Embed control: inside a same-origin iframe, a built deck takes `decks:cmd` messages (`next`, `prev`, `nextSlide`, `prevSlide`, `go`) and posts `decks:ready`, `decks:meta` and `decks:state` (slide, beat, card lead and body, `settled`, direction). Inert anywhere else. `StoryCard` carries its copy as `data-lead`/`data-body`.
- Inter is self-hosted from `@fontsource-variable/inter`; the templates set `fonts.provider: none`, so decks make no Google Fonts request.
- The `decks` bin runs on Node (`#!/usr/bin/env node`), so `npx decks` works without Bun.

### Repo

- Example decks: `opendata-pitch` (story), `agent-experience` (conventional), and the two template galleries `od-templates` (with an alternate warm `theme.json`) and `od-story-templates`.
- `tides` example deck: drafted by Claude Code in one headless run, committed as raw output, then fact-checked against its NOAA, USNO and NASA sources (four copy fixes) and given an honest byline.
- Every example deck uses `routerMode: hash`, so its static build works under any path; `shot` and `snap` follow hash URLs.
- Agent configuration for Claude Code: the `deck-author` agent, the `building-a-deck` and `fact-checking-a-deck` skills, path-scoped rules, and two hooks (an AI-rhetoric write lint and a deck-writing prompt reminder). Generated copies for Antigravity and Codex.
- Tools: `bun run lint` (AI-rhetoric prose lint), `bun run fact-extract <alias>`, `bun run test:hooks`, `bun run test:embed` (embed contract against built decks), and the `shot` and `snap` screenshot scripts with a pixel diff between two `snap` walks (repo scripts needing Playwright, not package bins).
