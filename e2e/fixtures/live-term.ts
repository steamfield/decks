import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";
import { dev, loadDeck } from "@steamfield/decks/node";
import { test as base } from "./deck.fixture";

const hasZsh = spawnSync("zsh", ["--version"]).status === 0;

export const test = base.extend<{ liveServer: Awaited<ReturnType<typeof dev>> }>({
  liveServer: async ({ browser }, use) => {
    const server = await dev(await loadDeck(resolve("examples/terminal")), {
      port: 0,
      liveTerm: true,
    });
    try {
      // Match deckServer's warm-up: compile the lazy host before a throttled test starts.
      const page = await browser.newPage();
      try {
        await page.goto(server.url);
        await liveTerminal(page).waitFor();
      } finally {
        await page.close();
      }
      await use(server);
    } finally {
      await server.close();
    }
  },
});

test.beforeEach(() => {
  test.skip(!hasZsh, "Live terminal browser tests require zsh on PATH");
});

/** The live shell, distinct from the recorded fallback. */
export const liveTerminal = (page: Page) =>
  page.getByRole("application", { name: "Live terminal" });

/** Exclude the hidden glyphs xterm uses to measure its font. */
export const shellRows = (page: Page) =>
  liveTerminal(page).getByText(/\S/).filter({ visible: true });

/**
 * The application includes a scrollbar. Its grid and empty rows (including the hidden
 * replay before the first prompt) have neither roles nor text to measure independently.
 */
export function terminalGrid(terminal: Locator) {
  return {
    screen: terminal.locator(".xterm-screen"),
    rows: terminal.locator(".xterm-rows > *"),
  };
}

/** Opens the live server's deck in a window and waits for the shell to be on screen. */
export async function openLive(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByLabel("Terminal status")).toHaveText("Live");
}
