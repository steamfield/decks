/** How `build` paces a line trend's series and emphasis, and where its heading swap lands. */
import { buildBeats, TEMPLATE_BUILDS, type TemplateBuild } from "@react-decks/core";
import { duration } from "@react-decks/motion";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps } from "./data-template-props";

const source = "Monthly boardings. Illustrative figures";
const title = "Harbour peaked in spring as River kept growing.";
const takeaway = "Harbour led River by 7,000 boardings in June.";
// Close end values, so a label's first place differs from its final one.
const series = [
  { label: "Low ferry", values: [50, 10, 1] },
  { label: "Zero ferry", values: [20, 5, 0] },
];

beforeEach(() => installTheme(resolveTheme()));

function show(props: Partial<DataProps<"line-trend">>, options?: Parameters<typeof setup>[1]) {
  return setup(
    () => (
      <section aria-label="Template">
        <DataTemplate
          template="line-trend"
          x={["Jan", "Feb", "Mar"]}
          series={series}
          source={source}
          {...props}
        />
      </section>
    ),
    options,
  );
}

const rows = () => screen.queryAllByRole("img");
const current = () => screen.queryAllByRole("img", { current: true });
const clear = () => tick(duration.base + duration.slow + duration.quick);
const endLabel = (label: string) => screen.getByText(label).parentElement;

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

const cases = TEMPLATE_BUILDS.flatMap((build) => [0, 2].map((at) => [build, at] as const));

it.each<readonly [TemplateBuild, number]>(cases)(
  "with build %s at click %i the last change lands on the click buildBeats predicts",
  async (build, at) => {
    const beats = buildBeats(build) ?? series.length + 1;
    const last = at + beats - 1;
    const compare = {
      from: { series: "Low ferry", x: "Mar" },
      to: { series: "Zero ferry", x: "Mar" },
    };
    const view = await show(
      { build, at, compare, title, takeaway },
      { click: Math.max(last - 1, 0), instant: true, clicks: last + 1 },
    );
    const before = pose();
    if (last > 0) await view.next();
    const landed = pose();
    await view.next();
    if (last > 0) expect(landed).not.toEqual(before);
    expect(landed).toContain("1 gap: 1");
    expect(pose()).toEqual(landed);
  },
);

it("focus draws every series and end label on the entrance, at their final places", async () => {
  const view = await show({ build: "focus", at: 1 }, { clicks: 2 });
  expect(rows()).toEqual([]);
  await view.next();
  await clear();
  expect(rows().map((row) => row.getAttribute("aria-label"))).toEqual([
    "Low ferry: 50 to 1",
    "Zero ferry: 20 to 0",
  ]);
  expect(screen.getByText("Low ferry")).toBeVisible();
  expect(screen.getByText("Zero ferry")).toBeVisible();
  expect(endLabel("Low ferry")).toHaveStyle({ top: "88%" });
  expect(endLabel("Zero ferry")).toHaveStyle({ top: "100%" });
  expect(current()).toEqual([]);
  await view.next();
  await clear();
  expect(current()).toEqual([screen.getByRole("img", { name: "Low ferry: 50 to 1" })]);
  await view.previous();
  await clear();
  expect(current()).toEqual([]);
  expect(rows()).toHaveLength(2);
  expect(endLabel("Low ferry")).toHaveStyle({ top: "88%" });
});

it("focus swaps the title for the takeaway on the emphasis click and back on Back", async () => {
  const view = await show({ build: "focus", title, takeaway }, { clicks: 1 });
  await clear();
  expect(screen.getByRole("figure", { name: title })).toBeInTheDocument();
  expect(screen.getByText(takeaway)).not.toBeVisible();
  await view.next();
  await clear();
  expect(screen.getByRole("figure", { name: takeaway })).toBeInTheDocument();
  expect(screen.getByText(takeaway)).toHaveStyle({ opacity: "1" });
  expect(screen.getByText(title)).toHaveStyle({ opacity: "0" });
  await view.previous();
  await clear();
  expect(screen.getByRole("figure", { name: title })).toBeInTheDocument();
  expect(screen.getByText(takeaway)).toHaveStyle({ opacity: "0" });
  expect(screen.getByText(title)).toHaveStyle({ opacity: "1" });
});

it("steps keeps the takeaway hidden until the emphasis after the last series", async () => {
  const view = await show({ title, takeaway }, { clicks: 2 });
  await clear();
  expect(screen.getByText(takeaway)).not.toBeVisible();
  await view.next();
  await clear();
  expect(rows()).toHaveLength(2);
  expect(screen.getByRole("figure", { name: title })).toBeInTheDocument();
  expect(screen.getByText(takeaway)).toHaveStyle({ opacity: "0" });
  await view.next();
  await clear();
  expect(screen.getByRole("figure", { name: takeaway })).toBeInTheDocument();
  expect(screen.getByText(takeaway)).toHaveStyle({ opacity: "1" });
});

it("together shows the series, the emphasis and the takeaway as the heading on the entrance", async () => {
  await show({ build: "together", at: 1, title, takeaway }, { click: 1, clicks: 1 });
  await clear();
  expect(rows()).toHaveLength(2);
  expect(current()).toEqual([screen.getByRole("img", { name: "Low ferry: 50 to 1" })]);
  expect(screen.getByRole("figure", { name: takeaway })).toBeInTheDocument();
  expect(screen.getByText(takeaway)).toBeVisible();
  expect(screen.queryByText(title)).toBeNull();
  expect(screen.getByText("1")).toBeVisible();
});

it("together without a takeaway keeps the title as the heading", async () => {
  await show({ build: "together", title }, { clicks: 0 });
  await clear();
  expect(screen.getByRole("figure", { name: title })).toBeInTheDocument();
  expect(current()).toHaveLength(1);
});
