import { readdirSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { expect, it } from "vitest";
import { plateUrl } from "./plates";

const deck = new URL("../", import.meta.url);
const states = readdirSync(new URL("slides/", deck))
  .filter((file) => file.endsWith(".mdx"))
  .sort()
  .flatMap((file) => {
    const source = readFileSync(new URL(`slides/${file}`, deck), "utf8");
    const clicks = Number(/^clicks: (\d+)$/m.exec(source)?.[1] ?? 0);
    return Array.from({ length: clicks + 1 }, (_, click) => ({
      id: basename(file, ".mdx"),
      click,
    }));
  });

it.each(states)("$id has a still for click $click", ({ id, click }) => {
  expect(plateUrl(id, click)).toBeDefined();
});

it("no still is left from a slide or click that is gone", () => {
  const stills = readdirSync(new URL("plates/", deck)).filter((file) => file.endsWith(".webp"));
  expect(stills.sort()).toEqual(states.map(({ id, click }) => `${id}-${click}.webp`).sort());
});
