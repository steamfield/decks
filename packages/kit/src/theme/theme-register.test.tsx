import { beforeEach, describe, expect, it, vi } from "vitest";
import spot from "../themes/spot/theme.json";

let kit: typeof import("./theme");

// Which theme is registered is module state, so each test loads the module as a new page would.
beforeEach(async () => {
  vi.resetModules();
  kit = await import("./theme");
});

describe("a deck whose build loaded no theme", () => {
  it("refuses a theme by name and says where to name it", () => {
    expect(() => kit.resolveTheme({ extends: "spot" })).toThrow(
      `theme: "spot" is not loaded. Name it in the deck's theme.json ("extends": "spot"), where the build can load its styles.`,
    );
  });
});

describe("the accent of a component that names none", () => {
  const amber = { data: { accent: "amber" } };

  it("stays cyan in a deck with no theme, whatever colour its charts take", () => {
    kit.installTheme(kit.resolveTheme(amber));
    expect(kit.defaultAccent()).toBe("cyan");
  });

  it("is the loaded theme's, with the deck's own tokens over it", () => {
    kit.registerTheme("spot", spot);
    kit.installTheme(kit.resolveTheme({ extends: "spot" }));
    expect(kit.defaultAccent()).toBe(spot.data.accent);
    kit.installTheme(kit.resolveTheme({ extends: "spot", data: { accent: "rose" } }));
    expect(kit.defaultAccent()).toBe("rose");
  });
});

describe("a deck whose build loaded Spot", () => {
  beforeEach(() => kit.registerTheme("spot", spot));

  it("puts the deck's tokens over Spot's", () => {
    const resolved = kit.resolveTheme({ extends: "spot", surfaces: { canvas: "#101820" } });
    expect(resolved.look).toBe("spot");
    expect(resolved.surfaces.canvas).toBe("#101820");
    expect(resolved.surfaces["canvas-cover"]).toBe("#101820");
    expect(resolved.text.primary).toBe(spot.text.primary);
  });

  it.each([
    { label: "extends classic", own: { extends: "classic" }, canvas: "#09090b" },
    { label: "extends nothing", own: {}, canvas: "#09090b" },
  ])("resolves tokens that $label to the classic look", ({ own, canvas }) => {
    const resolved = kit.resolveTheme(own);
    expect(resolved.look).toBe("classic");
    expect(resolved.surfaces.canvas).toBe(canvas);
  });

  it.each([
    { label: "no tokens", own: undefined },
    { label: "tokens that extend planes", own: { extends: "planes" } },
  ])("resolves $label to Planes", ({ own }) => {
    expect(kit.resolveTheme(own).look).toBe("planes");
  });

  it("still refuses a name that is no theme", () => {
    expect(() => kit.resolveTheme({ extends: "paper" })).toThrow('got "paper"');
  });
});
