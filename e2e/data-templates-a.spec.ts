import { templateScenarios, test } from "./fixtures/data-templates.fixture";

for (const name of [
  "line-trend",
  "column-growth",
  "waterfall",
  "stacked-bars",
  "data-table",
] as const) {
  for (const [title, run] of templateScenarios(name)) {
    test(`${name} ${title}`, async ({ page }) => run(page));
  }
}
