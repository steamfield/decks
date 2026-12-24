import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { deckServer } from "./deck-server";
import { galleryPreview } from "./motion-gallery";

// Several workers serve these at once. Vite servers that fill one empty dependency cache together can
// leave a page waiting for good, and a server that fills one holds two gigabytes until it exits.
const sharedDecks = ["examples/motion", "examples/parity", "examples/data-templates"];

export default async function setup() {
  const dir = resolve("examples/basic");
  await rm(resolve(dir, "node_modules/.vite"), { recursive: true, force: true });
  const browser = await chromium.launch();
  const fillCache = async (shared: string) => (await deckServer(browser, shared)).close();
  const [server] = await Promise.all([
    deckServer(browser, dir),
    ...sharedDecks.map(fillCache),
  ]).finally(() => browser.close());
  try {
    const gallery = await galleryPreview();
    process.env.DECK_E2E_URL = server.url;
    process.env.DECK_GALLERY_URL = gallery.url;
    return async () => {
      await Promise.all([server.close(), gallery.close()]);
    };
  } catch (cause) {
    await server.close();
    throw cause;
  }
}
