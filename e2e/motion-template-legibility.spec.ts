import { readFile } from "node:fs/promises";
import { expect } from "@playwright/test";
import { PNG } from "pngjs";
import { settled, test } from "./fixtures/deck.fixture";
import { kitFixture } from "./fixtures/kit.fixture";

test("the larger ring points to Security and distinguishes the two $1M entries without colour", async ({
  page,
  deckServer,
}) => {
  const guide = "examples/guide-demos";
  const server = await kitFixture(deckServer, {
    "slides/01-donut.mdx": await readFile(`${guide}/slides/35-donut-build.mdx`, "utf8"),
    "styles/index.css": await readFile(`${guide}/styles/index.css`, "utf8"),
  });
  try {
    await page.goto(`${server.url}?motion=instant#/1?clicks=4`);
    const slide = page.locator("[data-deck-active]");
    const list = slide.getByRole("list");
    const security = list.getByRole("listitem").filter({ hasText: "Security" });
    const maintenance = list.getByRole("listitem").filter({ hasText: "Maintenance" });
    await expect(security.getByText("$1M")).toBeVisible();
    await settled(page);
    await expect(security.getByText("●")).toBeVisible();
    await expect(maintenance.getByText("●")).toHaveCount(0);
    await expect(security.getByText("Security")).toHaveCSS("font-weight", "800");
    await expect(maintenance.getByText("Maintenance")).toHaveCSS("font-weight", "500");
    await expect(list.getByText(/^\$\dM$/)).toHaveText(["$5M", "$2M", "$1M", "$1M"]);
    const amounts = await list
      .getByText(/^\$\dM$/)
      .evaluateAll((values) => values.map((value) => value.getBoundingClientRect().right));
    expect(Math.max(...amounts) - Math.min(...amounts)).toBeLessThan(1);

    const label = slide.getByText("Security $1M", { exact: true });
    await expect(label).toBeVisible();
    const caption = await label.boundingBox();
    const total = await slide.getByText("$9M").boundingBox();
    if (!caption || !total) throw new Error("Missing Security label or running total");
    const frame = PNG.sync.read(await page.screenshot());
    // The cyan slice ends at twelve o'clock. Its leader crosses the arc in white,
    // between the callout and the centre, with cyan on either side.
    const pixel = (x: number, y: number) => frame.data.readUInt32BE((y * frame.width + x) * 4);
    const cyan = 0x22d3eeff;
    const white = 0xf7f8f8ff;
    const middle = total.y + total.height / 2;
    let top = middle;
    let leader = false;
    for (let y = Math.ceil(caption.y + caption.height); y < middle; y++) {
      for (let x = Math.ceil(caption.x); x < caption.x + caption.width; x++) {
        if (pixel(x, y) === cyan) top = Math.min(top, y);
        if (pixel(x, y) === white && pixel(x - 4, y) === cyan && pixel(x + 4, y) === cyan)
          leader = true;
      }
    }
    expect(leader, "Security leader on the active arc").toBe(true);
    expect(middle - top, "ring radius").toBeGreaterThan(frame.height / 4);
  } finally {
    await server.close();
  }
});
