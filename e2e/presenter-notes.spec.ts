import { expect, type Locator } from "@playwright/test";
import { record, test } from "./fixtures/deck.fixture";

// A scrollend from opening the presenter can arrive after the next keypress. Check which
// note reached the top instead. The browser rounds scroll positions to a whole CSS pixel.
async function expectPinned(note: Locator) {
  const segment = note.locator("..");
  await expect(segment).toHaveAttribute("aria-current", "true");
  await expect
    .poll(() =>
      segment.evaluate((element) => {
        const panel = element.parentElement;
        if (!panel) throw new Error("Missing notes panel");
        return Math.round(
          Math.abs(element.getBoundingClientRect().top - panel.getBoundingClientRect().top),
        );
      }),
    )
    .toBe(0);
}

for (const [preference, behavior, action] of [
  ["no-preference", "smooth", "glides"],
  ["reduce", "auto", "jumps"],
] as const) {
  test(`The notes panel ${action} to the next click with reduced motion set to ${preference}.`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: preference });
    await page.goto("/#/presenter/2?clicks=1");
    const notes = page.getByRole("region", { name: "Notes" });
    const first = notes.getByText("First point.", { exact: true });
    const second = notes.getByText("Second point.", { exact: true });
    await expectPinned(first);
    await expect(notes).toHaveCSS("scroll-behavior", behavior);

    // The recorder observes the aria-current mutation in the same task as scrollIntoView.
    // A native smooth scroll starts there even if the browser skips intermediate paints.
    const scroll = await record(
      notes,
      (panel) => ({
        current: panel.querySelector('[aria-current="true"]')?.textContent?.trim(),
        top: panel.scrollTop,
      }),
      () => expectPinned(second),
    );
    await page.keyboard.press("ArrowRight");
    const log = await scroll.log();
    const start = log[0]?.top;
    const end = log.at(-1)?.top;
    if (start === undefined || end === undefined) throw new Error("Missing notes scroll recording");
    expect(end).toBeGreaterThan(start);
    const positions = log.map(({ top }) => top);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    const active = log.find(({ current }) => current === "Second point.");
    expect(active?.top).toBe(behavior === "smooth" ? start : end);
    await expect(second).toBeInViewport();
    await expect(first).not.toBeInViewport();
  });
}
