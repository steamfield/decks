/** A web font arriving while a slide opens is loading, not motion. */
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Browser, Page } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveDeck } from "../cli/registry";
import { launchBrowser, openPreviewPage, startPreview } from "./browser";
import { traceStep } from "./motion-trace";
import { startOf } from "./play-step";
import { build } from "./server";
import { fixture, skipBrowserTests } from "./server.test-support";
import { installStepClock } from "./step-clock";

const inter = fileURLToPath(
  new URL("../../../kit/src/styles/fonts/inter-latin-wght-normal.woff2", import.meta.url),
);

/** Answers the font only after the page has answered a run of questions, so never at once. */
async function serveFont(page: Page) {
  await page.route("https://fonts.example/late.woff2", async (route) => {
    for (let i = 0; i < 40; i++) await page.evaluate("performance.now()");
    await route.fulfill({
      path: inter,
      contentType: "font/woff2",
      headers: { "access-control-allow-origin": "*" },
    });
  });
}

describe.skipIf(skipBrowserTests)("a slide whose font is still loading", () => {
  let browser: Browser;
  let preview: Awaited<ReturnType<typeof startPreview>>;
  const cleanups: (() => Promise<void>)[] = [];
  beforeAll(async () => {
    const { dir } = await fixture((cleanup) => cleanups.push(cleanup), {
      "styles/index.css":
        '@font-face{font-family:late;src:url("https://fonts.example/late.woff2")}',
      "slides/01-first.mdx": `<h1 style={{fontFamily:"late, monospace"}}>A still title</h1>`,
    });
    const { deck } = await resolveDeck(dir);
    const out = join(dir, "dist");
    await build(deck, { outDir: out, base: "./", ogImage: false });
    preview = await startPreview(out, "./");
    cleanups.push(preview.close);
    browser = await launchBrowser();
    cleanups.push(() => browser.close());
  }, 60_000);
  afterAll(async () => {
    for (const cleanup of cleanups.reverse()) await cleanup();
  });

  it("shows no change in its title once it arrives", async () => {
    const opening = { slide: 1, click: 0 };
    const step = { from: opening, to: opening };
    const capture = await openPreviewPage(
      browser,
      preview,
      startOf(step),
      undefined,
      async (page) => {
        await serveFont(page);
        await installStepClock(page);
      },
    );
    try {
      const asked = capture.page.waitForRequest("https://fonts.example/late.woff2");
      const { tracks } = await traceStep(capture.page, step);
      await asked;
      expect(tracks).toEqual([]);
    } finally {
      await capture.close();
    }
  });
});
