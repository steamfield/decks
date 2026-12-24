/** The attributes, variables and shapes a slide carries for its theme, in every view. */
import { act, render, screen } from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import { makeSource } from "../deck.test-support";
import { DeckContext } from "../hooks";
import {
  createDeckStore,
  type DeckSource,
  ImageSide,
  type RenderContext,
  SlideHost,
} from "../index";
import { createSlideModules } from "../source";

const contexts: RenderContext[] = ["slide", "presenter", "preview", "overview", "print"];

/** Slide 2, which has three clicks, in every context, with slide 1 beside it in the play view. */
async function renderSlides(theme?: DeckSource["theme"]) {
  const base = makeSource();
  const source: DeckSource = {
    ...base,
    theme,
    manifest: {
      ...base.manifest,
      slides: base.manifest.slides.map((meta) =>
        meta.no === 2 ? { ...meta, composition: "steps" } : meta,
      ),
    },
  };
  window.history.replaceState(null, "", "/#/2?clicks=1");
  const store = createDeckStore(source.manifest);
  onTestFinished(() => {
    store.destroy();
    window.history.replaceState(null, "", "/");
  });
  const { container } = render(
    <DeckContext value={{ source, store, modules: createSlideModules(source) }}>
      {contexts.map((context) => (
        <SlideHost key={context} no={2} context={context} />
      ))}
      <SlideHost no={1} context="slide" />
    </DeckContext>,
  );
  await screen.findByText("Title 2", { selector: '[data-deck-context="print"] h1' });
  const root = (no: number, context: RenderContext) => {
    const slide = container.querySelector<HTMLElement>(
      `[data-deck-slide="${no}"][data-deck-context="${context}"]`,
    );
    if (!slide) throw new Error(`Missing slide ${no} in ${context}`);
    return slide;
  };
  return { store, root };
}

const variables = (slide: HTMLElement) =>
  Object.fromEntries(
    ["--deck-no", "--deck-slides", "--deck-click", "--deck-clicks"].map((name) => [
      name,
      slide.style.getPropertyValue(name),
    ]),
  );
const shapeNumbers = (slide: HTMLElement) =>
  Array.from(slide.children)
    .filter((child) => child.hasAttribute("data-deck-shape"))
    .map((child) => child.getAttribute("data-deck-shape"));

it.each(contexts)("a themed slide publishes its kind, place and shapes in %s", async (context) => {
  const { root } = await renderSlides({ name: "spot", shapes: 2 });
  const slide = root(2, context);
  expect(slide).toHaveAttribute("data-deck-themed", "");
  expect(slide).toHaveAttribute("data-deck-composition", "steps");
  expect(variables(slide)).toEqual({
    "--deck-no": "2",
    "--deck-slides": "5",
    "--deck-click": "1",
    "--deck-clicks": "3",
  });
  expect(shapeNumbers(slide)).toEqual(["1", "2"]);
});

it("a themed slide of no known kind is still themed", async () => {
  const { root } = await renderSlides({ name: "spot", shapes: 1 });
  const slide = root(1, "slide");
  expect(slide).toHaveAttribute("data-deck-themed", "");
  expect(slide).not.toHaveAttribute("data-deck-composition");
  expect(shapeNumbers(slide)).toEqual(["1"]);
});

it("the published click follows the deck", async () => {
  const { root, store } = await renderSlides({ name: "spot", shapes: 1 });
  act(() => store.dispatch({ type: "next" }));
  expect(variables(root(2, "slide"))).toMatchObject({ "--deck-click": "2" });
});

it("a theme that draws no shapes still publishes its facts", async () => {
  const { root } = await renderSlides({ name: "spot", shapes: 0 });
  expect(root(2, "slide")).toHaveAttribute("data-deck-themed", "");
  expect(shapeNumbers(root(2, "slide"))).toEqual([]);
});

it.each([
  [{ name: "spot", shapes: 1 }, "media"],
  [undefined, null],
])("an image layout under theme %o names its picture %s", (theme, part) => {
  const source: DeckSource = { ...makeSource(), theme };
  const store = createDeckStore(source.manifest);
  onTestFinished(() => store.destroy());
  render(
    <DeckContext value={{ source, store, modules: createSlideModules(source) }}>
      <ImageSide src="/harbour.jpg" alt="The harbour" />
    </DeckContext>,
  );
  expect(screen.getByRole("img", { name: "The harbour" }).getAttribute("data-deck-part")).toBe(
    part,
  );
});

it("assistive technology does not meet the shapes", async () => {
  const { root } = await renderSlides({ name: "spot", shapes: 1 });
  expect(root(2, "slide").querySelector("[data-deck-shape]")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
});

it.each(contexts)("a slide without a theme gains nothing in %s", async (context) => {
  const { root } = await renderSlides();
  const slide = root(2, context);
  expect(slide.getAttributeNames().sort()).toEqual(
    [
      "data-deck-slide",
      "data-deck-click",
      "data-deck-context",
      "data-deck-credit",
      ...(context === "slide" ? ["data-deck-active"] : []),
    ].sort(),
  );
  expect(
    Array.from(slide.children)
      .map((child) => child.getAttribute("data-deck-layer"))
      .filter(Boolean),
  ).toEqual(["credit"]);
});
