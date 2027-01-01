import type { Browser } from "@playwright/test";
import { dev, loadDeck, type ResolvedDeck } from "@steamfield/decks/node";
import { settled } from "./deck-driver";

/**
 * Serves a deck with its slides held still, so a test can measure them in live motion. A test about
 * the drift itself serves a deck whose `htmlAttrs` set `data-deck-drift` to something other than "off".
 *
 * @param query - Added to the URL the deck is first opened at, such as `?motion=instant`.
 */
export async function deckServer(browser: Browser, dir: string | ResolvedDeck, query = "") {
  const deck = typeof dir === "string" ? await loadDeck(dir) : dir;
  const htmlAttrs = { "data-deck-drift": "off", ...deck.config.htmlAttrs };
  const server = await dev({ ...deck, config: { ...deck.config, htmlAttrs } }, { port: 0 });
  const page = await browser.newPage().catch(async (cause: unknown) => {
    await server.close();
    throw cause;
  });
  try {
    await page.goto(server.url + query);
    // Import failures can prevent mount; they are a supported fixture input too.
    await page.waitForFunction(
      () =>
        window.__deck !== undefined || Boolean(document.querySelector("#deck-root")?.textContent),
    );
    if (await page.evaluate(() => Boolean(window.__deck))) await settled(page);
    return server;
  } catch (cause) {
    await server.close();
    throw cause;
  } finally {
    await page.close();
  }
}
