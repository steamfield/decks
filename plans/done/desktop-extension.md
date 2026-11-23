# Plan: Decks for Claude Desktop and Cowork

Skill: deliver. Profile: deliver. On resume, re-read shared/lane-dag.md before anything else.
plan_graph: /Users/riley/.claude/plugins/cache/claude-essentials/ce/6.0.0/shared/scripts/plan_graph.py
Started: 2026-11-23. Timebox: none. Landing branch: deliver/desktop-extension.
Gate: `rr rd-check` (about 600s). Filtered tests: `rr rd-test packages/node/src/mcp` (or a file path). Typecheck: `bun run typecheck`.
Runner: `rr rd-test <path>`, `rr rd-e2e -- <spec>`, `rr rd-check`.
Worktree setup: `bun install --frozen-lockfile`.

## Spec

A non-technical person installs one file, `decks.mcpb`, in Claude Desktop, then asks Claude for a talk. Claude creates and edits the deck through the extension's tools, checks it, shows screenshots, opens a live preview in the browser, and exports a self-contained `.html` (or a PDF) they can send. Cowork users get the same tools, since Cowork runs Desktop extensions on the host, and can also install the existing plugin for the skills.

In scope:
- `decks mcp`: a stdio MCP server in `packages/node`, shipped in `@steamfield/decks`.
- Tools: `decks_guide`, `list_decks`, `create_deck`, `list_files`, `read_file`, `write_file` (refuses error-level prose, like the hook), `delete_file`, `check_deck`, `preview_deck` (phase 1); `screenshot_slide`, `export_deck` (phase 2).
- `decks export --html`: one self-contained HTML file via `vite-plugin-singlefile`.
- Capture falls back to installed Google Chrome, then Microsoft Edge, when Playwright's Chromium is missing.
- `scripts/pack-mcpb.mjs` builds `decks.mcpb` (one bundle with macOS arm64/x64 and Windows x64 native binaries), with a test, run in CI; the release attaches it to the GitHub release.
- Layman install guide for Claude Desktop (extension), Cowork (plugin from the `steamfield/decks` marketplace plus the extension), and OpenAI users (Codex app and the Codex plugin; ChatGPT chat is not supported).

Out of scope: a hosted/remote MCP server, ChatGPT apps or a ChatGPT Skills zip, MCP Apps inline preview, PPTX export, signing the bundle, an embedded agent or desktop app.

Assumptions:
- The decks folder defaults to `~/Documents/Decks`; the extension's settings let the user pick another. It is a Decks project with `decks.json` (`_config.decksDir: "."`), so each deck is `<folder>/<name>/`.
- The server links `<folder>/node_modules` to the node_modules that holds its own React (a junction on Windows). A real `node_modules` directory is never touched. The dev server allows Vite to serve files from that link's target.
- The folder is prepared on the first tool call, not at startup, so a refused folder (the macOS Documents prompt) is reported as a tool error the user sees.
- `create_deck` calls run one at a time (each rewrites decks.json). A preview being started is shared by a second `open` of the same deck.
- `check_deck` runs `decks check`, which checks every deck in the folder; its description says so.
- Names `dist`, `exports` and `node_modules` are reserved.
- Under Claude Desktop the server's Node is the Electron binary; CLI children get `ELECTRON_RUN_AS_NODE=1`.
- CLI-backed tools run the `decks` CLI as a child process with `cwd` set to the folder, so CLI output never reaches the MCP stdio stream and the CLI keeps owning its rules.
- Deck names are what `decks new` accepts as an alias and directory: the tool requires `^[a-z0-9][a-z0-9-]*$` and the model slugs the title.
- Exports go to `<folder>/Exports/<deck>.html|pdf`.
- The bundle is unsigned. Windows is built for but only exercised on macOS in this run.
- Claude Desktop's Node (Electron 45 here) satisfies `>=22.12.0`, declared in `compatibility.runtimes.node`.

Error model: every tool handler catches `DeckError` and returns `{ isError: true, content: [text] }` with the error's message, which names the offending value. A CLI-backed tool returns the CLI's combined output, with `isError` set when it exits non-zero. A refused `write_file` is `isError` with the lint report and leaves the file untouched. Anything else (a bug) propagates and the SDK reports it as a tool error. `decks mcp` startup errors (folder not writable) print to stderr and exit 1.

## Contracts (scaffold commit)

    packages/node/src/
      cli/commands/mcp.ts     `decks mcp [--folder dir]`: resolves the folder, prepares it, connects stdio; wiring only
      mcp/server.ts           createDecksServer: registers every tool and maps results and errors; wiring only
      mcp/cli-runner.ts       runs the decks CLI as a child process (implemented in the scaffold)
      mcp/workspace.ts        the decks folder: create it, decks.json, node_modules link, list decks, safe deck paths
      mcp/files.ts            list, read, write (with the prose hook) and delete files inside one deck
      mcp/preview.ts          one `decks dev` child per deck, reused, closed with the server; opens the browser
      mcp/guide.ts            the plugin's skills as text: an index, a skill, or one reference file
      mcp/capture.ts          (phase 2) screenshot and export through the CLI into the folder
    scripts/pack-mcpb.mjs     (phase 3) builds decks.mcpb from the packed package

Signatures (exact):

```ts
// workspace.ts
export function defaultDecksFolder(): string;            // join(homedir(), "Documents", "Decks")
export function packagesDir(): string;                    // the node_modules directory holding the React this module resolves
export async function prepareWorkspace(root: string): Promise<void>;
export async function listDecks(root: string): Promise<{ name: string; slides: number }[]>;
export function deckFile(root: string, deck: string, file?: string): string; // absolute path; throws DeckError
// files.ts
export async function listFiles(root: string, deck: string): Promise<string[]>;
export async function readDeckFile(root: string, deck: string, file: string): Promise<string>;
export async function writeDeckFile(root: string, deck: string, file: string, content: string): Promise<void>; // throws DeckError with the lint report
export async function deleteDeckFile(root: string, deck: string, file: string): Promise<void>;
// cli-runner.ts
export function decksCommand(args: string[]): { command: string; args: string[] };
export async function runDecks(root: string, args: string[], stdin?: string): Promise<{ code: number; stdout: string; output: string }>;
// preview.ts
export function openInBrowser(url: string): void;
export function createPreviews(root: string, openUrl: (url: string) => void): {
  open(deck: string): Promise<string>;
  close(): Promise<void>;
};
// guide.ts
export async function readGuide(topic?: string): Promise<string>;
// server.ts
export function createDecksServer(options: { root: string; openUrl?: (url: string) => void }): {
  server: McpServer;
  close(): Promise<void>;
};
```

## Phases

### Phase 1: the MCP server writes, checks and previews a deck (MVP)

Scaffold: 2b1b5efba6c5daba28a3753d03c9bb2b2a7fdff3
Tag: desktop-extension-phase-1
Demo: `bun run decks mcp --folder /tmp/decks-demo` registered in `claude_desktop_config.json`, or `rr rd-test packages/node/src/mcp`.
Test cases:
- workspace: a missing folder is created with `decks.json` `{"_config":{"decksDir":"."}}` and a `node_modules` link to `packagesDir()`.
- workspace: an existing `decks.json` is kept byte for byte.
- workspace: a real `node_modules` directory is left alone; a link to elsewhere is replaced.
- workspace: `listDecks` returns registered decks with their visible slide count, `[]` for none.
- workspace: `deckFile` rejects an unregistered deck (message lists the registered ones), `..`, an absolute path, and anything under `node_modules` or `dist`.
- files: `listFiles` returns sorted posix paths and skips `node_modules`, `dist` and dotfiles.
- files: `readDeckFile` of a missing file throws a DeckError naming it.
- files: `writeDeckFile` creates parent directories and writes clean prose.
- files: `writeDeckFile` refuses an em dash in a slide with the hook's report and leaves the old content.
- files: `writeDeckFile` writes a `data/*.ts` file without linting it.
- files: `deleteDeckFile` removes a file; a missing one throws a DeckError naming it.
- preview: `open` returns an http URL serving 200 and calls `openUrl` with it once.
- preview: a second `open` for the same deck returns the same URL without starting another server.
- preview: `close` stops every server (the URL stops answering).
- preview: an unknown deck throws a DeckError before spawning anything.
- guide: no topic returns `working-with-decks` and lists every skill name.
- guide: a skill name returns its SKILL.md; `skill/references/file.md` returns that file.
- guide: an unknown topic or a path with `..` throws a DeckError listing the skills.
- server: the client lists exactly the phase 1 tools.
- server: `create_deck` then `list_decks` shows the deck; an invalid name is `isError` naming it.
- server: `write_file` with an em dash is `isError` with the report; `check_deck` on a fresh deck succeeds.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/mcp/workspace.ts, packages/node/src/mcp/files.ts | contracts, packages/node/src/cli/commands/hook.ts, packages/node/src/cli/registry.ts | packages/node/src/mcp/workspace.test.ts, packages/node/src/mcp/files.test.ts | opus | merged | deliver/desktop-extension-1a | workspace and files tests pass, typecheck clean |
| b | M | packages/node/src/mcp/preview.ts, packages/node/src/mcp/guide.ts, packages/node/src/dev/server.ts | contracts, packages/node/src/cli/cli-process.test-support.ts, packages/node/src/cli/commands/init.ts | packages/node/src/mcp/preview.test.ts, packages/node/src/mcp/guide.test.ts | opus | merged | deliver/desktop-extension-1b | preview and guide tests pass, typecheck clean |

#### Lane a brief

- Goal: the decks folder and the file tools inside one deck.
- Interface: `workspace.ts` and `files.ts` signatures above. Use `runDecks` from `cli-runner.ts` for the lint.
- Behavior:
  - `prepareWorkspace(root)`: `mkdir -p`; write `decks.json` as `{"_config":{"decksDir":"."}}\n` only when absent; `node_modules`: absent, link it to `packagesDir()` (`symlink(target, path, "junction")`, which is a dir symlink off Windows); a symlink to anywhere else, replace it; a real directory, leave it.
  - `packagesDir()`: the nearest ancestor directory of this module named `node_modules`, or containing a `node_modules`, that has `react/package.json` in it, walking up WITHOUT resolving symlinks. (In this repo bun's isolated linker realpaths React into `node_modules/.bun/react@x/node_modules`, which lacks react-dom and @steamfield/decks; the walk finds the repo root `node_modules`. In the bundle it finds `<extension>/node_modules`.) Return that `node_modules` path.
  - `listDecks(root)`: read `<root>/decks.json` directly (never `process.cwd()`), entries not starting with `_`, slide count = `(await scanSlides(await loadDeck(join(root, entry.dir), name))).length` (scanSlides already drops `hide: true` slides). Sorted by name.
  - `deckFile(root, deck, file?)`: the deck must be a registered alias; else `DeckError('Unknown deck "x". Decks in <root>: a, b.')` (or "none yet; create_deck makes one"). `file` is relative; reject absolute paths, `..` escaping the deck directory, and any path segment `node_modules` or `dist` with a DeckError naming the path. Normalise `\` to `/`.
  - `listFiles`: tinyglobby `**/*` in the deck, ignoring `node_modules/**`, `dist/**` and dotfiles; sorted.
  - `readDeckFile`: utf8; ENOENT becomes `DeckError('No file "<file>" in deck "<deck>".')`.
  - `writeDeckFile`: for every write, run `runDecks(root, ["hook", "lint"], JSON.stringify({ tool_name: "Write", tool_input: { file_path: <absolute>, content }, cwd: root }))`; the hook decides which files it lints (don't copy its scope rules). Non-zero exit: throw `DeckError` with the output (the hook could not lint, so the write is refused). Exit 0 with a `stdout` line that parses as `{ hookSpecificOutput: { permissionDecision: "deny", permissionDecisionReason } }`: throw `DeckError(permissionDecisionReason)`. Either way write nothing. Otherwise `mkdir -p` the parent and write. `runDecks` already drops `CLAUDE_PROJECT_DIR` from the child's env.
  - `deleteDeckFile`: unlink; ENOENT becomes a DeckError naming the file.
- Decisions already made: the folder is a Decks project with `decksDir: "."`; no in-process `console.log`.
- Out of scope: watching files, editing `decks.json` beyond creating it, deleting decks.
- Done when: `rr rd-test packages/node/src/mcp/workspace.test.ts` and `.../files.test.ts` pass, `bun run typecheck` clean, `check-lane` clean.

#### Lane b brief

- Goal: live preview processes and the guide text.
- Interface: `preview.ts` and `guide.ts` signatures above; spawn the CLI with `decksCommand` from `cli-runner.ts`.
- Behavior:
  - `createPreviews(root, openUrl)`: `open(deck)` does not validate the deck (the server does). It spawns `decksCommand(["dev", deck])` with `cwd: root`, `NO_COLOR=1`, stdio piped; read stdout until the first `http://` URL (strip VT codes), with a 60 s bound that kills the child and throws a DeckError including the output. Calls `openUrl(url)` once per new server. If the child exits before printing a URL, throw a DeckError with its output (an unknown deck lands here). Store the in-flight promise per deck, so a second `open` while the first is starting gets the same URL and no second server; drop it when it rejects. A child that exits later is forgotten, so the next `open` starts a new one. `close()` SIGTERMs every child and awaits their exit.
  - `openInBrowser(url)`: `open` on darwin, `cmd /c start "" <url>` on win32, `xdg-open` elsewhere; detached, stdio ignored, errors ignored (a missing opener must not crash the server).
  - `readGuide(topic?)`: skills directory is `plugins/decks/skills/` from source (`import.meta.url` ends with `.ts`, same test as `init.ts`) and `./plugin/skills/` next to the built module. No topic: `working-with-decks/SKILL.md` followed by a line listing every skill directory name and how to ask for one. A skill name: its `SKILL.md`. `skill/references/x.md`: that file. Anything else, or any `..`, throws `DeckError('Unknown guide topic "x". Topics: a, b, ...')`.
  - The render test loads the preview in Chromium and expects no console errors. The framework's files sit behind `<folder>/node_modules`, a link that realpaths outside the deck, so Vite's `server.fs` check likely refuses them. If the test shows that, add the link target to `server.fs.allow` in `dev/server.ts` `config()` (keep Vite's default workspace root in the list via `searchForWorkspaceRoot(deck.dir)`), for example the directory of `require.resolve("@steamfield/decks/package.json")`'s node_modules or the resolved package directories. Keep the change minimal and explain it in a comment.
- Decisions already made: previews are not detached; they die with the server's `close()`.
- Out of scope: ports chosen by us, remote presenter, `--live-term`.
- Done when: `rr rd-test packages/node/src/mcp/preview.test.ts` and `.../guide.test.ts` pass, typecheck clean, `check-lane` clean.

### Phase 2: screenshots and exports

Demo: through the server, `screenshot_slide` returns the slide as an image and `export_deck` writes `Exports/<deck>.html`, which plays when double-clicked.
Depends on: phase 1
Scaffold: 31598c43b7869752eb405b035c7a2e7d879fadeb
Tag: desktop-extension-phase-2
Test cases:
- export --html writes one file that references no file beside it (no script src, no stylesheet link, no `assets/`).
- export --html plays from a file:// URL with no server: heading visible, `settled()`, no console errors.
- export --html --final is refused, naming --final.
- capture: `screenshot` returns a 1280x720 PNG.
- capture: a slide the deck lacks is a DeckError with the CLI's "Unknown slide 9".
- capture: `exportDeck(deck, "html")` writes `<root>/Exports/<deck>.html` and returns its path; `"pdf"` writes a PDF there.
- capture: with no Chromium, the installer runs once, the capture is retried once, and a capture that still fails is a DeckError naming Chromium.
- server: the tool list adds `screenshot_slide` and `export_deck`; `screenshot_slide` returns PNG image content; `export_deck` returns the path and reveals it once.

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/cli/commands/export.ts, packages/node/src/dev/server.ts | contracts, packages/node/src/cli/commands/shot.ts | packages/node/src/cli/commands/export-html.test.ts | opus | merged | deliver/desktop-extension-2a | html export tests pass, existing export/browser tests still pass |
| b | M | packages/node/src/mcp/capture.ts, packages/node/src/mcp/capture-install.test.ts | contracts, packages/node/src/mcp/cli-runner.ts, packages/node/src/dev/browser.ts | packages/node/src/mcp/capture.test.ts | opus | merged | deliver/desktop-extension-2b | capture tests pass |

Contracts added in the phase 2 scaffold:

```ts
// capture.ts
export async function installPlaywrightChromium(): Promise<void>; // runs playwright-core's own installer for chromium in a child
export function revealInFileManager(path: string): void;          // open -R / explorer /select, / xdg-open of the parent; errors ignored
export function createCapture(root: string, installChromium?: () => Promise<void>): {
  screenshot(deck: string, slide: number, click: number, signal?: AbortSignal): Promise<Buffer>;
  exportDeck(deck: string, format: "html" | "pdf", signal?: AbortSignal): Promise<string>;
};
// server.ts options gain reveal?: (path: string) => void
```

#### Lane 2a brief

- Goal: `decks export <deck> --html [--out file.html]` writes the deck as one self-contained HTML file.
- Interface: `exportDeck` in `cli/commands/export.ts`; `build(deck, options)` in `dev/server.ts` gains `singleFile?: boolean`, which adds `viteSingleFile()` from `vite-plugin-singlefile` (already a dependency) to the build's plugins. Fonts and images must be inlined too (the plugin's recommended config sets `assetsInlineLimit` and `inlineDynamicImports`; check the built file has no `assets/` reference and no `<script src>`).
- Behavior: `--html` builds into a temp dir with `base: "./"`, `ogImage: false`, `singleFile: true`, then copies its `index.html` to the output and prints the path. Default output is `<dirname of outDir>/<name>.html`, mirroring the PDF default. `--html` with `--final` throws `DeckError("--final applies to PDF exports only; drop it or drop --html.")`. Without `--html` nothing changes, including that a PDF export needs Chromium and an HTML one does not (launch the browser only for PDF). Update the command's description to mention HTML.
- Out of scope: zipping, a presenter view in the HTML file, changes to `decks build`.
- Done when: `rr rd-test packages/node/src/cli/commands/export-html.test.ts` passes (the file:// test needs Chromium; run it locally with `bun run test` if rr skips browsers), `rr rd-test packages/node/src/dev/browser.test.ts` still passes, typecheck clean, check-lane clean.

#### Lane 2b brief

- Goal: screenshots and exports for the MCP server, run through the CLI, with Chromium installed on demand.
- Interface: `capture.ts` contracts above. Use `runDecks(root, args, stdin, signal)` from `cli-runner.ts`, passing the method's signal through. The server tools (`screenshot_slide`, `export_deck` in server.ts) are already wired in the scaffold; `server-capture.test.ts` passes once both phase 2 lanes land (its HTML export needs lane 2a).
- Behavior:
  - `screenshot(deck, slide, click)`: `decks shot <deck> <slide> <click> --out <temp png> --width 1280 --height 720`, read the PNG, remove the temp dir. Temp dir from `mkdtemp(join(tmpdir(), "decks-shot-"))`.
  - `exportDeck(deck, format)`: `decks export <deck> [--html] --out <root>/Exports/<deck>.<html|pdf>`; return that absolute path.
  - Any non-zero exit: `DeckError` with the CLI output (trimmed). When that output contains "Chromium is not installed", call `installChromium()` and run the command once more; install at most once per `createCapture` instance (memoize the promise; forget it if it rejects). A retry that still fails is the DeckError with its output.
  - `installPlaywrightChromium()`: spawn `process.execPath` with `<playwright-core package dir>/cli.js install chromium` and `decksEnv()`; reject with an Error carrying the output on non-zero exit.
  - `revealInFileManager(path)`: `open -R <path>` on darwin, `explorer /select,<path>` on win32, `xdg-open <dirname>` elsewhere; detached, ignored stdio, errors ignored.
- Out of scope: inspect, contact sheets, choosing sizes.
- Done when: `rr rd-test packages/node/src/mcp/capture.test.ts` passes (locally with `bun run test` for the Chromium group if rr skips browsers), typecheck clean, check-lane clean.

### Phase 3: the bundle, release and the install guide

Demo: `bun run pack:mcpb` writes `dist/decks.mcpb`; drag it into Claude Desktop; follow `docs/guide/claude-desktop.md`.
Depends on: phase 2
Scaffold: d6e9795c30bd523b6fdb7ed2787d727c4a1483b8
Tag: desktop-extension-phase-3

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | L | scripts/pack-mcpb.mjs, scripts/mcpb-e2e.mjs, packages/decks/mcpb/manifest.json, packages/decks/mcpb/README.md, .github/workflows/release.yml, .github/workflows/check.yml | contracts, scripts/tarball-e2e.mjs | | opus | merged | deliver/desktop-extension-3a | pack and its e2e pass; per-platform native installs merged into one bundle |
| b | M | docs/guide/claude-desktop.md, docs/guide/README.md, docs/guide/cli.md, plugins/decks/skills/working-with-decks/SKILL.md, plugins/decks/README.md | contracts, docs/guide/agents.md | | opus | merged | deliver/desktop-extension-3b | guide written, site docs build |

#### Lane 3a brief

- Goal: `bun run pack:mcpb [--out path]` builds `decks.mcpb` (default `dist/decks.mcpb` at the repo root), `bun run test:mcpb` proves it works, CI runs that test, and a release attaches the bundle.
- Pack steps: build and `npm pack` `packages/decks` (as `scripts/tarball-e2e.mjs` does); in a temp staging dir write a `package.json` depending on that tarball plus `react` and `react-dom` at the root's versions; `npm install --omit=dev`. The bundle must run on darwin-arm64, darwin-x64 and win32-x64 whatever host builds it: for each target, `npm install` the same manifest into a scratch dir with `--os`/`--cpu` and copy into the staging `node_modules` every package directory the target install has that staging lacks (the per-platform optional binaries of rolldown, lightningcss, oxc-parser and any others). Assert each target's rolldown binding is present. Write `manifest.json` from `packages/decks/mcpb/manifest.json` with the package version filled in, copy `packages/decks/mcpb/icon.png`, run `mcpb validate` and `mcpb pack <staging> <out>` from `@anthropic-ai/mcpb` (a root devDependency; call its bin from node_modules).
- Manifest (`manifest_version` "0.4"): name `decks`, display_name `Decks`, description, author Steamfield, homepage https://decks.steamfield.io, documentation https://decks.steamfield.io/docs/claude-desktop/, license Apache-2.0, icon `icon.png`, `server`: `{ type: "node", entry_point: "node_modules/@steamfield/decks/dist/cli.js", mcp_config: { command: "node", args: ["${__dirname}/node_modules/@steamfield/decks/dist/cli.js", "mcp"], env: { DECKS_FOLDER: "${user_config.decks_folder}" } } }`, `user_config.decks_folder`: `{ type: "directory", title: "Decks folder", description: "Where your decks are saved. Leave empty for Documents/Decks.", required: false }`, `compatibility`: `{ platforms: ["darwin", "win32"], runtimes: { node: ">=22.12.0" } }`, `tools`: the eleven tools with one-line descriptions.
- Icon: `packages/decks/mcpb/icon.png` (512x512, committed in the scaffold, rendered with the site's `markPng(512, { framed: true })` from `site/src/lib/brand.ts`). Write `packages/decks/mcpb/README.md` (one paragraph): what the folder is and how the icon was made.
- `scripts/mcpb-e2e.mjs`: pack into a temp dir, `mcpb unpack` it, start the server exactly as the manifest says (substitute `${__dirname}` and set `DECKS_FOLDER` to a temp folder) with the SDK's `StdioClientTransport`, then: list tools (eleven), `create_deck`, `write_file` a slide, `check_deck` passes, `export_deck` html writes the file; and the unpacked bundle holds the three targets' rolldown bindings. Print PASS/FAIL lines like the tarball test, exit non-zero on failure, clean up.
- CI: add an `mcpb` job to `.github/workflows/check.yml` running `bun run test:mcpb` (model it on the tarball job). In `release.yml`'s `github-release` job, run `bun run pack:mcpb` and attach `dist/decks.mcpb` to the GitHub release as `decks.mcpb`, so https://github.com/steamfield/decks/releases/latest/download/decks.mcpb always serves the newest one.
- The orchestrator adds `"pack:mcpb": "node scripts/pack-mcpb.mjs"` and `"test:mcpb": "node scripts/mcpb-e2e.mjs"` to the root package.json in the phase 3 scaffold.
- The e2e also calls `decks_guide` (no topic, and one `skill/references/x.md` topic) and `preview_deck`, then fetches the preview URL and one framework module it imports, so the flat npm `node_modules` behind the folder link is served by Vite.
- Out of scope: signing, Linux, auto-update.
- Done when: `bun run test:mcpb` passes locally, `actionlint`-clean YAML if available, check-lane clean.

#### Lane 3b brief

- Goal: a guide a non-technical person can follow to make a deck in Claude Desktop or Cowork, plus the reference entries.
- `docs/guide/claude-desktop.md` (title "Decks in Claude Desktop"), plain words, no jargon without a gloss, short steps: what you get; what you need (the Claude Desktop app for Mac or Windows; Google Chrome is not needed, the first screenshot or PDF downloads a browser engine of about 150 MB); install (download https://github.com/steamfield/decks/releases/latest/download/decks.mcpb; double-click it, or open Claude Desktop, Settings, Extensions, drag it in, Install; the app warns before installing an extension, explain it); choose where decks are saved (Documents/Decks by default; macOS asks to allow access to Documents, say yes); your first deck (three example prompts, including one that hands over a spreadsheet's numbers); see it (the preview opens in the browser and updates as Claude edits; arrow keys, P for presenter view); share it (ask for an HTML export: one file in Decks/Exports that plays offline by double-click and can be emailed; or a PDF); Cowork (Customize, Plugins, Add marketplace, `steamfield/decks`, install Decks; keep the extension installed for previews and exports; give Cowork the same Decks folder); ChatGPT and Codex (ChatGPT chat cannot run Decks yet; the Codex desktop app with the Decks plugin can, link to agents.md); updating (download the new file and install it over the old one); troubleshooting (Claude says the folder can't be opened; a screenshot is slow the first time; the preview didn't open).
- `docs/guide/README.md`: add the page to its index. `docs/guide/cli.md`: add `decks mcp [--folder]` and document `--html` on `decks export`.
- `plugins/decks/skills/working-with-decks/SKILL.md`: a short section: when the Decks tools (`create_deck`, `write_file`, `check_deck`, `preview_deck`, `screenshot_slide`, `export_deck`) are available, use them instead of the CLI and file tools, and call `screenshot_slide` to see a slide before saying it is done.
- `plugins/decks/README.md`: one paragraph pointing Cowork users at the guide.
- Check the site builds the new page (`site/AGENTS.md` says the docs collection reads `docs/guide/*.md`); if it needs registering in a nav file, report the file and line instead of editing it.
- Follow the repo's prose rules (no em dashes, no hype); the `writer` skill's docs persona.
- Out of scope: screenshots in the guide, site landing changes.
- Done when: the site's docs build passes with the page (`cd site && bun run build` or its docs test), check-lane clean.

## Log

- Plan critique (opus): accepted 1 (hook fails open, CLAUDE_PROJECT_DIR), 2 (packagesDir under bun's linker, absolute tsx), 3 (fs.allow, render test), 4 (parallel create and open), 5 (ELECTRON_RUN_AS_NODE; folder prepared lazily so the Documents prompt surfaces), 6 (reserved names; check_deck checks the whole folder), 7 (server and command are scaffold wiring, done inline; hook decides lint scope), 8 (phase 3 owns the workflows, sized L, per-platform installs).
- Lanes 1a and 1b were first dispatched into worktrees cut from main (which had moved); recreated at ../decks-lane-1a and ../decks-lane-1b from the landing branch. check-lane uses base dedd232 (the plan commit after scaffold 2b1b5ef).
- Lane 1a accepted choices: decks.json written with `wx`; a link already pointing at packagesDir is kept; a plain file named node_modules is left; malformed decks.json is a DeckError naming the path.
- Lane 1a review: all five accepted (symlink escape, drive-relative path, nested dist/node_modules in listFiles, non-JSON stdout in the hook output, "" and "." and EISDIR, missing @throws); tests added in 9479c6b.
- Lane 1b accepted choices: reference topics match `^[a-z0-9-]+/references/[A-Za-z0-9-]+\.md$`; output after the URL is drained; render test passed without an fs.allow change, so dev/server.ts is untouched.
- Lane 1b review: all five accepted (open after close leaks a server, URL split across chunks, utf8 decoding, openUrl throwing, docs); test added in fe02fca.
- Phase 2 change: Chromium is installed on demand by capture.ts (Playwright's installer) instead of a system-Chrome fallback in browser.ts, which would break the existing no-Chromium tests and change CLI behavior.
- Gate flake: cli.test.ts "recovers after the next valid save" failed once in the full gate (watcher wait, 10 s) and never in 608 earlier logs; passed alone 3x, with the mcp and dev tests 3x, and in a full rerun. Logged, not changed.
- Claude Desktop's binary run with ELECTRON_RUN_AS_NODE=1 started the app, so its RunAsNode fuse is probably off. If Desktop runs extensions on that binary, every CLI child would start the app. Open risk, verified in the final exercise by installing the bundle; the fallback is running CLI work in-process.
- Phase 1 boundary review: #1-#5 fixed (console to stderr, signals and abort, per-deck load problems with chdir to the folder, mcp command tests, user-facing text); #6 adopted as runDecks(root, args, stdin, signal?) with a server-owned AbortController; #7 added to the lane 3a brief.
- Lane 2b review: all four accepted. Brief change: only the in-flight Chromium install is memoized (a later missing-Chromium failure installs again; Playwright skips a present browser). Install failures and aborts become DeckErrors a Desktop user can act on; lane 2b owns a new capture-install.test.ts.
- Lane 2a: the builder's NODE_ENV override was dropped (only needed because the test regex matched text inside inline scripts; the test now checks markup outside scripts). Review: public/ files referenced by the deck are inlined as data: URIs after the build (a small MIME map rather than a new dependency); --out to a directory is a DeckError; the plugin list derives from config's default. Web Workers stay separate files (guide-demos' graph falls back to a synchronous simulation); a known limit, noted in the guide.
- Lane 2b: added "(Chromium)" to the still-missing message so capture.test.ts's /Chromium/ holds; the shared-install test cannot observe a join directly and runs one extra CLI command before aborting.
- Lane 3b: PDFs from export_deck now pass --final (one page per slide), and the guide's PDF row says so; the guide sits under Getting started (site/src/lib/guide.ts). Exercise found `decks check`'s "slide name: <path>" gave no reason; it now says malformed or shared number.
- Lane 3a review: all accepted. The bundle is packed and tested in the read-only build job from the exact npm tarball; github-release only uploads (create, or upload --clobber on rerun). Native checks derive from the staging lockfile (natives.json in the bundle). Manifest tool text rewritten for non-technical readers.
- Rollout: releases/latest/download/decks.mcpb 404s until the first stable (non-rc) release built with this workflow; don't deploy the guide page before it.
