import { expect, type Page } from "@playwright/test";
import { loadDeck } from "@steamfield/decks/node";
import { test as base } from "./deck.fixture";

import { kitFixture } from "./kit.fixture";

export const test = base.extend<object, { motionURL: string }>({
  motionURL: [
    async ({ browserName, deckServer }, use) => {
      const server = await deckServer(await loadDeck("examples/motion", `motion-${browserName}`));
      try {
        await use(server.url);
      } finally {
        await server.close();
      }
    },
    { scope: "worker" },
  ],
  baseURL: async ({ motionURL }, use) => {
    await use(motionURL);
  },
  viewport: { width: 1920, height: 1080 },
  page: async ({ page, context }, use) => {
    const errors: string[] = [];
    function watch(observed: Page) {
      observed.on("pageerror", (error) => errors.push(error.message));
      observed.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
    }
    watch(page);
    context.on("page", watch);
    await use(page);
    context.off("page", watch);
    expect(errors).toEqual([]);
  },
});

/** Finish writing a read-only kit deck before Vite caches the entry and its setup import. */
export function templateTest(slides: string[], files: Record<string, string> = {}) {
  return test.extend<object, { motionURL: string }>({
    motionURL: [
      async ({ deckServer }, use) => {
        const sources = slides.map((body, index) => [
          `slides/${String(index + 1).padStart(2, "0")}-example.mdx`,
          body,
        ]);
        const server = await kitFixture(deckServer, { ...Object.fromEntries(sources), ...files });
        try {
          await use(server.url);
        } finally {
          await server.close();
        }
      },
      { scope: "worker" },
    ],
  });
}
