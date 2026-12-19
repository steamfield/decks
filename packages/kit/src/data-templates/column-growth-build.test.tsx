/** Column growth's build modes: which click lands the emphasis, and what shows on it. */
import { buildBeats, type TemplateBuild } from "@react-decks/core";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { ink, installTheme, resolveTheme, theme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const data = [
  { label: "2023", value: 20 },
  { label: "2024", value: 35 },
  { label: "2025", value: 50 },
];
const source = "Harbor ferry trips";
const title = "Ferry trips more than doubled.";
const takeaway = "Trips rose 150% in two years.";

beforeEach(() => installTheme(resolveTheme()));

function show(props?: Partial<DataProps<"column-growth">>, options?: Parameters<typeof setup>[1]) {
  return setup(
    () => (
      <section aria-label="Template">
        <DataTemplate
          template="column-growth"
          columns={data}
          source={source}
          title={title}
          {...props}
        />
      </section>
    ),
    options,
  );
}

/** What a viewer sees of the template: each text with its effective opacity. */
function pose(): string[] {
  const region = screen.getByRole("region", { name: "Template" });
  return Array.from(region.querySelectorAll("*")).flatMap((element) => {
    const text = Array.from(element.childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.nodeValue ?? "")
      .join("")
      .trim();
    if (!text) return [];
    let opacity = 1;
    let hidden = false;
    for (let part: Element | null = element; part && part !== region; part = part.parentElement) {
      const style = getComputedStyle(part);
      opacity *= Number(style.opacity || 1);
      hidden ||= style.visibility === "hidden" || style.display === "none";
    }
    return [`${text}: ${hidden ? 0 : opacity}`];
  });
}

const current = () => screen.queryAllByRole("img", { current: true, hidden: true });
const builds = ["steps", "focus", "together"] as const satisfies readonly TemplateBuild[];
// The steps rule for column-growth: the columns, then the emphasis.
const STEPS_BEATS = 2;

it.each(builds.flatMap((build) => [0, 2].map((at) => [build, at] as const)))(
  "build %s at %i plays its last beat on the click buildBeats predicts and nothing after",
  async (build, at) => {
    const last = at + (buildBeats(build) ?? STEPS_BEATS) - 1;
    const start = Math.max(last - 1, 0);
    const view = await show({ build, at }, { click: start, instant: true, clicks: last + 2 });
    const before = pose();
    if (start < last) await view.next();
    const landed = pose();
    await view.next();
    if (start < last) expect(landed).not.toEqual(before);
    expect(landed).toContain("+150%: 1");
    expect(pose()).toEqual(landed);
  },
);

it.each([
  ["together", 0, 0],
  ["together", 2, 2],
  ["focus", 0, 1],
  ["focus", 2, 3],
] as const)("build %s at %i marks the to column current from click %i", async (build, at, from) => {
  const view = await show(
    { build, at },
    { click: Math.max(from - 1, 0), instant: true, clicks: 5 },
  );
  if (from > 0) {
    expect(current()).toEqual([]);
    await view.next();
  }
  expect(current()).toEqual([screen.getByRole("img", { name: "2025: 50" })]);
});

it("together grows the columns and lands the emphasis on the entrance click", async () => {
  await show({ build: "together", accent: "violet" });
  await tick(3);
  expect(screen.getByRole("img", { name: "2025: 50" })).toHaveStyle({
    backgroundColor: ink("violet", 3),
  });
  expect(screen.getByRole("img", { name: "2023: 20" })).toHaveStyle({
    opacity: Number(theme().data["step-back"]),
  });
  expect(screen.getByText("+150%")).toBeVisible();
  expect(screen.getByText("2023 to 2025")).toBeVisible();
});

it("together shows the takeaway as the heading from the entrance and never the title", async () => {
  await show({ build: "together", takeaway });
  await tick(3);
  expect(screen.getByRole("figure", { name: takeaway })).toBeVisible();
  expect(screen.getByText(takeaway)).toBeVisible();
  expect(screen.queryByText(title)).not.toBeInTheDocument();
});

it("focus keeps the callout and takeaway for the click after the entrance", async () => {
  const view = await show({ build: "focus", takeaway });
  await tick(3);
  expect(screen.getByText("+150%")).not.toBeVisible();
  expect(screen.getByRole("figure", { name: title })).toBeVisible();
  await view.next();
  await tick(1.5);
  expect(screen.getByText("+150%")).toBeVisible();
  expect(screen.getByRole("figure", { name: takeaway })).toBeVisible();
});

it("reports a build mode it does not know", async () => {
  const build = "fast" as TemplateBuild;
  const { errors } = await show({ build }, { error: true });
  expect(errors).toEqual([
    new Error('column-growth build must be one of steps, focus, together, got "fast"'),
  ]);
});
