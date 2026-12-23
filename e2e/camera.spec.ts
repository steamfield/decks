/** Compare an automatically framed station with its hand-measured twin. */
import { expect, type Locator, type Page } from "@playwright/test";
import { settled } from "./fixtures/deck-driver";
import { templateTest } from "./fixtures/motion.fixture";
import { near } from "./fixtures/near";

const test = templateTest([
  `
<div aria-label="Automatic" style={{width:800,height:400}}>
  <Camera at={1} stops={[{target:".station"}]}>
    <div aria-label="Line" style={{width:600,height:300,display:"flex",justifyContent:"end"}}>
      <div className="station" aria-label="Station" style={{width:200,height:100,background:"currentColor"}} />
    </div>
  </Camera>
</div>
<div aria-label="Manual" style={{width:800,height:400}}>
  <Camera at={1} stops={[{x:500,y:50,zoom:2.8}]}>
    <div aria-label="Reference" style={{marginLeft:400,width:200,height:100,background:"currentColor"}} />
  </Camera>
</div>
`,
]);

async function relativeBox(frame: Locator, child: Locator) {
  const outer = await frame.boundingBox();
  const inner = await child.boundingBox();
  if (!outer || !inner) throw new Error("Missing station or frame");
  return { ...inner, x: inner.x - outer.x, y: inner.y - outer.y };
}

async function framed(page: Page) {
  await page.goto("/#/1");
  await expect(page.getByLabel("Reference")).toBeVisible();
  await settled(page);
  const reference = await relativeBox(page.getByLabel("Manual"), page.getByLabel("Reference"));
  const station = () => relativeBox(page.getByLabel("Automatic"), page.getByLabel("Station"));
  const matches = async () => near(await station(), reference);
  expect(await matches()).toEqual(reference);
  return { reference, matches };
}

for (const width of [1920, 960]) {
  test(`a named stop matches a measured shot at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: (width * 9) / 16 });
    const { reference, matches } = await framed(page);
    await page.getByLabel("Line").evaluate((line) => {
      line.style.width = "750px";
      line.style.height = "350px";
    });
    await expect.poll(matches).toEqual(reference);
  });
}

test("a stop keeps its shot while its element is gone and follows the one that replaces it", async ({
  page,
}) => {
  const { reference, matches } = await framed(page);
  const line = page.getByLabel("Line");
  const before = await relativeBox(page.getByLabel("Automatic"), line);
  await line.evaluate(async (line) => {
    line.querySelector(".station")?.remove();
    line.style.paddingBottom = "50px";
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  const without = await relativeBox(page.getByLabel("Automatic"), line);
  expect(Math.abs(without.x - before.x)).toBeLessThan(1);
  expect(Math.abs(without.y - before.y)).toBeLessThan(1);
  await line.evaluate((line) => {
    const next = document.createElement("div");
    next.className = "station";
    next.setAttribute("aria-label", "Station");
    next.style.cssText = "width:200px;height:100px;margin-right:150px";
    line.append(next);
  });
  await expect.poll(matches).toEqual(reference);
});

test("a stop follows its element when a late image moves it", async ({ page }) => {
  const { reference, matches } = await framed(page);
  await page.getByLabel("Line").evaluate((line) => {
    line.style.justifyContent = "start";
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="50"/>')}`;
    image.style.cssText = "flex:none;align-self:start";
    line.prepend(image);
  });
  await expect.poll(matches).toEqual(reference);
});
