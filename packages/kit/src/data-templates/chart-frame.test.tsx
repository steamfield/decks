import { isInaccessible, screen } from "@testing-library/react";
import { createRef } from "react";
import { beforeEach, expect, it } from "vitest";
import { setup } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { ChartFrame, useChartFrame } from "./chart-frame";
import { valueAxis } from "./value-axis";
import { bandLabelLimit, categoryLeft, ValuePlot } from "./value-plot";

beforeEach(() => installTheme(resolveTheme()));

it("names an untitled figure from its label and renders affixed ticks and indexed labels", async () => {
  const labelRow = createRef<HTMLDivElement>();
  await setup(
    () => {
      const frame = useChartFrame();
      return (
        <ChartFrame
          frame={frame}
          label="Column chart, 3 periods"
          source="Harbour log, 2025"
          hidden={false}
        >
          <ValuePlot
            axis={valueAxis(42)}
            labels={["Mon", "Tue", "Wed"]}
            shown={[0, 2]}
            spread="bands"
            labelRow={labelRow}
            prefix="$"
            suffix="k"
          >
            <p>Marks</p>
          </ValuePlot>
        </ChartFrame>
      );
    },
    { instant: true },
  );
  const figure = screen.getByRole("figure", { name: "Column chart, 3 periods" });
  expect(figure).toHaveTextContent("Harbour log, 2025");
  for (const tick of ["0", "$10k", "$20k", "$30k", "$40k", "$50k"])
    expect(screen.getAllByText(tick).length).toBeGreaterThan(0);
  expect(screen.queryByText("Tue")).not.toBeInTheDocument();
  const labels = Array.from(labelRow.current?.children ?? []);
  expect(labels.map((label) => label.textContent)).toEqual(["Mon", "", "Wed"]);
  expect(labels.every((label) => isInaccessible(label))).toBe(true);
});

it("heads the panel with the finding and names the figure after it", async () => {
  await setup(
    () => {
      const frame = useChartFrame();
      return (
        <ChartFrame
          frame={frame}
          title="Ferries carry the week"
          label="Fallback"
          source="Log"
          hidden={false}
        >
          <ValuePlot axis={valueAxis(42)} labels={["Mon", "Tue"]} spread="bands" ticks={false}>
            <p>Marks</p>
          </ValuePlot>
        </ChartFrame>
      );
    },
    { instant: true },
  );
  const figure = screen.getByRole("figure", { name: "Ferries carry the week" });
  const title = screen.getByText("Ferries carry the week");
  expect(figure).toHaveAttribute("aria-labelledby", title.id);
  expect(title).toBeVisible();
  expect(isInaccessible(title)).toBe(true);
  // Every mark prints its own value here, so the axis prints none.
  expect(screen.queryByText("40")).not.toBeInTheDocument();
});

it.each([
  ["bands", [12.5, 37.5, 62.5, 87.5]],
  ["points", [0, 100 / 3, 200 / 3, 100]],
] as const)("spreads four categories as %s", (spread, lefts) => {
  const places = [0, 1, 2, 3].map((index) => categoryLeft(index, 4, spread));
  places.forEach((place, index) => {
    expect(place).toBeCloseTo(lefts[index] ?? Number.NaN, 10);
  });
});

it.each([
  [2, 12],
  [4, 10],
  [8, 5],
])("gives each of %s bands room for %s characters", (bands, limit) => {
  expect(bandLabelLimit(bands)).toBe(limit);
});
