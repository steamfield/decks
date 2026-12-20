import { availableParallelism } from "node:os";
import { defineConfig } from "vitest/config";

const captures = [
  "packages/node/src/dev/film-capture.test.ts",
  "packages/node/src/dev/layout-findings.test.ts",
];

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
          exclude: captures,
          globalSetup: ["./tests/package.global-setup.ts"],
          environment: "node",
          execArgv: ["--conditions=@steamfield/decks/source"],
          // Real CLI commands scan entire decks, build production bundles and render captures.
          testTimeout: 30_000,
          include: [
            "packages/{core,node,decks}/src/**/*.test.{ts,tsx}",
            "tests/**/*.test.{ts,tsx}",
          ],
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
          include: ["examples/*/styles/*.test.{ts,tsx}", "examples/*/components/*.test.{ts,tsx}"],
        },
      },
    ],
  },
});
