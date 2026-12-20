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
| a | M | e2e/motion-gallery.spec.ts, e2e/fixtures/motion-gallery.ts | contracts, e2e/fixtures/motion.fixture.ts, e2e/layouts.spec.ts | e2e/motion-primitives.spec.ts | opus | running | deliver/stabilize-tests-1a | Gallery walks have real witnesses and cost less |
| b | M | packages/node/src/mcp/review.ts, packages/node/src/mcp/capture.ts, packages/node/src/mcp/server-review.test.ts, packages/node/src/cli/commands/shot.ts | contracts, packages/node/src/dev/browser.ts, packages/node/src/mcp/cli-runner.ts | packages/node/src/mcp/capture.test.ts, packages/node/src/mcp/capture-install.test.ts | opus | running | deliver/stabilize-tests-1b | One build for click images per review |
| c | M | packages/node/src/dev/film-capture.test.ts | contracts, packages/node/src/dev/browser.ts, packages/node/src/dev/film-capture.ts | | opus | merged | deliver/stabilize-tests-1c | Share read-only film resources |
| d | M | packages/node/src/cli/cli.test.ts, packages/node/src/dev/plugins-error-state.test.ts, packages/node/src/dev/plugins.ts, e2e/dev-error-state.spec.ts | contracts, packages/node/src/dev/server.test-support.ts, packages/node/src/dev/error-reporting.ts | packages/node/src/dev/plugins-config-restart.test.ts | opus | running | deliver/stabilize-tests-1d | One save recovers after a bad edit |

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

## Follow-ups
