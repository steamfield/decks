/** A real Vite deck with a paused page clock for interruption tests. */
import { test as base } from "../deck.fixture";
export const test = base.extend<
  { openChange: (slide?: number, mode?: string) => Promise<void> },
  { liveURL: string }
>({
  liveURL: [
    async ({ deckServer }, use) => {
      const server = await deckServer("e2e/fixtures/live-change");
      try {
        await use(server.url);
      } finally {
        await server.close();
      }
    },
    { scope: "worker" },
  ],
  viewport: { width: 1920, height: 1080 },
  baseURL: async ({ liveURL }, use) => use(liveURL),
  openChange: async ({ page, motionClock }, use) => {
    await page.route("**/clip.mp4", (route) =>
      route.fulfill({ path: "examples/parity/public/clip.mp4" }),
    );
    await use(async (slide = 1, mode = "") => {
      await page.goto(`/?mode=${mode}#/${slide}`);
      await page.waitForFunction(() => !!window.__deck);
      await page.evaluate(async () => {
        await Promise.all([2, 5, 8, 10].map((n) => window.__deck?.preload(n)));
        await window.__deck?.settled();
      });
      await motionClock.pauseAt();
    });
  },
});
