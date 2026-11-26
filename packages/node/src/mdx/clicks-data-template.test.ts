import { DATA_TEMPLATE_NAMES } from "@react-decks/core";
import { expect, it } from "vitest";
import { readSlide } from "./slides";

const file = "slides/01-charts.mdx";
const imported = 'import { DataTemplate } from "@steamfield/decks/kit"';
const count = (element: string) => readSlide(`${imported}\n\n${element}`, file).clicks;

it.each([
  ["column-growth", 1],
  ["waterfall", 2],
])("counts the remaining beats of %s after arrival", (template, clicks) => {
  expect(count(`<DataTemplate template="${template}" />`)).toBe(clicks);
});

it("counts a fixed template's beats from its explicit start click", () => {
  expect(count('<DataTemplate template="waterfall" at={2} />')).toBe(4);
});

it.each([
  ["a", 1],
  ["a, b, c", 3],
  ["a, b, c, d", 4],
])("counts the focus beat after the series in [%s]", (series, clicks) => {
  expect(count(`<DataTemplate template="line-trend" series={[${series}]} />`)).toBe(clicks);
});

it("counts an aliased kit import by the template it resolves to", () => {
  const source = `import { DataTemplate as Chart } from "@steamfield/decks/kit"

<Chart template={"waterfall"} at={2} />`;
  expect(readSlide(source, file).clicks).toBe(4);
});

it("leaves a same-named component imported from another module alone", () => {
  const source = `import { DataTemplate } from "./custom-components"

<DataTemplate template="custom" at={2} />`;
  expect(readSlide(source, file).clicks).toBe(0);
});

it("counts the last occurrence of each repeated template prop", () => {
  expect(
    count(
      '<DataTemplate template={choice} template="line-trend" series={rows} series={[a, b]} at={start} at={0} />',
    ),
  ).toBe(2);
});

it("uses the data template's ending click when it ends after the motion template", () => {
  const source = `import { MotionTemplate, DataTemplate } from "@steamfield/decks/kit"

<MotionTemplate template="bar-board" at={1} />
<DataTemplate template="waterfall" at={3} />`;
  expect(readSlide(source, file).clicks).toBe(5);
});

it("uses the motion template's ending click even when the data template is written last", () => {
  const source = `import { MotionTemplate, DataTemplate } from "@steamfield/decks/kit"

<MotionTemplate template="bar-board" at={4} />
<DataTemplate template="waterfall" />`;
  expect(readSlide(source, file).clicks).toBe(5);
});

it("reports an unknown template with the file, position and valid templates", () => {
  expect(() => count('<DataTemplate template="watrefall" />')).toThrow(
    expect.objectContaining({
      name: "DeckError",
      file,
      message: `${file}:3:1: <DataTemplate template="watrefall">: unknown template. Valid templates: ${DATA_TEMPLATE_NAMES.join(", ")}.`,
    }),
  );
});

it("requires frontmatter clicks for a computed template name", () => {
  expect(() => count("<DataTemplate template={choice} />")).toThrow(
    expect.objectContaining({
      name: "DeckError",
      file,
      message: `${file}:3:1: <DataTemplate> template must be a literal string. To compute it, set clicks: in the frontmatter.`,
    }),
  );
});

it.each(["rows", "[first, ...rest]"])(
  "requires frontmatter clicks when the series length depends on %s",
  (series) => {
    const element = `<DataTemplate template="line-trend" series={${series}} />`;
    expect(() => count(element)).toThrow(
      expect.objectContaining({
        name: "DeckError",
        file,
        message: `${file}:3:1: <DataTemplate> series must be an array literal of known length. To compute it, set clicks: in the frontmatter.`,
      }),
    );
    expect(readSlide(`---\nclicks: 4\n---\n${imported}\n\n${element}`, file).clicks).toBe(4);
  },
);

it("reports an invalid start click with the selected template and value", () => {
  expect(() => count('<DataTemplate template="waterfall" at={-1} />')).toThrow(
    expect.objectContaining({
      name: "DeckError",
      file,
      message: `${file}:3:1: <DataTemplate template="waterfall" at={-1}>: at must be a literal whole number (at={2}). To compute it, set clicks: in the frontmatter.`,
    }),
  );
});

it("requires frontmatter clicks for spread attributes", () => {
  expect(() => count('<DataTemplate template="waterfall" {...props} />')).toThrow(
    expect.objectContaining({
      name: "DeckError",
      file,
      message: `${file}:3:1: <DataTemplate> spread attributes cannot be counted. To compute it, set clicks: in the frontmatter.`,
    }),
  );
});

it("requires frontmatter clicks for a template inside a JavaScript expression", () => {
  expect(() => count('{show && <DataTemplate template="waterfall" />}')).toThrow(
    expect.objectContaining({
      name: "DeckError",
      file,
      message: `${file}:3:10: <DataTemplate> inside a JavaScript expression cannot be counted. To compute it, set clicks: in the frontmatter.`,
    }),
  );
});
