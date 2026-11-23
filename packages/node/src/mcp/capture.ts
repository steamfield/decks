/**
 * Screenshots and exports for the MCP server, run through the CLI, with Playwright's Chromium
 * installed on demand the first time a capture needs it.
 */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { DeckError } from "../dev/errors";
import { decksEnv, runDecks } from "./cli-runner";

/** What the CLI prints when Playwright's Chromium is missing (see dev/browser.ts). */
const missingChromium = "Chromium is not installed";

/** Installs Playwright's Chromium with Playwright's own installer, in a child process. */
export async function installPlaywrightChromium(): Promise<void> {
  const packageDir = dirname(
    createRequire(import.meta.url).resolve("playwright-core/package.json"),
  );
  const installer = spawn(process.execPath, [join(packageDir, "cli.js"), "install", "chromium"], {
    env: decksEnv(),
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  installer.stdout.on("data", (chunk) => {
    output += String(chunk);
  });
  installer.stderr.on("data", (chunk) => {
    output += String(chunk);
  });
  const [code] = await once(installer, "close");
  if (code !== 0)
    throw new Error(
      `Installing Chromium failed (exit ${code}): ${stripVTControlCharacters(output).trim()}`,
    );
}

/** The reveal command for the current platform. */
function revealCommand(path: string): { command: string; args: string[] } {
  if (process.platform === "darwin") return { command: "open", args: ["-R", path] };
  if (process.platform === "win32") return { command: "explorer", args: [`/select,${path}`] };
  return { command: "xdg-open", args: [dirname(path)] };
}

/** Shows `path` in Finder or Explorer (the parent folder elsewhere); failures are ignored. */
export function revealInFileManager(path: string): void {
  const { command, args } = revealCommand(path);
  const opener = spawn(command, args, {
    detached: true,
    stdio: "ignore",
    // Explorer parses `/select,<path>` itself and rejects the quoting Node would add.
    windowsVerbatimArguments: true,
  });
  // The path is also returned to the client, so a machine without a file manager still has it.
  opener.on("error", () => {});
  opener.unref();
}

/**
 * Captures for the decks folder `root`. A capture that fails because Chromium is missing
 * installs it once per instance and runs again.
 *
 * @throws {DeckError} From either method, with the CLI's output, when the capture fails.
 */
export function createCapture(
  root: string,
  installChromium: () => Promise<void> = installPlaywrightChromium,
): {
  /** The slide at `click` as a 1280x720 PNG. */
  screenshot(deck: string, slide: number, click: number, signal?: AbortSignal): Promise<Buffer>;
  /** Writes `<root>/Exports/<deck>.<format>` and returns its absolute path. */
  exportDeck(deck: string, format: "html" | "pdf", signal?: AbortSignal): Promise<string>;
} {
  let installing: Promise<void> | undefined;

  /** One install per instance; a failed one is forgotten so a later capture can try again. */
  function ensureChromium(): Promise<void> {
    installing ??= installChromium().catch((error: unknown) => {
      installing = undefined;
      throw error;
    });
    return installing;
  }

  /** Runs `decks <args>`, installing Chromium and running once more if the CLI lacked it. */
  async function runCapture(args: string[], signal?: AbortSignal): Promise<void> {
    const first = await runDecks(root, args, "", signal);
    if (first.code === 0) return;
    if (!first.output.includes(missingChromium)) throw captureError(args, first);
    await ensureChromium();
    const retry = await runDecks(root, args, "", signal);
    if (retry.code !== 0) throw captureError(args, retry);
  }

  return {
    async screenshot(deck, slide, click, signal) {
      const dir = await mkdtemp(join(tmpdir(), "decks-shot-"));
      try {
        const out = join(dir, "slide.png");
        const size = ["--width", "1280", "--height", "720"];
        await runCapture(
          ["shot", deck, String(slide), String(click), "--out", out, ...size],
          signal,
        );
        return await readFile(out);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
    async exportDeck(deck, format, signal) {
      const out = join(root, "Exports", `${deck}.${format}`);
      await mkdir(dirname(out), { recursive: true });
      const html = format === "html" ? ["--html"] : [];
      await runCapture(["export", deck, ...html, "--out", out], signal);
      return out;
    },
  };
}

/** The CLI's output as the error, or its exit code when it printed nothing. */
function captureError(args: string[], result: { code: number; output: string }): DeckError {
  const output = result.output.trim();
  return new DeckError(output || `decks ${args.join(" ")} exited with code ${result.code}.`);
}
