/** Serve the square deck once per worker. */
import { test as base } from "../deck.fixture";

/** Runs the usual deck driver against the live canvas fixture. */
export const test = base.extend<object, { canvasURL: string }>({
  canvasURL: [
    async ({ deckServer }, use) => {
      const server = await deckServer("e2e/fixtures/live-canvas");
      await use(server.url);
    },
    { scope: "worker" },
  ],
  baseURL: async ({ canvasURL }, use) => use(canvasURL),
});
