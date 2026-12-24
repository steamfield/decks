import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import {
  cli,
  fixture,
  manifest,
  serve,
  testVite,
  virtual,
  waitForWatcher,
} from "./server.test-support";

/** A config that writes a line to `restarts.txt` each time a restart sets up a server with it. */
const config = (title: string) => `import { appendFileSync } from "node:fs";
export default { title: "${title}", vite: { ...${JSON.stringify(testVite)}, plugins: [{ name: "log-restart",
  configResolved() { appendFileSync(new URL("./restarts.txt", import.meta.url), "${title}\\n"); }
}] } };`;

const spot = (canvas: string) =>
  JSON.stringify({ extends: "spot", surfaces: { canvas } }, undefined, 2);
const kitImport = '@import "@steamfield/decks/kit/styles.css";';
const themeImport = "import { theme } from";

type App = Awaited<ReturnType<typeof serve>>;

const serveSpot = (files: Record<string, string> = {}) =>
  serve({ "deck.config.ts": config("First"), "theme.json": spot("#111111"), ...files });
const restarts = (app: App) => readFile(join(app.dir, "restarts.txt"), "utf8");
/** The deck's own tokens, as a page opened at this moment gets them. */
const servedTokens = (app: App) => app.get("/theme.json?import");
const sawMessage = (app: App, text: string) =>
  waitForWatcher(() => expect(app.messages.join("\n")).toContain(text));

describe("theme changes in dev", { timeout: 60_000 }, () => {
  it("reloads the page for a token and restarts once for another theme", async () => {
    const app = await serveSpot();
    expect(await app.get(virtual("entry"))).toContain(themeImport);
    await app.get(virtual("theme"));
    expect(await servedTokens(app)).toContain("#111111");

    await app.put("theme.json", spot("#222222"));
    await sawMessage(app, '"type":"full-reload"');
    expect(await servedTokens(app)).toContain("#222222");

    await app.put("theme.json", '{ "extends": "classic" }');
    await waitForWatcher(async () =>
      expect(await app.get(virtual("entry"))).not.toContain(themeImport),
    );
    // Restarts run in turn, so one the token or the theme asked for twice would log before this.
    await app.put("deck.config.ts", config("Second"));
    await waitForWatcher(async () => expect(await restarts(app)).toContain("Second"));
    expect(await restarts(app)).toBe("First\nSecond\n");
  });

  it("drops the theme when theme.json is deleted", async () => {
    const app = await serveSpot();
    expect(await app.get(virtual("entry"))).toContain(themeImport);
    await rm(join(app.dir, "theme.json"));
    await waitForWatcher(async () =>
      expect(await app.get(virtual("entry"))).not.toContain(themeImport),
    );
  });

  it.each([
    {
      label: "a theme that does not exist",
      file: "theme.json",
      broken: '{ "extends": "spto" }',
      error: "Themes: spot, planes, classic.",
      fixed: spot("#333333"),
    },
    {
      label: "JSON that does not parse",
      file: "theme.json",
      broken: '{ "extends": "spot", ',
      error: "theme.json: not valid JSON",
      fixed: spot("#333333"),
    },
    {
      label: "the kit's stylesheet imported",
      file: "styles/index.css",
      broken: `h1 { color: red; }\n${kitImport}`,
      error: "styles/index.css:2:1: delete this import",
      fixed: "h1 { color: blue; }",
    },
  ])(
    "serves the last valid deck with $label, and recovers",
    async ({ file, broken, error, fixed }) => {
      const app = await serveSpot({ "styles/index.css": "h1 { color: green; }" });
      const path = file === "theme.json" ? "/theme.json?import" : "/styles/index.css";
      await app.put(file, broken);
      await sawMessage(app, error);
      // Nothing has loaded the file yet, so this is what a page opened now is sent.
      expect(await app.get(path)).toContain(file === "theme.json" ? "#111111" : "green");
      expect(await app.get(virtual("entry"))).toContain(themeImport);
      expect((await manifest(app)).manifest.title).toBe("First");

      await app.put(file, fixed);
      await waitForWatcher(async () =>
        expect(await app.get(path)).toContain(file === "theme.json" ? "#333333" : "blue"),
      );
      expect(await restarts(app)).toBe("First\n");
    },
  );

  it("holds other edits back while a theme file is broken, and serves them after the repair", async () => {
    const app = await serveSpot();
    await app.put("theme.json", '{ "extends": "spto" }');
    await sawMessage(app, "Themes: spot, planes, classic.");
    await app.put("slides/01-first.mdx", "# Edited meanwhile");
    await app.put("theme.json", spot("#333333"));
    await waitForWatcher(async () => expect(await restarts(app)).toBe("First\n"));
    await waitForWatcher(async () =>
      expect(await app.get("/slides/01-first.mdx")).toContain("Edited meanwhile"),
    );
  });

  it("asks a deck that starts to extend Spot for its stylesheet alone, and takes that one save", async () => {
    const app = await serve({ "deck.config.ts": config("First"), "styles/index.css": kitImport });
    expect(await app.get(virtual("entry"))).not.toContain(themeImport);
    await app.put("theme.json", spot("#111111"));
    await sawMessage(app, "styles/index.css:1:1: delete this import");
    expect(await app.get(virtual("entry"))).not.toContain(themeImport);
    await app.put("styles/index.css", "h1 { color: blue; }");
    await waitForWatcher(async () =>
      expect(await app.get(virtual("entry"))).toContain(themeImport),
    );
    expect(await restarts(app)).toBe("First\n");
  });

  it("names the broken file in the terminal, and a mistake made again is reported again", async () => {
    const { dir, put } = await fixture(onTestFinished, {
      "theme.json": spot("#111111"),
      "styles/index.css": "h1 { color: green; }",
    });
    const process = cli(dir, ["dev", ".", "--port", "0"]);
    await fetch(await process.url());
    const typo = 'theme.json: no theme is named "spto". Themes: spot, planes, classic.\n';
    await put("theme.json", '{ "extends": "spto" }');
    await waitForWatcher(() => expect(process.output().stderr).toBe(typo));
    expect(process.output().stdout).toContain(
      "theme.json is invalid, still serving the last valid config:",
    );
    // The next mistake is found once the name is right, which is when the first one is over.
    await put("styles/index.css", kitImport);
    await put("theme.json", spot("#111111"));
    await waitForWatcher(() => expect(process.output().stderr).toContain("delete this import"));
    await put("theme.json", '{ "extends": "spto" }');
    await waitForWatcher(() => expect(process.output().stderr.split(typo)).toHaveLength(3));
    await put("styles/index.css", "h1 { color: green; }");
    await put("theme.json", spot("#111111"));
    await waitForWatcher(() =>
      expect(process.output().stdout).toContain("theme.json is valid again, restarting."),
    );
  });
});
