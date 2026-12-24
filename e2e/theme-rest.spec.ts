/** The kit's templates come to rest where the slide says they do, and leave a theme's shape in view. */
import { expect, type Locator } from "@playwright/test";
import { PNG } from "pngjs";
import { near } from "./fixtures/near";
import { publishedBox, slides, test } from "./fixtures/theme.fixture";

const current = '[aria-current="step"] [data-deck-part="marker"]';
const finding = '[data-deck-part="finding"]';
const templates = [
  { name: "agenda", no: slides.agenda, part: "current", selector: current },
  { name: "process-flow", no: slides.processFlow, part: "current", selector: current },
  { name: "line-trend", no: slides.lineTrend, part: "finding", selector: finding },
  { name: "column-growth", no: slides.columnGrowth, part: "finding", selector: finding },
] as const;

/** Waits for the published box to be the element's own, and returns it. */
async function expectAtRest(slide: Locator, { part, selector }: (typeof templates)[number]) {
  const box = await slide.locator(selector).boundingBox();
  await expect.poll(async () => near(await publishedBox(slide, part), box)).toEqual(box);
  return box;
}

for (const template of templates)
  test(`${template.name} rests where its slide says at the last click`, async ({ page, deck }) => {
    await deck.goto(template.no);
    const slide = page.locator("[data-deck-active]");
    const clicks = await slide.evaluate((el) =>
      Number(getComputedStyle(el).getPropertyValue("--deck-clicks")),
    );
    for (let click = 0; click < clicks; click++) {
      await deck.press("ArrowRight");
      await deck.settled();
    }
    await expectAtRest(slide, template);
  });

test("a template is measured again when the viewer makes the text larger", async ({
  page,
  deck,
}) => {
  const [agenda] = templates;
  await deck.goto(agenda.no);
  await deck.settled();
  const slide = page.locator("[data-deck-active]");
  const before = await expectAtRest(slide, agenda);
  await deck.press("ControlOrMeta+=");
  await expect(page.locator("#deck-frame")).toHaveCSS("--deck-text-scale", "1.1");
  expect(await expectAtRest(slide, agenda)).not.toEqual(before);
});

test("the kit's slide wrapper leaves the theme's shape in view", async ({ page, deck }) => {
  await deck.goto(slides.wrapped);
  await deck.settled();
  const { data } = PNG.sync.read(
    await page.screenshot({ clip: { x: 1540, y: 940, width: 1, height: 1 } }),
  );
  expect([...data.subarray(0, 3)]).toEqual([0, 0, 255]);
});
