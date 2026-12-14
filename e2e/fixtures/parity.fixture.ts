import { loadDeck, scanSlides } from "@steamfield/decks/node";
import { test as base } from "./deck.fixture";

const deckDir = "examples/parity";
const slides = await scanSlides(await loadDeck(deckDir));

/** Serves `examples/parity` once per worker at a 1920 by 1080 viewport. */
export const test = base.extend<object, { parityURL: string }>({
  parityURL: [
    async ({ browserName, deckServer }, use) => {
      const server = await deckServer(await loadDeck(deckDir, `parity-${browserName}`));
      try {
        await use(server.url);
      } finally {
        await server.close();
      }
    },
    { scope: "worker" },
  ],
  baseURL: async ({ parityURL }, use) => use(parityURL),
  viewport: { width: 1920, height: 1080 },
});

/**
 * The number of the fixture slide whose file is `NN-<name>.mdx`.
 *
 * @throws {Error} When no slide has that name.
 */
export function slideNo(name: string): number {
  const slide = slides.find(({ meta }) => meta.id.replace(/^\d+-/, "") === name);
  if (!slide) throw new Error(`No parity fixture slide named "${name}"`);
  return slide.meta.no;
}
