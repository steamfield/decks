import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "playwright-core";
import { createServer, defaultClientConditions, type Logger, type ViteDevServer } from "vite";
import { afterAll, beforeAll, expect, inject, onTestFinished, vi } from "vitest";
import { cliProcess } from "../cli/cli-process.test-support";
import { loadDeck, type ResolvedDeck, reactDecks, scanSlides } from "../index";
import { launchBrowser, openPreviewPage, startPreview } from "./browser";

declare module "vitest" {
  export interface ProvidedContext {
    builtPackage: string;
    captureDecks: { film: string; layout: string; scenes: string };
  }
}

/** The checkout root, derived from this file so tests do not depend on the process cwd. */
const repoRoot = fileURLToPath(new URL("../../../../", import.meta.url));

/** An absolute path inside the checkout. */
export const repoPath = (...parts: string[]) => resolve(repoRoot, ...parts);

/**
 * True when `DECKS_SKIP_BROWSER_TESTS=1` asks for the Chromium groups to be skipped. Under CI the
 * variable is an error: a leaked setting would report whole groups green with no assertions.
 */
export const skipBrowserTests = (() => {
  if (process.env.DECKS_SKIP_BROWSER_TESTS !== "1") return false;
  if (process.env.CI)
    throw new Error(
      "DECKS_SKIP_BROWSER_TESTS=1 is set while CI is set, which would skip every browser test silently. Unset DECKS_SKIP_BROWSER_TESTS.",
    );
  return true;
})();

export const testVite = {
  optimizeDeps: { noDiscovery: true, include: [] },
  resolve: { conditions: ["@steamfield/decks/source", ...defaultClientConditions] },
};

export function cli(cwd: string, args: string[]) {
  const process = cliProcess(
    repoPath("node_modules/.bin/tsx"),
    ["--conditions=@steamfield/decks/source", repoPath("packages/node/src/cli/cli.ts"), ...args],
    // NODE_NO_WARNINGS keeps a Node version's deprecation lines out of exact stderr assertions.
    { cwd, env: { ...globalThis.process.env, NO_COLOR: "1", NODE_NO_WARNINGS: "1" } },
  );
  onTestFinished(process.close);
  return process;
}

export const waitForWatcher = (assertion: () => void | Promise<void>) =>
  vi.waitFor(assertion, { timeout: 10_000 });

export async function fixture(
  cleanup: (callback: () => Promise<void>) => void,
  files: Record<string, string> = {},
) {
  const root = repoPath(".tmp");
  await mkdir(root, { recursive: true });
  const dir = await mkdtemp(join(root, "node-"));
  // A test that replaces deck.config.ts drops the fixture's optimizer setting, and Vite's
  // optimizer can still be writing its cache after the server closes: rm retries ENOTEMPTY.
  cleanup(() => rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  await mkdir(join(dir, "node_modules/@react-decks"), { recursive: true });
  for (const name of ["node", "runtime", "motion"])
    await symlink(repoPath("packages", name), join(dir, "node_modules/@react-decks", name), "dir");
  const put = async (file: string, text: string) => {
    await mkdir(dirname(join(dir, file)), { recursive: true });
    await writeFile(join(dir, file), text);
  };
  for (const [file, text] of Object.entries({
    "package.json": '{ "private": true, "type": "module" }',
    "deck.config.ts": `export default ${JSON.stringify({ title: "Test deck", vite: testVite })};`,
    "slides/01-first.mdx": "# First slide",
    ...files,
  }))
    await put(file, text);
  return { dir, put };
}

export async function testServer(deck: ResolvedDeck, customLogger?: Logger) {
  const server = await createServer({
    configFile: false,
    plugins: reactDecks(deck),
    ...testVite,
    server: { port: 0 },
    logLevel: "silent",
    ...(customLogger && { customLogger }),
  });
  onTestFinished(() => server.close());
  return server;
}

export async function serve(files: Record<string, string> = {}, customLogger?: Logger) {
  const markers = Array.from({ length: 16 }, (_, index) => `sentinel-${index}.css`);
  const deck = await fixture(onTestFinished, {
    ...Object.fromEntries(markers.map((file) => [file, "body { --sentinel: 0; }"])),
    ...files,
  });
  const server = await testServer(await loadDeck(deck.dir), customLogger);
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (!url) throw new Error("No Vite URL");
  const get = async (path: string) => {
    const response = await fetch(new URL(path, url));
    const text = await response.text();
    expect(response.status, text).toBe(200);
    return text;
  };
  const socket = new WebSocket(
    `${url.replace("http", "ws")}?token=${server.config.webSocketToken}`,
    "vite-hmr",
  );
  const messages: string[] = [];
  socket.addEventListener("message", (event) => messages.push(String(event.data)));
  onTestFinished(() => socket.close());
  await waitForWatcher(() =>
    expect(messages.some((message) => message.includes('"type":"connected"'))).toBe(true),
  );
  await waitForWatcher(() =>
    expect(server.watcher.getWatched()[join(deck.dir, "slides")]).toContain("01-first.mdx"),
  );
  for (const file of markers) await get(`/${file}`);
  await waitForWatcher(() =>
    expect(server.watcher.getWatched()[deck.dir]).toEqual(expect.arrayContaining(markers)),
  );
  let sentinel = 0;
  async function checkpoint() {
    // Call after the edit's acknowledgement; the CSS update is a later watcher event.
    await sentinelUpdate();
  }
  async function sentinelUpdate() {
    const file = markers[sentinel++];
    if (!file) throw new Error("The four-edit HMR fixture has no unused checkpoint marker");
    const start = messages.length;
    await deck.put(file, "body { --sentinel: 1; }");
    await waitForWatcher(() =>
      expect(
        messages
          .slice(start)
          .some((message) => message.includes('"type":"update"') && message.includes(`"/${file}"`)),
        `${file}: ${messages.slice(start).join("\n")}`,
      ).toBe(true),
    );
  }
  return { ...deck, server, url, get, messages, checkpoint };
}

export const virtual = (name: string) => `/@id/__x00__virtual:react-decks/${name}`;

export async function virtualModule(app: Awaited<ReturnType<typeof serve>>, name: string) {
  // Loading the virtual id in SSR would recompute data and hide a stale client response.
  const file = `observed-${name}-${crypto.randomUUID()}.mjs`;
  await app.put(file, await app.get(virtual(name)));
  return app.server.ssrLoadModule(`/${file}`);
}

export const manifest = (app: Awaited<ReturnType<typeof serve>>) => virtualModule(app, "manifest");

export async function scanMotion(body: string) {
  const { dir } = await fixture(onTestFinished, {
    "components/motion.tsx":
      'export { Step, Steps, Stagger, TextReveal, Highlight, CountUp, Draw } from "@react-decks/motion";',
    "slides/01-first.mdx": body,
  });
  return scanSlides(await loadDeck(dir));
}

interface SlideElement {
  type: unknown;
  props: Record<string, unknown>;
}

const isElement = (value: unknown): value is SlideElement =>
  typeof value === "object" && value !== null && "type" in value && "props" in value;

/**
 * The slide module executed: its element tree, whose props are what the page receives. The node
 * package may not import React, so the tree is read as data instead of rendered.
 */
export async function renderSlide(
  server: ViteDevServer,
  id: string,
  components: Record<string, string> = {},
) {
  const slide = await server.ssrLoadModule(id);
  const found: SlideElement[] = [];
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (!isElement(value)) return;
    found.push(value);
    walk(value.props.children);
  };
  walk(slide.default({ components }));
  const text = (value: unknown): string =>
    Array.isArray(value)
      ? value.map(text).join("")
      : isElement(value)
        ? text(value.props.children)
        : typeof value === "string"
          ? value
          : "";
  return {
    elements: (type?: string) =>
      type === undefined ? found : found.filter((element) => element.type === type),
    text: found.map((element) => text(element.props.children)).join("\n"),
    props: found.flatMap((element) => Object.keys(element.props)),
    styles: JSON.stringify(found.map((element) => element.props.style ?? null)),
  };
}

/** Serve the prebuilt deck once per suite. Each measurement opens a fresh context on the read-only preview. */
export function captureFixture(deck: "film" | "layout" | "scenes") {
  let browser: Awaited<ReturnType<typeof launchBrowser>>;
  let preview: Awaited<ReturnType<typeof startPreview>>;
  const cleanups: (() => Promise<void>)[] = [];
  beforeAll(async () => {
    const outDir = inject("captureDecks")[deck];
    preview = await startPreview(outDir, "./");
    cleanups.push(preview.close);
    browser = await launchBrowser();
    cleanups.push(() => browser.close());
  });
  afterAll(async () => {
    const failures: unknown[] = [];
    for (const cleanup of cleanups.reverse())
      await cleanup().catch((cause) => failures.push(cause));
    if (failures.length) throw new AggregateError(failures, "Capture fixture cleanup failed");
  });
  return (
    path: string,
    viewport?: { width: number; height: number },
    beforeLoad?: (page: Page) => Promise<void>,
  ) => openPreviewPage(browser, preview, path, viewport, beforeLoad);
}

/** Resolves once the capture has stopped the page's clock, which only a wait for images does. */
async function clockStopped(page: Page) {
  let last: number | undefined;
  for (let same = 0; same < 50; ) {
    const [now, busy] = await page.evaluate<[number, boolean]>(
      `[performance.now(), document.documentElement.hasAttribute("data-deck-transition") ||
        window.__deck.busy().length > 0 || !window.__deck.loadingImages().length]`,
    );
    same = !busy && now === last ? same + 1 : 0;
    last = now;
  }
}

/** Answers the fixture's image at once, or only when the capture is waiting for nothing else. */
export async function serveImage(page: Page, hold: boolean) {
  await page.route("**/slow.svg", async (route) => {
    if (hold) await clockStopped(page);
    await route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
    });
  });
}
