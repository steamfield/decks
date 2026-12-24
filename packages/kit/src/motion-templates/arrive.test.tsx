import { duration } from "@react-decks/motion";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { setup, tick } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { MotionTemplate } from "./motion-template";
import type { MotionTemplateProps } from "./motion-template-props";

/** Every template a theme can bring a surface in with, and the properties it runs. */
const arriving: [MotionTemplateProps, string[]][] = [
  [{ template: "agenda", items: ["Field notes"], current: 1 }, ["--deck-arrive"]],
  [{ template: "end-card", title: "Take it with you." }, ["--deck-arrive"]],
  [{ template: "list-cascade", items: ["Read the notes"] }, ["--deck-arrive"]],
  [
    { template: "quote-card", quote: "One missed handoff.", source: "Supervisor" },
    ["--deck-arrive", "--deck-arrive-late"],
  ],
  [
    { template: "section-wipe", number: "02", title: "The handoff" },
    ["--deck-arrive", "--deck-arrive-late"],
  ],
  [{ template: "stat-burst", value: 38, label: "Faster boarding" }, ["--deck-arrive"]],
  [
    { template: "stat-compare", from: 12, to: 9, label: "Minutes" },
    ["--deck-arrive", "--deck-arrive-late"],
  ],
  [
    { template: "timeline-sweep", events: [{ date: "April", label: "Trials." }] },
    ["--deck-arrive"],
  ],
  [{ template: "title-reveal", title: "The handoff" }, ["--deck-arrive"]],
];

/** The value of each arrival property set anywhere in the template. */
function arrivals(): Record<string, string> {
  const region = screen.getByRole("region", { name: "Template" });
  const found: Record<string, string> = {};
  for (const element of region.querySelectorAll<HTMLElement>("[style]"))
    for (const name of ["--deck-arrive", "--deck-arrive-late"]) {
      const value = element.style.getPropertyValue(name);
      if (value) found[name] = value;
    }
  return found;
}

/** Plays `props` on a slide, under the mark the runtime puts on a slide of a themed deck. */
const show = (props: MotionTemplateProps, themed: boolean) =>
  setup(() => (
    <div data-deck-themed={themed ? "" : undefined}>
      <section aria-label="Template">
        <MotionTemplate {...props} />
      </section>
    </div>
  ));

const all = (names: string[], value: string) =>
  Object.fromEntries(names.map((name) => [name, value]));

beforeEach(() => installTheme(resolveTheme({ extends: "classic" })));

it.each(arriving)("runs the arrival from 1 to 0 on a themed slide: %o", async (props, names) => {
  await show(props, true);
  await tick(0);
  expect(arrivals()).toEqual(all(names, "1"));
  await tick(duration.base + duration.slow * 2);
  expect(arrivals()).toEqual(all(names, "0"));
});

it.each(arriving)("leaves a slide with no theme alone: %o", async (props) => {
  await show(props, false);
  await tick(0);
  expect(arrivals()).toEqual({});
  await tick(duration.base + duration.slow * 2);
  expect(arrivals()).toEqual({});
});

it.each<[MotionTemplateProps]>([
  [
    {
      template: "comparison-split",
      left: { title: "Paper", points: ["Queue."] },
      right: { title: "Mobile", points: ["Scan."] },
    },
  ],
  [{ template: "myth-fact", myth: "The tide decides.", fact: "The ramp adjusts." }],
])("arrives with the second beat, not the first: %o", async (props) => {
  const view = await show(props, true);
  await tick(duration.slow * 2);
  expect(arrivals()).toEqual({ "--deck-arrive": "1" });
  await view.next();
  await tick(duration.slow * 3);
  expect(arrivals()).toEqual({ "--deck-arrive": "0" });
});

it("photo-reveal arrives once its picture has loaded", async () => {
  await show(
    { template: "photo-reveal", src: "/inlet.svg", alt: "Pines", caption: "Fog rolls in." },
    true,
  );
  expect(arrivals()).toEqual({});
  const image = screen.getByAltText("Pines");
  // jsdom never loads images, so the test reports the size a loaded one has.
  Object.defineProperties(image, { naturalWidth: { value: 640 }, naturalHeight: { value: 480 } });
  fireEvent.load(image);
  await tick(0);
  expect(arrivals()).toEqual({ "--deck-arrive": "1" });
  await tick(duration.slow * 2);
  expect(arrivals()).toEqual({ "--deck-arrive": "0" });
});
