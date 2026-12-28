import { availableParallelism } from "node:os";
import { defineConfig } from "vitest/config";

const captures = [
  "packages/node/src/dev/film-capture.test.ts",
  "packages/node/src/dev/step-clock.test.ts",
  "packages/node/src/dev/layout-findings.test.ts",
  "packages/node/src/dev/scene.test.ts",
  "packages/node/src/dev/film-seconds.test.ts",
  "packages/node/src/dev/stress-press.test.ts",
  "packages/node/src/dev/stress.test.ts",
];
const registry = "tests/recipes-reference.test.ts";
const cli = {
  execArgv: ["--conditions=@steamfield/decks/source"],
  // Real CLI commands scan entire decks, build production bundles and render captures.
  testTimeout: 30_000,
};

export default defineConfig({
  test: {
    // Each build worker can also launch Vite, Chromium and CLI children.
    maxWorkers: Math.min(4, availableParallelism()),
    projects: [
      {
        resolve: {
          conditions: ["@steamfield/decks/source"],
        },
        test: {
          name: "unit",
          ...cli,
          exclude: [...captures, registry],
          globalSetup: ["./tests/package.global-setup.ts"],
          environment: "node",
          include: [
            "packages/{core,node,decks}/src/**/*.test.{ts,tsx}",
            "tests/**/*.test.{ts,tsx}",
          ],
        },
      },
      {
        resolve: { conditions: ["@steamfield/decks/source"] },
        test: {
          ...cli,
          name: "registry",
          include: [registry],
          // Compiling every registered deck's config competes with the production builds.
          sequence: { groupOrder: 1 },
        },
      },
      {
        resolve: { conditions: ["@steamfield/decks/source"] },
        test: {
          name: "capture",
          include: captures,
          globalSetup: ["./tests/capture.global-setup.ts"],
          execArgv: ["--conditions=@steamfield/decks/source"],
        },
      },
      {
        test: {
          name: "dom",
          environment: "jsdom",
          setupFiles: ["./vitest.setup.ts"],
          include: ["packages/{runtime,motion,kit}/src/**/*.test.{ts,tsx}"],
        },
      },
      {
        // An example deck's own checks against the kit. Data provenance tests that read other
        // repositories (building-for-agents/data) are run by hand, not in the gate.
        // Decks import the public package names, which resolve to source here.
        resolve: { conditions: ["@steamfield/decks/source"] },
        ssr: { resolve: { conditions: ["@steamfield/decks/source"] } },
        test: {
          name: "examples",
          environment: "node",
          setupFiles: ["./vitest.setup.ts"],
          include: [
            "examples/*/{styles,components,scene}/*.test.{ts,tsx}",
            "examples/agent-experience/data/*.test.ts",
          ],
        },
      },
    ],
  },
});
