/**
 * The click counter in `node` reads `DATA_TEMPLATE_BEATS` from `core` to know how many clicks
 * each data template takes. These tests render every template and check its last beat lands on
 * the click that table predicts, so the table and the templates cannot drift apart.
 */
import { DATA_TEMPLATE_BEATS, DATA_TEMPLATE_NAMES } from "@react-decks/core";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { DataTemplate } from "./data-template";
import type { DataProps, DataTemplateName } from "./data-template-props";

const source = "Harbour log, 2025";
const fixtures: { readonly [Name in DataTemplateName]: DataProps<Name> } = {
  "line-trend": {
    template: "line-trend",
    source,
    x: ["Mon", "Tue", "Wed", "Thu"],
    series: [{ label: "Ferries", values: [12, 18, 15, 24] }],
  },
  "column-growth": {
    template: "column-growth",
    source,
    columns: [
      { label: "2023", value: 40 },
      { label: "2024", value: 55 },
      { label: "2025", value: 90 },
    ],
  },
  waterfall: {
    template: "waterfall",
    source,
    start: { label: "Opening", value: 100 },
    changes: [
      { label: "New routes", value: 40 },
      { label: "Fuel", value: -25 },
    ],
    end: "Closing",
  },
};

/** How many clicks the table says a template's beats take, for the fixture's props. */
function predictedBeats(name: DataTemplateName): number {
  const rule = DATA_TEMPLATE_BEATS[name];
  if (rule.kind === "fixed") return rule.beats;
  const list = Object.entries(fixtures[name]).find(([prop]) => prop === rule.prop)?.[1];
  if (!Array.isArray(list)) throw new Error(`${name} fixture has no ${rule.prop} list`);
  return list.length + rule.extra;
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

beforeEach(() => installTheme(resolveTheme()));

it("names the valid templates for a name the click counter never saw", async () => {
  const { errors } = await setup(
    // @ts-expect-error a name the props union refuses, as a slide that sets `clicks:` could pass
    () => <DataTemplate {...fixtures.waterfall} template="sankey" />,
    { error: true },
  );
  expect(errors).toEqual([
    new Error(
      'DataTemplate template must be one of column-growth, line-trend, waterfall, got "sankey"',
    ),
  ]);
});

it("names the theme's hues for an accent it does not have", async () => {
  const { errors } = await setup(
    // @ts-expect-error a hue the props refuse, as MDX could pass
    () => <DataTemplate {...fixtures.waterfall} accent="teal" />,
    { error: true },
  );
  expect(errors).toEqual([
    new Error(
      `waterfall accent must be one of ${Object.keys(resolveTheme().ramps).join(", ")}, got "teal"`,
    ),
  ]);
});

it("names a title too long for the panel", async () => {
  const title = "t".repeat(71);
  const { errors } = await setup(() => <DataTemplate {...fixtures.waterfall} title={title} />, {
    error: true,
  });
  expect(errors).toEqual([
    new Error(`waterfall title must be at most 70 characters, got ${JSON.stringify(title)}`),
  ]);
});

it("the beat table names exactly the templates DataTemplate renders", () => {
  expect([...DATA_TEMPLATE_NAMES].sort()).toEqual(Object.keys(fixtures).sort());
});

it.each(DATA_TEMPLATE_NAMES)(
  "%s plays its last beat on the click the beat table predicts",
  async (name) => {
    // Start on click 1, so the last beat has a click before it and one after on the slide.
    const beats = predictedBeats(name);
    const at = 1;
    const view = await setup(
      () => (
        <section aria-label="Template">
          <DataTemplate {...fixtures[name]} at={at} />
        </section>
      ),
      { click: beats - 1, instant: true, clicks: beats + 1 },
    );
    const before = pose();
    await view.next();
    const last = pose();
    await view.next();
    expect(last).not.toEqual(before);
    expect(pose()).toEqual(last);
  },
);
