import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import type { Scene } from "../examples/agent-experience/scene/scene";
import { deckDriver } from "./fixtures/deck-driver";
import { deckServer } from "./fixtures/deck-server";

let server: Awaited<ReturnType<typeof deckServer>>;

test.beforeAll(async ({ browser }) => {
  // Without a GPU the room takes seconds to draw each frame, and warming up needs none of them.
  server = await deckServer(browser, "examples/agent-experience", "?motion=instant");
});
test.afterAll(() => server.close());

const active = (page: Page) => page.locator("[data-deck-active]");
const headline = (page: Page) => active(page).getByRole("heading", { level: 1 });
/** A live room opens once its fonts have loaded, so its absence is only checked after that. */
async function showsStills(page: Page) {
  await expect(page.locator("img").first()).toHaveJSProperty("naturalWidth", 1920);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("canvas")).toHaveCount(0);
}
const roomFails = (page: Page) =>
  page.waitForEvent("console", (message) =>
    message.text().startsWith("The live room is not available"),
  );
/**
 * Without a GPU a frame can take seconds, and the room soon gives way to the stills. A test about
 * the live room skips the shading, so the room stays open on any machine.
 */
async function withoutShading(page: Page) {
  await page.addInitScript(() => {
    WebGL2RenderingContext.prototype.drawArrays = () => {};
  });
}

test("a deck shown without motion has each state's words and no live room", async ({ page }) => {
  await page.goto(`${server.url}?motion=instant#/2`);
  await expect(headline(page)).toHaveText(
    "rr is a CLI I wrote in January to run my tests on other machines.",
  );
  await page.keyboard.press("ArrowRight");
  await expect(headline(page)).toHaveText(
    "I gave it a progress bar, because I was the one watching it.",
  );
  await showsStills(page);
});

test("keys pressed faster than the room moves still end on the right state", async ({ page }) => {
  await withoutShading(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${server.url}#/1`);
  const driver = deckDriver(page);
  await driver.settled();
  for (const key of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft"])
    await page.keyboard.press(key);
  await expect(page).toHaveURL(/#\/2\?clicks=1$/);
  await expect(headline(page)).toHaveText(
    "I gave it a progress bar, because I was the one watching it.",
  );
  await driver.settled();
  expect(errors).toEqual([]);
});

test("the room is drawn at the size of a window that has grown", async ({ page }) => {
  await withoutShading(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto(`${server.url}#/2`);
  await expect(page.locator("canvas")).toHaveJSProperty("width", 640);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.locator("canvas")).toHaveJSProperty("width", 1280);
});

test("a browser without WebGL shows the still under the slide's own words", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
      apply: (target, canvas, args) =>
        args[0] === "webgl2" ? null : Reflect.apply(target, canvas, args),
    });
  });
  await page.goto(`${server.url}#/18`);
  await expect(headline(page)).toHaveCSS("-webkit-text-fill-color", "rgb(241, 236, 226)");
  await showsStills(page);
});

test("a room whose concrete cannot be fetched leaves the still in place", async ({ page }) => {
  await page.route(/surfaces\/wall\.avif$/, (route) => route.abort());
  const failed = roomFails(page);
  await page.goto(`${server.url}#/2`);
  await failed;
  await expect(headline(page)).toHaveCSS("-webkit-text-fill-color", "rgb(241, 236, 226)");
  await showsStills(page);
});

test("a graphics card with no room for the pictures leaves the still in place", async ({
  page,
}) => {
  await page.addInitScript(() => {
    WebGL2RenderingContext.prototype.checkFramebufferStatus = (target) => target;
  });
  const failed = roomFails(page);
  await page.goto(`${server.url}#/2`);
  await failed;
  await expect(headline(page)).toHaveCSS("-webkit-text-fill-color", "rgb(241, 236, 226)");
  await showsStills(page);
});

test("losing the graphics context mid-talk puts the still in its place", async ({ page }) => {
  await withoutShading(page);
  await page.goto(`${server.url}#/2`);
  await page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
    canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  });
  await expect(headline(page)).toHaveCSS("-webkit-text-fill-color", "rgb(241, 236, 226)");
  await showsStills(page);
  await page.keyboard.press("ArrowRight");
  await expect(headline(page)).toHaveText(
    "I gave it a progress bar, because I was the one watching it.",
  );
  await showsStills(page);
});

test("a slide whose room is slow to open shows its still and its words", async ({ page }) => {
  await withoutShading(page);
  const fonts: (() => void)[] = [];
  await page.route(/\.woff2/, async (route) => {
    await new Promise<void>((release) => fonts.push(release));
    await route.continue();
  });
  await page.goto(`${server.url}#/2`);
  await expect(active(page).locator("img")).toHaveCSS("opacity", "1");
  await expect(headline(page)).toHaveCSS("opacity", "1");
  await expect(headline(page)).toHaveCSS("-webkit-text-fill-color", "rgb(241, 236, 226)");
  for (const release of fonts) release();
  await expect(page.locator("canvas")).toBeVisible();
});

test("a framed deck is settled once its first slide is lit, before a slow room opens", async ({
  page,
}) => {
  const warnings: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "warning") warnings.push(message.text());
  });
  await page.route(/surfaces\/wall\.avif$/, () => {});
  await page.goto(`${server.url}?motion=instant#/1`);
  await page.setContent(`<iframe src="${server.url}#/2" width="1280" height="720"></iframe>`);
  const slide = page.frameLocator("iframe").locator("[data-deck-active]");
  // Read in the same turn as `settled()` resolves: a moment later the still is up either way.
  const opacity = await slide.getByRole("heading", { level: 1 }).evaluate(async (heading) => {
    await window.__deck?.settled();
    return getComputedStyle(heading).opacity;
  });
  expect(opacity).toBe("1");
  // The room gives up on its pictures after ten seconds. That it hasn't yet is what this is about.
  expect(warnings.filter((text) => text.startsWith("The live room"))).toEqual([]);
});

test("the overview and the presenter's window show stills", async ({ page }) => {
  await page.goto(`${server.url}#/overview`);
  await expect(page.getByText("Seven of them came out as skinny columns.")).toBeVisible();
  await showsStills(page);
  await page.goto(`${server.url}#/presenter/10`);
  await expect(page.getByText("Agents used to read the whole test log.").first()).toBeVisible();
  await showsStills(page);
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

test("words across an opening are missing from the light on the floor, in the still too", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto(`${server.url}?motion=instant#/3`);
  await deckDriver(page).settled();
  const brightness = await page.evaluate(
    async ({ room, plate }) => {
      await document.fonts.ready;
      const [{ sceneOf }, { renderPlate }] = await Promise.all([import(room), import(plate)]);
      const scene = sceneOf(document.querySelector("[data-deck-active]"));
      /** The mean of a box of the page, 0 to 255. A still shows 320 by 180 more around it, at 0.75. */
      const mean = async (still: Blob, x: number, y: number, w: number, h: number) => {
        const canvas = new OffscreenCanvas(w * 0.75, h * 0.75);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("No 2D canvas.");
        const image = await createImageBitmap(still);
        context.drawImage(image, -(x + 320) * 0.75, -(y + 180) * 0.75);
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        return (
          data.reduce((sum, value, k) => sum + (k % 4 === 3 ? 0 : value), 0) / (data.length * 0.75)
        );
      };
      const measured = async (still: Blob) => ({
        quote: await mean(still, 180, 340, 700, 160),
        floor: await mean(still, 120, 990, 700, 50),
      });
      return {
        worded: await measured(await renderPlate(scene)),
        bare: await measured(await renderPlate({ ...scene, painted: [] })),
      };
    },
    { room: "/components/Room.tsx", plate: "/scene/render-plate.ts" },
  );
  expect(brightness.worded.floor).toBeLessThan(brightness.bare.floor - 5);
  // The page sets the words themselves, so the still must not have them as well.
  expect(Math.abs(brightness.worded.quote - brightness.bare.quote)).toBeLessThan(2);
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
