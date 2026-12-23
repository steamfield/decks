/** Seek the painted aperture and the route in a real SVG viewport. */
import { expect, type Page } from "@playwright/test";
import { PNG } from "pngjs";
import { templateTest } from "./fixtures/motion.fixture";
import { near } from "./fixtures/near";

const line = (color: string) => `<h1>The crew</h1>

<Step at={0} as="p" enter="mask"><span style={{background:"${color}",color:"transparent"}}>North pier, nine o'clock</span></Step>`;
const words = "A ferry crosses the channel every morning. ".repeat(10).trim();
const test = templateTest([
  `<div style={{position:"absolute",left:400,top:400,display:"grid"}}>
<div style={{gridArea:"1/1"}}><Step at={0} until={1} exit="mask"><div style={{width:200,height:100,background:"red"}} /></Step></div>
<div style={{gridArea:"1/1"}}><Step at={1} enter="mask"><div style={{width:200,height:100,background:"lime"}} /></Step></div>
</div>`,
  line("red"),
  line("lime"),
  `<div style={{fontSize:32,width:620}}><TextReveal at={1} enter="mask">${words}</TextReveal></div>
<div dir="rtl"><TextReveal at={1} enter="mask">موعد الرحلة القادمة</TextReveal></div>`,
  `<svg role="img" aria-label="Crossing" viewBox="0 0 500 300" stroke="red"><RouteMarker at={2} stops={[0,0.4,1]} d="M10 50 Q120 270 460 120"><circle r="10"/></RouteMarker></svg>`,
  `<div style={{position:"absolute",left:400,top:400}}><Step at={1} enter="mask"><div style={{width:200,height:100,boxShadow:"0 0 0 40px lime"}} /></Step></div>`,
  `import { MotionTemplate } from "@steamfield/decks/kit";

<MotionTemplate template="stat-burst" value={45} suffix=" days" label="Typical wait" />`,
  `import { MotionTemplate } from "@steamfield/decks/kit";

<MotionTemplate template="bar-board" source="Illustrative figures" suffix=" kg/day" rows={[{label:"Quay",value:30},{label:"Jetty",value:20}]} />`,
  `import { DataTemplate } from "@steamfield/decks/kit";

<DataTemplate template="line-trend" build="focus" title="Ferry trips swing daily." source="Illustrative figures" x={["Mon","Tue","Wed","Thu"]} series={[{label:"Ferry",values:[0,100,0,100]},{label:"Bus",values:[40,50,60,50]}]} />`,
]);

async function colors(page: Page, x: number, y: number, width: number, height: number) {
  const { data } = PNG.sync.read(await page.screenshot({ clip: { x, y, width, height } }));
  const red: number[] = [],
    lime: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] === 255 && data[i + 1] === 0 && data[i + 2] === 0)
      red.push(y + Math.floor(i / 4 / width));
    if (data[i] === 0 && data[i + 1] === 255 && data[i + 2] === 0)
      lime.push(y + Math.floor(i / 4 / width));
  }
  return { red, lime };
}

for (const back of [false, true]) {
  test(`the swap keeps its aperture still going ${back ? "back" : "forward"}`, async ({
    page,
    deck,
  }) => {
    await deck.goto(1, back ? 1 : 0);
    const strip = () => colors(page, 500, 250, 1, 400);
    const start = await strip();
    expect(near((back ? start.lime : start.red).length, 100, 2)).toBe(100);
    await page.locator("[data-deck-active]").evaluate((slide) => {
      const observer = new MutationObserver(() => {
        observer.disconnect();
        for (const a of slide.getAnimations({ subtree: true })) {
          a.pause();
          a.currentTime = 0;
        }
      });
      observer.observe(slide, { attributes: true, attributeFilter: ["data-deck-click"] });
    });
    await deck.press(back ? "ArrowLeft" : "ArrowRight");
    const heights = [];
    for (const time of [50, 80, 110, 140, 170, 200, 250, 300]) {
      await page.evaluate((time) => {
        for (const a of document.getAnimations()) a.currentTime = time;
      }, time);
      const { red, lime } = await strip();
      const rows = [...red, ...lime];
      expect(rows.every((y) => y >= 383 && y < 517)).toBe(true);
      expect(Math.min(red.length, lime.length)).toBeLessThan(50);
      heights.push(red.length, lime.length);
    }
    expect(heights.some((height) => height > 0 && height < 100)).toBe(true);
    await page.evaluate(() => {
      for (const a of document.getAnimations()) a.finish();
    });
    await deck.settled();
    const end = await strip();
    expect(near((back ? end.red : end.lime).length, 100, 2)).toBe(100);
  });
}

test("carry masks a previously revealed line on departure and arrival", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(2);
  await page.evaluate(() => window.__deck?.preload(3));
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  const frame = () => colors(page, 0, 0, 1920, 1080);
  await motionClock.step(32);
  expect((await frame()).lime.length).toBe(0);
  await motionClock.step(900);
  expect((await frame()).red.length).toBe(0);
  await motionClock.settle();
  expect((await frame()).lime.length).toBeGreaterThan(1000);
});

test("ink outside a masked line is whole at rest and hidden before it", async ({ page, deck }) => {
  await deck.goto(6);
  const rows = async () => (await colors(page, 500, 200, 1, 500)).lime.length;
  expect(await rows()).toBe(0);
  await deck.press("ArrowRight");
  await deck.settled();
  expect(near(await rows(), 80, 2)).toBe(80);
});

for (const [name, slide, clicks] of [
  ["stat-burst", 7, 0],
  ["bar-board", 8, 1],
  ["line-trend", 9, 1],
] as const) {
  test(`the finished ${name} loses no ink to its masks`, async ({ page, deck }) => {
    await deck.goto(slide, clicks);
    const masked = PNG.sync.read(await page.screenshot());
    const masks = await page.locator("[data-deck-active]").evaluate((root) => {
      const shaped = Array.from(root.querySelectorAll<HTMLElement>("*")).filter(
        (element) => getComputedStyle(element).clipPath !== "none",
      );
      for (const element of shaped) element.style.clipPath = "none";
      return shaped.length;
    });
    expect(masks).toBeGreaterThan(0);
    const whole = PNG.sync.read(await page.screenshot());
    let cut = 0;
    for (let i = 0; i < whole.data.length; i += 4)
      if (Math.abs((whole.data[i + 1] ?? 0) - (masked.data[i + 1] ?? 0)) > 64) cut++;
    expect(cut).toBeLessThan(5);
  });
}

test("a long wrapped reveal keeps Arabic words intact and lands within one beat", async ({
  page,
  deck,
}) => {
  await deck.goto(4);
  const span = await page.locator("[data-deck-active]").evaluateHandle((slide) => {
    const result = new Promise<number>((resolve) => {
      const observer = new MutationObserver(() => {
        observer.disconnect();
        const ends = slide
          .getAnimations({ subtree: true })
          .map((a) => Number(a.effect?.getComputedTiming().endTime ?? 0));
        resolve(Math.max(...ends));
      });
      observer.observe(slide, { attributes: true, attributeFilter: ["data-deck-click"] });
    });
    return { result };
  });
  await deck.press("ArrowRight");
  await deck.settled();
  const end = await span.evaluate(({ result }) => result);
  expect(end).toBeGreaterThan(0);
  expect(end).toBeLessThanOrEqual(1500);
  const ferries = page.getByText("ferry", { exact: true });
  await expect(ferries).toHaveCount(10);
  const rows = await ferries.evaluateAll((words) =>
    words.map((word) => word.getBoundingClientRect().top),
  );
  expect(new Set(rows).size).toBeGreaterThan(1);
  for (const word of ["موعد", "الرحلة", "القادمة"])
    await expect(page.getByText(word, { exact: true })).toBeVisible();
  await expect(ferries.last()).toBeVisible();
});

test("the marker meets the end of the stroke on both legs and Back", async ({
  page,
  deck,
  motionClock,
}) => {
  await deck.goto(5);
  const pose = () =>
    page.getByRole("img", { name: "Crossing" }).evaluate((svg) => {
      const path = svg.querySelector("path");
      const marker = svg.querySelector("circle")?.parentElement;
      if (!path || !(marker instanceof SVGGElement)) throw new Error("Missing route or marker");
      const fraction = 1 - Number.parseFloat(getComputedStyle(path).strokeDashoffset);
      const point = path.getPointAtLength(path.getTotalLength() * fraction);
      const matrix = marker.transform.baseVal.getItem(0).matrix;
      return { fraction, error: Math.hypot(point.x - matrix.e, point.y - matrix.f) };
    });
  const rests = async (stop: number) => {
    const { fraction, error } = await pose();
    expect(fraction).toBeCloseTo(stop, 2);
    expect(error).toBeLessThan(1);
  };
  await motionClock.pauseAt();
  await deck.press("ArrowRight");
  await motionClock.settle();
  await rests(0);
  for (const [from, to] of [
    [0, 0.4],
    [0.4, 1],
    [1, 0.4],
    [0.4, 0],
  ] as const) {
    await deck.press(from < to ? "ArrowRight" : "ArrowLeft");
    await motionClock.step(from < to ? 160 : 208);
    const mid = await pose();
    expect(mid.fraction).toBeGreaterThan(Math.min(from, to));
    expect(mid.fraction).toBeLessThan(Math.max(from, to));
    expect(mid.error).toBeLessThan(1);
    await motionClock.settle();
    await rests(to);
  }
});
