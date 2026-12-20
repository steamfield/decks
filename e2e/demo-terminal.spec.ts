import { spawnSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";
import { dev, loadDeck } from "@steamfield/decks/node";
import { PNG } from "pngjs";
import theme from "../examples/building-for-agents/theme.json" with { type: "json" };
import { settled } from "./fixtures/deck.fixture";
import { test as base } from "./fixtures/motion.fixture";

// Playwright shares Chromium. Each shell needs a fresh server because it survives page reloads.
const test = base.extend({
  baseURL: async ({ browserName: _browserName }, use) => {
    const server = await dev(await loadDeck("examples/building-for-agents"), {
      port: 0,
      liveTerm: true,
    });
    try {
      await use(server.url);
    } finally {
      await server.close();
    }
  },
});

test.beforeEach(() => {
  test.skip(spawnSync("zsh", ["--version"]).status !== 0, "Live terminal tests require zsh");
});

async function openDemo(page: Page, position: string) {
  await page.goto(`/${position}`);
  await page.getByRole("heading", { name: "Stacks gives a failed check an exit code." }).waitFor();
  await settled(page);
}

test("the opening caption stays visible with the screen off, including after stepping back", async ({
  page,
}) => {
  await openDemo(page, "?motion=instant#/7");
  const leads = await page.evaluate<string[]>(
    `import("/data/07-stacks-live.ts").then(({ COPY }) => COPY.map(entry => entry.lead))`,
  );
  for (const [key, click] of [
    ["", 0],
    ["ArrowRight", 1],
    ["ArrowLeft", 0],
  ] as const) {
    if (key) await page.keyboard.press(key);
    await expect(page.locator("[data-deck-active]")).toHaveAttribute(
      "data-deck-click",
      String(click),
    );
    await settled(page);
    const lead = leads[click];
    if (!lead) throw new Error(`Missing caption at click ${click}`);
    await expect
      .poll(() =>
        page
          .getByText(lead, { exact: true })
          .evaluateAll((elements) =>
            elements.some((element) =>
              element.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
            ),
          ),
      )
      .toBe(true);
  }
});

test("all sixteen ANSI colors remain visually distinct in the live pane", async ({ page }) => {
  await openDemo(page, "#/7?clicks=1");
  const terminal = page.getByRole("application", { name: "Live terminal" });
  await terminal.getByText("$", { exact: true }).waitFor();
  await terminal.click();
  await page.keyboard.type(
    "for n in {0..15}; do if (( n < 8 )); then c=$((30+n)); else c=$((90+n-8)); fi; printf '\\e[%smANSI%02d\\e[0m ' $c $n; done; printf '\\n'",
  );
  await page.keyboard.press("Enter");
  await expect(terminal.getByText("ANSI15", { exact: true })).toBeVisible();
  await settled(page);
  const palette = [
    theme.text.faint,
    theme.ramps.rose[0],
    theme.ramps.emerald[1],
    theme.ramps.amber[1],
    theme.ramps.violet[1],
    theme.ramps.rose[1],
    theme.ramps.cyan[1],
    theme.text.secondary,
    theme.text.muted,
    theme.ramps.rose[2],
    theme.ramps.emerald[2],
    theme.ramps.amber[2],
    theme.ramps.violet[2],
    theme.ramps.rose[3],
    theme.ramps.cyan[2],
    theme.text.highlight,
  ];
  const labels = terminal.getByText(/^ANSI\d{2}$/);
  await expect(labels).toHaveText(palette.map((_, n) => `ANSI${String(n).padStart(2, "0")}`));
  const boxes = await labels.evaluateAll((spans) =>
    spans.map((span) => {
      const { x, y, width, height } = span.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
  const frame = PNG.sync.read(await page.screenshot({ scale: "css" }));
  for (const [n, color] of palette.entries()) {
    if (!color) throw new Error(`Missing ANSI color ${n}`);
    const box = boxes[n];
    if (!box) throw new Error(`Missing ANSI sample ${n}`);
    const image = new PNG({ width: Math.floor(box.width), height: Math.floor(box.height) });
    PNG.bitblt(frame, image, Math.ceil(box.x), Math.ceil(box.y), image.width, image.height, 0, 0);
    // Solid glyph interiors are brighter than the CRT background and antialiased edges.
    let brightest = [0, 0, 0];
    let brightness = 0;
    for (let at = 0; at < image.data.length; at += 4) {
      const pixel = [image.data[at] ?? 0, image.data[at + 1] ?? 0, image.data[at + 2] ?? 0];
      const value = pixel.reduce((sum, channel) => sum + channel * channel, 0);
      if (value > brightness) {
        brightness = value;
        brightest = pixel;
      }
    }
    const expected = [...color.matchAll(/[a-f\d]{2}/gi)].map(([hex]) => Number.parseInt(hex, 16));
    expect(expected).toHaveLength(3);
    for (const [channel, value] of expected.entries())
      expect(
        Math.abs((brightest[channel] ?? 0) - value),
        `ANSI ${n}, channel ${channel}`,
      ).toBeLessThanOrEqual(16);
  }
});

test("selected plain output retains light glyphs against a dark background", async ({ page }) => {
  await openDemo(page, "#/7?clicks=1");
  const terminal = page.getByRole("application", { name: "Live terminal" });
  await terminal.getByText("$", { exact: true }).waitFor();
  await terminal.click();
  await page.keyboard.type("printf 'Selection remains readable\\n'");
  await page.keyboard.press("Enter");
  const output = terminal.getByText("Selection remains readable", { exact: true });
  await expect(output).toBeVisible();
  await settled(page);
  const clip = await output.boundingBox();
  if (!clip) throw new Error("Missing selection output bounds");
  const before = PNG.sync.read(await page.screenshot({ clip }));
  await output.click({ clickCount: 3 });
  const selected = PNG.sync.read(await page.screenshot({ clip }));
  expect(selected.data).not.toEqual(before.data);
  let dark = 0;
  let light = 0;
  for (let at = 0; at < selected.data.length; at += 4) {
    const sum =
      (selected.data[at] ?? 0) + (selected.data[at + 1] ?? 0) + (selected.data[at + 2] ?? 0);
    if (sum < 3 * 120) dark++;
    if (sum > 3 * 180) light++;
  }
  const pixels = selected.width * selected.height;
  // Ignore the unselected edge pixels from fractional slide coordinates.
  expect(dark / pixels).toBeGreaterThan(0.2);
  expect(light / pixels).toBeGreaterThan(0.05);
});
