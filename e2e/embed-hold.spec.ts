/** The embed host must hear where a viewer landed after cancelling a pending command. */
import { expect } from "@playwright/test";
import { boot } from "./fixtures/embed.fixture";
import { lastSlide, test } from "./fixtures/transitions";

test("Home cancels a held go without reporting its destination as settled", async ({ page }) => {
  const gate = Promise.withResolvers<void>();
  await page.route(
    (url) => url.pathname === `/${lastSlide.file}`,
    async (route) => {
      await gate.promise;
      await route.continue();
    },
  );
  await page.route("**/embed-host.html*", (route) =>
    route.fulfill({ path: "e2e/fixtures/embed-host.html" }),
  );
  try {
    await boot(page, "/", "/?decks-bridge=1#/1");
    const frame = page.frame({ url: (url) => url.searchParams.has("decks-bridge") });
    if (!frame) throw new Error("No deck frame");
    const start = await page.evaluate((slide) => {
      window.sendEmbed({ type: "decks:cmd", cmd: "go", requestId: 1, slide });
      return window.embedMessages.length;
    }, lastSlide.no);
    await page.waitForFunction(() =>
      window.embedMessages.some((m) => m.requestId === 1 && m.settled === false),
    );
    await frame.getByRole("heading", { name: "Motion", exact: true }).click();
    await page.keyboard.press("Home");
    await expect.poll(() => new URL(frame.url()).hash).toBe("#/1");
    gate.resolve();
    await frame.evaluate((no) => window.__deck?.preload(no), lastSlide.no);
    await page.waitForFunction(
      (i) => window.embedMessages.slice(i).some((m) => m.settled === true),
      start,
    );
    expect(
      await page.evaluate(
        (i) =>
          window.embedMessages
            .slice(i)
            .filter((m) => m.settled === true)
            .map((m) => m.slide),
        start,
      ),
    ).toEqual([1]);
  } finally {
    gate.resolve();
  }
});
