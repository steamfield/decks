import { screen, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const fixture: DataProps<"line-trend"> = {
  template: "line-trend",
  source: "Harbour log, 2025",
  x: ["Mon", "Tue"],
  series: [{ label: "Ferries", values: [12, 18] }],
};

beforeEach(() => installTheme(resolveTheme()));

it("names the valid templates for a name the click counter never saw", async () => {
  const { errors } = await setup(
    // @ts-expect-error A slide that sets `clicks:` can pass an unknown template name.
    () => <DataTemplate {...fixture} template="sankey" />,
    { error: true },
  );
  expect(errors).toEqual([
    new Error(
      'DataTemplate template must be one of column-growth, data-table, funnel, gantt, heat-grid, line-trend, market-size, mekko, progress-goal, quadrant, scatter, slope, stacked-bars, waterfall, got "sankey"',
    ),
  ]);
});

const longTitle = "t".repeat(71);
const longSource = "s".repeat(61);

it.each<[string, Partial<DataProps<"line-trend">>, string]>([
  [
    "at",
    // @ts-expect-error An MDX slide can supply an unknown hue.
    { at: -1, accent: "teal" },
    "at must be a nonnegative integer, got -1",
  ],
  [
    "accent",
    // @ts-expect-error An MDX slide can supply an unknown hue.
    { accent: "teal", title: longTitle },
    'accent must be one of cyan, amber, rose, emerald, violet, slate, got "teal"',
  ],
  [
    "title",
    { title: longTitle, source: "" },
    `title must be at most 70 characters, got "${longTitle}"`,
  ],
  [
    "source",
    { source: longSource, prefix: "123456789" },
    `source must be at most 60 characters, got "${longSource}"`,
  ],
  [
    "prefix",
    { prefix: "123456789", suffix: "123456789" },
    'prefix must be at most 8 characters, got "123456789"',
  ],
  ["suffix", { suffix: "123456789" }, 'suffix must be at most 8 characters, got "123456789"'],
])("reports an invalid %s before later rules", async (_, props, message) => {
  const { errors } = await setup(() => <DataTemplate {...fixture} x={[]} {...props} />, {
    error: true,
  });
  expect(errors).toEqual([new Error(`line-trend ${message}`)]);
});

it("accepts shared text and affixes at their length limits", async () => {
  const title = "t".repeat(70);
  const source = "s".repeat(60);
  await setup(
    () => (
      <DataTemplate
        {...fixture}
        title={title}
        source={source}
        prefix="pppppppp"
        suffix="ssssssss"
      />
    ),
    { instant: true },
  );
  const figure = screen.getByRole("figure", { name: title });
  expect(within(figure).getByText(source)).toBeVisible();
  expect(
    within(figure).getByRole("img", { name: "Ferries: pppppppp12ssssssss to pppppppp18ssssssss" }),
  ).toBeVisible();
});
