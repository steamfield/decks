/**
 * Lookups and pose readers for the motion gallery deck (`examples/motion`), shared by the motion
 * specs, plus the production preview that the gallery walk runs against.
 */
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, type Page } from "@playwright/test";
import { build, loadDeck, scanSlides } from "@steamfield/decks/node";
import { preview } from "vite";
import { settled as settleDeck } from "./deck-driver";

export const gallery = await scanSlides(await loadDeck("examples/motion"));

/**
 * The 1-based number of a gallery slide, looked up by its file name without the order prefix
 * ("push" for `17-push.mdx`), so inserting or reordering slides does not move a test. Two files
 * can share a name (`01-cover`, `27-cover`); `occurrence` picks among them in deck order.
 *
 * @throws {Error} When no gallery slide has that name.
 */
export function slideNo(name: string, occurrence = 0) {
  const matches = gallery.filter((slide) => slide.meta.id.replace(/^\d+-/, "") === name);
  const match = matches[occurrence];
  if (!match) throw new Error(`No gallery slide named "${name}" (occurrence ${occurrence})`);
  return match.meta.no;
}

/**
 * Waits until the page shows gallery slide `no` at `click`: active, titled and in the URL.
 *
 * @throws {Error} When `no` is not a gallery slide.
 */
export async function position(page: Page, no: number, click = 0) {
  const slide = gallery[no - 1];
  if (!slide) throw new Error(`Unknown gallery slide ${no}`);
  await expect(page.locator("[data-deck-active]")).toHaveAttribute("data-deck-slide", String(no));
  await expect(page.locator("[data-deck-active]")).toHaveAttribute(
    "data-deck-click",
    String(click),
  );
  await expect(page.locator("[data-deck-active]").getByRole("heading").first()).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`#/${no}${click ? `\\?clicks=${click}` : ""}$`));
}

/** Waits for the deck to settle and for the gsap-driven figures to reach their pose for `click`. */
export async function settled(page: Page, no: number, click: number) {
  await settleDeck(page);
  if (no === slideNo("count-up"))
    await expect(page.locator('[data-deck-active] span[aria-hidden="true"]')).toHaveText(
      click ? "1,200" : "0",
    );
  if (no === slideNo("timeline"))
    await expect(
      page.getByRole("img", { name: "Three beats move and recolor two shapes" }).locator("g"),
    ).toHaveAttribute("transform", `translate(${140 + click * 320} 260)`);
  if (no === slideNo("tween"))
    await expect(
      page
        .getByRole("img", { name: "A circle grows from radius 48 to 180" })
        .locator("circle")
        .last(),
    ).toHaveAttribute("r", click ? "180" : "48");
}

/**
 * Reads the active slide's pose: for every element of its content (layers excluded), the
 * computed styles motion writes, its own text, the SVG geometry gsap tweens and its box. Every
 * gallery slide has content, so two poses compare real elements even where no Step exists.
 *
 * Values that render the same are written one way: an identity matrix as no transform, a
 * stroke offset to 0.01px, and a `url(#id)` without the id, which a remount renumbers.
 * Elements an infinite animation moves are left out, since they never come to rest, and so are
 * elements matching `except`, for a figure whose live and instant renders differ by design.
 */
export async function poses(page: Page, except?: string) {
  const content = await page.locator("[data-deck-active]").evaluate((slide, except) => {
    const identity = /^matrix\(1, ?0, ?0, ?1, ?0, ?0\)$/;
    const same = (value: string | null) =>
      value === null || identity.test(value) ? null : value.replace(/url\([^)]*\)/g, "url()");
    const geometry = ["transform", "d", "r", "cx", "cy", "x", "y", "width", "height", "points"];
    const restless = new Set(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations === Infinity)
        .map((animation) =>
          animation.effect instanceof KeyframeEffect ? animation.effect.target : null,
        ),
    );
    const moving = (element: Element) => {
      for (let node: Element | null = element; node && node !== slide; node = node.parentElement)
        if (restless.has(node)) return true;
      return false;
    };
    return Array.from(slide.querySelectorAll("*"))
      .filter((element) => !element.closest("[data-deck-layer]") && !moving(element))
      .filter((element) => !except || !element.closest(except))
      .map((element) => {
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        return {
          tag: element.tagName,
          text: Array.from(element.childNodes, (node) =>
            node.nodeType === Node.TEXT_NODE ? node.textContent : "",
          ).join(""),
          opacity: style.opacity,
          transform: same(style.transform) ?? "none",
          filter: same(style.filter),
          clip: same(style.clipPath),
          visibility: style.visibility,
          background: style.backgroundSize,
          stroke: Math.round(Number.parseFloat(style.strokeDashoffset) * 100) / 100,
          fill: same(style.fill),
          color: style.color,
          svg:
            element instanceof SVGElement
              ? geometry.map((name) => {
                  // A tween and a direct draw can serialize the same label position differently.
                  if (
                    element instanceof SVGTextPositioningElement &&
                    (name === "x" || name === "y")
                  )
                    return Array.from(element[name].animVal, (length) => length.value);
                  return same(element.getAttribute(name));
                })
              : null,
          box: [box.x, box.y, box.width, box.height],
        };
      });
  }, except);
  expect(content, "the active slide has comparable content").not.toHaveLength(0);
  return content;
}

type Poses = Awaited<ReturnType<typeof poses>>;

/** `actual` with every number within a twentieth of a pixel of `expected`'s replaced by it. */
function near<T>(actual: T, expected: unknown): T {
  const number = /-?\d+(?:\.\d+)?(?:e-?\d+)?/g;
  const wanted = JSON.stringify(expected ?? null).match(number) ?? [];
  let next = 0;
  return JSON.parse(
    JSON.stringify(actual).replace(number, (found) => {
      const want = wanted[next++];
      return want && Math.abs(Number(found) - Number(want)) <= 0.05 ? want : found;
    }),
  );
}

/**
 * Compares two poses. A chart that measures itself while its figure still moves reads its size
 * with float noise, which the browser's 1/64px layout grid can turn into 0.04px. Rounding both
 * sides would leave that noise on the rounding edge, so boxes and SVG lengths get a tolerance.
 */
export function expectSamePose(actual: Poses, expected: Poses = []) {
  const same = actual.map((element, i) => ({
    ...element,
    box: near(element.box, expected[i]?.box),
    svg: near(element.svg, expected[i]?.svg),
  }));
  expect(same).toEqual(expected);
}

/**
 * Presses ArrowRight on a slide whose nested steps fade in, and pauses their opacity
 * transitions 90ms in. The transitions are caught in the same task that changes the step
 * state, before any frame renders, so a slow host cannot let them finish first.
 *
 * @returns How many transitions were paused.
 */
export async function pauseEntry(page: Page) {
  const armed = await page.locator("[data-deck-active]").evaluateHandle((slide) => {
    const items = () => Array.from(slide.querySelectorAll("[data-step-state] [data-step-state]"));
    // Resolve the pre-click styles now, so the click's style change starts transitions from them.
    for (const element of items()) getComputedStyle(element).opacity;
    const paused = new Promise<number>((resolve) => {
      const observer = new MutationObserver(() => {
        const elements = items();
        for (const element of elements) getComputedStyle(element).opacity;
        const animations = document.getAnimations().filter((animation) => {
          const effect = animation.effect;
          const target = effect instanceof KeyframeEffect ? effect.target : null;
          return (
            animation instanceof CSSTransition &&
            animation.transitionProperty === "opacity" &&
            elements.some((element) => element === target)
          );
        });
        if (!animations.length) return;
        observer.disconnect();
        for (const animation of animations) {
          animation.pause();
          animation.currentTime = 90;
        }
        resolve(animations.length);
      });
      observer.observe(slide, {
        subtree: true,
        attributes: true,
        attributeFilter: ["data-step-state"],
      });
    });
    return { paused };
  });
  try {
    await page.keyboard.press("ArrowRight");
    return await armed.evaluate((state) => state.paused);
  } finally {
    await armed.dispose();
  }
}

/**
 * Builds the gallery for production and serves it with Vite's preview on a port the OS picks.
 * The build lives in a temporary directory that `close` removes along with the server.
 * @throws {Error} If the build fails or Vite cannot provide a local preview URL.
 */
export async function galleryPreview() {
  await mkdir(resolve(".tmp"), { recursive: true });
  const outDir = await mkdtemp(resolve(".tmp/e2e-gallery-build-"));
  try {
    await build(await loadDeck("examples/motion"), { outDir, base: "/", ogImage: false });
    const server = await preview({
      configFile: false,
      logLevel: "silent",
      build: { outDir },
      preview: { port: 0, open: false },
    });
    const close = async () => {
      try {
        await server.close();
      } finally {
        await rm(outDir, { recursive: true, force: true });
      }
    };
    const url = server.resolvedUrls?.local[0];
    if (!url) {
      await close();
      throw new Error(`Vite preview of ${outDir} reported no local URL`);
    }
    return { url, close };
  } catch (cause) {
    await rm(outDir, { recursive: true, force: true });
    throw cause;
  }
}
