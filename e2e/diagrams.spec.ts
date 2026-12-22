import { expect, type Locator, type Page } from "@playwright/test";
import { slideNo, test } from "./fixtures/parity.fixture";

const flowchart = slideNo("flowchart");
const sequence = slideNo("sequence");
const twoDiagrams = slideNo("two-diagrams");
const broken = slideNo("diagram-error");

// The labels the flowchart fixture shows at each click, in code-unit order.
const TEST = "Run integration tests";
const SHIP = "Ship to every region";
const FLOW = [
  ["Build", "Source"],
  ["Build", TEST, "Source"],
  ["Build", TEST, SHIP, "Source", "cache"],
  ["Build", "Monitor", TEST, SHIP, "Source", "Watch", "cache"],
];

const active = (page: Page) => page.locator("[data-deck-active]");
const pipeline = (scope: Locator) => scope.getByRole("img", { name: "Release pipeline" });
const nodeLabel = (figure: Locator, label: string) => figure.getByText(label, { exact: true });

/** The distinct label texts painted in a diagram: visible and not faded out. */
function shownLabels(figure: Locator): Promise<string[]> {
  return figure.evaluate((element) => {
    const texts = [...element.querySelectorAll("svg p, svg text")]
      .filter((part) => part.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
      .map((part) => part.textContent?.trim() ?? "")
      .filter((text) => text !== "");
    return [...new Set(texts)].sort();
  });
}

/** A part's opacity as painted: its own times every ancestor's up to the SVG. */
function paintedOpacity(part: Locator): Promise<number> {
  return part.evaluate((element) => {
    let opacity = 1;
    for (let at: Element = element; at.tagName !== "svg" && at.parentElement; at = at.parentElement)
      opacity *= Number(getComputedStyle(at).opacity);
    return opacity;
  });
}

async function nodeBounds(label: Locator) {
  await expect(label).toBeVisible();
  return label.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const text = range.getBoundingClientRect();
    if (!text.width || !text.height) throw new Error(`Empty label: ${element.textContent}`);
    const edges = ({ left, right, top, bottom }: DOMRect) => ({ left, right, top, bottom });
    // Ignore empty label backgrounds and stop before reaching a surrounding subgraph.
    for (let part = element.parentElement; part; part = part.parentElement) {
      if (part.textContent?.trim() !== element.textContent?.trim()) break;
      for (const rect of part.getElementsByTagName("rect")) {
        if (!rect.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
        const box = rect.getBoundingClientRect();
        if (box.width && box.height) return { box: edges(box), text: edges(text) };
      }
    }
    throw new Error(`No box for ${element.textContent}`);
  });
}

test("Each click reveals the next block and going back hides it again", async ({ page, deck }) => {
  await deck.goto(flowchart);
  const figure = pipeline(active(page));
  const clicks = [...FLOW, ...FLOW.slice(0, -1).reverse()];
  for (const [index, labels] of clicks.entries()) {
    if (index > 0) await deck.press(index < FLOW.length ? "ArrowRight" : "ArrowLeft");
    await deck.settled();
    await expect.poll(() => shownLabels(figure), { message: `step ${index}` }).toEqual(labels);
  }
});

test("A later edge appears while Source stays visible", async ({ page, deck }) => {
  await deck.goto(flowchart, 1);
  const figure = pipeline(active(page));
  const edge = figure.locator('path[data-id="L_Source_Ship_0"]');
  await expect(nodeLabel(figure, "Source")).toBeVisible();
  await expect(edge).toBeHidden();
  await deck.press("ArrowRight");
  await deck.settled();
  await expect(edge).toBeVisible();
  await expect(nodeLabel(figure, "Source")).toBeVisible();
});

test("Revealed nodes keep their position", async ({ page, deck }) => {
  await deck.goto(flowchart);
  const source = () => nodeBounds(nodeLabel(pipeline(active(page)), "Source"));
  const before = await source();
  for (let click = 1; click < FLOW.length; click += 1) await deck.press("ArrowRight");
  await deck.settled();
  await expect(nodeLabel(pipeline(active(page)), "Monitor")).toBeVisible();
  expect(await source()).toEqual(before);
});

test("The newest step is opaque and earlier steps step back", async ({ page, deck }) => {
  await deck.goto(flowchart);
  const figure = pipeline(active(page));
  expect(await paintedOpacity(nodeLabel(figure, "Source"))).toBe(1);
  await deck.goto(flowchart, 3);
  expect(await paintedOpacity(nodeLabel(figure, "Monitor"))).toBe(1);
  const stepped = await paintedOpacity(nodeLabel(figure, "Source"));
  expect(stepped).toBeGreaterThanOrEqual(0.6);
  expect(stepped).toBeLessThan(1);
});

test("A sequence diagram reveals its messages block by block", async ({ page, deck }) => {
  const blocks = [
    ["Browser", "Server", "Sign in"],
    ["Look up user", "Store", "User record"],
    ["Keeps the cookie", "Session cookie"],
    ["Heartbeat", "[Every minute]", "loop"],
  ];
  await deck.goto(sequence);
  const figure = active(page).getByRole("img", { name: "Signing in" });
  for (let click = 0; click < blocks.length; click += 1) {
    if (click > 0) await deck.press("ArrowRight");
    await deck.settled();
    const expected = blocks
      .slice(0, click + 1)
      .flat()
      .sort();
    await expect.poll(() => shownLabels(figure), { message: `click ${click}` }).toEqual(expected);
  }
});

test("The presenter shows the deck's click now and the next click in Next", async ({ page }) => {
  await page.goto(`/#/presenter/${flowchart}?clicks=1`);
  const current = pipeline(page.getByRole("region", { name: "Current slide" }));
  const next = pipeline(page.getByRole("region", { name: "Next" }));
  await expect.poll(() => shownLabels(current)).toEqual(FLOW[1]);
  await expect.poll(() => shownLabels(next)).toEqual(FLOW[2]);
});

test("An overview tile shows the whole diagram", async ({ page }) => {
  await page.goto(`/#/overview/${flowchart}`);
  const tile = page.locator(`[data-deck-context="overview"][data-deck-slide="${flowchart}"]`);
  await expect.poll(() => shownLabels(pipeline(tile))).toEqual(FLOW[3]);
});

test("Print shows one page per click with that click's blocks", async ({ page }) => {
  await page.goto("/#/print");
  const pages = page.locator(`[data-deck-slide="${flowchart}"]`);
  await expect(pages).toHaveCount(FLOW.length);
  for (const [click, labels] of FLOW.entries())
    await expect.poll(() => shownLabels(pipeline(pages.nth(click)))).toEqual(labels);
});

test("A flowchart is a named SVG once settled() resolves", async ({ page, deck }) => {
  await deck.goto(flowchart);
  // Read once, without retrying: settled() must already have waited for the render.
  expect(await pipeline(active(page)).locator("svg").count()).toBe(1);
  await expect(pipeline(active(page)).locator("svg")).toBeVisible();
});

test("Two diagrams on one slide each follow their own at", async ({ page, deck }) => {
  await deck.goto(twoDiagrams, 1);
  const diagrams = active(page).getByRole("img", { name: "Diagram" });
  await expect.poll(() => shownLabels(diagrams.first())).toEqual(["Plan", "Review", "Write"]);
  await expect.poll(() => shownLabels(diagrams.last())).toEqual(["Build", "Sketch"]);
});

test("The same diagrams in presenter Current and Next draw without id clashes", async ({
  page,
}) => {
  await page.goto(`/#/presenter/${twoDiagrams}?clicks=1`);
  const diagrams = (name: string) =>
    page.getByRole("region", { name }).getByRole("img", { name: "Diagram" });
  for (const [region, index, labels] of [
    ["Current slide", 0, ["Plan", "Review", "Write"]],
    ["Current slide", 1, ["Build", "Sketch"]],
    ["Next", 1, ["Build", "Measure", "Sketch"]],
  ] as const)
    await expect.poll(() => shownLabels(diagrams(region).nth(index))).toEqual([...labels]);
  const ids = await page
    .locator("[data-deck-context] figure svg")
    .evaluateAll((svgs) => svgs.map((svg) => svg.id));
  expect(new Set(ids).size).toBe(ids.length);
});

declare global {
  interface Window {
    heldTransitions?: Animation[];
  }
}

/** From the next page load, pauses every opacity transition that starts and keeps it. */
async function holdTransitions(page: Page) {
  await page.addInitScript(() => {
    const held: Animation[] = [];
    window.heldTransitions = held;
    document.addEventListener("transitionrun", (event) => {
      if (event.propertyName !== "opacity" || !(event.target instanceof Element)) return;
      for (const animation of event.target.getAnimations()) {
        animation.pause();
        held.push(animation);
      }
    });
  });
}

const heldCount = (page: Page) => page.evaluate(() => window.heldTransitions?.length ?? 0);

test("In the live play view a click fades the new step in", async ({ page, deck }) => {
  await holdTransitions(page);
  await deck.goto(flowchart);
  // A newly drawn diagram hides its later steps at once rather than fading them out.
  expect(await heldCount(page)).toBe(0);
  await deck.press("ArrowRight");
  await expect.poll(() => heldCount(page)).toBeGreaterThan(0);
  const test = nodeLabel(pipeline(active(page)), TEST);
  await page.evaluate(() => {
    for (const animation of window.heldTransitions ?? [])
      animation.currentTime = Number(animation.effect?.getComputedTiming().duration) / 2;
  });
  const midway = await paintedOpacity(test);
  expect(midway).toBeGreaterThan(0);
  expect(midway).toBeLessThan(1);
  await page.evaluate(() => {
    for (const animation of window.heldTransitions ?? []) animation.finish();
  });
  await deck.settled();
  expect(await paintedOpacity(test)).toBe(1);
});

test("With reduced motion a click shows its end state with no transition", async ({
  page,
  deck,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await holdTransitions(page);
  await deck.goto(flowchart);
  await page.addStyleTag({ content: ":root { --deck-dur-base: 300ms; }" });
  await deck.press("ArrowRight");
  await deck.settled();
  await expect.poll(() => shownLabels(pipeline(active(page)))).toEqual(FLOW[1]);
  expect(await heldCount(page)).toBe(0);
});

test("The presenter marks a click with no transition when a theme sets durations", async ({
  page,
  deck,
}) => {
  await holdTransitions(page);
  await page.goto(`/#/presenter/${flowchart}`);
  // A deck theme's own durations outrank the instant-motion ones, so only the context stops motion.
  await page.addStyleTag({ content: ":root { --deck-dur-base: 300ms; }" });
  const current = pipeline(page.getByRole("region", { name: "Current slide" }));
  await expect.poll(() => shownLabels(current)).toEqual(FLOW[0]);
  await page.keyboard.press("ArrowRight");
  await deck.settled();
  expect(await heldCount(page)).toBe(0);
  await expect.poll(() => shownLabels(current)).toEqual(FLOW[1]);
});

test("A diagram Mermaid cannot parse shows its message in place", async ({ page, deck }) => {
  await deck.goto(broken);
  await expect(active(page).getByRole("heading", { name: "A broken diagram" })).toBeVisible();
  await expect(active(page).getByText(/^Parse error on line \d+:/)).toBeVisible();
  await expect(page.locator('[aria-roledescription="error"]')).toHaveCount(0);
  await expect(page.locator("body > :not(#deck-root, script)")).toHaveCount(0);
});

test("A source with step markers in a pie chart shows why in place", async ({ page, deck }) => {
  const reason = "Diagram: line 3: %% step works in flowchart and sequence diagrams, not pie";
  await deck.goto(broken);
  await expect(active(page).getByText(reason)).toBeVisible();
});

test("A Mermaid chunk that fails to load shows the failure in place", async ({ page, deck }) => {
  await page.route(/\/mermaid\.js(\?|$)/, (route) => route.abort());
  await deck.goto(flowchart);
  await expect(active(page).getByText(/^Diagram failed to load: /)).toBeVisible();
  await expect(active(page).getByRole("heading", { name: "Release pipeline" })).toBeVisible();
});

test("A flowchart draws its labels in the slide's font", async ({ page, deck }) => {
  await deck.goto(flowchart);
  const heading = active(page).getByRole("heading", { name: "Release pipeline" });
  const font = await heading.evaluate((element) => getComputedStyle(element).fontFamily);
  await expect(nodeLabel(pipeline(active(page)), "Source")).toHaveCSS("font-family", font);
});

test("Labels fit their boxes with a late-loading font", async ({ page, deck }) => {
  // The slide's font is a scaled-up face that Mermaid must wait for before measuring.
  const path = "packages/kit/src/styles/fonts/inter-latin-wght-normal.woff2";
  await page.route("**/parity-diagram.woff2", (route) => route.fulfill({ path }));
  await deck.goto(flowchart, 3);
  const figure = pipeline(active(page));
  for (const name of ["Source", "Build", TEST, SHIP, "Monitor"]) {
    const { box, text } = await nodeBounds(nodeLabel(figure, name));
    expect(text.left, name).toBeGreaterThanOrEqual(box.left);
    expect(text.right, name).toBeLessThanOrEqual(box.right);
    expect(text.top, name).toBeGreaterThanOrEqual(box.top);
    expect(text.bottom, name).toBeLessThanOrEqual(box.bottom);
  }
});
