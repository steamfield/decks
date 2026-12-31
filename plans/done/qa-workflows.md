# Plan: Authoring and delivery fixes for issues 15 through 24

Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.codex/plugins/cache/claude-essentials/ce/6.4.1/shared/scripts/plan_graph.py
Status: done. Merged into main on 2026-12-30.
Started: 2026-12-30. Timebox: none. Landing branch: deliver/qa-workflows.
Gate: `timeout 3600 rr rd-check --no-phases` (once after review per project) plus site checks. Filtered tests: `timeout 1300 rr rd-test <path> --no-phases` or `timeout 1300 rr rd-e2e --no-phases -- <spec>`. Typecheck: `timeout 1300 rr rd-check-static --no-phases`.
Runner: rr
Worktree setup: `bun install --frozen-lockfile`.

## Spec

Make a talk scaffolded from the site instructions work through editing, rehearsal, inspection and static deployment. The ten manual QA reports #15 through #24 on steamfield/decks define acceptance.
In scope: repair the specific failing workflows and add regression coverage. One phase because the fixes are independent.
Out of scope: publishing, deploying, changing the public API, validating freshness of builds of the same talk, expanding MCP file access, rewriting arbitrary HTML URLs.
Assumptions: label the preview docs with 1.7 requirements and a stable alternative, keep the installer working with 1.6.0. Local built-in Video paths under public are deck-relative, including a single leading slash.
Error model: fail invalid scaffold or mismatched artifacts early with DeckError and recovery advice. Keep capture errors and report their origin. Report broken visible images as layout findings, retaining the screenshot. Preserve advisory contrast semantics.

## Contracts (scaffold commit)

Existing internal seams only. Use existing Vite hot updates, React lifecycle cleanup, built HTML and CLI diagnostics. No new shared runtime interfaces or dependencies. If needed, packages/node/src/dev/built-deck.ts owns reading artifact identity and base for inspection. Keep the existing inspect command responsible for rendering the requested slide. The scaffold includes regression tests, an image finding variant {kind: "image", src: string} and the CLI formatting branch.

## Phases

### Phase 1: Build, rehearse and inspect a portable talk
Scaffold: 51495ac2790571ff37b68d62be9ce46d1a1ed8a4
Tag: qa-workflows-phase-1

Demo: scaffold a conventional deck, edit the open presenter, inspect the deployed folder and compare MCP's verdict against a broken image.
Test cases: add, edit and remove presenter cues without a reload or click change. Reject a different build in layout and motion, preserve alias/path reuse and use the build base. Show missing images in review while retaining a picture, ignore hidden images, attribute adjacent failures. Check both collision directions without writes, real hook references, starter contrast, video path under a prefix and stable site guidance.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/dev/entry.ts, packages/node/src/dev/plugins.ts, packages/node/src/dev/virtual-modules.ts, packages/runtime/src/views/presenter-view.tsx, packages/runtime/src/views/presenter-view.test.tsx | contracts, packages/node/src/dev/plugins-slide-hmr.test.ts | e2e/editing.spec.ts | opus | merged | deliver/qa-workflows-1a | cues update in place |
| b | M | packages/node/src/cli/commands/inspect.ts, packages/node/src/dev/server.ts, packages/node/src/dev/built-deck.ts, packages/node/src/cli/registry.ts, packages/node/src/cli/commands/inspect-every-click.test.ts | contracts, packages/node/src/dev/browser.ts | | opus | merged | deliver/qa-workflows-1b | artifact identity and base checked |
| c | M | packages/node/src/dev/layout-findings.ts, packages/node/src/dev/browser.ts, packages/node/src/mcp/review.ts, packages/node/src/mcp/review-report.ts | contracts, packages/node/src/cli/commands/inspect.ts | packages/node/src/mcp/server-review.test.ts | opus | merged | deliver/qa-workflows-1c | accurate review diagnostics |

#### Lane a brief

- Goal: #16. Hot-update speaker notes in a mounted presenter.
- Interface: preserve lazy loadNotes and existing production API. Use Vite's dev lifecycle. No DOM hooks.
- Behavior: changes to a slide body with unchanged metadata must update notes including first addition, subsequent edits and removal. Preserve slide, click, active cue, timer and current preview. A later edit must win over any late initial load. Maintain the existing load-error state and recovery. No audience reload or eager notes on audience-only pages. Prefer self-accepting virtual notes with HMR update propagation. DeckSource is public and must not grow.
- Entry points: plugin hot update, virtual notes/entry, PresenterView mount, updates and cleanup. Keep remote refresh and metadata reload working.
- Invalid inputs: failed notes load keeps existing readable failure. No notes means the placeholder.
- Mutations: leave the cached result in place, or reload the document on edit.
- Decisions already made: no polling or extra server. Keep changes internal. Out of scope: new authoring syntax.
- Done when: editing.spec.ts passes with --repeat-each=5 and static checks pass.

#### Lane b brief

- Goal: #19 and #20. Verify the chosen build before reporting and preview it under its actual base.
- Interface: inspect --built for layout and motion. Use existing decks:name metadata and alias lookup or equivalent unambiguous evidence. Keep Vite preview signature. Use the existing server.ts build path for any additional metadata, via Vite transformIndexHtml or equivalent. Keep paths private. Distinguish same-basename source directories within a project using a stable fingerprint of the canonical source directory, independent of aliases and content. Missing metadata on old builds should give rebuild advice if ambiguous. Do not change the existing decks:name tag.
- Behavior: correctly open relative and path-prefixed builds. Preserve alias vs directory reuse in either direction and paths with spaces. Do not mutate the supplied directory. Reject a different deck before showing any verdict even for matching slide counts. Keep current no-index diagnostic. No changes to build output guards or destructive operations.
- Entry points: build and inspect, both modes including MCP's reuse of a private build. Match CLI and registry bases. Preserve builds that route CDN assets locally.
- Invalid inputs: absent or inconsistent identity needs actionable failure with requested deck, artifact path and rebuild advice. No fetching remote URLs from metadata.
- Mutations: ignore the identity, force ./ for preview.
- Decisions already made: keep identity independent from content edits. Out of scope: cache invalidation or source freshness.
- Done when: inspect-every-click.test.ts and static checks pass.

- Review: lane, because built HTML is reused across commands.

#### Lane c brief

- Goal: #21 and #22. Report visible broken images. The orchestrator handles #22 separately.
- Interface: implement image detection in the existing layout visit. Scaffold owns the layout finding union and rendering branch in inspect.ts, lane c fills detection. Keep the existing slide/click prefix so MCP counts the problem.
- Behavior: a settled visible img with nonempty source and failed decode/load must appear as a finding naming the source. Keep the image in review. Skip empty, hidden, clipped away and offscreen cases. Retain unrelated browser errors. Handle real image network failures as well as decode errors in review and inspection.
- Entry points: layoutFindings, MCP shootClick and openPreviewPage. Standalone shot stays as is. Preserve page error behavior unrelated to slide rendering.
- Invalid inputs: missing local image and hidden failed image. Avoid reporting data URLs in full.
- Mutations: omit image detection, report hidden images.
- Decisions already made: no static check for arbitrary JSX. Out of scope: new DOM selectors, changing neighbor mounting or print behavior.
- Done when: server-review.test.ts and static checks pass.

#### Inline by orchestrator

#22 add original file to slide-boundary diagnostics, clarify page-level attribution for unassigned exceptions in inspect. #15 update site homepage and docs with version guidance for unreleased features and compatible install command. #17 compare alias and basename both ways before writes. #18 use portable paths for built-in Video local src and poster while keeping remote, protocol-relative, data and already-relative URLs. Document local media. #23 point prompt at shipped skills. #24 use existing theme tokens to make the starter credit pass rendered contrast. Own all relevant docs, site, new command, hook reminder, video and theme edits and their tests.

## Log

Base 13c3d7c9. The earlier manual review dropped the proposal to expand MCP guide access. Original checkout has unrelated AGENTS.md and .rr.yaml edits.

Plan critique: moved #22 inline, separated capture errors from image diagnostics and kept standalone shot outside #21. Added the image contract before parallel work. Assigned artifact metadata to the build function and requested a lane review. Guarded presenter lazy loading. Moved the range test to the capture suite to stay below 300 lines. QA also covers the homepage, both collision orders, video under a subpath, prompt references and starter contrast. The project gate runs once at the end, so the final review starts on the integrated changes.

Inline fixes verified with the published 1.6.0 starter command in a clean directory, real package scaffolding, nested video and poster loading, both registry collision directions, the hook, rendered credit contrast and an asynchronous exception from an adjacent slide. Preserve anonymous page errors with a neighbor caveat. The slide boundary reports its own file for React render failures.

Lane c accepted. Wired image filtering into inspect during manual integration of the shared capture code. Keep error reporting for standalone screenshots, motion, and unrelated diagnostics. A real HTTP 404 and a 200 HTML fallback both appeared with source, slide, click and a retained frame. Hidden images stayed out. Prioritize the failing file above the browser stack. Eleven related tests and the static checks passed.

Build lane review caught duplicate directory names beneath separate registries and separate projects. The same project-relative path can occur in any checkout. Replace project root inference with a fingerprint of the canonical source directory. This trades reuse across separate source checkouts for preventing a false verdict. The output folder itself is still movable and alias and directory spellings still agree. Document both build-only tags and the rebuild rule.

Lane b accepted with the reviewed correction. Confirmed two nested registries named talk returned a false pass before the change. Old builds need a fresh build to establish identity. Vite supplies the resolved base, and the preview serves CDN assets locally.

Lane a accepted. A Vite event with a timestamp refreshes the lazy notes import only for mounted presenters. Self-acceptance loses edits while an import is pending or failed. One delayed reread handles rapid saves hidden by the filesystem watcher, reproduced four times in five before that change. Recheck reads log errors other than a deletion. The editing workflow passed five repetitions on Linux.

Final review accepted three blockers and two small follow-ups. Preserve imported and explicitly prefixed media. Keep underlying browser exceptions alongside capture failures, exercised with a redirect and its console error. Verify cropped, offscreen and decorative images and long data URLs. Quote the rebuild command safely, and compare resolved basenames in both registry operations. Rejected a new factory for delayed save checks because the plugin is the only caller and the project requires two callers before introducing a factory.

Manual exercise included a clean registry scaffold, a packed install and init, both collision directions, both windows with a running timer, a real stdio review before and after adding the file, layout and motion reuse at /talks/spring/, exact error attribution and a nested static site with public media. The HTML file was unchanged after inspection. A pixel sample measured the starter credit at 4.89 to 1.

The fix review confirmed the five changes and identified an overlap between a literal public path and Vite's base. Reproduced with public/talk/clip.mp4 and /talk/. The MDX compiler now disambiguates literal file names without changing imported values. The fresh tarball produced an inspectable build, a cover image and an offline export that decoded the video and poster in Chromium.

The full gate at f366331c passed 20 jobs and 6,130 checks. After the overlapping path correction, static checks, 32 capture, media and export tests, 29 video browser tests, 24 tarball checks and 13 Desktop extension checks passed. Site lint, Astro check, 634 site tests, 122 build checks and both theme-switch browser variants passed.

## Follow-ups

Check redirected and CORS-blocked images separately. They can still make a click unverified when Chromium reports a different URL from the image source.
