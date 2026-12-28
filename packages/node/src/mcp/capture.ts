/**
 * Screenshots, exports and layout inspection for the MCP server, with Playwright's Chromium
 * installed on demand the first time a capture needs it. Captures and builds run through the CLI;
 * Chromium can also be launched in this process to capture a build several times.
 */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import type { Browser } from "playwright-core";
import { launchBrowser, MissingChromiumError } from "../dev/browser";
import { DeckError } from "../dev/errors";
import { decksEnv, runDecks } from "./cli-runner";

/** What the CLI prints when Playwright's Chromium is missing (see dev/browser.ts). */
const missingChromium = "Chromium is not installed";

/** The size of every slide image the MCP server returns. */
export const imageSize = { width: 1280, height: 720 };

const stillMissing =
  "The browser engine for screenshots and PDFs (Chromium) is still missing after installing it. Restart Claude and try again; if it persists, reinstall the Decks extension.";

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
 * installs it (sharing an install already in flight) and runs once more.
 *
 * @throws {DeckError} Capture commands report CLI and installation failures to the caller.
 * @throws {Error} Cancelling a running CLI child rejects with Node's AbortError.
 */
export function createCapture(
  root: string,
  installChromium: () => Promise<void> = installPlaywrightChromium,
): {
  /** The slide at `click` as a 1280x720 PNG. */
  screenshot(deck: string, slide: number, click: number, signal?: AbortSignal): Promise<Buffer>;
  /**
   * Launches Chromium in this process; when it is missing, installs it (sharing an install in
   * flight) and launches once more. The caller closes the browser.
   * @throws {DeckError} If installation fails or Chromium remains unavailable.
   * @throws {Error} The abort reason or a different browser launch error.
   */
  launchChromium(signal?: AbortSignal): Promise<Browser>;
  /**
   * Builds `deck` into the empty directory `outDir` in a CLI child, with a relative base, for
   * a preview to serve.
   * @throws {DeckError} If the CLI build fails.
   * @throws {Error} Node's AbortError if the caller cancels the CLI build.
   */
  buildForCapture(deck: string, outDir: string, signal?: AbortSignal): Promise<void>;
  /** Writes `<root>/Exports/<deck>.<format>` and returns its absolute path. */
  exportDeck(deck: string, format: "html" | "pdf", signal?: AbortSignal): Promise<string>;
  /**
   * Runs `decks inspect --slide <slide> --every-click` on the deck as built in `outDir`. Findings
   * exit 1, so the exit code and output are returned rather than thrown.
   */
  inspectSlide(
    deck: string,
    slide: number,
    outDir: string,
    signal?: AbortSignal,
  ): Promise<{ code: number; output: string }>;
} {
  let installing: Promise<void> | undefined;

  /**
   * Joins the install in flight or starts one. Only the in-flight install is shared, so a later
   * capture that finds Chromium missing again installs again. An abort stops this caller's wait,
   * not the install other captures may share.
   */
  async function ensureChromium(signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    installing ??= installChromium().finally(() => {
      installing = undefined;
    });
    const installed = installing.catch((error: unknown) => {
      throw installFailure(error);
    });
    await untilAborted(installed, signal);
  }

  /**
   * Runs `decks <args>`; when the CLI lacked Chromium, installs it and runs once more.
   *
   * @throws {DeckError} When Chromium is still missing after the install, or the install fails.
   */
  async function runWithChromium(args: string[], signal?: AbortSignal) {
    const first = await runDecks(root, args, "", signal);
    if (first.code === 0 || !first.output.includes(missingChromium)) return first;
    await ensureChromium(signal);
    const retry = await runDecks(root, args, "", signal);
    // The CLI's own hint (npx playwright install) is no use to someone in Claude Desktop.
    if (retry.code !== 0 && retry.output.includes(missingChromium))
      throw new DeckError(stillMissing);
    return retry;
  }

  /**
   * Launches Chromium in this process; when it is missing, installs it and launches once more.
   *
   * @throws {DeckError} When Chromium is still missing after the install, or the install fails.
   */
  async function launchWithChromium(signal?: AbortSignal): Promise<Browser> {
    // Playwright cannot cancel launch. If cancellation wins, release the browser before
    // returning control so no caller has to adopt a cancelled request's resources.
    const launch = async () => {
      signal?.throwIfAborted();
      const browser = await launchBrowser();
      if (signal?.aborted) {
        await browser.close();
        signal.throwIfAborted();
      }
      return browser;
    };
    try {
      return await launch();
    } catch (cause) {
      if (!(cause instanceof MissingChromiumError)) throw cause;
    }
    await ensureChromium(signal);
    try {
      return await launch();
    } catch (cause) {
      if (cause instanceof MissingChromiumError)
        throw new DeckError(stillMissing, undefined, undefined, { cause });
      throw cause;
    }
  }

  /** Runs a capture command; a non-zero exit throws with the CLI's output. */
  async function runCapture(args: string[], signal?: AbortSignal): Promise<void> {
    const result = await runWithChromium(args, signal);
    if (result.code !== 0) throw captureError(args, result);
  }

  return {
    async screenshot(deck, slide, click, signal) {
      const dir = await mkdtemp(join(tmpdir(), "decks-shot-"));
      try {
        const out = join(dir, "slide.png");
        const size = ["--width", String(imageSize.width), "--height", String(imageSize.height)];
        await runCapture(
          ["shot", deck, String(slide), String(click), "--out", out, ...size],
          signal,
        );
        return await readFile(out);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
    launchChromium: launchWithChromium,
    async buildForCapture(deck, outDir, signal) {
      // The child keeps Vite's build output off the MCP stream. A relative base serves the
      // build from any preview URL; the build's own og.png capture only warns when it fails.
      const args = ["build", deck, "--out", outDir, "--base", "./"];
      const built = await runDecks(root, args, "", signal);
      if (built.code !== 0) throw captureError(args, built);
    },
    async exportDeck(deck, format, signal) {
      const out = join(root, "Exports", `${deck}.${format}`);
      await mkdir(dirname(out), { recursive: true });
      // A shared PDF is read, not presented: one page per slide at its last click.
      const kind = format === "html" ? ["--html"] : ["--final"];
      await runCapture(["export", deck, ...kind, "--out", out], signal);
      return out;
    },
    async inspectSlide(deck, slide, outDir, signal) {
      const args = ["inspect", deck, "--slide", String(slide), "--every-click", "--built", outDir];
      const { code, output } = await runWithChromium(args, signal);
      return { code, output };
    },
  };
}

/** Settles with `work`, or rejects with the signal's reason as soon as it aborts. */
export function untilAborted<T>(work: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return work;
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

/** A failed install as one actionable sentence, naming the installer's own reason. */
function installFailure(error: unknown): DeckError {
  const lines = (error instanceof Error ? error.message : String(error))
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const reason = lines.findLast((line) => line.startsWith("Error:")) ?? lines.at(-1) ?? "";
  return new DeckError(
    `Couldn't download the browser engine that screenshots and PDFs need (about 150 MB): ${reason.replace(/\.$/, "")}. Check the internet connection and try again.`,
    undefined,
    undefined,
    { cause: error },
  );
}

/** The CLI's output as the error, or its exit code when it printed nothing. */
function captureError(args: string[], result: { code: number; output: string }): DeckError {
  const output = result.output.trim();
  return new DeckError(output || `decks ${args.join(" ")} exited with code ${result.code}.`);
}
