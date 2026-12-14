import { truncate } from "node:fs/promises";
import { join } from "node:path";
import { runCommand } from "citty";
import { expect, it, onTestFinished } from "vitest";
import { fixture } from "../../dev/server.test-support";
import { exportDeck } from "./export";

const MB = 1024 * 1024;

/**
 * Exports a deck whose single slide has `body` and whose `public/` holds one sparse file per
 * entry of `sizesInMb` (a sparse file reports its size without writing the bytes). Returns what
 * the export passed to `console.warn`.
 */
async function exportWarnings(body: string, sizesInMb: Record<string, number>) {
  const { dir } = await fixture(onTestFinished, {
    "slides/01-media.mdx": `# Media\n\n${body}`,
    ...Object.fromEntries(Object.keys(sizesInMb).map((file) => [`public/${file}`, ""])),
  });
  for (const [file, megabytes] of Object.entries(sizesInMb))
    await truncate(join(dir, "public", file), megabytes * MB);
  const warnings: string[] = [];
  const originalWarn = console.warn;
  console.warn = (message: string) => warnings.push(message);
  onTestFinished(() => {
    console.warn = originalWarn;
  });
  await runCommand(exportDeck, {
    rawArgs: [dir, "--html", "--out", join(dir, "out", "talk.html")],
  });
  return warnings;
}

const video = (file: string) => `<video src="/${file}" />`;

it("warns above 50 MB of inlined media, listing each file with its size", async () => {
  const warnings = await exportWarnings(`${video("voice.wav")}\n\n${video("big.mp4")}`, {
    "big.mp4": 30,
    "voice.wav": 25,
  });
  expect(warnings).toEqual([
    "decks export: the inlined media totals 55.0 MB, over 50.0 MB, so the HTML file will be slow to open and send: public/big.mp4 (30.0 MB), public/voice.wav (25.0 MB). Host large videos and reference them by URL instead.",
  ]);
});

it("does not warn when the inlined media fit in 50 MB", async () => {
  const warnings = await exportWarnings(`${video("clip.mp4")}\n\n${video("voice.mp3")}`, {
    "clip.mp4": 20,
    "voice.mp3": 20,
  });
  expect(warnings).toEqual([]);
});

it("does not count large media that no slide references", async () => {
  const warnings = await exportWarnings(video("clip.mp4"), { "clip.mp4": 10, "unused.mp4": 60 });
  expect(warnings).toEqual([]);
});

it("does not count an unreferenced file whose name ends a referenced path", async () => {
  const warnings = await exportWarnings(video("intro/clip.mp4"), {
    "clip.mp4": 51,
    "intro/clip.mp4": 1,
  });
  expect(warnings).toEqual([]);
});
