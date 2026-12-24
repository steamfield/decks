import { readFile, rm } from "node:fs/promises";
import { join, relative } from "node:path";
import { createLogger, type Logger } from "vite";
import { describe, expect, it } from "vitest";
import { manifest, serve, testVite, virtual, waitForWatcher } from "./server.test-support";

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

const serveSpot = (files: Record<string, string> = {}, logger?: Logger) =>
  serve({ "deck.config.ts": config("First"), "theme.json": spot("#111111"), ...files }, logger);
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
      error: "Themes: planes, spot, classic.",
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
    // The first slide a process compiles loads the compiler, which can outlast the wait below.
    expect(await app.get("/slides/01-first.mdx")).not.toContain("Edited meanwhile");
    await app.put("theme.json", '{ "extends": "spto" }');
    await sawMessage(app, "Themes: planes, spot, classic.");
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

  it("names the broken file in the log, and reports a mistake made again", async () => {
    const log: string[] = [];
    const logger = createLogger("silent");
    logger.info = logger.error = (message) => log.push(message);
    const app = await serveSpot({ "styles/index.css": "h1 { color: green; }" }, logger);
    const typo = 'theme.json: no theme is named "spto". Themes: planes, spot, classic.';
    const typoReport = ["theme.json is invalid, still serving the last valid config:", typo];
    const importReport = [
      "styles/index.css is invalid, still serving the last valid config:",
      expect.stringMatching(/^styles\/index\.css:1:1: delete this import/),
    ];
    /** What the log says of the deck's files, by their names in the deck. */
    const reports = () =>
      log
        .map((line) => line.replace(`${relative(process.cwd(), app.dir)}/`, ""))
        .filter((line) => /^(theme\.json|styles\/index\.css)/.test(line));

    await app.put("theme.json", '{ "extends": "spto" }');
    await waitForWatcher(() => expect(reports()).toEqual(typoReport));
    // The next mistake is found once the name is right, which is when the first one is over.
    await app.put("styles/index.css", kitImport);
    await app.put("theme.json", spot("#111111"));
    await waitForWatcher(() => expect(reports()).toEqual([...typoReport, ...importReport]));
    await app.put("theme.json", '{ "extends": "spto" }');
    await waitForWatcher(() =>
      expect(reports()).toEqual([...typoReport, ...importReport, ...typoReport]),
    );
    await app.put("styles/index.css", "h1 { color: green; }");
    await app.put("theme.json", spot("#111111"));
    // One error is stored at a time, so a file whose error gave way to another may still be broken
    // and is never called fixed.
    await waitForWatcher(() =>
      expect(reports()).toEqual([
        ...typoReport,
        ...importReport,
        ...typoReport,
        "theme.json is valid again, restarting.",
      ]),
    );
  });

  it("serves the last valid theme while deck.config.ts and theme.json are both broken", async () => {
    const app = await serveSpot();
    await app.put("deck.config.ts", "export default { title: 42 }");
    await sawMessage(app, "title must be a string");
    await app.put("theme.json", '{ "extends": "spot", ');
    expect(await servedTokens(app)).toContain("#111111");
  });
});

describe("the deck's stylesheet coming and going in dev", { timeout: 60_000 }, () => {
  const styles = { "styles/index.css": "h1 { color: green; }" };
  const create = (app: App) => app.put("styles/index.css", styles["styles/index.css"]);
  const remove = (app: App) => rm(join(app.dir, "styles/index.css"));
  const importsStyles = async (app: App) =>
    (await app.get(virtual("entry"))).includes("/styles/index.css");

  it.each([
    { label: "created", before: {}, change: create, imported: true },
    { label: "deleted", before: styles, change: remove, imported: false },
  ])(
    "reloads the page without a restart when it is $label",
    async ({ before, change, imported }) => {
      const app = await serveSpot(before);
      expect(await importsStyles(app)).toBe(!imported);
      await change(app);
      await waitForWatcher(async () => expect(await importsStyles(app)).toBe(imported));
      await sawMessage(app, '"type":"full-reload"');
      await app.put("deck.config.ts", config("Second"));
      await waitForWatcher(async () => expect(await restarts(app)).toBe("Second\n"));
    },
  );

  it.each([
    { label: "created", before: {}, change: create, imported: false },
    { label: "deleted", before: styles, change: remove, imported: true },
  ])(
    "keeps a page as it was when it is $label while the config is broken",
    async ({ before, change, imported }) => {
      const app = await serveSpot(before);
      await app.put("deck.config.ts", "export default { title: 42 }");
      await sawMessage(app, "title must be a string");
      await change(app);
      expect(await importsStyles(app)).toBe(imported);
      if (imported) expect(await app.get("/styles/index.css")).toContain("green");
    },
  );
});

describe("slides of a themed deck in dev", { timeout: 60_000 }, () => {
  const slide = "slides/01-first.mdx";
  const isReload = (message: string) => message.includes('"type":"full-reload"');
  const firstSlide = async (app: App) => (await manifest(app)).manifest.slides[0];

  /** Saves the slide and waits for its update, then says whether the page was reloaded for it. */
  async function reloadsFor(app: App, source: string) {
    await app.checkpoint();
    const start = app.messages.length;
    await app.put(slide, source);
    await waitForWatcher(() =>
      expect(
        app.messages
          .slice(start)
          .some((message) => isReload(message) || message.includes(`"/${slide}"`)),
      ).toBe(true),
    );
    await app.checkpoint();
    return app.messages.slice(start).some(isReload);
  }

  it("updates in place on the first edit of a classified slide's text", async () => {
    const app = await serveSpot();
    expect(await firstSlide(app)).toMatchObject({ composition: "statement" });
    await app.get(`/${slide}`);
    expect(await reloadsFor(app, "# Edited")).toBe(false);
    expect(await app.get(`/${slide}`)).toContain("Edited");
  });

  it("keeps a slide's kind while its MDX does not parse, and updates in place when it does", async () => {
    const app = await serveSpot();
    expect(await firstSlide(app)).toMatchObject({ composition: "statement" });
    await app.get(`/${slide}`);
    expect(await reloadsFor(app, "# Broken\n\n<Step at={1}>")).toBe(false);
    expect((await fetch(new URL(`/${slide}`, app.url))).status).toBe(500);
    expect(await reloadsFor(app, "# Repaired")).toBe(false);
    expect(await app.get(`/${slide}`)).toContain("Repaired");
  });

  it("gives a page opened on a slide that does not parse its last kind", async () => {
    const app = await serveSpot();
    expect(await firstSlide(app)).toMatchObject({ composition: "statement" });
    await app.get(`/${slide}`);
    // New frontmatter makes the server read the deck again while the body is still broken.
    expect(await reloadsFor(app, "---\ntitle: Editing\n---\n<Step at={1}>")).toBe(true);
    expect(await firstSlide(app)).toMatchObject({ title: "Editing", composition: "statement" });
  });
});
