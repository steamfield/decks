import { describe, expect, it } from "vitest";
import { resolveTheme } from "../index";
import { deepMerge, resolveAliases, themeCss } from "./theme-resolve";

describe("theme resolution", () => {
  it("merges objects, replaces arrays, and resolves default aliases against overridden ramps", () => {
    const value = resolveTheme({
      ramps: { cyan: ["#123456", "#234567", "#345678", "#456789"] },
      categorical: ["#abcdef"],
    });
    expect(value.accents.cyan).toBe("#234567");
    expect(value.glows.primary).toBe("#234567");
    expect(value.categorical).toEqual(["#abcdef"]);
    expect(value.ramps.amber).toEqual(resolveTheme({}).ramps.amber);
    expect(JSON.stringify(value)).not.toMatch(/\{[\w.-]+\}/);
    expect(deepMerge({ a: { b: 1, c: 2 }, l: [1, 2] }, { a: { c: 9 }, l: [7] })).toEqual({
      a: { b: 1, c: 9 },
      l: [7],
    });
  });
  it("gives a deck with no theme the planes look and a theme that extends nothing the classic one", () => {
    expect(resolveTheme().look).toBe("planes");
    expect(resolveTheme({ brand: { url: "example.com" } }).look).toBe("classic");
    expect(resolveTheme({ brand: { url: "example.com" } }).surfaces).toEqual(
      resolveTheme({ extends: "classic" }).surfaces,
    );
  });
  it("merges a theme over the look it extends", () => {
    const value = resolveTheme({ extends: "planes", shape: { radius: "20px" } });
    expect(value.shape).toEqual({ ...resolveTheme().shape, radius: "20px" });
    expect(value.surfaces).toEqual(resolveTheme().surfaces);
  });
  it.each(["paper", 2, null])("rejects extends: %j", (look) => {
    expect(() => resolveTheme({ extends: look })).toThrow(
      `theme: extends must be "planes" or "classic", got ${JSON.stringify(look)}`,
    );
  });
  it("expands 1-based ramp aliases, embedded aliases and alias chains", () => {
    expect(resolveAliases({ ramps: { cyan: ["one", "two"] }, a: "{ramps.cyan.2}" })).toMatchObject({
      a: "two",
    });
    expect(
      resolveAliases({ x: "#123456", y: "{x}", g: "linear-gradient({y} 0%, {x} 100%)" }),
    ).toMatchObject({ g: "linear-gradient(#123456 0%, #123456 100%)" });
    expect(resolveTheme({ fonts: { sans: "Lato" } }).fonts.serif).toBe("Lato");
  });
  it("rejects unknown, cyclic and non-string aliases", () => {
    expect(() => resolveAliases({ a: "{nope.b}" })).toThrow(/unknown alias/);
    expect(() => resolveAliases({ a: "{b}", b: "{a}" })).toThrow(/cycle/);
    expect(() => resolveAliases({ a: "{b}", b: 1 })).toThrow(/not a string/);
  });
  it.each([
    [{ ramps: { cyan: ["#000000"] } }, "ramps.cyan"],
    [{ surfaces: { canvas: "red" } }, "surfaces.canvas"],
    [{ glows: { primary: "red" } }, "glows.primary"],
    [{ categorical: [] }, "categorical"],
    [{ shape: { dim: "40%" } }, "shape.dim"],
    [{ shape: { border: "2px" } }, "shape.border"],
    [{ shape: { canvas: "#000000" } }, "shape.canvas"],
    [{ shape: { radius: "12" } }, "shape.radius"],
    [{ shape: { hairline: "red" } }, "shape.hairline"],
    [{ shape: { radius: "12px; color: red" } }, "shape.radius"],
    [{ data: { accent: "teal" } }, "data.accent"],
    [{ data: { radius: "round" } }, "data.radius"],
    [{ data: { colour: "#ffffff" } }, "data.colour"],
    [{ data: { mark: "red; --od-canvas: #fff" } }, "data.mark"],
  ])("rejects malformed tokens in %j", (override, problem) => {
    expect(() => resolveTheme(override)).toThrow(String(problem));
  });
  it.each([
    ["neutral", "teal", "be one of cyan, amber, rose, emerald, violet, slate"],
    ["title-weight", "0.4", 'be an integer from 1 to 1000 as a string, e.g. "700"'],
    ["value-weight", "1001", 'be an integer from 1 to 1000 as a string, e.g. "700"'],
    ["label-weight", "0", 'be an integer from 1 to 1000 as a string, e.g. "700"'],
    ["step-back", "5", 'be a number from 0 to 1 as a string, e.g. "0.4"'],
    ["text-step-back", "40%", 'be a number from 0 to 1 as a string, e.g. "0.4"'],
  ])("rejects %s with a value of %s", (key, value, rule) => {
    expect(() => resolveTheme({ data: { [key]: value } })).toThrow(
      new Error(`theme: data.${key} must ${rule}, got "${value}"`),
    );
  });
  it("emits the original custom property names, shape defaults and RGB glow triplets", () => {
    const css = themeCss(resolveTheme({}));
    for (const property of [
      "--od-radius: 12px;",
      "--od-hairline: 1px;",
      "--od-card-width: 36;",
      "--od-dim: 0.4;",
      "--od-glow-primary-rgb: 6, 182, 212;",
    ])
      expect(css).toContain(property);
    expect(themeCss(resolveTheme({ shape: { radius: "4px" } }))).toContain("--od-radius: 4px;");
    expect(resolveTheme({ shape: { radius: "0.5rem", hairline: "0" } }).shape.radius).toBe(
      "0.5rem",
    );
  });
  it("gives every data template one set of tokens that follows the rest of the theme", () => {
    const base = resolveTheme({});
    expect(base.data).toMatchObject({
      accent: "cyan",
      neutral: "slate",
      fall: base.ramps.rose[2],
      "step-back": "0.4",
    });
    const light = resolveTheme({
      surfaces: { surface: "#ffffff" },
      shape: { dim: "0.3" },
      data: {
        accent: "violet",
        neutral: "cyan",
        fall: "#b91c1c",
        radius: "8px",
        "title-weight": "1000",
        "label-weight": "1",
        "text-step-back": "0",
      },
    });
    expect(light.data).toMatchObject({
      accent: "violet",
      neutral: "cyan",
      panel: "#ffffff",
      "step-back": "0.3",
    });
    const css = themeCss(light);
    for (const property of [
      "--od-data-panel: #ffffff;",
      "--od-data-fall: #b91c1c;",
      "--od-data-radius: 8px;",
      "--od-data-step-back: 0.3;",
      "--od-data-title-weight: 1000;",
      "--od-data-label-weight: 1;",
      "--od-data-text-step-back: 0;",
    ])
      expect(css).toContain(property);
    expect(css).not.toContain("--od-data-accent");
    expect(css).not.toContain("--od-data-neutral");
  });
});
