import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { filmDeck, layoutDeck } from "../packages/node/src/dev/capture-decks.test-support";
import { sceneDeck } from "../packages/node/src/dev/scene-decks.test-support";
import { fixture, skipBrowserTests } from "../packages/node/src/dev/server.test-support";
import { build, loadDeck } from "../packages/node/src/index";

/** Finish the production builds before the capture suites start launching browsers. */
export default async function setup(project: TestProject) {
  if (skipBrowserTests) return;
  const cleanups: (() => Promise<void>)[] = [];
  const cleanup = () => Promise.all(cleanups.map((close) => close()));
  async function prepare(files: Record<string, string>) {
    const { dir } = await fixture((close) => cleanups.push(close), files);
    const outDir = join(dir, "site");
    await build(await loadDeck(dir), { outDir, base: "./", ogImage: false });
    return outDir;
  }
  try {
    const film = await prepare(filmDeck());
    const layout = await prepare(layoutDeck);
    const scenes = await prepare(sceneDeck());
    project.provide("captureDecks", { film, layout, scenes });
  } catch (cause) {
    await cleanup();
    throw cause;
  }
  return async () => {
    await cleanup();
  };
}
