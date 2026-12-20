import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { deckServer } from "./deck-server";
import { galleryPreview } from "./motion-gallery";

export default async function setup() {
  const dir = resolve("examples/basic");
  await rm(resolve(dir, "node_modules/.vite"), { recursive: true, force: true });
  const browser = await chromium.launch();
  const server = await deckServer(browser, dir).finally(() => browser.close());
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
