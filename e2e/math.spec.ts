import { expect, type Locator } from "@playwright/test";
import { slideNo, test } from "./fixtures/parity.fixture";

// The same expression occurs in clipped MathML and in the visible typeset HTML.
function renderedMath(scope: Locator, formula: string) {
  return scope.getByText(formula, { exact: true }).evaluateAll((matches) =>
    matches
      .filter((part) => part instanceof HTMLElement)
      .map((part) => {
        const { width, height } = part.getBoundingClientRect();
        const { fontFamily, display } = getComputedStyle(part);
        const visible = part.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
        return { visible: visible && width > 0 && height > 0, fontFamily, display };
      }),
  );
}

test("display and inline math are visible and KaTeX's stylesheet applies", async ({
  page,
  deck,
}) => {
  await deck.goto(slideNo("math"));
  const slide = page.locator("[data-deck-active]");
  const line = slide.getByRole("paragraph").filter({ hasText: "the area is" });
  await expect(line.getByRole("math")).toContainText("πr2");
  await expect(slide.getByRole("math").filter({ hasText: "eiπ+1=0" })).toHaveAttribute(
    "display",
    "block",
  );
  const fontFamily = expect.stringMatching(/^KaTeX_/);
  expect(await renderedMath(line, "πr2")).toEqual([
    { visible: true, fontFamily, display: expect.stringMatching(/^inline/) },
  ]);
  expect(await renderedMath(slide, "eiπ+1=0")).toEqual([
    { visible: true, fontFamily, display: "block" },
  ]);
});
