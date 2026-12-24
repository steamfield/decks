/** A theme's shape between clicks and between slides, and the pieces a themed slide moves by. */
import { expect, type Page } from "@playwright/test";
import { PNG } from "pngjs";
import { expectMonotone, record } from "./fixtures/deck.fixture";
import { near } from "./fixtures/near";
import { places, slides, test, visibleShapes } from "./fixtures/theme.fixture";

const activeShape = (page: Page) => page.locator("[data-deck-active] > [data-deck-shape]");
const preload = (page: Page, slide: number) =>
  page.evaluate((no) => window.__deck?.preload(no), slide);

async function expectShapes(page: Page, boxes: object[]) {
  expect(near(await visibleShapes(page), boxes, 2)).toEqual(boxes);
}

test("the shape is in one place however the slide is reached", async ({ page, deck }) => {
  await deck.goto(slides.rail);
  await expectShapes(page, [places.stop(0)]);
  await deck.press("ArrowLeft");
  await deck.settled();
  await expectShapes(page, [places.opening]);
  await deck.press("ArrowRight");
  await deck.settled();
  await expectShapes(page, [places.stop(0)]);
  await deck.press("ArrowDown");
  await deck.settled();
  await deck.press("ArrowUp");
  await deck.settled();
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-click", "0");
  await expectShapes(page, [places.stop(0)]);
});

test("the shape glides to the next step", async ({ page, deck }) => {
  await deck.goto(slides.rail);
  const motion = await record(activeShape(page), (el) =>
    Number.parseFloat(getComputedStyle(el).left),
  );
  await deck.press("ArrowRight");
  expectMonotone(await motion.log(), places.stop(0).x, places.stop(1).x);
});

test("the shape goes back as quickly as the rest of the slide", async ({ page, deck }) => {
  await deck.goto(slides.rail);
  const glide = () =>
    activeShape(page).evaluate((el) =>
      el.getAnimations().map((a) => a.effect?.getTiming().duration),
    );
  await page.keyboard.press("ArrowRight");
  await expect.poll(glide).toContain(600);
  await deck.settled();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(glide).toContain(300);
});

test("the shape changes place without moving when motion is off", async ({ page }) => {
  await page.goto(`/?motion=instant#/${slides.rail}`);
  await expect(activeShape(page)).toHaveCSS("left", "130px");
  const motion = await record(activeShape(page), (el) => getComputedStyle(el).left);
  await page.keyboard.press("ArrowRight");
  expect([...new Set(await motion.log())]).toEqual(["130px", "630px"]);
});

test("a slide shown again does not glide in from the step it was left on", async ({
  page,
  deck,
}) => {
  await deck.goto(slides.secondRail, 2);
  await expectShapes(page, [places.stop(2)]);
  await deck.goto(slides.aside);
  const motion = await record(
    page.locator(`[data-deck-slide="${slides.secondRail}"] > [data-deck-shape]`),
    (el) => (el.checkVisibility() ? getComputedStyle(el).left : "hidden"),
  );
  await deck.press("ArrowRight");
  expect([...new Set(await motion.log())]).toEqual(["hidden", "130px"]);
});

test("one shape travels between slides and turns round where it is", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(slides.opening);
  await preload(page, slides.rail);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await expectShapes(page, [places.opening]);
  await motionClock.step(300);
  const halfway = await visibleShapes(page);
  expect(halfway).toHaveLength(1);
  expect(halfway[0]?.y).toBeGreaterThan(places.opening.y + 20);
  expect(halfway[0]?.y).toBeLessThan(places.stop(0).y - 20);
  await deck.press("ArrowLeft");
  await expectShapes(page, halfway);
  await motionClock.step(100);
  expect(await visibleShapes(page)).toHaveLength(1);
  await motionClock.settle();
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-slide", "1");
  await expectShapes(page, [places.opening]);
});

test("a click while the shape travels sends it on to the new step without a jump", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(slides.opening);
  await preload(page, slides.rail);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(300);
  const before = await visibleShapes(page);
  await deck.press("ArrowRight");
  // The step's own transition runs on the document's clock, so hold it at its first frame.
  await activeShape(page).evaluate((shape) => {
    for (const animation of shape.getAnimations())
      if (animation instanceof CSSTransition) {
        animation.pause();
        animation.currentTime = 0;
      }
  });
  await expectShapes(page, before);
  await activeShape(page).evaluate((shape) => {
    for (const animation of shape.getAnimations())
      if (animation instanceof CSSTransition) animation.finish();
  });
  await motionClock.settle();
  await expectShapes(page, [places.stop(1)]);
});

test("a slide left while its shape is gliding hands the shape on from where it is", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(slides.rail);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await activeShape(page).evaluate((shape) => {
    for (const animation of shape.getAnimations()) {
      animation.pause();
      animation.currentTime = 150;
    }
  });
  const gliding = await visibleShapes(page);
  expect(gliding[0]?.x).toBeGreaterThan(places.stop(0).x + 20);
  expect(gliding[0]?.x).toBeLessThan(places.stop(1).x - 20);
  await deck.press("ArrowUp");
  await expectShapes(page, gliding);
  await motionClock.settle();
  await expectShapes(page, [places.opening]);
});

test("a shape the next slide does not show fades where it stands", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(slides.rail, 2);
  await preload(page, slides.bare);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(300);
  await expectShapes(page, [places.stop(2)]);
  const opacity = await page
    .locator(`[data-deck-slide="${slides.rail}"] > [data-deck-shape]`)
    .evaluate((el) => Number(getComputedStyle(el).opacity));
  expect(opacity).toBeGreaterThan(0.02);
  expect(opacity).toBeLessThan(0.98);
  await motionClock.settle();
  await expectShapes(page, []);
});

test("a shape the last slide did not show arrives from where the theme sends it", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(slides.bare);
  await preload(page, slides.aside);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await expectShapes(page, [{ ...places.aside, y: places.aside.y + 600 }]);
  await motionClock.settle();
  await expectShapes(page, [places.aside]);
});

test("shapes let the pointer through", async ({ page, deck }) => {
  await deck.goto(slides.opening);
  await expect(activeShape(page)).toHaveCSS("pointer-events", "none");
});

test("a themed slide moves by its parts and a panel moves whole", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(slides.oldClaim);
  await preload(page, slides.newClaim);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(400);
  const moving = (label: string) =>
    page.getByLabel(label).evaluate((el) => el.getAnimations().length > 0);
  expect({
    oldWrapper: await moving("Old wrapper"),
    newWrapper: await moving("New wrapper"),
    panel: await moving("Panel"),
    insidePanel: await page
      .getByText("Inside the panel")
      .evaluate((el) => el.getAnimations().length > 0),
  }).toEqual({ oldWrapper: false, newWrapper: false, panel: true, insidePanel: false });
});

test("no old text is left once the new slide's text stands", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(slides.oldClaim);
  await preload(page, slides.newClaim);
  /** Pixels of the old title's red and of the new title's green, a faded trace of either included. */
  const textPixels = async () => {
    const { data } = PNG.sync.read(await page.screenshot());
    let old = 0;
    let arrived = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [red = 0, green = 0, blue = 0] = data.subarray(i, i + 3);
      if (red - Math.max(green, blue) > 60) old++;
      if (green - Math.max(red, blue) > 60) arrived++;
    }
    return { old, arrived };
  };
  expect((await textPixels()).old).toBeGreaterThan(1000);
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(400);
  const { old, arrived } = await textPixels();
  expect(arrived).toBeGreaterThan(1000);
  expect(old).toBe(0);
});
