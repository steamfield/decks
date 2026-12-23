/** Inputs during a live change. */
import { expect } from "@playwright/test";
import { test } from "./fixtures/live-change/deck.fixture";
import { expectPlaying } from "./fixtures/video";

test("Back retraces the same pose and Right turns it again", async ({
  page,
  openChange,
  motionClock,
}) => {
  await openChange();
  await page.keyboard.press("ArrowRight");
  await motionClock.step(400);
  const heading = page.getByText("Give each slide one claim.");
  await page.keyboard.press("ArrowLeft");
  await expect(heading).toHaveCSS("translate", "0px 60px");
  await motionClock.step(96);
  const y = await heading.evaluate((el) => getComputedStyle(el).translate);
  expect(parseFloat(y.split(" ")[1] ?? "")).toBeGreaterThan(60);
  await page.keyboard.press("ArrowRight");
  await expect(heading).toHaveCSS("translate", y);
  await motionClock.settle();
  expect(await page.evaluate(() => window.changes.length)).toBe(1);
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-slide", "2");
});
for (const count of [2, 3])
  test(`${count} presses hurry to the latest destination`, async ({
    page,
    openChange,
    motionClock,
  }) => {
    await openChange();
    for (let i = 0; i < count; i++) await page.keyboard.press("ArrowRight");
    await expect(page).toHaveURL(new RegExp(`#/${count + 1}$`));
    await motionClock.step(160);
    await expect(page.locator("[data-deck-active]")).toHaveAttribute(
      "data-deck-slide",
      String(count + 1),
    );
    await motionClock.settle();
    expect(await page.evaluate(() => window.changes)).toEqual([
      "2 heading,item,item,item",
      `${count + 1} heading`,
    ]);
  });
test("a leaving slide keeps painting and gives up focus, sound and keys until Back", async ({
  page,
  openChange,
  motionClock,
}) => {
  await openChange(5);
  const old = page.getByLabel("Player 5", { exact: true });
  const next = page.getByLabel("Player 6", { exact: true });
  const notes = page.getByLabel("Player 5 notes");
  await notes.focus();
  const canvas = page.getByLabel("Player 5 paint");
  await canvas.evaluate((el: HTMLCanvasElement) => el.getContext("2d")?.clearRect(0, 0, 20, 20));
  await page.evaluate(() => {
    location.hash = "#/6";
  });
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-slide", "6");
  await expect(notes).not.toBeFocused();
  await motionClock.step(240);
  expect(
    await canvas.evaluate(
      (el: HTMLCanvasElement) => el.getContext("2d")?.getImageData(1, 1, 1, 1).data[3],
    ),
  ).toBe(255);
  await expectPlaying(old, true);
  await expectPlaying(next, false);
  await page.keyboard.press("ArrowLeft");
  await expectPlaying(old, false);
  await expectPlaying(next, true);
  await page.keyboard.press("k");
  await expect(old).toHaveJSProperty("paused", true);
  await expect(next).toHaveJSProperty("paused", false);
});

test("blanking during a hurry keeps the visible position until the queued move", async ({
  page,
  openChange,
  motionClock,
}) => {
  await openChange();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("b");
  await expect(page.getByRole("region", { name: "Blank screen" })).toBeVisible();
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-slide", "2");
  await motionClock.step(160);
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-slide", "3");
  await expect(page.getByRole("region", { name: "Blank screen" })).toBeVisible();
});
for (const input of ["resize", "instant", "overview"])
  test(`${input} releases both roots immediately`, async ({ page, openChange, motionClock }) => {
    await openChange();
    await page.keyboard.press("ArrowRight");
    await motionClock.step(192);
    if (input === "resize") await page.setViewportSize({ width: 1280, height: 720 });
    else if (input === "instant") await page.emulateMedia({ reducedMotion: "reduce" });
    else await page.keyboard.press("o");
    await motionClock.step(32);
    await expect(page.locator("html")).not.toHaveAttribute("data-deck-live");
    expect(await page.evaluate(() => window.disposals)).toBe(1);
  });

test("an arriving click keeps the old click pinned and a different return click starts another track", async ({
  page,
  openChange,
  motionClock,
}) => {
  await openChange(7);
  await page.keyboard.press("ArrowDown");
  await motionClock.step(192);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-click", "1");
  await expect(page.locator('[data-deck-slide="7"]')).toHaveAttribute("data-deck-click", "0");
  expect(await page.evaluate(() => window.changes)).toEqual(["8 heading", "token shared shared"]);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await motionClock.step(160);
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-click", "2");
  expect(await page.evaluate(() => window.changes)).toEqual([
    "8 heading",
    "token shared shared",
    "7 heading",
    "token shared shared",
  ]);
});

test("Back during a hurry reuses the leaving tree and its local state", async ({
  page,
  openChange,
  motionClock,
}) => {
  await openChange(9);
  await page.getByRole("button", { name: "Save", exact: true }).press("Enter");
  await page.keyboard.press("ArrowUp");
  await motionClock.step(240);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Home");
  await page.evaluate(() => {
    location.hash = "#/9";
  });
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-slide", "9");
  await motionClock.settle();
  await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.disposals)).toBe(1);
});
test("a queued embed jump acknowledges the latest command after the hurry", async ({
  page,
  motionClock,
}) => {
  await page.route("**/embed-host.html", (route) =>
    route.fulfill({ path: "e2e/fixtures/embed-host.html" }),
  );
  await page.goto("/embed-host.html");
  await page.waitForFunction(() => window.embedMessages.some((m) => m.settled === true));
  const frame = page.frames()[1];
  if (!frame) throw new Error("Missing deck frame");
  await frame.evaluate(() => window.__deck?.preload(4));
  await motionClock.pauseAt();
  await page.evaluate(() => {
    window.sendEmbed({ type: "decks:cmd", cmd: "go", slide: 1, requestId: 1 });
    window.sendEmbed({ type: "decks:cmd", cmd: "go", slide: 4, requestId: 2 });
  });
  await expect.poll(() => frame.url()).toMatch(/#\/4$/);
  await motionClock.step(1300);
  await expect
    .poll(() => page.evaluate(() => window.embedMessages.filter((m) => m.settled)))
    .toContainEqual(expect.objectContaining({ requestId: 2, slide: 4 }));
});
