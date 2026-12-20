# Plan: stabilize Decks tests

Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.codex/plugins/cache/claude-essentials/ce/6.3.2/shared/scripts/plan_graph.py
Started: 2026-12-19. Timebox: none. Landing branch: deliver/stabilize-tests.
Gate: `rr rd-check` (1800–2160s in recent logs). Filtered tests: `rr rd-test path`, `rr rd-e2e -- spec`. Typecheck: `bun run typecheck`.
Runner: rr. Keep each checkout still throughout its run. Use `DECK_E2E_CPU_RATE=6 rr rd-e2e --local -- spec` for throttling. Linux is `--host prod`.
Worktree setup: `bun install --frozen-lockfile`.

## Spec

The same Decks tests must exercise the same behaviour under load on macOS and Linux.
Use real dependencies, assert complete results, and prove suspicious checks fail by breaking the product. No raised timeouts, sleeps, action retries, skips or coverage cuts. Read AGENTS.md, .claude/rules/testing.md, ce:writing-tests and its TypeScript/React, waiting, flaky, slow, value and review references before test edits. Run each changed Vitest file alone three times, each changed spec with --repeat-each=5 and once at 6x CPU, then the integrated gate twice. Commit one cause at a time. Push the branch and run CI twice on one draft PR. No main merge or remote tag.

The root gate covers packages, tests, selected examples and e2e. The separately configured Astro site has its own gate. Record separate findings there without changing its product.
Errors must reach the existing CLI, page or MCP caller with their original context. Shut down temporary servers and browsers on failure and on success. Keep test files below 300 lines.

## Contracts (scaffold commit)

Existing code and existing failing cases define the interfaces. There are no new dependency or barrel exports. The approved DOM addition is `data-deck-click` on SlideHost, the effective zero-based click including explicit overrides, alongside `data-deck-slide`. The orchestrator owns the contract, its tests, inspect.ts and docs/architecture.md, plus vitest.config.ts, cross-deck and layout setup, template startup and other audit findings outside the lanes. No lane relies on a new interface. Test changes in each lane preserve the real interface and all named behaviours. Only edit the files in the lane, and restore temporary mutations exactly.

## Phases

### Phase 1: deterministic capture and editing
Scaffold: d83772ca02f68d4587de93ee0f7d3d95a3f791d3
Tag: stabilize-tests-phase-1

Demo: `rr rd-e2e -- e2e/motion-templates-layout.spec.ts` and `rr rd-test inspect-every-click.test.ts`.
Also exercise the gallery, film, review_slide and config recovery using the lane commands below.
The orchestrator checks the DOM contract against active updates, neighbours and explicit clicks, then checks inspect against every-click overflow and redirects. Remove the attribute to prove those DOM tests fail. Break the small-arc calculation and the title rule to check the layout tests. Run the edited files as specified above, including the 30-repeat stress run for layout. The final review covers these inline changes.
Test cases:
- Cold kit setup precedes the first import for the small donut arc, long bar label, subtitle rule and accent variants. Keep page errors fatal.
- Every gallery slide reverses its steps, including slide boundaries, and instant and settled output agree. Exercise mid-animation reversal and 4:3 layout.
- All twelve film cases keep their real measured spans, samples, error messages and focused cut. Cleanup also runs after rejected captures.
- A rejected config retains the last title and its diagnostic. The next valid save updates HTML and clears the error even when saved immediately. Keep restart and shutdown ordering.
- Review returns the ordered click PNGs, progress, findings and partial failures. Reject missing slides. Cancellation and missing Chromium keep existing semantics.
- Inspect measures arrival, intermediate and last click, catches page errors and reports redirects. A changed URL alone cannot certify a render.
- Run all slow checks including all registered decks and root clipping. Audit test files for duplications, vacuous checks, forbidden patterns, timeouts and weak motion assertions.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | e2e/motion-gallery.spec.ts, e2e/fixtures/motion-gallery.ts | contracts, e2e/fixtures/motion.fixture.ts, e2e/layouts.spec.ts | e2e/motion-primitives.spec.ts | opus | merged | deliver/stabilize-tests-1a | Gallery walks have real witnesses and cost less |
| b | M | packages/node/src/mcp/review.ts, packages/node/src/mcp/capture.ts, packages/node/src/mcp/server-review.test.ts, packages/node/src/cli/commands/shot.ts | contracts, packages/node/src/dev/browser.ts, packages/node/src/mcp/cli-runner.ts | packages/node/src/mcp/capture.test.ts, packages/node/src/mcp/capture-install.test.ts | opus | merged | deliver/stabilize-tests-1b | One build for click images per review |
| c | M | packages/node/src/dev/film-capture.test.ts | contracts, packages/node/src/dev/browser.ts, packages/node/src/dev/film-capture.ts | | opus | merged | deliver/stabilize-tests-1c | Share read-only film resources |
| d | M | packages/node/src/cli/cli.test.ts, packages/node/src/dev/plugins-error-state.test.ts, packages/node/src/dev/plugins.ts, e2e/dev-error-state.spec.ts | contracts, packages/node/src/dev/server.test-support.ts, packages/node/src/dev/error-reporting.ts | packages/node/src/dev/plugins-config-restart.test.ts | opus | merged | deliver/stabilize-tests-1d | One save recovers after a bad edit |

#### Lane a brief

Reduce motion-gallery.spec.ts's eight minutes while preserving every gallery slide, click, reverse, instant comparison, actual live arrival, interruption and 4:3 check. Use one production build and Vite preview per worker via the motionURL override if useful, and combine repeated walks. Keep page errors fatal, isolate live and instant from BroadcastChannel, and clean up on all exits. Audit poses for empty comparisons and choose meaningful stable witnesses when no steps are present. Record through settle instead of sampling a first frame. Arm CSS interruption deterministically. Keep position, settled, slideNo and pauseEntry compatible with other specs. Unknown slides still throw. No new hooks or style overrides. Mutate a click reversal and the instant motion mode separately, confirm the relevant gallery rows fail, restore both. Run rr rd-e2e -- e2e/motion-gallery.spec.ts --repeat-each=5 and 6x once, plus motion-primitives. Report timings. Restrict the production preview to the gallery walk. All individual motion specs still exercise development builds. If a shared export changes, run its other consumers as part of integration.

#### Lane b brief

Make reviewSlide reuse the deck build and Chromium for its click PNGs. Keep the separate check and inspect commands. Use the existing CLI build child with a temporary output and relative base, then the real preview and capture helpers in process. Account for the optional OG capture. Keep a fresh page per click and keep CLI output off MCP stdout. Preserve CLI isolation for builds, cancellation, missing browser installation and resource cleanup. No public options or test-only APIs. Retain ordered progress and all images around a failed click. Bad slide numbers still give the exact existing diagnostic. Strengthen server-review.test.ts to prove each PNG represents its own click, measure and reduce the 180s allowance. Mutate all captures to click zero and stop on a failed middle click separately. Run rr rd-test server-review.test.ts and the two capture files. Report timings. A shared failure marks each unavailable image unverified with cause, preserving the report when none succeed. A crashed browser must not erase earlier results. Propagate aborts, reuse the existing shared installer and release resources on failure.
Review: lane, for MCP client semantics.

#### Lane c brief

Reuse one Chromium and read-only built content across film-capture.test.ts. The failing hook was browser.close at line 27 in rd-check-20261219-151858. Keep real production builds, fresh contexts for measurement and replay, no shared animation state across cases, and cleanup even on errors. Preserve CSS, gsap, timing, focused-input cut, rejected spans and the authored Web Animation cases. Check the same-frame comparisons also prove the expected pixels or motion. A multi-slide fixture must isolate neighbour effects and name build failures. Sharing the browser alone is acceptable if shared content would compromise independence. No new product flags or APIs. Mutate sampling to return the final frame throughout and disable the mismatch check separately. Run rr rd-test film-capture.test.ts and report timings.

#### Lane d brief

Fix invalid config recovery after one immediate valid save. cli.test.ts already polls served HTML. Its failure in rd-check-20261219-162554 showed the previous title. Chokidar in Vite suppresses a second same-path change within 50ms. Treat that as a hypothesis for the CLI. No added timer, including in the product. Establish the cause, wait on the real invalid diagnostic and successful restart before reading recovered HTML. Check the same CLI behaviour in plugins-error-state.test.ts and merge redundant coverage only with mutation proof. Remove the repeated MDX save in dev-error-state.spec.ts if the cause can be fixed for that path. Preserve dev startup, in-flight restart, config changes during restart, errors, teardown and the last valid deck, including invalid type, missing default and empty config. No waits, sleeps or retries to escape watcher throttling. Mutate restart suppression and missing invalid reporting separately and confirm the kept coverage catches both. Run rr rd-test on each edited file and plugins-config-restart.test.ts. Run changed browser specs at five repeats and 6x. Report the mechanism and evidence.

## Log

- Base 96bba5c. Linux artifact test-results-3 shows a single theme module and no setup import. The 30-repeat, eight-worker rr run had one failure in 90 cases, with setup and the stale cover. The standalone 6x baseline passed. The test creates setup and replaces slides after the server has already cached the entry. The error-messages spec intentionally throws and asserts Apply failed.
- The user approved vitest.config.ts, the click attribute and architecture documentation, a draft PR and Linux checks on prod.

- Plan critique clarified build isolation, shared failure handling, review ownership, demo coverage and watcher evidence. Retain one phase because all four changes are independently verifiable and share no prerequisites. The final gate runs every consumer of the gallery helpers.
- Ten isolated runs each of film and CLI passed, as did the six-file loaded run. A first Linux run passed on prod. Before implementation six DOM cases failed on the absent click attribute.

- Film shares a production build and browser. Blank neighbours isolate the scenes and a fresh page isolates each pass. Sampling only the endpoint failed seven cases and disabling mismatch detection failed the rejection. Remove the extra setup limit when sharing this fixture with layout.
- The repaired layout passed 90/90 with eight workers. Together with the accent cases it passed at 6× CPU. Removing space for the value, suppressing the arc, hiding the SVG, drawing an unwanted rule and ignoring the custom ramp each failed the corresponding test.

- The audit walked 406 root-gate files. The initial parser inventory found 2,348 test declarations before table expansion, plus two realShell cases read separately. It checked lengths, duplicate bodies, helper-only and negative assertions, timers, transient reads and empty-list risks. No file exceeded 299 lines. No workspace mocks or spy-call assertions surfaced. Multiple templates exercise separate component implementations, and the presenter and phone wire their clocks separately. Keep their component-specific coverage. A malformed URL is user input even if navigation never generates it.
- The core tests cover ordered and racing messages. The runtime and motion changes separate invalid frames, retain the complete hello message, test each unmodified key, restart the idle clock explicitly and establish an active tween before unmount. Fifteen mutations failed. Seven kit files now require measurable geometry, a real scramble, continuous reversal, exact busy boundaries and stable inactive poses. Their mutations failed and all twelve files passed three runs each.
- In the CLI and distribution tests, removing inline MathML, adding a remote script, changing a single font URL, dropping errors-only hits, omitting the commit filter and leaking a terminal import each failed. The browser comparison now waits for the cover to settle on its second navigation. Release fixtures register cleanup.
- Merging the timeline motion and replay checks retains the start, middle, end and both extra samples. The isolated film hook failure in rd-check-20261219-151858 was at browser.close. Under load two cold builds exceeded default hook limits. The capture project builds its fixtures before browser work starts. Production capture still opens fresh contexts for each pass.
- Forcing an initial tween, dimming the tide markers and enabling transitions in instant mode failed all eight selected browser cases. Reload checks collect poses through settlement. Template cases share a recorder and compare against a live advance. The editing workflow arms the restart load before saving and uses a second completed edit to rule out a reload.

- All 400 cases in ten changed specs passed in 8.8 minutes at five repeats with two workers. Each of the ten changed node, distribution and repository test files passed three isolated runs. Release bump and publish passed together.
- Review PNGs now share a CLI build, one browser and one preview. Check and inspect remain separate children. An optional share image can launch Chromium inside the build. A failed build marks every click unverified. A disconnect keeps the earlier images. The MCP description now reflects this. Click-colour, early exit, shared failure and disconnect mutations all failed.
- Gemini identified cancellation, cleanup and installer coverage gaps. The cancellation case now interrupts click 1 on its first request. Removing cancellation during capture reported a spurious click 1. The fixed case verifies the browser disconnects, the preview stops accepting requests and the build directory disappears. The installer subprocess starts at the repo root with an empty cache. Omitting installation or losing the still-missing diagnostic fails. All eight review tests passed three times. The original lane had missed the skill read, so the orchestrator reapplied the test guidance before landing.

- The ten browser specs also passed all 80 cases at 6× CPU. The diagram and math checks now measure actual labels and rendered equations (100 repeated, 20 throttled). The live terminal cases check visible output and glyph bounds (95 repeated, 19 throttled). Only grid geometry needs xterm classes. Blank rows and hidden replay rows have no text or role.
- On prod, 317 of 318 Vitest files passed. The examples project revealed a browser workflow that launched Vite and Chromium three times. Two of the three cases hit the default 5 s budget. It passed three isolated runs. Move the three workflows into Playwright, reuse Chromium, keep one server per independent shell, and sample all 16 glyph colours from one image. A wrong caption and red mapped to blue both failed. The new spec passed all 15 cases on Linux and all three at 6×. The other two examples are unit and jsdom checks.
- The two existing expected failures in core cover equal-start tabs and repeated early navigation. They encode desired behaviour and go red if the documented limitation is fixed. No expectation was inverted.

- During a loaded CLI run, chokidar suppressed the second save 106 ms after the first. The timer clearing its 50 ms throttle had not run. Four of 50 recoveries failed, then none of 50 with an unthrottled directory watch confined to deck.config.ts. The user approved keeping it. It closes with that server's HTTP listener. Three real CLI rows now cover wrong type, missing export and empty config. They wait for the exact diagnostic and restart signal before asserting recovered HTML. Deleting either signal failed the kept tests. Remove the duplicate wrong-type CLI case and its 40 s budget.
- The first combined gate, before config recovery and the gallery changes, passed in 24 min 41 s on m1-mini. Playwright used two workers and ran 678 cases in 15.5 min. Vitest ran 317 files. Tarball and MCP bundle checks passed.

- The MDX workflow edits a slide to import a broken heading and fixes the heading with one save. It checks the retained content under the overlay, replacement and same document. It removes the action retry and 3/20 s allowances, passed 25 repeated cases and five at 6×, and failed with a forced reload. This covers MDX recovery without depending on same-file throttling. Rapid consecutive saves to the same MDX path still go through Vite.
- The 6× MDX baseline passed. On prod the eight-worker stress run exhausted the host during simultaneous Vite startup. Stopped that run after the first failures and pulled the trace. It showed initial page.goto cut off at teardown and a cache write during directory removal, before the MDX edit. The ordinary gate uses two workers.

- The one-save MDX case and the two-edit HMR sentinel each passed 30 runs at eight workers on m4-mini. The combined editing and recovery run passed 45 repeated and nine throttled cases. Linux passed 35 browser checks including the donut and all 317 Vitest files (4,602 passed, two existing expected failures).
- The gallery used to compare empty arrays for 60 of 75 slides. Walk forward and back once per slide, check both sides of every slide boundary, and compare with an isolated instant load. Only the gallery walk uses a shared production preview. It fell from 8.2 to 4.7 min on the same host. Five repeats passed 380 cases, plus 76 at 6× CPU. Ignoring backward timeline moves failed 30 rows and ignoring instant mode failed every slide. Empty pose and 4:3 results now fail explicitly. Require the rendered click, throttle the separate instant context too, and read each settled pose once.
- Exclude continuously animated elements from resting poses. For instant comparison, the live WebGL canvas renders as a poster and the loop ring stops by design. The scene-specific browser spec covers the canvas and poster.

- After the explicit gallery assertions and second context throttling, all 380 repeated cases passed. The gallery and primitives passed 80 cases each on Linux and at 6×. The first integrated Playwright run finished in 14.2 min, with one terminal setup failure among 603 cases.
- That trace and all 16 failures in 60 paired repetitions had 504 Outdated Optimize Dep responses. Starting a second dev server with a different plugin list removed the first server’s dependencies. Two real HTTP tests deferred an import until a second live terminal or remote presenter started. Both got 504 before the fix, then passed three isolated runs, including Linux. Give each combination its own default cache and honour the deck's Vite override. Both terminal modes passed all 60 repetitions with eight workers and both passed at 6×. This cache collision is separate from the missing setup import in the CI donut trace.

- The integrated gate passed at 9f83d90 in 19 min 6 s. All 317 Vitest files, 603 browser cases (12.5 min), 24 tarball checks and 13 bundle checks passed. The CLI inspected every click in the eight-slide recipes deck with no layout findings.
- Final review found that only an initial redirect exercised the inspect error. Use one table for the initial and later redirect. Removing the changed-hash branch failed only the later row. All nine inspect cases passed three times across prod, m1-mini and mbp.
- Start the native config watch on listening. Vite never calls HTTP close on a server that failed to listen. The 34 config restart, recovery and remote server cases passed. Apply 6× CPU to the isolated phone context too, enlarge the resource buffer for secondary tabs and describe helper failures. Remote controls passed 40 repeated checks and eight throttled checks.
- Keep the mode cache local to each deck. Moving it to a parent containing package.json would couple sibling decks that do not have their own package manifests. The default cache sits inside node_modules, and a custom Vite cacheDir still takes precedence.
- Dropping three 120 s CLI allowances kept the source-resolution workflows green in 15 repeated cases, three at 6× and three on Linux. Breaking source motion resolution failed all three. The slowest integrated case took 13.3 s in the three measured runs.

- The fix review confirmed the redirect, watch lifecycle, secondary page settings and timeout changes. Corrected the cancellation comments to describe the AbortError from a CLI child. In-process capture can reject with the signal’s own reason.

- After two green gates on e26255c, Linux unit shard 3 hit the 30 s cross-deck limit. Four workers on two cores reproduced the failure in 30.1 s. Both check and lint executed each config twice and repeated a config warning. Both CLI tests caught the duplicate and passed three isolated runs after lint started reusing the resolved decks. On prod the profiled check went from 16.1 to 9.3 s, but still took 25.0 s under contention.
- Schedule the registry file after the production builds using Vitest's project order. With the same two-core constraint all 14 cases passed and the cross-deck check took 9.3 s. The registry file also passed three runs alone. It runs the source CLI and needs no published package build.

- The e26255c shard 2 trace showed idle requests for slides 71–75 after the JSX Steps test had closed its private dev server. Eight of 30 repetitions failed the same way. A two-slide fixture now stays up until after the page closes. Adding an extra inferred click stranded the test on slide one, as intended.
- The shard 3 trace showed the same North label at y=105.29650000000004 live and y=105.29650000000002 on direct load. Compare the SVG text element's animated x and y lengths in user units. Deliberately moving the label by 0.001 still failed.
- Eight workers building the gallery concurrently on prod exhausted the fixture budget. Share a single production preview from global setup. This adds a build to filtered runs that do not use the gallery. The gallery row passed 30/30 at eight workers on prod, and the pair passed 60/60 at eight workers on mbp. Both full specs passed 390/390 across five repetitions and 78/78 at 6× CPU.

- Both affected browser shards passed on Linux. A full Mac gate then caught the presenter recorder ending at scrollTop 64, where it started. The initial scrollend arrived during the next click. Three Linux smooth-scroll traces confirmed the same race. The preference table now checks both notes at the top, records scroll position at the aria-current change and verifies the path to the destination. Reversing smooth and instant behaviour failed both cases, as did changing block to nearest. The code and original tests require top alignment, while the architecture text still says nearest. No runtime or documentation change here. Both rows passed 60/60 each on m4-mini and prod, ten cases on m1-mini and both at 6× CPU.

- The d58ba3b shard 3 trace repeated the SVG mismatch fixed in a157253. Shard 1 exposed a race in the second save added for the editing workflow. Both Linux traces showed one hot update for two writes about 47 ms apart on the same path. Vite throttles changes per path for 50 ms. Use a visible list component edit as the later event, then verify the edited slide heading, list, URL and original document. A forced reload lost the marker, and suppressing the component edit left the old text. The Linux reproduction went from one failure in ten to 30/30 passing. The Mac passed 30/30 with eight workers, plus 20/20 across the full spec and 4/4 at 6×. This test does not promise delivery of consecutive saves to the same MDX file.

### Timeout audit

The framework gate includes the root Vitest projects and Playwright. Each limit below bounds the whole operation unless it names a particular signal. The 10 s filesystem and watcher assertions in testing.md stay at 10 s. No test uses elapsed time as an outcome.

| Files | Work covered |
| --- | --- |
| vitest.config.ts | Up to four workers run together, then the registry runs alone. The shared 30 s unit and registry budget covers real compiler, CLI and Chromium integration. Examples use the default. |
| film-capture, layout-findings | A separate capture project builds both production fixtures in sequence before workers run. Browser launch and teardown use default hooks. |
| server-build-terminal, recipes-reference, dist | Drop the 120 s, 60 s and 30 s overrides. The terminal bundle needs no share image. The published package already comes from global setup. |
| cli-process.test-support, cli/commands/mcp, mcp/server, mcp/server-errors | 30 s bounds child process output and a successful HTTP response or the MCP handshake and a complete request. |
| plugins-component-hmr, plugins-slide-hmr, plugins-slide-recovery, plugins-structure-changes, plugins-scan-recovery, plugins-error-state | The 60 s groups open a real websocket and cross several separate 10 s watcher checkpoints, including sentinel saves and recovery. |
| plugins-config-restart, plugins-mdx | 40/60 s bounds multiple restart phases including overlapping saves and reconnection. The MDX change has two 10 s restart checks in a 20 s case. |
| dev/browser, dev/contact-sheet | The 30 s waits cover browser hydration or decoding four PNGs and drawing the labelled sheet. |
| cli-capture-defaults | 120 s covers independent export, build and export processes and comparison of their output files. |
| cli/commands/export-html-mermaid | 60 s bounds a self-contained production bundle with inlined dependencies. The pair checks both sides of Mermaid inclusion. |
| cli/commands/film, film-fallback | 90 s includes the CLI build, timing pass, replay with screenshots and sheet or fallback stills. |
| cli/commands/hook, init, lint, new-templates | 120 s bounds a sequence of separate process invocations or typechecking the generated consumer projects. |
| mcp/capture, capture-install, server-capture | 60 s covers CLI builds and browser work or repeated missing-browser commands. The 30 s install checkpoint waits for the first install request. |
| mcp/server-review | 60 s covers one build for PNGs, multiple fresh contexts, check and a separate inspect build. Replaces 180 s per test. |
| e2e/settle-graph | 180 s covers two complete forward and reverse walks through the running 3D scene under CPU throttling. |
| e2e/source-resolution | Remove the 120 s allowances. The real source CLI compiles and serves the named module, and the public-only fixture also builds it. The network and mount checkpoints stay within the default 30 s test limit. |
| mcp/preview | 60 s covers real CLI preview sessions, including reopening, failure and shutdown. The preview command also bounds its own startup at 60 s. |
| e2e/editing | Arm the restart load before saving. The recovered title uses the default assertion budget instead of 30 s. |

The separate Astro site does not run in rd-check. Its Vitest build project allows 180 s for complete site builds, including a temporary new guide and builds with and without analytics (120–150 s child limits). Its analytics browser worker builds the keyed site once (120 s), then checks delivery (15 s). The session replay runs an entire 75 s transcript through the next loop (200/240 s). Graph runs through repeated live WebGL mounts (180 s). The demo, graph, site, guide, data, hero and budget specs allow 10–20 s for embedded decks, frames and live step reports. The brand test explicitly allows 180 s for cold Vite and Chromium. That cold start, the site-only real timer waits in analytics and deploy tests and oversized site specs need a separate site-gate pass.

## Follow-ups

- A successful browser download and two simultaneous reviews joining the same download are not exercised against a real installer. The deterministic missing-browser case covers the retry and final failure without using the network.
