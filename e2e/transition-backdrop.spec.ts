/** Paint and timing of the gallery's snapshot groups. */
import { expect } from "@playwright/test";
import { PNG } from "pngjs";
import { slideNo } from "./fixtures/motion-gallery";
import { seekTransition } from "./fixtures/transition-seek";
import { open, test } from "./fixtures/transitions";

for (const name of ["flip", "cube"]) {
  test(`${name} exposes the gallery canvas at the midpoint`, async ({ page }, info) => {
    await page.route("**/setup.ts", (route) =>
      route.fulfill({ contentType: "text/javascript", body: "export {}" }),
    );
    await open(page, slideNo(`transition-${name}`));
    await page.addStyleTag({
      content:
        ":root {color-scheme:light;background:white} body {background:white} [data-deck-slide] {background:var(--gallery-canvas) !important} ::view-transition-old(root), ::view-transition-new(root) { animation-play-state: paused !important }",
    });
    await page.keyboard.press("ArrowRight");
    await page.evaluate(async () => {
      await window.e2eTransition?.ready;
      for (const a of document.getAnimations()) {
        if (a.effect instanceof KeyframeEffect && a.effect.pseudoElement?.endsWith("(root)")) {
          a.pause();
          a.currentTime = Number(a.effect.getComputedTiming().endTime) / 2;
        }
      }
    });
    const shot = PNG.sync.read(await page.screenshot({ path: info.outputPath(`${name}.png`) }));
    await seekTransition(page, "root", [0.5]);
    expect(Math.max(...shot.data.subarray(0, 3))).toBeLessThan(40);
  });
}

for (const [name, no] of [
  ["fade", 1],
  ["blur", slideNo("transition-blur")],
] as const) {
  test(`${name} ends with its root snapshots`, async ({ page }) => {
    await open(page, no);
    await page.keyboard.press("ArrowRight");
    const times = await page.evaluate(async () => {
      await window.e2eTransition?.ready;
      return document
        .getAnimations()
        .flatMap(({ effect }) =>
          effect instanceof KeyframeEffect && effect.pseudoElement?.startsWith("::view-transition")
            ? [{ group: effect.pseudoElement, end: effect.getComputedTiming().endTime }]
            : [],
        );
    });
    const root = times.find((t) => t.group === "::view-transition-new(root)");
    expect(root).toBeDefined();
    expect(times.some((t) => t.group.includes("deck-layer-above"))).toBe(true);
    expect(
      times.map((t) => t.end),
      JSON.stringify(times),
    ).toEqual(times.map(() => root?.end));
    await expect(page.locator("html")).not.toHaveAttribute("data-deck-transition");
  });
}
