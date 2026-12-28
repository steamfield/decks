# decks-site

Instructions for coding agents working in this directory. Keep this file under about 200 lines: it is loaded at the start of every session. Put detail that matters only for one area in a doc and link it from Deeper context.

## Overview

The landing page, docs and blog for Decks (`@steamfield/decks`), a React slide framework for animated data storytelling, at decks.steamfield.io. The hero is a large headline and lede beside a scripted agent session: a chat app window (the prompt types into a composer and lands as a bubble, tool calls run as quiet one-line rows, the agent's reply streams in a word at a time) next to a script-driven deck stage that holds a slide while the agent works, plays the result as the reply streams, and holds the next prompt until the deck has settled, with the install block under it (RFC 0011, `docs/rfcs/0011-agent-session-hero.md`). The gallery player in `#examples` is the presenter-style `DeckPlayer`: a sticky title bar (examples, position, transport), the slide, a rail of slides with step progress, and a readable caption. The header, hero, gallery player and sections share one 1360px column. The landing page takes its palette from the product theme (`packages/kit/src/theme/theme-classic.json`), so the page canvas is the slide canvas and every other surface is that zinc tinted toward the theme's blue-violet. Astro (static), React islands, Tailwind 4, Bun. It lives in `site/` inside the decks repository, outside the bun workspace, and is scaffolded from the stacks `astro-product-site` stack.

## Commands

Run these from `site/`. They are the only supported way to build, test, and run the project; if a command here is wrong, fix it here in the same change.

| Command | What it does |
| --- | --- |
| `make install` | Install dependencies (frozen lockfile in CI) and, outside CI, Playwright's Chromium |
| `make dev` | Dev server on `PORT_WEB` (4321) |
| `make lint` | Biome (TS, JS, CSS, JSON) and Prettier (`.astro`) |
| `make format` | Apply Biome and Prettier fixes |
| `make check` | `astro check` type-check |
| `make test` | Unit, component and content-drift tests (vitest) |
| `bunx vitest run src/lib/player/format.test.ts` | One test file |
| `make build` | Static build into `dist/`, then `tests/build.test.ts` over it |
| `make e2e` | Playwright and axe against the production build, on a free port (or `PORT_E2E`) |
| `make demo` | Lint and check the decks, build every example in `src/data/examples.json` into `public/d/`, record them into `fixtures/examples/`, shoot each poster at its start step, film the hero loop into `public/loops/` (needs ffmpeg), and take the normal and light stills with the repo's `shot` (about 6 minutes) |
| `node scripts/demo.mjs --no-shots` | Builds and recordings only, keeping posters, loops and stills |
| `node scripts/demo.mjs --loops` | Builds, recordings and loops only |
| `node scripts/demo.mjs --only aisd-showcase,texas-2026` | Regenerate only those two examples and their media |
| `node scripts/edits.mjs` | Write each agent example's edit fixture from git |
| `node scripts/excerpt-run.mjs smoke-1 <log.jsonl>` | Write a run's figures and excerpt fixture from its stream-json log (the logs stay outside the repo) |
| `make demo-build` | Deck builds only, into `public/d/` (what a deploy needs) |
| `make ci-fresh` | The committed HEAD built in a fresh clone with `WORKERS_CI=1`, as Workers Builds does; run it before pushing main |
| `make deploy-check` | Serve `dist/` through `wrangler dev`; checks headers, canonical URLs, 404 |
| `stacks verify` | The definition of done (install through serve) |

Agents run the tests through rr, from anywhere in the repo: `rr site-test [path]` and `rr site-e2e [spec]`, with paths in `site/` (root `AGENTS.md`, Commands). The repo's hook refuses `make test`, `make e2e` and the runners directly; `RR_LOCAL=1` in front runs one here.

Each target also has a `bun run <target>` alias in `package.json`. `make demo` needs the parent repo's dependencies (`bun install` at the repo root) and Playwright's Chromium (`make install`). The site pins the same Playwright version as the repo root, so both share one Chromium revision; a site install on a different version would delete the root's browser, which `src/lib/playwright-version.test.ts` prevents. `make demo-build` needs no browser.

## Architecture map

| Path | Owns |
| --- | --- |
| `../docs/guide/*.md` | Package guide, loaded directly by the docs collection; no second site copy |
| `src/content/blog/`, `src/content/schema.ts` | MDX posts with validated metadata and docs references |
| `src/lib/blog.ts`, `src/layouts/BlogLayout.astro`, `src/pages/blog/` | Blog URLs, reading time, structured data, reading layout and routes |
| `src/components/blog/` | DeckDemo (paused live player), Figure (product media), ThemeCompare (also used on the landing) |
| `src/config.ts` | All landing copy, install commands, requirements, notes for the file tree, the install workflow, footer, `site.islands` |
| `src/pages/index.astro` | The landing page: section order and which island goes where |
| `src/data/examples.json` | The example registry: gallery order (the first is the gallery player's opening deck; `agent-hero` is the landing hero's deck and is `listed: false`), start step, provenance, featured labels, excerpt attribution, run fixtures, edit commits and preview scripts |
| `src/data/examples.ts` | Build-time example loader: recordings, posters, loops, run figures and edits from generated files |
| `src/data/fixtures.ts`, `src/data/project.ts` | The recorded run loader; the file tree from a real `decks init` run |
| `src/components/landing/AgentSession.tsx`, `DeckStage.tsx`, `src/lib/stage/controller.ts`, `src/data/agent-session.ts` | The hero island and its parts: the session (transcript, controls, turn strip, phone and no-JS views), the 16:9 stage that plays the deck in an inert iframe, the framework-free controller whose commands resolve on the deck's settled report, and the script (prompts, calls, lead lines, what the stage holds and plays per turn) |
| `src/data/guide-transcripts.ts`, `src/lib/transcript-fence.ts` | A guide fence with `transcript="<deck>/<turn>"` renders as the landing's chat, static (the prompt in a bubble, one line per call with the hero's tool labels from `toolLabels` in `agent-session.ts`, output, the reply with its lead word; a lone `✓` output is dropped). Fence format: `> prompt`, `Name args` per call, output indented two spaces, last line the lead plus text. `guide-transcripts.test.ts` fails when an `agent-hero` fence stops matching its turn in `agent-session.ts` |
| `src/components/landing/DeckPlayer.tsx` | The gallery island in `#examples` (also the blog and guide demos' player): title bar (example switcher, position, transport), poster/interactive frame, slide rail, captions, acknowledged navigation, playback and gallery picks |
| `src/components/landing/MotionShowcase.tsx`, `MotionSource.astro` | The motion section: its own player and build-time Shiki source panels, synchronized to the settled slide; which deck it plays and its copy live in `site.motionShowcase` in `src/config.ts` |
| `src/data/guide-demos.ts`, `src/data/demo-examples.ts`, `src/lib/markdown.ts`, `src/scripts/deck-demos.ts` | Live demos in the package guide, parsed once by `parseDemo` into a `DemoRef` union (`kind: "range"` or `"reel"`), which `demoPlayer` turns into the matching `DemoPlayer`. A `demo="guide-demos/<slide>"` fence (a range) names a slide range of a deck registered in `examples.json` with `listed: false` (`examples/guide-demos`) and renders its poster above its code; `make demo` shoots each range's poster into `public/posters/demos/<deck>/`. An empty fence `demo="<deck>"` is a reel: any registered deck, listed or not, plays whole in the presenter-style player, paused at its gallery start step with its gallery poster and no code under it (`docs/guide/kit.md` plays `building-for-agents`). The figure carries `data-deck-demo="range"` or `"reel"`; the Markdown plugin renders it and the script mounts the player. `src/content-drift.test.ts` fails when a range's slides stop containing its fence's code |
| `src/lib/demo-figure.ts`, `src/lib/demo-lines.ts`, `src/scripts/demo-options.ts` | The demo figure's HTML. Adjacent range fences with one `option="<legend>: <label>"` legend become one figure (`data-deck-demo="choice"`): radios, one player, each option's code. A group needs two or more options from one deck; prop variants live in `examples/guide-options` (`listed: false`). `lines="\|1-3\|4-6"` marks the lines each recorded step runs, one entry per step. A malformed attribute fails the build |
| `src/lib/demo-markers.ts`, `src/scripts/docs-tools.ts`, `src/components/docs/` | `<!-- demo: name -->` in a guide page draws a block: `template-gallery` (static posters), and the tools `theme-switch`, `canvas-fit` and `motion-curve`, which server-render a still and are mounted near the viewport. `guide.ts` drops markers from the Markdown export |
| `src/components/landing/ThemeSwitch.tsx`, `src/data/theme-switch.ts` | The switch in `#themes`: `examples/theme-sample` built once per theme (the `theme` entries in `examples.json`, built by `demo.mjs` from a copy whose `theme.json` names the theme), one `DeckStage` each, kept on the same step. A theme added to the package needs an entry there; `theme-switch.test.ts` says so |
| `src/data/motion-showcase.ts` | Reads the featured deck's slide MDX, local component credits and line counts, and the kit template count at build time |
| `src/components/landing/sections.tsx` | Static sections (requirements, file tree, comparison, gallery, no-JS deck text) |
| `src/components/CopyBlock.astro`, `InstallTabs.tsx` | Multi-line copy blocks and the install tabs |
| `src/lib/player/` | `protocol.ts` (embed contract), `format.ts` (captions, counter), `example.ts` (types, `stateAt`, `markAt`, `draftLine`) |
| `src/lib/brand.ts`, `src/components/Logo.astro` | The Decks mark (two slides, cyan over violet, from the theme's ramps) and everything built from it at build time: the header mark, `favicon.svg`/`.ico`, `apple-touch-icon.png`, `icon-<size>.png` and `site.webmanifest` (endpoints in `src/pages/`), and the mark on the social card |
| `src/lib/stars.ts` | The GitHub star count at build time, once per repo (`GITHUB_TOKEN` when set). `BaseLayout` renders `GitHubStarButton` from `@steamfield/ui` (compact in both headers, split in the footer) and `enhanceStarButtons` refreshes the count in the browser on idle, so every page makes one request to api.github.com for the public star count (the visitor's IP reaches GitHub; the shared privacy page covers it). The e2e specs import `test` from `e2e/fixtures/test.ts`, which answers that request with a stub, so runs never meet GitHub's rate limit (a 403 is a console error) |
| `src/lib/tokens.ts` | Landing tokens derived from the product theme: the canvas/band/raised surface ladder and the cyan action color; `ruleCss` also writes the brand rule's stops and the inline-code pill's colors for docs and blog pages |
| `@steamfield/ui` | Shared library: scroll reveals, the TOC highlight, copy buttons, the install tabs and the docs Markdown plugins; `src/styles/sf-theme.css` maps the site's tokens onto its `--sf-*` variables and imports the library stylesheets the site uses |
| `src/styles/global.css`, `src/styles/landing.css` | Docs and blog tokens (light and dark) and the landing layout: the one 1360px column, alternating section bands, the player and its uniformly scaled mobile canvas |
| `fixtures/` | `smoke-1.json`, `examples/<name>.json`, `.loop.json`, `.edits.json`: all generated by scripts, never typed |
| `scripts/demo.mjs`, `edits.mjs`, `excerpt-run.mjs`, `scratch-project.mjs` | Generators for the above |
| `demo/light-theme.json` | The light still's theme override |
| `public/posters/`, `public/stills/`, `public/loops/` | Generated images and video (committed); `public/d/` holds deck builds (gitignored) |
| `src/content-drift.test.ts`, `src/lib/content-commands.test.ts` | Figures, edits, deck recordings and current commands checked against the repository |
| `e2e/fixtures/stub-deck.html` | A stand-in deck that speaks the embed contract, routed in for browser tests |

The site reads its parent repository at build time (`../packages/`, `../docs/guide/`, `../plugins/decks/`, `../examples/`), so it builds only inside the decks repo.

## Agent harness

Claude Code reads `CLAUDE.md`, which imports this file. Hooks in `.claude/` block destructive commands and secret-shaped writes, lint each written file and format changed files on stop (`.claude/README.md`). Rules in `.claude/rules/site/`: `docs.md` describes docs conventions; the collection now reads `../docs/guide/*.md`, `ui.md` covers the components, styles and pages.

## Conventions

- Copy is literal: say what the product does. Section headings are claims ending in a period, built from fixture figures where they cite one (reference sections such as Requirements and limits keep a topic label); Blog H2s may be phrased as the questions people search; landing and docs headings keep the claim rule. No slogans, no "not X but Y", no em dashes. The landing unit is a "step"; "beat" is defined in the docs. `make build` runs the package's prose lint over the landing text (R6); mark a quoted bad example with `data-lint-skip`.
- Every number on the page comes from a generated fixture or the repository, and `src/content-drift.test.ts` checks it. Never type a figure, a transcript line or a slide title by hand: re-run the generator. The one typed transcript is the hero's script, `src/data/agent-session.ts`: `agent-session.test.ts` checks its claims against the repository and `guide-transcripts.test.ts` keeps the guide's copies equal to it. Every landing image comes from `public/posters/`, `stills/`, `loops/` or `og/` (R3, build test), and each example says how it was made.
- Current landing commands install `@steamfield/decks react react-dom`, then use `bunx -p @steamfield/decks decks …`, `npx -p @steamfield/decks decks …` or `pnpm exec decks …`. The installed package supplies the local bin; the unrelated `decks` package on npm must never be installed. Agent setup is `decks init` plus `claude plugin install decks@steamfield --scope project`. Historical blog posts carry a migration note and keep their original examples.
- The landing page is dark only. The canvas is the slide's #09090b; bands, panels, controls and hairlines are the theme's zinc tinted toward its blue-violet (`mix()` in `src/lib/tokens.ts`). Cyan is the one action color. The theme's other hues carry meaning only: provenance (agent cyan, talk amber, template violet, hand emerald), run output (emerald passes). Sections alternate canvas and band (`Section tone`), each band edged by hairlines, and a panel sits one step above its section. Depth comes from that ladder and borders; the open examples menu is the one shadow. The Decks mark (header, icons, social card) is the logo and sits outside these limits. Decorative marks are limited to the multi-hue rule (a flat 2px bar on the top edge of the players, the hero's session window and the docs-home cards, `.brand-top` in `src/styles/global.css`, its ends trimmed by the card's rounded corners, and above the closing call to action), the faint dot grid behind the hero and the session window's dots; no other textures, glows or gradients, and no extra display faces: Inter and JetBrains Mono only. `src/styles/tokens.test.ts` checks contrast, the tint and that the bands stay distinguishable.
- The header, hero text and showcase share one column: 1360px wide with 32px gutters, or 16px below 768px, so the page has a single left edge. Never cap the showcase's width by viewport height. Preserve the full 16:9 composition by uniformly scaling the slide on mobile; captions and controls remain readable page text. Fullscreen fits the complete slide with letterboxing.
- The gallery player's selected live deck loads when it hydrates in view. A sharp poster remains until the interactive deck is ready; no recorded video loads. Automatic live playback runs only when motion is allowed, visible and onscreen, and manual interaction pauses it. Reduced motion still loads the live deck without automatic playback. The shell and poster stay at or under 367 KB (`e2e/budget.spec.ts`: reduced motion at 390 and 1440px, and motion allowed with the hero session hydrated); live deck assets are measured separately. Recorded-video size and frame-rate targets are no longer release gates.
- Islands: `AgentSession` (`client:media="(prefers-reduced-motion: no-preference)"`) is the landing hero; reduced motion and no-JS get its static transcript and finished poster. `DeckPlayer` (`client:visible`) sits in `#examples` on the landing and plays in blog posts with `DeckDemo`; `ThemeSwitch` (`client:visible`) and `InstallTabs` (`client:idle`) on the landing. Docs and the blog index ship no islands, with one exception: a guide fence with `demo="<deck>/<slide>"` (or `<first>..<last>`) renders the slide's poster above its code, and `demo="<deck>"` (a reel) a whole deck's poster with no code; `src/scripts/deck-demos.ts` mounts a `DeckPlayer` over the poster once it scrolls into view (a range autoplays, a reel waits for Play), at most three live at a time, and a stage in the viewport may replace one that sits only inside the 600px lead. `src/scripts/docs-tools.ts` mounts the guide's marker tools the same way. Each server-renders a useful state: posters, deck text and links without JavaScript.
- The embed contract's deck side is in the framework. `beats` is the last beat index, so a slide has `beats + 1` steps.

## Guardrails

- Destructive commands, credential-shaped writes and real `.env` writes are guarded by native hooks. A block means ask the user; never rephrase a command or use another tool to bypass it.
- Store credentials in environment variables. Write variable names and placeholders in `.env.example`.
- Treat lint diagnostics as work to resolve. Run the project check command before finishing.
- Keep site-only changes inside `site/`. A request covering demo content or embedded interaction can also require changes to `examples/` and the framework; read the root rules for those changes.

## Testing

- `make test`: protocol, formatting, example types, file tree, sections and player component tests (Testing Library, happy-dom; the iframe's window is a stand-in), token contrast, docs rules, and the content-drift test, which recomputes the edits fixture from git.
- `make build`: acceptance tests over `dist/` (docs pages, links, islands, landing content, R3 image sources, R6 prose lint, a probe page built in a temp parent that links the repo back in). Links need `public/d/`: run `make demo-build` once in a fresh checkout.
- `make e2e`: axe on `/` (dark under either system theme) and on a docs page in light and dark, the hero session against the real `agent-hero` deck (`agent-session.spec.ts`, `deck-stage.spec.ts`, `hero-layout.spec.ts`), the gallery player in `#examples` against the stub deck (boot, Play timing, keys, gallery pick, default live loading, reduced motion), the budgets with a request counter in place of `networkidle`, which never settles while the hero runs (`e2e/fixtures/request-idle.ts`), the shared column (player width and the single left edge) and unchanged slide proportions, 360px controls and overflow, separate shell/live-asset measurements, no-JS rendering, copy buttons.
- Weakening or skipping a test to get green is a failure, not a fix.

## Error handling

- The player gives up on a deck that does not answer within 15 s and offers Retry and Open deck while retaining visual context. A failed analytics load turns analytics off.
- Generators (`scripts/*.mjs`) throw with the step that failed and exit 1.

## Debugging

- If a fix hasn't worked after two attempts with no new diagnostic step in between, stop and list other hypotheses.
- Under an agent, `astro dev` started through `bunx` may miss file changes; restart it or run `node node_modules/.bin/astro dev`.
- The Astro dev server serves no directory index from `public/`; `astro.config.mjs` rewrites `/d/<slug>/` to its `index.html` in dev. The player loads `/d/<name>/index.html` either way.

## Analytics

`src/lib/analytics.ts` is the only `posthog-js` import; it does nothing while `PUBLIC_POSTHOG_KEY` is empty (dev, tests, CI). The event catalog lives in `src/lib/events.ts`.
`install_copied {method}` records successful install-command copies, including `method: "blog"` on posts.
`outbound_clicked {destination, target_repo, product, surface, link_kind}` records activations of links to the Decks GitHub repo.
The remaining events are `player_played {example}`, `beat_stepped {cmd}`, `example_selected {example}`, `docs_quickstart_viewed`, `agent_demo_turn_reached {turn}` (1-based) and `agent_demo_completed` from the hero session, `example_opened {example}`. Names are `object_verb`, past tense, flat scalar properties; call `track()` from client code. All five Steamfield sites send to one shared Steamfield PostHog project; every event carries a `site` property (stamped in `before_send`, since opting in resets super properties), `"decks"` here. Consent: PostHog runs cookieless (`cookieless_mode: "on_reject"`, opted out by default) until the visitor accepts, then uses `localStorage+cookie` across subdomains; the decision lives in the `sf-consent` cookie on `.steamfield.io`. When the build has a key, `BaseLayout.astro` creates the store with `createConsentStore({ domain: "steamfield.io" })` from `@steamfield/ui/consent`, passes it to `initAnalytics` and mounts the banner with `mountConsentBanner`, linking the shared privacy page at https://steamfield.io/privacy (also in the footer); the banner's `--sf-consent-*` tokens are mapped in `src/styles/sf-theme.css`. The consent store is the source of truth: pass it to `initAnalytics` as `consent`, and PostHog follows it (granted opts in; undecided or declined goes back to cookieless and stores nothing). With a key, the layout also starts the document-level GitHub link listener in `src/lib/outbound.ts`. A keyless build ships no analytics code. Never send typed text, emails or tokens.

What is captured (the module is copied from stacks-api and shared by every site; its comments explain each option):

- Events wait for the visitor's first interaction (pointer, key, wheel, touch or click; `@steamfield/ui/human-gate`), so crawlers send nothing. Visitors who never interact aren't counted, including screen-reader browse-mode readers who don't activate a control. The initial pageview is captured by the gate, with the landing time.
- Every visitor, cookieless included: pageviews and page leaves, autocapture (clicks, rage clicks, field changes, form submits; never input values) and web vitals. Page URLs go out without their hash. Each page loads PostHog's remote config script and web vitals library from PostHog's CDN; feature flags stay off, so `/flags` is never requested.
- After Accept only: heatmaps and session recording with console logs. Recordings mask every input and the text of anything marked `data-ph-mask`, and never record network bodies or headers. The site has no text field of its own, so nothing here needs `data-ph-mask`; add it to any element that shows typed text. `before_send` drops heatmap, dead-click and snapshot events unless PostHog's consent record is granted, and a page restored from the back-forward cache re-checks it. PostHog Logs' console capture is kept out (`__extensionClasses: { logs: undefined }`).
- Autocapture reads an element's text before consent, and `data-ph-mask` doesn't apply to it: never echo typed text in an `a`, `button`, `label` or `form`.
- https://steamfield.io/privacy lists all of this; keep it in step. Tests: `src/lib/analytics.test.ts` runs the real posthog-js with remote config from `tests/fixtures/posthog/` (its README says how to refresh it), including a config with everything switched on. `e2e/analytics.spec.ts` builds the site with a test key, serves PostHog locally and checks in Chromium: no recordings or heatmaps before Accept or after a Decline (here or on a sibling site), masked recordings with no network capture after Accept, no typed text in any event, and cookieless web vitals.

## Deploy

Cloudflare Worker `decks` serving `dist/` as static assets, production at decks.steamfield.io, deployed by Cloudflare's Git integration (Workers Builds): root directory `/site`, build command `bun run build`, deploy command `npx wrangler deploy`. Under Workers Builds (`WORKERS_CI=1`) `make build` first runs `ci-prepare` (`bun install` at the repo root, then the deck builds into `public/d/`, which is gitignored). `wrangler.jsonc` holds the rest: the assets directory, trailing-slash and 404 handling, and the `decks.steamfield.io` custom domain, which `wrangler deploy` attaches. `PUBLIC_POSTHOG_KEY` and `PUBLIC_POSTHOG_HOST` are build variables on the Worker. `make deploy-check` verifies headers and URLs locally; `make deploy-preview BRANCH=…` (a preview version) and `make deploy` upload from a machine with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Headers live in `public/_headers` (framing is `SAMEORIGIN` because the player embeds `/d/`); `public/_redirects` maps `/sitemap.xml` to the sitemap index; `/d/*` sends `X-Robots-Tag: noindex`.

## Build workarounds

| Where | What and why | Remove when |
| --- | --- | --- |
| `package.json` | `typescript@^6`: `astro check` refuses TypeScript 7 | `@astrojs/check` supports TypeScript 7 |
| `tests/build.test.ts` | The probe build copies `site/` into a temp parent and symlinks `packages`, `examples`, `plugins` and root `node_modules` beside it, and copies the package guide so the probe can add a page, because the site reads its parent repo | The site stops reading the parent repo at build time |
| `src/content-drift.test.ts`, `scripts/demo.mjs` | Import `../../packages/kit/src/theme/theme-resolve.ts` across the package boundary to merge and validate the light still's theme with the real resolver | The framework publishes the resolver on an export path the site can depend on |
| `src/components/docs/DeckDemos.astro` | Imports `@vitejs/plugin-react/preamble` for the live demo players; it resolves through `@astrojs/react`'s dependency, not a direct one of the site | The site depends on `@vitejs/plugin-react` directly, or Astro exposes the preamble |
| `src/lib/tokens.ts`, `scripts/scratch-project.mjs` | Read `packages/kit/src/theme/theme-classic.json` and run the source CLI in `packages/node/src/cli/cli.ts` from the parent repo | The site stops reading the parent repo at build time |

## Deferred

- A light-slide variant of the player (decks stay dark).
- Re-theming the hero player live (would need a second deck build and a reload).
- Changelog pages.

## Pending user actions

- Deploy steamfield.io with its `/privacy` page before deploying this site with a PostHog key: the consent banner and the footer link to https://steamfield.io/privacy.
- Until the repo is public and the package is on npm, the GitHub links 404 and the install line fails.
- In the shared Steamfield PostHog project, set `PUBLIC_POSTHOG_KEY` (and host) as Workers Builds build variables on the `decks` Worker for production builds only, and enable "Cookieless server hash mode" and "Discard client IP data" in its settings.
- Optional: allow `make demo`, `make demo-build` and `make deploy-check` in `.claude/settings.json`.
- The parent repo formats with Prettier (`.prettierrc`); this directory has its own Biome and Prettier config, which take precedence here. If the root ever adopts Biome, exclude `site/` or extend this `biome.json`, and add `.claude/worktrees/` to the root `.gitignore`.

## Deeper context

| Need | Read |
| --- | --- |
| Why the page is shaped this way, the copy, the design, success metrics | `docs/PRODUCT.md` |
| How the site fits together, docs pipeline | `docs/DEVELOPMENT.md` |
| Hooks and Claude settings | `.claude/README.md` |
