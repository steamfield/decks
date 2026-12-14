/**
 * The laser pointer across windows: `l` in the presenter or the play view, the dot on every
 * audience window in canvas units, and the windows and moments where it must not show.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { settled } from "./fixtures/deck-driver";
import { test } from "./fixtures/parity.fixture";

declare global {
  interface Window {
    laserSends?: { kind: string; x?: number; frame: number | null }[];
    laserDots?: string[];
  }
}

// The parity deck's design canvas.
const DESIGN = { width: 1920, height: 1080 };

const dot = (scope: Page | Locator) => scope.getByRole("img", { name: "Laser pointer" });

async function openWindow(page: Page, hash: string, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto(`/${hash}`);
  await settled(page);
  return page;
}

/** A presenter at slide 1 and two audience windows of different sizes and aspects. */
async function talk(page: Page, newPage: () => Promise<Page>) {
  const audience = await openWindow(page, "#/1", { width: 1280, height: 720 });
  const second = await openWindow(await newPage(), "#/1", { width: 900, height: 800 });
  const presenter = await openWindow(await newPage(), "#/presenter/1", {
    width: 1500,
    height: 950,
  });
  return { audience, second, presenter };
}

/** Moves the mouse to a share of the way across and down `page`'s main frame. */
async function pointAt(page: Page, share: { x: number; y: number }) {
  const box = await page.locator("#deck-frame").boundingBox();
  if (!box) throw new Error("The main frame has no box");
  await page.mouse.move(box.x + share.x * box.width, box.y + share.y * box.height);
}

/**
 * Converts a window position to canvas units: the frame is scaled to the window and the
 * design area is centred in it.
 */
function toCanvas(page: Page, client: { x: number; y: number }) {
  return page.locator("#deck-frame").evaluate(
    (frame: HTMLElement, { client, design }) => {
      const rect = frame.getBoundingClientRect();
      const scale = rect.width / frame.offsetWidth;
      return {
        x: Math.round((client.x - rect.left) / scale - (frame.offsetWidth - design.width) / 2),
        y: Math.round((client.y - rect.top) / scale - (frame.offsetHeight - design.height) / 2),
      };
    },
    { client, design: DESIGN },
  );
}

/** Where the dot's centre is on `page`, in canvas units. */
async function dotPosition(page: Page) {
  await expect(dot(page)).toBeVisible();
  const box = await dot(page).boundingBox();
  if (!box) throw new Error("The laser dot has no box");
  return toCanvas(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
}

/** Waits until the dot on `page` is within one canvas pixel of `expected`. */
async function expectDotAt(page: Page, expected: { x: number; y: number }) {
  await expect
    .poll(async () => {
      const at = await dotPosition(page);
      return Math.max(Math.abs(at.x - expected.x), Math.abs(at.y - expected.y));
    })
    .toBeLessThanOrEqual(1);
}

async function pointerInCanvas(page: Page, share: { x: number; y: number }) {
  const box = await page.locator("#deck-frame").boundingBox();
  if (!box) throw new Error("The main frame has no box");
  return toCanvas(page, { x: box.x + share.x * box.width, y: box.y + share.y * box.height });
}

test("the presenter's pointer shows on audience windows of other sizes at the same canvas spot", async ({
  page,
  context,
}) => {
  const { audience, second, presenter } = await talk(page, () => context.newPage());
  await presenter.keyboard.press("l");
  const share = { x: 0.3, y: 0.65 };
  await pointAt(presenter, share);
  const expected = await pointerInCanvas(presenter, share);
  await expectDotAt(audience, expected);
  await expectDotAt(second, expected);
});

test("the dot hides when the pointer leaves the Current box", async ({ page, context }) => {
  const { audience, second, presenter } = await talk(page, () => context.newPage());
  await presenter.keyboard.press("l");
  await pointAt(presenter, { x: 0.5, y: 0.5 });
  await expect(dot(audience)).toBeVisible();
  await presenter.mouse.move(2, 2);
  await expect(dot(audience)).toHaveCount(0);
  await expect(dot(second)).toHaveCount(0);
  await expect(dot(presenter)).toHaveCount(0);
});

test("reloading the presenter while pointing hides the dot on the audience", async ({
  page,
  context,
}) => {
  const { audience, second, presenter } = await talk(page, () => context.newPage());
  await presenter.keyboard.press("l");
  await pointAt(presenter, { x: 0.5, y: 0.5 });
  await expect(dot(audience)).toBeVisible();
  // A keyboard reload fires no pointerleave, and the page's React cleanup never runs.
  await presenter.reload();
  await expect(dot(audience)).toHaveCount(0);
  await expect(dot(second)).toHaveCount(0);
});

test("pressing l again hides the dot", async ({ page, context }) => {
  const { audience, second, presenter } = await talk(page, () => context.newPage());
  await presenter.keyboard.press("l");
  await pointAt(presenter, { x: 0.5, y: 0.5 });
  await expect(dot(second)).toBeVisible();
  await presenter.keyboard.press("l");
  await expect(dot(audience)).toHaveCount(0);
  await expect(dot(second)).toHaveCount(0);
  await expect(dot(presenter)).toHaveCount(0);
});

test("a slide change hides the dot", async ({ page, context }) => {
  const { audience, second, presenter } = await talk(page, () => context.newPage());
  await presenter.keyboard.press("l");
  await pointAt(presenter, { x: 0.5, y: 0.5 });
  await expect(dot(audience)).toBeVisible();
  await presenter.keyboard.press("ArrowDown");
  await expect(audience).toHaveURL(/#\/2$/);
  await expect(dot(audience)).toHaveCount(0);
  await expect(dot(second)).toHaveCount(0);
  await expect(dot(presenter)).toHaveCount(0);
});

test("l in the play view turns the cursor into the dot there and on other audience windows", async ({
  page,
  context,
}) => {
  const { audience, second } = await talk(page, () => context.newPage());
  await audience.keyboard.press("l");
  const share = { x: 0.7, y: 0.25 };
  await pointAt(audience, share);
  const expected = await pointerInCanvas(audience, share);
  await expectDotAt(audience, expected);
  await expectDotAt(second, expected);
  await expect(audience.locator("#deck-frame")).toHaveCSS("cursor", "none");
});

test("the presenter sends at most one position per animation frame, the latest", async ({
  page,
  context,
}) => {
  const { audience, presenter } = await talk(page, () => context.newPage());
  // Records every laser signal this window sends with the frame it was sent in:
  // document.timeline.currentTime changes once per frame.
  await presenter.evaluate(() => {
    const sends: NonNullable<Window["laserSends"]> = [];
    window.laserSends = sends;
    const post = BroadcastChannel.prototype.postMessage;
    BroadcastChannel.prototype.postMessage = function (message: unknown) {
      const signal = (message as { signal?: { kind: string; x?: number } }).signal;
      if (signal?.kind === "laser")
        sends.push({ ...signal, frame: Number(document.timeline.currentTime) });
      post.call(this, message);
    };
  });
  await presenter.keyboard.press("l");
  // Real mouse input is coalesced to one move per frame by the browser, so bursts of moves
  // within one frame are dispatched directly.
  const lastXs = await presenter.locator("#deck-frame").evaluate(async (frame) => {
    const rect = frame.getBoundingClientRect();
    const lasts: number[] = [];
    for (let burst = 0; burst < 4; burst++) {
      for (let step = 0; step < 5; step++) {
        const clientX = rect.left + 100 + burst * 40 + step * 5;
        frame.dispatchEvent(
          new PointerEvent("pointermove", { clientX, clientY: rect.top + 100, bubbles: true }),
        );
      }
      lasts.push(rect.left + 100 + burst * 40 + 20);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return lasts;
  });
  await expect(dot(audience)).toBeVisible();
  const sends = await presenter.evaluate(() => window.laserSends ?? []);
  const expectedXs = await Promise.all(
    lastXs.map(async (x) => (await toCanvas(presenter, { x, y: 0 })).x),
  );
  expect(sends.map((send) => Math.round(send.x ?? Number.NaN))).toEqual(expectedXs);
  expect(new Set(sends.map((send) => send.frame)).size).toBe(sends.length);
});

test("the dot never shows in overview, print, the presenter's Next preview or a capture", async ({
  page,
  context,
}) => {
  const { audience, presenter } = await talk(page, () => context.newPage());
  const size = { width: 1280, height: 720 };
  const others = {
    overview: await openWindow(await context.newPage(), "#/overview/1", size),
    print: await openWindow(await context.newPage(), "#/print", size),
    capture: await openWindow(await context.newPage(), "?motion=instant#/1", size),
  };
  await presenter.keyboard.press("l");
  await pointAt(presenter, { x: 0.4, y: 0.4 });
  await expect(dot(audience)).toBeVisible();
  // A second position reaching the audience shows the first reached every window by now.
  await pointAt(presenter, { x: 0.6, y: 0.6 });
  await expectDotAt(audience, await pointerInCanvas(presenter, { x: 0.6, y: 0.6 }));
  await expect(dot(presenter.getByRole("region", { name: "Current slide" }))).toBeVisible();
  await expect(dot(presenter.getByRole("region", { name: "Next" }))).toHaveCount(0);
  for (const [name, other] of Object.entries(others)) await expect(dot(other), name).toHaveCount(0);
});

test("a window that joins later never shows a dot sent before it opened", async ({
  page,
  context,
}) => {
  const { audience, presenter } = await talk(page, () => context.newPage());
  await presenter.keyboard.press("l");
  const before = { x: 0.2, y: 0.2 };
  await pointAt(presenter, before);
  await expectDotAt(audience, await pointerInCanvas(presenter, before));
  const late = await context.newPage();
  // Records every place a dot is drawn in the new window, from its first render.
  await late.addInitScript(() => {
    const dots: string[] = [];
    window.laserDots = dots;
    new MutationObserver(() => {
      const drawn = document.querySelector<HTMLElement>('[aria-label="Laser pointer"]');
      const at = drawn && `${drawn.style.left} ${drawn.style.top}`;
      if (at && dots.at(-1) !== at) dots.push(at);
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await openWindow(late, "#/1", { width: 1280, height: 720 });
  await expect(dot(late)).toHaveCount(0);
  // A later position is the sentinel: the late window draws it, and only it.
  const after = { x: 0.8, y: 0.8 };
  await pointAt(presenter, after);
  const expected = await pointerInCanvas(presenter, after);
  await expectDotAt(late, expected);
  const drawn = await late.evaluate(() => window.laserDots ?? []);
  expect(drawn).toHaveLength(1);
  const [left, top] = (drawn[0] ?? "")
    .split(" ")
    .map((value) => Math.round(Number.parseFloat(value)));
  expect(Math.abs((left ?? 0) - expected.x)).toBeLessThanOrEqual(1);
  expect(Math.abs((top ?? 0) - expected.y)).toBeLessThanOrEqual(1);
});
