import { describe, expect, it } from "vitest";
import { assertManifest, type DeckManifest } from "./manifest";

function manifest(): DeckManifest {
  return {
    name: "tides",
    title: "Tides",
    canvas: { width: 1920, height: 1080 },
    slides: [
      { no: 1, id: "intro", file: "slides/intro.mdx", title: "Intro", clicks: 0 },
      { no: 2, id: "outcome", file: "slides/outcome.mdx", title: "Outcome", clicks: 3 },
    ],
  };
}

describe("assertManifest", () => {
  it("returns the same manifest when it is valid", () => {
    const input = manifest();
    expect(assertManifest(input)).toBe(input);
  });

  it("rejects a manifest with zero slides", () => {
    expect(() => assertManifest({ ...manifest(), slides: [] })).toThrow(/0 slides/);
  });
  it("preserves default and slide transitions and boolean morphSteps", () => {
    const input = {
      ...manifest(),
      transition: "slide",
      slides: manifest().slides.map((slide) => ({
        ...slide,
        transition: "fade",
        morphSteps: slide.no === 1,
      })),
    };
    expect(assertManifest(input)).toBe(input);
  });
  it("accepts a positive deck duration and slide times in minutes", () => {
    const input = {
      ...manifest(),
      duration: 20,
      slides: manifest().slides.map((slide) => ({ ...slide, time: 2.5 })),
    };
    expect(assertManifest(input)).toBe(input);
  });
  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects a deck duration of %s",
    (duration) => {
      expect(() => assertManifest({ ...manifest(), duration })).toThrow(
        `Manifest duration must be a positive number of minutes: ${duration}`,
      );
    },
  );
  it("rejects a slide time that is not positive, naming the slide", () => {
    const input = manifest();
    expect(() =>
      assertManifest({ ...input, slides: input.slides.map((slide) => ({ ...slide, time: 0 })) }),
    ).toThrow("Slide intro time must be a positive number of minutes: 0");
  });
  it("rejects an empty deck transition", () => {
    expect(() => assertManifest({ ...manifest(), transition: "" })).toThrow(/Manifest.*transition/);
  });
  it("rejects an empty slide transition naming the slide", () => {
    const input = manifest();
    expect(() =>
      assertManifest({
        ...input,
        slides: input.slides.map((slide) => ({
          ...slide,
          transition: "",
        })),
      }),
    ).toThrow(/intro.*transition/);
  });
  it.each([null, 0, "true"])(
    "rejects a non-boolean morphSteps of %s naming the slide",
    (morphSteps) => {
      const input = manifest();
      // JSON is the untyped boundary assertManifest validates.
      const untyped = JSON.parse(
        JSON.stringify({
          ...input,
          slides: input.slides.map((slide) => ({
            ...slide,
            morphSteps,
          })),
        }),
      );
      expect(() => assertManifest(untyped)).toThrow(/intro.*morphSteps/);
    },
  );

  it.each([0, -1, 1.5, 2, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects a slide number of %s instead of its 1-based position",
    (no) => {
      const input = manifest();
      expect(() =>
        assertManifest({ ...input, slides: input.slides.map((slide) => ({ ...slide, no })) }),
      ).toThrow(`Slide no ${no}`);
    },
  );

  it("rejects slide numbers that contain a gap or are out of order", () => {
    const input = manifest();
    for (const numbers of [
      [1, 3],
      [2, 1],
    ]) {
      expect(() =>
        assertManifest({
          ...input,
          slides: input.slides.map((slide, index) => ({ ...slide, no: numbers[index] ?? 0 })),
        }),
      ).toThrow(/Slide no/);
    }
  });

  it("rejects duplicate slide ids", () => {
    const input = manifest();
    expect(() =>
      assertManifest({
        ...input,
        slides: input.slides.map((slide) => ({ ...slide, id: "duplicate" })),
      }),
    ).toThrow("Duplicate slide id: duplicate");
  });

  it.each([-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "rejects a click count of %s",
    (clicks) => {
      const input = manifest();
      expect(() =>
        assertManifest({ ...input, slides: input.slides.map((slide) => ({ ...slide, clicks })) }),
      ).toThrow(`invalid clicks: ${clicks}`);
    },
  );

  it.each(["width", "height"] as const)("rejects a non-positive or non-finite canvas %s", (key) => {
    for (const value of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(() =>
        assertManifest({ ...manifest(), canvas: { width: 1920, height: 1080, [key]: value } }),
      ).toThrow(`Canvas ${key} must be positive and finite: ${value}`);
    }
  });

  it("accepts fractional canvas dimensions and empty descriptive strings", () => {
    const input: DeckManifest = {
      name: "",
      title: "",
      canvas: { width: 1.5, height: 0.5 },
      slides: [{ no: 1, id: "", title: "", file: "", clicks: 0 }],
    };
    expect(assertManifest(input)).toBe(input);
  });
});
