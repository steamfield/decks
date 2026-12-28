/** The step identity and timing a film consumer sees. */
import { join, resolve } from "node:path";
import { PNG } from "pngjs";
import { expect, it, onTestFinished } from "vitest";
import { launchBrowser } from "./browser";
import { contactSheet } from "./contact-sheet";
import { filmPlan } from "./film-plan";
import { skipBrowserTests } from "./server.test-support";

it("films arrival and clicks backwards under their forward names", () => {
  const out = resolve("takes");
  const a = { slide: 1, click: 2 },
    b = { slide: 2, click: 0 },
    c = { slide: 2, click: 1 };
  expect(filmPlan([2, 1, 3], 2, undefined, false, true, true, out)).toEqual({
    out,
    batch: true,
    jobs: [
      {
        step: { from: b, to: a },
        path: join(out, "02-0.mp4"),
        settled: join(out, "02-0-settled.png"),
      },
      {
        step: { from: c, to: b },
        path: join(out, "02-1.mp4"),
        settled: join(out, "02-1-settled.png"),
      },
    ],
  });
});

it("rejects a slide alongside --all", () => {
  expect(() => filmPlan([1], 1, undefined, true, false, false)).toThrow(
    "Cannot combine --all with slide 1",
  );
});

it.skipIf(skipBrowserTests)(
  "shows the middle of an early fade with its actual time",
  { timeout: 30000 },
  async () => {
    const browser = await launchBrowser();
    onTestFinished(() => browser.close());
    const page = await browser.newPage();
    const frames = [0, 125, 250, 250, 250].map((red) => {
      const png = new PNG({ width: 1, height: 1 });
      png.data.set([red, 0, 0, 255]);
      return PNG.sync.write(png);
    });
    await contactSheet(page, frames, ["0 ms", "25 ms", "50 ms", "75 ms", "100 ms"], 3);
    expect(
      await page
        .getByRole("figure")
        .allTextContents()
        .then((labels) => labels.map((label) => label.trim())),
    ).toEqual(["0 ms", "25 ms", "100 ms"]);
  },
);
