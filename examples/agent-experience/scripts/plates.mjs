#!/usr/bin/env node
/**
 * Renders the still for every slide and click, and records the scene each one was rendered from.
 * Run it after changing a slide, a light, a shader or a scan in surfaces/:
 *
 *   bun run decks dev ax --port 4177
 *   node examples/agent-experience/scripts/plates.mjs http://localhost:4177 [slide-id ...]
 */
import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { chromium } from "@playwright/test";

const [url, ...only] = process.argv.slice(2);
if (!url) throw new Error("Pass the URL of the running deck, for example http://localhost:4177.");

const plates = new URL("../plates/", import.meta.url);
const slides = (await readdir(new URL("../slides/", import.meta.url)))
  .filter((file) => file.endsWith(".mdx"))
  .sort()
  .map((file) => basename(file, ".mdx"));
for (const id of only) if (!slides.includes(id)) throw new Error(`No slide is called "${id}".`);

const record = new URL("scenes.ndjson", plates);
const scenes = new Map(
  (await readFile(record, "utf8").catch(() => ""))
    .split("\n")
    .filter(Boolean)
    .map((line) => [JSON.parse(line).state, line]),
);
const kept = (state) => only.length > 0 && !only.some((id) => state.startsWith(`${id}-`));
for (const state of scenes.keys()) if (!kept(state)) scenes.delete(state);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.addInitScript(() => performance.setResourceTimingBufferSize(5000));
await page.goto(`${url}?motion=instant#/1`);
await page.waitForFunction(() => window.__deck !== undefined);
// Vite adds a version to the URL of a module it has updated, and only that copy knows the slides.
const room = await page.evaluate(() =>
  performance
    .getEntriesByType("resource")
    .map((entry) => entry.name)
    .findLast((name) => new URL(name).pathname === "/components/Room.tsx"),
);

// The dev server reloads the page when a still changes, so none is written until all are rendered.
const images = new Map();
for (const [index, id] of slides.entries()) {
  if (only.length > 0 && !only.includes(id)) continue;
  const clicks = await clicksOf(id);
  for (let click = 0; click <= clicks; click++) {
    const { image, scene } = await page.evaluate(
      async ({ hash, slide, room }) => {
        location.hash = hash;
        await window.__deck.settled();
        await document.fonts.ready;
        const active = document.querySelector(`[data-deck-active][data-deck-slide="${slide}"]`);
        if (!active) throw new Error(`Slide ${slide} did not open.`);
        const { sceneOf } = await import(room);
        const { renderPlate } = await import("/scene/render-plate.ts");
        const scene = sceneOf(active);
        const blob = await renderPlate(scene);
        // Where painted words wrap depends on the browser, so they are left out of the record.
        const { painted: _, ...lit } = scene;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        return { image: bytes.toBase64(), scene: lit };
      },
      { hash: `#/${index + 1}${click ? `?clicks=${click}` : ""}`, slide: index + 1, room },
    );
    const state = `${id}-${click}`;
    const bytes = Buffer.from(image, "base64");
    images.set(`${state}.webp`, bytes);
    scenes.set(state, JSON.stringify({ state, ...scene }, rounded));
    console.log(`${state}  ${Math.round(bytes.length / 1024)} KB`);
  }
}
await browser.close();
for (const file of await readdir(plates))
  if (file.endsWith(".webp") && !kept(file)) await rm(new URL(file, plates));
for (const [file, bytes] of images) await writeFile(new URL(file, plates), bytes);
const lines = [...scenes].sort(([a], [b]) => a.localeCompare(b)).map(([, line]) => line);
await writeFile(record, `${lines.join("\n")}\n`);

async function clicksOf(id) {
  const source = await readFile(new URL(`../slides/${id}.mdx`, import.meta.url), "utf8");
  return Number(/^clicks: (\d+)$/m.exec(source)?.[1] ?? 0);
}

function rounded(_key, value) {
  return typeof value === "number" ? Math.round(value * 1000) / 1000 : value;
}
