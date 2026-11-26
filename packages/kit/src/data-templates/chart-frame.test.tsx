import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { ink, installTheme, resolveTheme } from "../theme/theme";
import { addFrameEntrance, ChartFrame, useChartFrame } from "./chart-frame";
import { valueAxis } from "./value-axis";
import { bandLabelLimit, categoryLeft, ValuePlot } from "./value-plot";

beforeEach(() => installTheme(resolveTheme()));

function Framed({ at }: { at: number }) {
  const frame = useChartFrame();
  useTemplateMotion(at, (tl) => {
    addFrameEntrance(tl, frame);
  });
  return (
    <ChartFrame frame={frame} accent="violet" source="Harbour log, 2025">
      <ValuePlot axis={valueAxis(42)} labels={["Mon", "Tue", "Wed"]} shown={[0, 2]} spread="bands">
        <p>Marks</p>
      </ValuePlot>
    </ChartFrame>
  );
}

it("frames the chart with its source, the accent edge, the value ticks and the shown labels", async () => {
  await setup(() => <Framed at={0} />, { instant: true });
  expect(screen.getByRole("figure")).toHaveTextContent("Harbour log, 2025");
  expect(screen.getByText("Marks").closest("[style]")).toHaveStyle({
    borderLeftColor: ink("violet", 3),
  });
  for (const tick of ["0", "10", "20", "30", "40", "50"])
    expect(screen.getAllByText(tick).length).toBeGreaterThan(0);
  expect(screen.getByText("Mon")).toBeInTheDocument();
  expect(screen.getByText("Wed")).toBeInTheDocument();
  expect(screen.queryByText("Tue")).not.toBeInTheDocument();
});

it("heads the panel with the finding and names the figure after it", async () => {
  await setup(
    () => {
      const frame = useChartFrame();
      return (
        <ChartFrame frame={frame} accent="violet" title="Ferries carry the week" source="Log">
          <ValuePlot axis={valueAxis(42)} labels={["Mon", "Tue"]} spread="bands" ticks={false}>
            <p>Marks</p>
          </ValuePlot>
        </ChartFrame>
      );
    },
    { instant: true },
  );
  expect(screen.getByRole("figure", { name: "Ferries carry the week" })).toHaveTextContent(
    "Ferries carry the week",
  );
  // Every mark prints its own value here, so the axis prints none.
  expect(screen.queryByText("40")).not.toBeInTheDocument();
});

it("wipes the panel across on its click and back when stepping back", async () => {
  const view = await setup(() => <Framed at={1} />);
  const panel = () => screen.getByText("Marks").closest("[style]");
  expect(panel()).toHaveStyle({ clipPath: "inset(0% 100% 0% 0%)" });
  await view.next();
  await tick(1.5);
  expect(panel()).toHaveStyle({ clipPath: "inset(0% 0% 0% 0%)" });
  await view.previous();
  await tick(1.5);
  expect(panel()).toHaveStyle({ clipPath: "inset(0% 100% 0% 0%)" });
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
