import { describe, expect, it, onTestFinished } from "vitest";
import { dev, loadDeck } from "../index";
import { firstDevPort } from "./server";
import { fixture, testVite } from "./server.test-support";

describe("dev ports", () => {
  it.each([undefined, 0])("serves with port %s", async (port) => {
    const { dir } = await fixture(onTestFinished, {
      "deck.config.ts": `export default ${JSON.stringify({ title: "Port selection", vite: { ...testVite, server: { port: 1 } } })};`,
    });
    const server = await dev(await loadDeck(dir), { port });
    onTestFinished(() => server.close());
    expect(Number(new URL(server.url).port)).toBeGreaterThan(0);
    expect(Number(new URL(server.url).port)).not.toBe(1);
    if (port === undefined)
      expect(Number(new URL(server.url).port)).toBeGreaterThanOrEqual(firstDevPort);
    const response = await fetch(server.url);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Port selection");
  });
});

it.each([
  { mode: "live terminal", options: { liveTerm: true } },
  { mode: "remote presenter", options: { remote: { port: 0 } } },
])("starting a $mode keeps lazy imports on the original server available", async ({ options }) => {
  const { dir } = await fixture(onTestFinished, {
    "deck.config.ts":
      'export default { title: "Two modes", vite: { server: { preTransformRequests: false } } };',
    "client.js": 'import "react"; export const run = () => import("countdown");',
    "node_modules/countdown/package.json": '{"name":"countdown","main":"index.js"}',
    "node_modules/countdown/index.js": 'export const title = "Ready to present";',
  });
  const deck = await loadDeck(dir);
  const original = await dev(deck, { port: 0 });
  onTestFinished(() => original.close());
  // Fetch the entry's static import now and follow its lazy import only after the
  // second server has started, as a page does when a presenter reveals a slide.
  const entry = await (await fetch(new URL("client.js", original.url))).text();
  const initial = entry.match(/import\s*["']([^"']+)["']/)?.[1];
  const lazy = entry.match(/import\(["']([^"']+)["']\)/)?.[1];
  if (!initial || !lazy) throw new Error(`Missing client imports in ${entry}`);
  expect((await fetch(new URL(initial, original.url))).status).toBe(200);

  const second = await dev(deck, { port: 0, ...options });
  onTestFinished(() => second.close());
  const response = await fetch(new URL(lazy, original.url));
  expect(response.status, response.statusText).toBe(200);
  expect(await response.text()).toContain("Ready to present");
});
