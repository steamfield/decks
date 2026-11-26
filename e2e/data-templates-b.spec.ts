import { templateScenarios, test } from "./fixtures/data-templates.fixture";

for (const name of ["slope", "funnel", "quadrant", "scatter", "gantt"] as const) {
  for (const [title, run] of templateScenarios(name)) {
    test(`${name} ${title}`, async ({ page }) => run(page));
  }
}
