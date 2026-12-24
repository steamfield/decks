import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { DeckError } from "../dev/errors";
import { repoPath, skipBrowserTests } from "../dev/server.test-support";
import { createCapture } from "./capture";
import { folderWithDeck } from "./mcp.test-support";

// Each capture builds the deck in a CLI child before it opens Chromium.
const timeout = 60_000;
const deck = { "slides/01-cover.mdx": "# Quarterly review\n", "slides/02-next.mdx": "# Next\n" };

function noInstall() {
  const installs: string[] = [];
  return { installs, install: async () => void installs.push("chromium") };
}

describe.skipIf(skipBrowserTests)("createCapture with Chromium installed", () => {
  test(
    "exports a PDF into the folder's Exports directory",
    async () => {
      const root = await folderWithDeck(deck);
      const path = await createCapture(root, noInstall().install).exportDeck("talk", "pdf");
      expect(path).toBe(join(root, "Exports", "talk.pdf"));
      expect((await readFile(path, "latin1")).startsWith("%PDF-")).toBe(true);
    },
    timeout,
  );
});

describe("createCapture", () => {
  test(
    "installs Chromium once when it is missing, retries, and reports a capture that still fails",
    async ({ onTestFinished }) => {
      const root = await folderWithDeck(deck);
      const empty = await mkdtemp(repoPath(".tmp/no-browsers-"));
      onTestFinished(() => rm(empty, { recursive: true, force: true }));
      vi.stubEnv("PLAYWRIGHT_BROWSERS_PATH", empty);
      onTestFinished(() => {
        vi.unstubAllEnvs();
      });
      const { installs, install } = noInstall();
      const shot = createCapture(root, install).screenshot("talk", 1, 0);
      await expect(shot).rejects.toThrow(DeckError);
      await expect(shot).rejects.toThrow(/Chromium/);
      expect(installs).toEqual(["chromium"]);
    },
    timeout,
  );
});
