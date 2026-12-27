import { readdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { loadExamples } from "../src/data/examples";
import { announcement } from "../src/lib/player/format";
import { test } from "./fixtures/test";

test("the files and graph slides survive a walk forward, back and forward again", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const example = loadExamples().find(({ name }) => name === "opendata-pitch");
  if (!example) throw new Error("missing OpenData pitch");
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !/Wake Lock permission request denied/.test(message.text()))
      errors.push(message.text());
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const player = page.locator("#examples").getByRole("group", { name: /^Deck player:/ });
  await page
    .getByRole("link")
    .filter({ has: page.getByText(example.title, { exact: true }) })
    .click();
  await expect(player.locator("iframe")).toHaveAttribute("src", /\/d\/opendata-pitch\//);
  await expect(player.getByRole("status")).toContainText("Live deck", { timeout: 20_000 });
  // Under no-preference motion the visible gallery player autoplays. Pause it, then return to the
  // deck's start step with the player's own slide rail, so the walk starts paused and in place.
  const play = player.getByRole("button", { name: "Play", exact: true });
  const pause = player.getByRole("button", { name: "Pause", exact: true });
  await expect(play.or(pause)).toBeVisible();
  if (await pause.isVisible()) await pause.click();
  await expect(play).toBeVisible();
  const frame = player.frameLocator("iframe");
  // The scale-graph slide's number, from the deck's own slide files (sorted, as the deck numbers them).
  const graphSlide =
    readdirSync("../examples/opendata-pitch/slides")
      .sort()
      .findIndex((file) => /^\d+-scale-graph\./.test(file)) + 1;
  if (graphSlide === 0) throw new Error("opendata-pitch has no scale-graph slide");
  const ordered = example.states.filter(
    ({ slide }) => slide >= example.startSlide && slide <= graphSlide,
  );
  expect(ordered.length).toBeGreaterThan(1);
  const [start] = ordered;
  if (!start) throw new Error("opendata-pitch has no start state");
  await player
    .getByRole("navigation", { name: "Slides" })
    .getByRole("button")
    .nth(example.startSlide - 1)
    .click();
  await expect(
    player.getByText(
      announcement(
        { ...start, slides: example.slides, settled: true, direction: null },
        example.slideTitles[start.slide - 1],
      ),
      { exact: true },
    ),
  ).toBeAttached({ timeout: 15_000 });
  await expect(play).toBeVisible();
  // The last walk mounts the graph again after its teardown on the way back.
  for (const forward of [true, false, true]) {
    const label = forward ? "Step forward" : "Step back";
    const states = forward ? ordered.slice(1) : ordered.slice(0, -1).reverse();
    for (const state of states) {
      // A pointer click first waits for the button to hold still for two frames, and a frame of
      // this graph takes a second or more on a busy machine without a GPU.
      await player.getByRole("button", { name: label, exact: true }).press("Enter");
      await expect(
        player.getByText(
          announcement(
            { ...state, slides: example.slides, settled: true, direction: null },
            example.slideTitles[state.slide - 1],
          ),
          { exact: true },
        ),
      ).toBeAttached({ timeout: 15_000 });
      await expect(
        player.getByRole("paragraph").and(player.getByText(state.lead, { exact: true })),
      ).toBeVisible();
      const slide = frame.locator("[data-deck-active]");
      await expect(slide).toHaveAttribute("data-deck-slide", String(state.slide));
      if (state.slide === graphSlide && state.beat >= 1) {
        const canvas = slide.locator("canvas");
        await expect(canvas).toBeVisible();
        expect(
          await canvas.evaluate(
            (element: HTMLCanvasElement) => element.width > 0 && element.height > 0,
          ),
        ).toBe(true);
      }
      // A live frame must still paint after the graph mounts and unmounts.
      await slide.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
    }
  }
  expect(errors).toEqual([]);
});
