import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { promisify } from "node:util";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { DeckError } from "../dev/errors";
import { repoPath } from "../dev/server.test-support";
import { createCapture, untilAborted } from "./capture";
import { folderWithDeck, scratch } from "./mcp.test-support";

// Each capture starts the CLI in a child before it finds Chromium missing.
const timeout = 60_000;
const deck = { "slides/01-cover.mdx": "# Quarterly review\n", "slides/02-next.mdx": "# Next\n" };

/** A decks folder whose CLI children find no Playwright browsers. */
async function folderWithoutChromium() {
  const root = await folderWithDeck(deck);
  const empty = await mkdtemp(repoPath(".tmp/no-browsers-"));
  onTestFinished(() => rm(empty, { recursive: true, force: true }));
  vi.stubEnv("PLAYWRIGHT_BROWSERS_PATH", empty);
  onTestFinished(() => {
    vi.unstubAllEnvs();
  });
  return root;
}

/** An install that records each call and never finishes, as a slow download would. */
function stalledInstall() {
  const installs: string[] = [];
  const install = () => {
    installs.push("chromium");
    return new Promise<void>(() => {});
  };
  return { installs, install };
}

describe("installing Chromium for a capture", () => {
  test(
    "reports a failed install plainly and installs again on the next capture",
    async () => {
      const root = await folderWithoutChromium();
      const installs: string[] = [];
      const capture = createCapture(root, async () => {
        installs.push("chromium");
        throw new Error(
          "Installing Chromium failed (exit 1): Downloading Chromium 140.0\nError: getaddrinfo ENOTFOUND cdn.playwright.dev\n    at download (lib/server/registry.js:12:3)",
        );
      });
      const first = capture.screenshot("talk", 1, 0);
      await expect(first).rejects.toThrow(DeckError);
      await expect(first).rejects.toThrow(
        "Couldn't download the browser engine that screenshots and PDFs need (about 150 MB): Error: getaddrinfo ENOTFOUND cdn.playwright.dev. Check the internet connection and try again.",
      );
      await expect(capture.screenshot("talk", 1, 0)).rejects.toThrow("browser engine");
      expect(installs).toEqual(["chromium", "chromium"]);
    },
    timeout,
  );

  test(
    "stops waiting for an install when the capture is cancelled",
    async () => {
      const root = await folderWithoutChromium();
      const { installs, install } = stalledInstall();
      const controller = new AbortController();
      const shot = createCapture(root, install).screenshot("talk", 1, 0, controller.signal);
      await vi.waitFor(() => expect(installs).toEqual(["chromium"]), { timeout: 30_000 });
      const reason = new Error("cancelled by the client");
      controller.abort(reason);
      await expect(shot).rejects.toBe(reason);
    },
    timeout,
  );
});

test("a cancelled review rejects before starting its browser or waiting on a shared install", async () => {
  const reason = new Error("Review cancelled");
  const signal = AbortSignal.abort(reason);
  const capture = createCapture(await scratch());
  await expect(capture.launchChromium(signal).then((browser) => browser.close())).rejects.toThrow(
    "Review cancelled",
  );
  await expect(untilAborted(Promise.resolve(), signal)).rejects.toThrow("Review cancelled");
});

test("a review reports Chromium still missing when installation leaves the browser cache empty", async () => {
  // Playwright reads its cache path at import time. Isolate that environment in a fresh process.
  const empty = await scratch();
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      "--import",
      "tsx",
      "--conditions=@steamfield/decks/source",
      "--input-type=module",
      "--eval",
      `
      import { createCapture } from "./packages/node/src/mcp/capture.ts";
      const capture = createCapture(process.cwd(), async () => console.log("installing"));
      try {
        const browser = await capture.launchChromium();
        await browser.close();
      } catch (error) {
        console.log(error.message);
      }
    `,
    ],
    { cwd: repoPath(), env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: empty } },
  );
  expect(stdout.trim().split("\n")).toEqual([
    "installing",
    "The browser engine for screenshots and PDFs (Chromium) is still missing after installing it. Restart Claude and try again; if it persists, reinstall the Decks extension.",
  ]);
});
