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

Scaffold: 31ed198329394a5714451493fa5a3bc5c10bc7d2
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
| a | M | packages/node/src/mcp/workspace.ts, packages/node/src/mcp/files.ts | contracts, packages/node/src/cli/commands/hook.ts, packages/node/src/cli/registry.ts | packages/node/src/mcp/workspace.test.ts, packages/node/src/mcp/files.test.ts | opus | running | deliver/desktop-extension-1a | workspace and files tests pass, typecheck clean |
| b | M | packages/node/src/mcp/preview.ts, packages/node/src/mcp/guide.ts, packages/node/src/dev/server.ts | contracts, packages/node/src/cli/cli-process.test-support.ts, packages/node/src/cli/commands/init.ts | packages/node/src/mcp/preview.test.ts, packages/node/src/mcp/guide.test.ts | opus | running | deliver/desktop-extension-1b | preview and guide tests pass, typecheck clean |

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

Demo: ask the server for `screenshot_slide` and `export_deck` on a new deck; open `Exports/<deck>.html` from Finder by double-click.
Depends on: phase 1

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | M | packages/node/src/cli/commands/export.ts, packages/node/src/dev/server.ts | contracts | | opus | pending | | html export tests pass |
| b | M | packages/node/src/dev/browser.ts, packages/node/src/mcp/capture.ts | contracts | | opus | pending | | capture and browser tests pass |

(Test cases and briefs written during phase 1.)

### Phase 3: the bundle, release and the install guide

Demo: `bun run pack:mcpb` writes `dist/decks.mcpb`; drag it into Claude Desktop; follow `docs/guide/claude-desktop.md`.
Depends on: phase 2

| Lane | Size | Owns files | Reads | Tests | Model | Status | Branch | Done when |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a | L | scripts/pack-mcpb.mjs, scripts/mcpb-e2e.mjs, packages/decks/mcpb/, .github/workflows/release.yml, .github/workflows/check.yml | contracts, scripts/tarball-e2e.mjs | | opus | pending | | pack and its e2e pass; per-platform native installs merged into one bundle |
| b | M | docs/guide/claude-desktop.md, plugins/decks/skills/working-with-decks/SKILL.md | contracts, docs/guide/agents.md | | opus | pending | | guide reviewed, site docs build |

(Test cases and briefs written during phase 2.)

## Log

- Plan critique (opus): accepted 1 (hook fails open, CLAUDE_PROJECT_DIR), 2 (packagesDir under bun's linker, absolute tsx), 3 (fs.allow, render test), 4 (parallel create and open), 5 (ELECTRON_RUN_AS_NODE; folder prepared lazily so the Documents prompt surfaces), 6 (reserved names; check_deck checks the whole folder), 7 (server and command are scaffold wiring, done inline; hook decides lint scope), 8 (phase 3 owns the workflows, sized L, per-platform installs).
