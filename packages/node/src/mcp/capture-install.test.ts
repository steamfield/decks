import { mkdtemp, rm } from "node:fs/promises";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { DeckError } from "../dev/errors";
import { repoPath } from "../dev/server.test-support";
import { createCapture } from "./capture";
import { runDecks } from "./cli-runner";
import { folderWithDeck } from "./mcp.test-support";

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
