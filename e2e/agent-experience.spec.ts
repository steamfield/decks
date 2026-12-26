import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import type { Scene } from "../examples/agent-experience/scene/scene";
import { deckDriver } from "./fixtures/deck-driver";
import { deckServer } from "./fixtures/deck-server";

let server: Awaited<ReturnType<typeof deckServer>>;

test.beforeAll(async ({ browser }) => {
  server = await deckServer(browser, "examples/agent-experience");
});
test.afterAll(() => server.close());

const active = (page: Page) => page.locator("[data-deck-active]");
const headline = (page: Page) => active(page).getByRole("heading", { level: 1 });

test("a deck shown without motion has each state's words and no live room", async ({ page }) => {
  await page.goto(`${server.url}?motion=instant#/2`);
  await expect(headline(page)).toHaveText("I built rr to run my tests on other machines.");
  await page.keyboard.press("ArrowRight");
  await expect(headline(page)).toHaveText("It had a spinner, colors and a progress bar.");
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("keys pressed faster than the room moves still end on the right state", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${server.url}#/1`);
  const driver = deckDriver(page);
  await driver.settled();
  for (const key of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft"])
    await page.keyboard.press(key);
  await expect(page).toHaveURL(/#\/2\?clicks=1$/);
  await expect(headline(page)).toHaveText("It had a spinner, colors and a progress bar.");
  await driver.settled();
  expect(errors).toEqual([]);
});

test("a browser without WebGL shows the still under the slide's own words", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
      apply: (target, canvas, args) =>
        args[0] === "webgl2" ? null : Reflect.apply(target, canvas, args),
    });
  });
  await page.goto(`${server.url}#/19`);
  await expect(headline(page)).toHaveCSS("-webkit-text-fill-color", "rgb(241, 236, 226)");
  await expect(active(page).locator("img")).toHaveJSProperty("naturalWidth", 1920);
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("the overview and the presenter's window show stills", async ({ page }) => {
  await page.goto(`${server.url}#/overview`);
  await expect(page.getByText("Seven had folded into narrow columns.")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.goto(`${server.url}#/presenter/11`);
  await expect(page.getByText("At first, agents read the whole test log.").first()).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("each still was rendered from the slide as it is now", async ({ page }) => {
  test.setTimeout(120_000);
  const recorded = readFileSync("examples/agent-experience/plates/scenes.ndjson", "utf8")
    .trim()
    .split("\n")
    .map((line): Omit<Scene, "painted"> & { state: string } => JSON.parse(line));
  await page.goto(`${server.url}?motion=instant#/1`);
  await deckDriver(page).settled();
  for (const { state, ...still } of recorded) {
    const [, slide, click] = /^0*(\d+)-.*-(\d+)$/.exec(state) ?? [];
    const now = await page.evaluate(
      async ({ hash, room }) => {
        location.hash = hash;
        await window.__deck?.settled();
        await document.fonts.ready;
        const { sceneOf } = await import(room);
        const { painted: _, ...lit } = sceneOf(document.querySelector("[data-deck-active]"));
        return lit;
      },
      { hash: `#/${slide}?clicks=${click}`, room: "/components/Room.tsx" },
    );
    expect(differences(still, now), `${state}: run scripts/plates.mjs again`).toEqual([]);
  }
});

/** The paths at which two scenes differ. Lengths may differ by the pixel or two fonts vary by. */
function differences(a: unknown, b: unknown, path = ""): string[] {
  if (typeof a === "number" && typeof b === "number") {
    const slack = /\.(x|y)$/.test(path) ? 2 : 0.001;
    return Math.abs(a - b) <= slack ? [] : [`${path}: ${a} is now ${b}`];
  }
  if (a && b && typeof a === "object" && typeof b === "object") {
    const [left, right] = [new Map(Object.entries(a)), new Map(Object.entries(b))];
    return [...new Set([...left.keys(), ...right.keys()])].flatMap((key) =>
      differences(left.get(key), right.get(key), `${path}.${key}`),
    );
  }
  return a === b ? [] : [`${path}: ${a} is now ${b}`];
}
