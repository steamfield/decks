import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { STATES } from "./views";

const deck = new URL("../", import.meta.url);
const pictures = readdirSync(new URL("slides/", deck))
  .filter((file) => file.endsWith(".mdx"))
  .flatMap((file) => {
    const source = readFileSync(new URL(`slides/${file}`, deck), "utf8");
    const clicks = Number(/^clicks: (\d+)$/m.exec(source)?.[1] ?? 0);
    return Array.from(
      { length: clicks + 1 },
      (_, click) => `${Number.parseInt(file, 10)}-${click}`,
    );
  })
  .sort();

it("every slide and click has a still, and none is left over", () => {
  const stills = readdirSync(new URL("stills/", deck)).map((file) => file.replace(".webp", ""));
  expect(stills.sort()).toEqual(pictures);
});

it("every slide and click has a view, and none is left over", () => {
  expect([...STATES].sort()).toEqual(pictures);
});
