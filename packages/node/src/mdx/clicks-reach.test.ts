import { expect, it } from "vitest";
import { reachClicks } from "./clicks";

const file = "slides/04-ferry.mdx";
const header = `import { DataTemplate, MotionTemplate } from "@steamfield/decks/kit"
import { ferry } from "../data/ferry"
`;
const reach = (body: string) => reachClicks(`${header}\n${body}`, file);

it("counts a literal list as countClicks does and names the template that reaches last", () => {
  expect(reach('<DataTemplate template="line-trend" series={[a, b]} />')).toEqual({
    clicks: 2,
    reachedBy: "line-trend",
    reachedLine: 4,
    uncounted: [],
  });
});

it("names the step component and its line when it reaches past every template", () => {
  expect(
    reach('<DataTemplate template="column-growth" />\n\n<Step at={3}>Then the ferry.</Step>'),
  ).toEqual({ clicks: 3, reachedBy: "<Step>", reachedLine: 6, uncounted: [] });
});

it("lists a steps template with an imported list as uncounted and still counts the rest", () => {
  expect(
    reach(
      '<Step at={1}>Opening</Step>\n\n<DataTemplate template="line-trend" series={ferry.series} />\n\n<MotionTemplate template="donut-build" segments={ferry.shares} at={2} />',
    ),
  ).toEqual({
    clicks: 1,
    reachedBy: "<Step>",
    reachedLine: 4,
    uncounted: [
      { template: "line-trend", prop: "series", line: 6 },
      { template: "donut-build", prop: "segments", line: 8 },
    ],
  });
});

it.each([
  ["focus", 1],
  ["together", 0],
])("counts a %s build whose series is imported, since its beats are fixed", (build, clicks) => {
  expect(
    reach(`<DataTemplate template="line-trend" build="${build}" series={ferry.series} />`),
  ).toEqual({
    clicks,
    reachedBy: clicks ? "line-trend" : undefined,
    reachedLine: clicks ? 4 : undefined,
    uncounted: [],
  });
});

it("still throws for a construct that is not a template list, like a computed at", () => {
  expect(() => reach("<Step at={ferry.at}>Late</Step>")).toThrow(
    "at must be a literal whole number",
  );
});

it("counts a slide with an MDX syntax error as 0, leaving the error to the compiler", () => {
  expect(reach('<DataTemplate template="line-trend" series={[a]}')).toEqual({
    clicks: 0,
    reachedBy: undefined,
    reachedLine: undefined,
    uncounted: [],
  });
});
