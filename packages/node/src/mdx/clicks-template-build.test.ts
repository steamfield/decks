import { expect, it } from "vitest";
import { readSlide } from "./slides";

const file = "slides/01-charts.mdx";
const imported = 'import { DataTemplate, MotionTemplate } from "@steamfield/decks/kit"';
const count = (element: string) => readSlide(`${imported}\n\n${element}`, file).clicks;

it.each([
  ["steps", 3],
  ["focus", 1],
  ["together", 0],
])("counts a three-series line-trend with build=%s from arrival", (build, clicks) => {
  expect(count(`<DataTemplate template="line-trend" build="${build}" series={[a, b, c]} />`)).toBe(
    clicks,
  );
});

it("counts a build from its explicit start click", () => {
  expect(count('<DataTemplate template="line-trend" build="focus" at={2} series={[a, b]} />')).toBe(
    3,
  );
  expect(count('<DataTemplate template="column-growth" build="together" at={2} />')).toBe(2);
});

it("counts a motion template's build", () => {
  expect(count('<MotionTemplate template="bar-board" build="together" />')).toBe(0);
  expect(count('<MotionTemplate template="bar-board" build="focus" at={1} />')).toBe(2);
});

it("reads a build written as a literal expression", () => {
  expect(count('<DataTemplate template="column-growth" build={"together"} />')).toBe(0);
});

it("lets the last build attribute win, as MDX does", () => {
  expect(
    count('<DataTemplate template="line-trend" build="together" build="steps" series={[a, b]} />'),
  ).toBe(2);
});

it("rejects a build the templates do not know, naming the valid ones", () => {
  expect(() => count('<DataTemplate template="line-trend" build="fast" series={[a]} />')).toThrow(
    '<DataTemplate template="line-trend"> build must be one of steps, focus, together, got "fast".',
  );
});

it("rejects a computed build, pointing at clicks: in the frontmatter", () => {
  expect(() => count('<DataTemplate template="column-growth" build={mode} />')).toThrow(
    '<DataTemplate template="column-growth"> build must be a literal string. To compute it, set clicks: in the frontmatter.',
  );
});

it("rejects a build on a template without build modes", () => {
  expect(() => count('<MotionTemplate template="stat-burst" build="together" />')).toThrow(
    '<MotionTemplate template="stat-burst"> build: only bar-board, column-growth, line-trend take a build.',
  );
});

it("rejects a build template under the other family's component", () => {
  expect(() => count('<DataTemplate template="bar-board" build="focus" />')).toThrow(
    '<DataTemplate template="bar-board">: unknown template.',
  );
  expect(() =>
    count('<MotionTemplate template="line-trend" build="focus" series={[a]} />'),
  ).toThrow('<MotionTemplate template="line-trend">: unknown template.');
});

it("counts a fixed-count build whose list is imported, since the count never reads it", () => {
  expect(count('<DataTemplate template="line-trend" build="focus" series={ferry.series} />')).toBe(
    1,
  );
  expect(
    count('<DataTemplate template="line-trend" build="together" series={ferry.series} />'),
  ).toBe(0);
});

it("still needs a literal list for a steps build", () => {
  expect(() =>
    count('<DataTemplate template="line-trend" build="steps" series={ferry.series} />'),
  ).toThrow("series must be an array literal of known length");
});

it("reports a misspelt template as unknown before looking at its build", () => {
  expect(() => count('<DataTemplate template="line-trnd" build="focus" />')).toThrow(
    '<DataTemplate template="line-trnd">: unknown template.',
  );
});
