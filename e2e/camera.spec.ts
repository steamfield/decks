/** Compare an automatically framed station with its hand-measured twin. */
import { expect, type Locator } from "@playwright/test";
import { settled } from "./fixtures/deck-driver";
import { templateTest } from "./fixtures/motion.fixture";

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

for (const width of [1920, 960]) {
  test(`a named stop matches a measured shot at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: (width * 9) / 16 });
    await page.goto("/#/1");
    await expect(page.getByLabel("Reference")).toBeVisible();
    await settled(page);
    const reference = await relativeBox(page.getByLabel("Manual"), page.getByLabel("Reference"));
    const station = () => relativeBox(page.getByLabel("Automatic"), page.getByLabel("Station"));
    expect(await station()).toEqual(reference);
    await page.getByLabel("Line").evaluate((line) => {
      line.style.width = "750px";
      line.style.height = "350px";
    });
    await expect.poll(station).toEqual(reference);
  });
}
