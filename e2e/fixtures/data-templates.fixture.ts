import { expect, type Locator, type Page } from "@playwright/test";
import { loadDeck, scanSlides } from "@steamfield/decks/node";
import { test as base } from "./deck.fixture";
import { deckDriver, settled } from "./deck-driver";

const deckDir = "examples/data-templates";
const slides = await scanSlides(await loadDeck(deckDir));

export const test = base.extend<object, { dataTemplatesURL: string }>({
  dataTemplatesURL: [
    async ({ browserName, deckServer }, use) => {
      const server = await deckServer(await loadDeck(deckDir, `data-templates-${browserName}`));
      try {
        await use(server.url);
      } finally {
        await server.close();
      }
    },
    { scope: "worker" },
  ],
  baseURL: async ({ dataTemplatesURL }, use) => use(dataTemplatesURL),
  viewport: { width: 1920, height: 1080 },
});

export function slideNo(name: string) {
  const slide = slides.find(({ meta }) => meta.id.replace(/^\d+-/, "") === name);
  if (!slide) throw new Error(`No data template slide named "${name}"`);
  return slide.meta.no;
}

type Witness = string | ["img" | "cell", string | RegExp, "current"?];

// Each array is indexed by deck click. Null is the progress slide before its entrance.
export const beats = {
  "line-trend": ["Harbour", "River", "Spring timetable"],
  "column-growth": ["20k", "+150%"],
  waterfall: [
    ["img", /^Opening:/],
    ["img", /^Stock:/],
    ["img", /^Closing:/],
  ],
  "stacked-bars": ["Weekday", "Weekend", ["img", /^Weekend:/, "current"]],
  "data-table": ["97.4%", ["cell", "99.1%", "current"]],
  slope: ["65", "+28"],
  funnel: ["612", ["img", /^Submitted:/, "current"]],
  quadrant: ["FAQ refresh", "Live chat"],
  scatter: [["img", /^Island Express:/], "Island Express"],
  gantt: ["Sea trials", "Today"],
  "heat-grid": ["208", ["img", "248", "current"]],
  "progress-goal": [null, "84% of goal"],
  "market-size": ["900k", "360k", "90k"],
  mekko: ["72k", "67%"],
} satisfies Record<string, (Witness | null)[]>;

type Template = keyof typeof beats;
const active = (page: Page) => page.locator("[data-deck-active]");
const figureOf = (slide: Locator) => slide.getByRole("figure", { includeHidden: true });

function address(no: number, click: number) {
  return `#/${no}${click ? `?clicks=${click}` : ""}`;
}

export async function pressTo(page: Page, key: string, no: number, click = 0) {
  await Promise.all([
    page.waitForURL((url) => url.hash === address(no, click)),
    page.keyboard.press(key),
  ]);
  await expect(active(page)).toHaveAttribute("data-deck-slide", String(no));
  await settled(page);
}

async function expectWitness(figure: Locator, witness: Witness, shown = true) {
  const mark =
    typeof witness === "string"
      ? figure.getByText(witness, { exact: true })
      : figure.getByRole(witness[0], { name: witness[1], exact: true });
  if (typeof witness !== "string" && witness[2] === "current") {
    if (shown) {
      await expect(mark).toBeVisible();
      await expect(mark).toHaveAttribute("aria-current", "true");
    } else {
      await expect(mark).toBeVisible();
      await expect(mark).not.toHaveAttribute("aria-current", "true");
    }
  } else {
    // Playwright considers a box with zero opacity visible. Some data beats fade their text.
    await expect
      .poll(
        () =>
          mark.evaluateAll(
            (elements) =>
              elements.filter((el) =>
                el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
              ).length,
          ),
        { message: `${JSON.stringify(witness)} is ${shown ? "visible" : "hidden"}` },
      )
      .toBe(shown ? 1 : 0);
  }
}

export async function expectFinalBeat(slide: Locator, name: Template) {
  const witness = beats[name].at(-1);
  if (!witness) throw new Error(`No final beat witness for "${name}"`);
  const figure = slide.getByRole("figure");
  await expect(figure).toBeVisible();
  await expectWitness(figure, witness);
}

declare global {
  interface Window {
    dataTemplatePoses?: { seen: Set<string>; read: () => string | undefined };
  }
}

async function recordPoses(page: Page, no: number) {
  await page.addInitScript((no) => {
    const seen = new Set<string>();
    function read() {
      const slide = document.querySelector(`[data-deck-active][data-deck-slide="${no}"]`);
      const figure = slide?.getElementsByTagName("figure")[0];
      if (!figure) return;
      const parts = [figure, ...figure.getElementsByTagName("*")].map((part) => {
        const style = getComputedStyle(part);
        return [
          style.opacity,
          style.visibility,
          style.transform,
          style.clipPath,
          style.color,
          style.backgroundColor,
          style.stroke,
          style.fill,
          style.strokeDashoffset,
        ];
      });
      const pose = JSON.stringify([figure.textContent, parts]);
      seen.add(pose);
      return pose;
    }
    window.dataTemplatePoses = { seen, read };
    function sample() {
      read();
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }, no);
}

async function layoutProblems(slide: Locator) {
  return slide.evaluate((slide) => {
    const figure = slide.getElementsByTagName("figure")[0];
    if (!figure) return ["Missing figure"];
    const board = slide.getBoundingClientRect();
    const walker = document.createTreeWalker(figure, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const boxes: { node: Node; label: string; rect: DOMRect }[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const content = node.textContent ?? "";
      const label = content.trim();
      if (
        !label ||
        !node.parentElement?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
      ) {
        continue;
      }
      range.setStart(node, content.length - content.trimStart().length);
      range.setEnd(node, content.trimEnd().length);
      for (const rect of range.getClientRects()) {
        if (rect.width && rect.height) boxes.push({ node, label, rect });
      }
    }

    const problems: string[] = [];
    // Allow half a pixel for Chromium's fractional text bounds at a scaled viewport.
    const tolerance = 0.5;
    for (const [index, { node, label, rect }] of boxes.entries()) {
      if (
        rect.left < board.left - tolerance ||
        rect.top < board.top - tolerance ||
        rect.right > board.right + tolerance ||
        rect.bottom > board.bottom + tolerance
      ) {
        problems.push(`"${label}" extends outside the slide`);
      }
      for (const other of boxes.slice(index + 1)) {
        // Lines of the same wrapped title can share typographic bounds.
        if (node === other.node) continue;
        const box = other.rect;
        const overlapX = Math.min(rect.right, box.right) - Math.max(rect.left, box.left);
        const overlapY = Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top);
        if (overlapX > tolerance && overlapY > tolerance) {
          problems.push(
            `"${label}" overlaps "${other.label}" by ${overlapX.toFixed(1)} × ${overlapY.toFixed(1)} px`,
          );
        }
      }
    }
    return problems;
  });
}

export function templateScenarios(name: Template) {
  const no = slideNo(name);
  const witnesses: (Witness | null)[] = beats[name];
  const lastClick = witnesses.length - 1;
  const final = witnesses[lastClick];
  if (!final) throw new Error(`No final beat witness for "${name}"`);

  const scenarios: [title: string, run: (page: Page) => Promise<void>][] = [
    [
      "adds a beat on each click and ends on the focus",
      async (page) => {
        await deckDriver(page).goto(no);
        await expect(page).toHaveURL((url) => url.hash === address(no, 0));
        const figure = figureOf(active(page));
        for (const [click, witness] of witnesses.entries()) {
          if (click) await pressTo(page, "ArrowRight", no, click);
          if (witness) await expectWitness(figure, witness);
          const earlier = witnesses[click - 1];
          if (earlier) await expectWitness(figure, earlier);
          const next = witnesses[click + 1];
          if (next) await expectWitness(figure, next, false);
        }
      },
    ],
    [
      "hides the final beat when stepping back",
      async (page) => {
        await deckDriver(page).goto(no, lastClick);
        await expectFinalBeat(active(page), name);
        await pressTo(page, "ArrowLeft", no, lastClick - 1);
        const figure = figureOf(active(page));
        await expectWitness(figure, final, false);
        const earlier = witnesses[lastClick - 1];
        if (earlier) await expectWitness(figure, earlier);
      },
    ],
    [
      "reloads at the last click with only the final pose",
      async (page) => {
        await recordPoses(page, no);
        await deckDriver(page).goto(no, lastClick);
        await expectFinalBeat(active(page), name);
        const finalPose = await page.evaluate(() => window.dataTemplatePoses?.read());
        expect(finalPose, "the settled chart pose was recorded").toBeDefined();

        await page.reload();
        await expect(page).toHaveURL((url) => url.hash === address(no, lastClick));
        await settled(page);
        await expectFinalBeat(active(page), name);
        const poses = await page.evaluate(() => Array.from(window.dataTemplatePoses?.seen ?? []));
        expect(poses, "poses painted after reload").toEqual([finalPose]);
      },
    ],
    [
      "keeps its text on the slide without overlap at both viewport sizes",
      async (page) => {
        const problems: string[] = [];
        for (const [width, height] of [
          [1920, 1080],
          [1280, 720],
        ] as const) {
          await page.setViewportSize({ width, height });
          await page.goto(`/?motion=instant${address(no, 0)}`);
          await expect(active(page)).toHaveAttribute("data-deck-slide", String(no));
          await settled(page);
          for (const [click, witness] of witnesses.entries()) {
            if (click) await pressTo(page, "ArrowRight", no, click);
            if (!witness) continue;
            await expect(active(page).getByRole("figure")).toBeVisible();
            for (const problem of await layoutProblems(active(page))) {
              problems.push(`${width}×${height}, click ${click}: ${problem}`);
            }
          }
        }
        expect(problems).toEqual([]);
      },
    ],
  ];
  if (no < slides.length) {
    scenarios.push([
      "returns from the next slide at its final beat",
      async (page) => {
        await deckDriver(page).goto(no, lastClick);
        await pressTo(page, "ArrowRight", no + 1);
        await pressTo(page, "ArrowLeft", no, lastClick);
        await expectFinalBeat(active(page), name);
      },
    ]);
  }
  return scenarios;
}
