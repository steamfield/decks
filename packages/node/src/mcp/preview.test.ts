import { describe, expect, test } from "vitest";
import { launchBrowser } from "../dev/browser";
import { DeckError } from "../dev/errors";
import { skipBrowserTests } from "../dev/server.test-support";
import { folderWithDeck, outsideFolder } from "./mcp.test-support";
import { createPreviews } from "./preview";

// A preview starts a real dev server for a deck in a fresh folder, whose optimizer runs once.
const timeout = 60_000;

async function previewsFor(root: string) {
  const opened: string[] = [];
  const previews = createPreviews(root, (url) => opened.push(url));
  return { previews, opened };
}

describe("createPreviews", () => {
  test(
    "serves a deck, reuses the server on a second open and opens the URL each time",
    async ({ onTestFinished }) => {
      const root = await folderWithDeck();
      const { previews, opened } = await previewsFor(root);
      onTestFinished(() => previews.close());
      const url = await previews.open("talk");
      expect(url).toMatch(/^http:\/\//);
      expect((await fetch(url)).status).toBe(200);
      expect(await previews.open("talk")).toBe(url);
      expect(opened).toEqual([url, url]);
    },
    timeout,
  );

  test(
    "starts one server when the same deck is opened twice at once",
    async ({ onTestFinished }) => {
      const root = await folderWithDeck();
      const { previews, opened } = await previewsFor(root);
      onTestFinished(() => previews.close());
      const [first, second] = await Promise.all([previews.open("talk"), previews.open("talk")]);
      expect(second).toBe(first);
      expect(opened).toEqual([first, first]);
    },
    timeout,
  );

  test.skipIf(skipBrowserTests)(
    "renders the deck with the framework's assets, which live outside the folder",
    async ({ onTestFinished }) => {
      const root = await folderWithDeck(
        { "slides/01-cover.mdx": "# Quarterly review\n" },
        "talk",
        await outsideFolder(),
      );
      const { previews } = await previewsFor(root);
      onTestFinished(() => previews.close());
      const url = await previews.open("talk");
      const browser = await launchBrowser();
      onTestFinished(() => browser.close());
      const page = await browser.newPage();
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await page.goto(url);
      await page.waitForFunction(
        "window.__deck !== undefined && window.__deck.settled().then(() => true)",
      );
      expect(await page.getByRole("heading", { name: "Quarterly review" }).count()).toBe(1);
      expect(errors).toEqual([]);
    },
    timeout,
  );

  test(
    "stops every server on close",
    async () => {
      const root = await folderWithDeck();
      const { previews } = await previewsFor(root);
      const url = await previews.open("talk");
      await previews.close();
      await expect(fetch(url)).rejects.toThrow();
    },
    timeout,
  );

  test("refuses to start a preview once closed", async () => {
    const root = await folderWithDeck();
    const { previews, opened } = await previewsFor(root);
    await previews.close();
    await expect(previews.open("talk")).rejects.toThrow(DeckError);
    expect(opened).toEqual([]);
  });

  test(
    "reports the CLI's error when the dev server exits before serving",
    async () => {
      const root = await folderWithDeck();
      const { previews, opened } = await previewsFor(root);
      const open = previews.open("missing");
      await expect(open).rejects.toThrow(DeckError);
      await expect(open).rejects.toThrow(/missing/);
      expect(opened).toEqual([]);
    },
    timeout,
  );
});
