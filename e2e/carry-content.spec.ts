/** Carry on content that brings its own clip, wrapper or layer. */

import { expect, type Page } from "@playwright/test";
import { PNG } from "pngjs";
import { templateTest } from "./fixtures/motion.fixture";

const red = [255, 0, 0];
const lime = [0, 255, 0];
const blue = [0, 0, 255];

async function pixels(page: Page, x: number, y: number, width: number, height: number) {
  const { data } = PNG.sync.read(await page.screenshot({ clip: { x, y, width, height } }));
  return Array.from({ length: width * height }, (_, i) => [...data.subarray(i * 4, i * 4 + 3)]);
}
const count = (all: number[][], color: number[]) =>
  all.filter((pixel) => pixel.join() === color.join()).length;

const wiped = (color: number[]) => `<h1>The crew</h1>

<Step at={0} as="p" enter="wipe"><span style={{background:"rgb(${color})",color:"transparent"}}>North pier, nine o'clock</span></Step>`;
const flying = (left: number) =>
  `<div style={{position:"absolute",left:${left},top:400}}><Morph name="mark"><b style={{display:"block",width:200,height:200,background:"red"}} /></Morph></div>`;

const test = templateTest(
  [wiped(red), wiped(lime), "![North](/map.svg)", "![South](/map.svg)", flying(100), flying(1500)],
  {
    "public/map.svg":
      '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700"><rect width="1200" height="700" fill="lime"/></svg>',
    "layers/above.tsx": `import { useSlide } from "@steamfield/decks";
export default function Above() {
  const { no } = useSlide();
  return no === 5 || no === 6
    ? <div style={{position:"absolute",left:900,top:0,width:100,height:1080,background:"blue"}} />
    : null;
}`,
  },
);

test("a line that wiped in leaves and arrives masked like any other", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(1);
  await page.evaluate(() => window.__deck?.preload(2));
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.step(32);
  expect(count(await pixels(page, 0, 0, 1920, 1080), lime)).toBe(0);
  await motionClock.step(900);
  expect(count(await pixels(page, 0, 0, 1920, 1080), red)).toBe(0);
  await motionClock.settle();
  expect(count(await pixels(page, 0, 0, 1920, 1080), lime)).toBeGreaterThan(1000);
});

test("a Markdown image moves as one figure over an unbroken ground", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(3);
  await page.evaluate(() => window.__deck?.preload(4));
  const box = await page.getByRole("img", { name: "North" }).boundingBox();
  if (!box) throw new Error("Missing image");
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  for (let ms = 0; ms < 1000; ms += 100) {
    await motionClock.step(100);
    const column = await pixels(
      page,
      Math.round(box.x + box.width / 2),
      Math.round(box.y),
      1,
      1080 - Math.round(box.y),
    );
    const inside = column.slice(Math.round(box.height * 0.2), Math.round(box.height * 0.8));
    // Bare ground shows as a sharp step down the column, which a shutter leaves and a fade does not.
    const greens = inside.map(([, g = 0]) => g);
    expect(Math.max(...greens) - Math.min(...greens)).toBeLessThan(8);
  }
});

test("a shared object flies under the deck's above layer", async ({ page, deck, motionClock }) => {
  await deck.goto(5);
  await page.evaluate(() => window.__deck?.preload(6));
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  const mark = page.locator('[data-deck-slide="5"] [data-deck-morph="mark"]');
  let crossings = 0;
  for (let ms = 0; ms < 1000; ms += 32) {
    await motionClock.step(32);
    const box = await mark.boundingBox();
    if (!box || box.x > 1000 || box.x + box.width < 900) continue;
    crossings++;
    expect(count(await pixels(page, 900, 0, 100, 1080), blue)).toBeGreaterThan(0.98 * 100 * 1080);
  }
  expect(crossings).toBeGreaterThan(0);
});
