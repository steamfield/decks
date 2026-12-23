/** The takeaway slot: a heading that replaces the title on a template's emphasis beat. */
import { duration, gsap } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { useTemplateMotion } from "../motion-templates/use-template-motion";
import { installTheme, resolveTheme } from "../theme/theme";
import { addFrameEntrance, addTakeawaySwap, ChartFrame, useChartFrame } from "./chart-frame";
import { DataTemplate } from "./data-template";

beforeEach(() => installTheme(resolveTheme()));

const title = "Harbour peaked in spring as River kept growing.";
const takeaway = "Harbour led River by 7,000 boardings in June.";

function Swapping({ withTitle = true }: { withTitle?: boolean }) {
  const frame = useChartFrame();
  const { clicks } = useSlide();
  useTemplateMotion(0, (tl) => addFrameEntrance(tl, frame), [
    (tl) => addTakeawaySwap(tl, frame, tl.duration()),
  ]);
  return (
    <ChartFrame
      frame={frame}
      title={withTitle ? title : undefined}
      takeaway={takeaway}
      takeawayShown={clicks >= 1}
      label="Line chart"
      source="Illustrative figures"
      hidden={false}
    >
      <p>Marks</p>
    </ChartFrame>
  );
}

const opacity = (text: string) => screen.getByText(text).style.opacity;
const settle = () => tick(duration.base * 2);

it("swaps the title for the takeaway on the emphasis beat and back again on Back", async () => {
  const view = await setup(() => <Swapping />, { clicks: 1 });
  await settle();
  expect(screen.getByRole("figure", { name: title })).toBeInTheDocument();
  expect([opacity(title), opacity(takeaway)]).toEqual(["", "0"]);
  await view.next();
  await settle();
  expect(screen.getByRole("figure", { name: takeaway })).toBeInTheDocument();
  expect([opacity(title), opacity(takeaway)]).toEqual(["0", "1"]);
  await view.previous();
  await settle();
  expect(screen.getByRole("figure", { name: title })).toBeInTheDocument();
  expect([opacity(title), opacity(takeaway)]).toEqual(["1", "0"]);
});

it("a press during the entrance carries the title on without a jump", async () => {
  const view = await setup(() => <Swapping />, { clicks: 1 });
  /** How far below its cell the title is, in percent of its own height. */
  const offset = () => {
    const heading = screen.getByText(title);
    const boxes = [heading, heading.parentElement].filter((box) => box !== null);
    return boxes.reduce((sum, box) => sum + Number(gsap.getProperty(box, "yPercent")), 0);
  };
  await tick(0.05);
  const path = [offset()];
  await view.next();
  for (let frame = 0; frame < 90; frame++) {
    await tick(1 / 60);
    path.push(offset());
  }
  const strides = path.slice(1).map((value, index) => (path[index] ?? value) - value);
  expect(path[0]).toBeGreaterThan(50);
  expect(Math.max(...strides)).toBeLessThan(60);
  expect(path.at(-1)).toBeLessThan(-100);
});

it("shows the takeaway at once when the slide opens on the emphasis click", async () => {
  await setup(() => <Swapping />, { clicks: 1, click: 1, instant: true });
  expect(screen.getByRole("figure", { name: takeaway })).toBeInTheDocument();
  expect([opacity(title), opacity(takeaway)]).toEqual(["0", "1"]);
});

it("brings the takeaway into an empty heading when there is no title", async () => {
  const view = await setup(() => <Swapping withTitle={false} />, { clicks: 1 });
  await settle();
  expect(screen.getByRole("figure", { name: "Line chart" })).toBeInTheDocument();
  await view.next();
  await settle();
  expect(screen.getByRole("figure", { name: takeaway })).toBeInTheDocument();
  expect(opacity(takeaway)).toBe("1");
});

it.each([
  [
    { template: "line-trend", build: "fast" },
    'line-trend build must be one of steps, focus, together, got "fast"',
  ],
  [
    { template: "line-trend", takeaway: "t".repeat(71) },
    "line-trend takeaway must be at most 70 characters",
  ],
  [
    { template: "column-growth", takeaway: " " },
    'column-growth takeaway must contain text, got " "',
  ],
  [
    { template: "waterfall", takeaway: "Fuel ate the gain." },
    'waterfall takeaway must be left out: only line-trend and column-growth take it, got "Fuel ate the gain."',
  ],
  [
    { template: "slope", build: "together" },
    'slope build must be left out: only line-trend and column-growth take it, got "together"',
  ],
])("rejects a misplaced or invalid directable prop: %o", async (extra, message) => {
  const props = { source: "Log", ...extra } as unknown as Parameters<typeof DataTemplate>[0];
  const { errors } = await setup(() => <DataTemplate {...props} />, { error: true });
  expect(String(errors[0])).toContain(message);
});
