import { isIP } from "node:net";
import { dirname, join } from "node:path";
import mdx from "@mdx-js/rollup";
import {
  type Composition,
  REMOTE_INTENT,
  REMOTE_POSITION,
  type RemoteIntent,
} from "@react-decks/core";
import react from "@vitejs/plugin-react";
import remarkFrontmatter from "remark-frontmatter";
import { mergeConfig, normalizePath, type Plugin, type ViteDevServer } from "vite";
import { codeBlocks } from "../mdx/code-blocks";
import { checkComponents } from "../mdx/component-check";
import { slideRehypePlugins, slideRemarkPlugins } from "../mdx/math";
import { checkMedia } from "../mdx/media-check";
import { mermaidFences } from "../mdx/mermaid-fence";
import { nameParts } from "../mdx/name-parts";
import { removeNotes } from "../mdx/notes";
import { readSource } from "../mdx/read-source";
import { readSlide, scanSlidesWithCounts } from "../mdx/slides";
import type { createRelay } from "../remote/relay";
import { positionMessage } from "../remote/remote-messages";
import { remotePayload } from "../remote/remote-payload";
import type { ResolvedDeck } from "./config";
import { createConfigRestart } from "./config-restart";
import { deckHtml, entryModule, NOTES_CHANGED } from "./entry";
import { errorReporting } from "./error-reporting";
import { compileError, DeckError } from "./errors";
import { layersModule } from "./layers";
import { STYLES_FILE, THEME_FILE, themeModule } from "./theme";
import { manifestModule, notesModule } from "./virtual-modules";

const prefix = "virtual:react-decks/";

/** Longer than the 50 ms in which Vite's file watcher drops a second change to the same file. */
const MISSED_SAVE_MS = 75;

/** Whether a `vite.server.host` value binds the dev server to loopback only. */
const isLoopback = (host: string) =>
  host === "localhost" || host === "::1" || (isIP(host) === 4 && host.startsWith("127."));

export function reactDecks(deck: ResolvedDeck): Plugin[] {
  return createDeckPlugins(deck).plugins;
}

export function createDeckPlugins(
  deck: ResolvedDeck,
  options: { remote?: boolean; relay?: ReturnType<typeof createRelay> } = {},
) {
  let current = deck;
  let closing = false;
  let serving = false;
  let base = "/";
  let reportLogger = deck.config.vite?.customLogger;
  let reporting = errorReporting(reportLogger, deck.dir);
  const failures = new Map<string, DeckError>();
  const scanFailures = new Map<string, DeckError>();
  const compiled = new Set<string>();
  const failedLoads = new Set<string>();
  let scan: ReturnType<typeof scanSlidesWithCounts> | undefined;
  let reloadTimer: ReturnType<typeof setTimeout> | undefined;
  const changedModules = new Set<string>();
  const deckDir = normalizePath(deck.dir);
  const htmlFile = normalizePath(join(deck.dir, "index.html"));
  const configFile = normalizePath(join(deck.dir, "deck.config.ts"));
  const themeFileAt = (path: string) =>
    [THEME_FILE, STYLES_FILE].find((name) => normalizePath(path) === `${deckDir}/${name}`);
  // A read that follows a change event may catch the file mid-write, so it retries an empty read.
  const readChangedSource = async (file: string) => {
    try {
      return await readSource(file, true);
    } catch (cause) {
      if (cause instanceof DeckError) failures.set(file, cause);
      throw cause;
    }
  };
  const saveChecks = new Map<string, ReturnType<typeof setTimeout>>();
  const stopSaveChecks = () => {
    for (const timer of saveChecks.values()) clearTimeout(timer);
    saveChecks.clear();
  };
  // Reads the slide once more after the watcher's quiet window, and reports a save it dropped.
  const checkForMissedSave = (server: ViteDevServer, file: string, seen: string) => {
    if (closing) return;
    clearTimeout(saveChecks.get(file));
    const timer = setTimeout(async () => {
      // A slide deleted in the meantime has its own unlink event.
      const source = await readSource(file).catch((error: unknown) => {
        if (!(error instanceof Error && "code" in error && error.code === "ENOENT"))
          server.config.logger.error(`Cannot recheck ${file}: ${String(error)}`);
        return seen;
      });
      if (saveChecks.get(file) !== timer) return;
      saveChecks.delete(file);
      if (source !== seen) server.watcher.emit("change", file);
    }, MISSED_SAVE_MS);
    saveChecks.set(file, timer);
  };
  let metadata = new Map<string, string>();
  let componentsCode: string | undefined;
  let motionNames: ReadonlyMap<string, string> = new Map();
  let componentNames: ReadonlySet<string> = new Set();
  const totals = new Map<string, number>();
  const compositions = new Map<string, Composition | undefined>();
  const scanDeck = () => {
    if (serving || !scan)
      scan = (async () => {
        try {
          const scanned = await scanSlidesWithCounts(current, totals, compositions);
          await layersModule(deck.dir, deck.config.credit);
          for (const [key] of scanFailures) reporting.fixed(key);
          scanFailures.clear();
          return scanned;
        } catch (cause) {
          if (cause instanceof DeckError) rememberScan(cause);
          throw cause;
        }
      })();
    return scan;
  };
  let payloadRevision = 0;
  const refreshRemote = async (
    server: ViteDevServer,
    scanned?: Awaited<ReturnType<typeof scanDeck>>,
  ) => {
    const relay = options.relay;
    if (!relay) return;
    const revision = ++payloadRevision;
    const deck = current;
    const http = server.httpServer;
    try {
      const payload = await remotePayload(
        deck,
        (scanned ?? (await scanDeck())).slides,
        reporting.report,
      );
      const publish = () => {
        if (!closing && revision === payloadRevision) relay.updateDeck(payload);
      };
      // A later configureServer hook can still reject a replacement deck.
      if (http?.listening) publish();
      else http?.once("listening", publish);
    } catch (cause) {
      if (cause instanceof DeckError) reporting.report(cause);
      else
        server.config.logger.error(
          cause instanceof Error ? (cause.stack ?? cause.message) : String(cause),
        );
    }
  };
  const rememberScan = (error: DeckError) => {
    scanFailures.set(error.file ?? error.message, error);
    if (serving) reporting.report(error);
  };
  const overlay = (error: DeckError) => ({
    message: error.message,
    id: error.file,
    loc: error.loc,
    stack: "",
  });
  const configRestart = createConfigRestart(deck, {
    reporting: () => reporting,
    use(next) {
      current = next;
      plugins[1] = compiler();
      return [plugins, current.config.vite?.plugins ?? []];
    },
    showError(server, error) {
      const graph = server.environments.client?.moduleGraph;
      const manifest = graph?.getModuleById(`\0${prefix}manifest`);
      if (manifest) graph?.invalidateModule(manifest);
      server.ws.send({ type: "error", err: overlay(error) });
    },
  });
  const reload = (server: ViteDevServer, name: string) => {
    if (closing) return;
    changedModules.add(name);
    if (reloadTimer) clearTimeout(reloadTimer);
    // A rename can deliver its add and unlink as separate watcher events.
    reloadTimer = setTimeout(() => {
      if (closing) return;
      const graph = server.environments.client?.moduleGraph;
      changedModules.add("notes");
      for (const name of changedModules) {
        const module = graph?.getModuleById(`\0${prefix}${name}`);
        if (module) graph?.invalidateModule(module);
      }
      if (changedModules.has("manifest")) void refreshRemote(server);
      changedModules.clear();
      server.ws.send({ type: "full-reload" });
    }, 100);
  };
  const plugin: Plugin = {
    name: "react-decks",
    enforce: "pre",
    async config(inline, { command }) {
      serving = command === "serve";
      if (serving && inline.customLogger && inline.customLogger !== reportLogger) {
        reportLogger = inline.customLogger;
        reporting = errorReporting(reportLogger, deck.dir);
      }
      if (serving) await configRestart.begin();
      const host = current.config.vite?.server?.host;
      if (options.remote && (host === true || (typeof host === "string" && !isLoopback(host))))
        reporting.logger.warn(
          `Remote presenter: overriding dev server host "${host}" with loopback.`,
        );
      return mergeConfig(
        mergeConfig(
          { root: deckDir, publicDir: normalizePath(join(deck.dir, "public")) },
          current.config.vite ?? {},
        ),
        {
          ...(inline.base === undefined ? {} : { base: inline.base }),
          customLogger: serving ? reporting.logger : inline.customLogger,
          server: {
            // Caught React errors already have a slide fallback or a compiler diagnostic.
            ...(options.remote ? { host: "127.0.0.1" } : {}),
            forwardConsole: { unhandledErrors: true, logLevels: ["warn"] },
            ...(inline.server?.port === undefined
              ? {}
              : { port: inline.server.port, strictPort: inline.server.strictPort }),
          },
          ...(inline.build === undefined ? {} : { build: inline.build }),
        },
      );
    },
    configResolved(config) {
      base = config.base;
      if (!options.remote) return;
      const { host, hmr, ws, port } = config.server;
      let setting: string | undefined;
      if (host === true || (typeof host === "string" && !isLoopback(host))) setting = "host";
      else if (hmr === false) setting = "hmr";
      else if (ws === false) setting = "ws";
      else if (ws?.server) setting = "ws.server";
      else if (ws?.port && ws.port !== port) setting = "ws.port";
      if (setting)
        throw new DeckError(
          `vite.server.${setting} is incompatible with --remote. Use the dev server's loopback HMR transport.`,
          configFile,
        );
    },
    resolveId(id) {
      if (id.startsWith(prefix) || id.startsWith(`/${prefix}`)) return `\0${id.replace(/^\//, "")}`;
      if (normalizePath(id) === htmlFile) return id;
      // The page still imports a theme file that was deleted while the server holds on to it.
      const held = configRestart.heldThemeFiles(this.environment.getTopLevelConfig());
      if (id.startsWith("/") && held?.has(id.slice(1))) return `${deckDir}${id}`;
    },
    async load(id) {
      if (normalizePath(id) === htmlFile) return deckHtml(current, false);
      // A page opened while the configuration is broken still gets the theme the server runs with.
      const held = configRestart.heldThemeFiles(this.environment.getTopLevelConfig());
      const themeFile = themeFileAt(id);
      if (themeFile) return held?.get(themeFile);
      if (id === `\0${prefix}entry`)
        return entryModule(current, options.remote === true, held?.has(STYLES_FILE));
      if (id === `\0${prefix}theme` && current.theme) return themeModule(current.theme);
      if (id === `\0${prefix}components`) return (await scanDeck()).componentsCode;
      if (id === `\0${prefix}layers`) return layersModule(deck.dir, deck.config.credit);
      if (id !== `\0${prefix}manifest` && id !== `\0${prefix}notes`) return;
      let scanned: Awaited<ReturnType<typeof scanSlidesWithCounts>>;
      try {
        scanned = await scanDeck();
      } catch (cause) {
        if (cause instanceof DeckError) {
          this.error(cause);
        }
        throw cause;
      }
      const failure = failures.values().next().value;
      if (failure) this.error(failure);
      const slides = scanned.slides;
      if (id === `\0${prefix}manifest`) {
        metadata = scanned.metadata;
        componentsCode = scanned.componentsCode;
        motionNames = scanned.motionNames;
        componentNames = scanned.componentNames;
        return manifestModule(current, slides);
      }
      return notesModule(
        () => current,
        slides,
        (cause: unknown) => {
          if (cause instanceof DeckError) {
            if (serving) reporting.report(cause);
            this.error(cause);
          }
          throw cause;
        },
      );
    },
    async configureServer(viteServer) {
      const server = viteServer;
      // A replacement config is not served until its new server is listening.
      const servedDeck = current;
      // Vite replaces the server behind this proxy during restart; errors belong to its config.
      const servedConfig = server.config;
      const relay = options.relay;
      if (relay) {
        const windows = new WeakMap<object, (intent: RemoteIntent) => void>();
        server.ws.on(REMOTE_POSITION, (message: unknown, client) => {
          const parsed = positionMessage.safeParse(message);
          if (!parsed.success) {
            server.config.logger.warn(`Remote presenter: malformed ${REMOTE_POSITION}`);
            return;
          }
          let window = windows.get(client.socket);
          if (!window) {
            const send = (intent: RemoteIntent) => client.send(REMOTE_INTENT, intent);
            windows.set(client.socket, send);
            client.socket.once("close", () => relay.disconnect(send));
            window = send;
          }
          relay.report(window, parsed.data);
        });
      }
      server.ws.on("connection", (_socket, _request) => {
        const configError = configRestart.errorOf(servedConfig);
        if (configError) server.ws.send({ type: "error", err: overlay(configError) });
      });
      const structural = (path: string) => {
        const file = normalizePath(path);
        if (file === `${deckDir}/setup.ts`) reload(server, "entry");
        if (normalizePath(dirname(file)) === `${deckDir}/slides` && file.endsWith(".mdx")) {
          metadata.delete(file.slice(deckDir.length + 1));
          totals.delete(file.slice(deckDir.length + 1));
          compositions.delete(file.slice(deckDir.length + 1));
          failures.delete(file);
          reporting.fixed(file);
          reload(server, "manifest");
        }
        if (normalizePath(dirname(file)) === `${deckDir}/components` && file.endsWith(".tsx")) {
          failures.delete(file);
          reporting.fixed(file);
          reload(server, "components");
          reload(server, "manifest");
        }
        if (file.startsWith(`${deckDir}/layers/`)) reload(server, "layers");
      };
      server.watcher.on("add", structural);
      server.watcher.on("unlink", structural);
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split("?")[0];
        const base = server.config.base;
        if (path !== base && path !== `${base}index.html`) return next();
        try {
          const html = await server.transformIndexHtml(req.url ?? "/", deckHtml(servedDeck, true));
          res.setHeader("Content-Type", "text/html");
          res.end(html);
        } catch (error) {
          next(error);
        }
      });
      try {
        const scanned = await scanDeck();
        metadata = scanned.metadata;
        componentsCode = scanned.componentsCode;
        motionNames = scanned.motionNames;
        componentNames = scanned.componentNames;
        await refreshRemote(server, scanned);
      } catch (cause) {
        if (!(cause instanceof DeckError)) throw cause;
      }
      // A failed startup never closes the HTTP server, so acquire the watch only on listen.
      server.httpServer?.once("listening", () => {
        if (!closing) configRestart.watch(server);
      });
    },
    closeBundle() {
      clearTimeout(reloadTimer);
      stopSaveChecks();
      changedModules.clear();
    },
    async hotUpdate(context) {
      if (this.environment.name !== "client") return;
      const configError = configRestart.errorOf(context.server.config);
      try {
        const file = normalizePath(context.file);
        // Before the stored error, because saving one of these files may be what clears it.
        if (themeFileAt(file)) {
          if (await configRestart.themeFileChanged(context.server.config)) return [];
          if (context.type === "update") return;
          // The entry imports the deck's stylesheet only when there is one.
          reload(context.server, "entry");
          return [];
        }
        if (configError) this.error(configError);
        if (file === `${deckDir}/setup.ts`) {
          reload(context.server, "entry");
          return [];
        }
        const parent = normalizePath(dirname(file));
        if (file.startsWith(`${deckDir}/layers/`) && context.type !== "update") return [];
        if (
          parent === `${deckDir}/components` &&
          file.endsWith(".tsx") &&
          context.type === "update"
        ) {
          const wasScanFailed = scanFailures.size > 0;
          const scanned = await scanDeck();
          const wasFailed = failures.delete(file);
          reporting.fixed(file);
          componentNames = scanned.componentNames;
          motionNames = scanned.motionNames;
          if (
            !wasFailed &&
            !wasScanFailed &&
            scanned.componentsCode === componentsCode &&
            Array.from(scanned.metadata).every(([file, value]) => metadata.get(file) === value)
          )
            return;
          componentsCode = scanned.componentsCode;
          metadata = scanned.metadata;
          // A re-export edit can change how every slide's JSX names resolve.
          reload(context.server, "components");
          reload(context.server, "manifest");
          return [];
        }
        if (
          context.type !== "update" &&
          ((parent === `${deckDir}/slides` && file.endsWith(".mdx")) ||
            (parent === `${deckDir}/components` && file.endsWith(".tsx")))
        )
          return [];
        if (parent !== `${deckDir}/slides` || !file.endsWith(".mdx") || context.type !== "update")
          return;
        const key = file.slice(deckDir.length + 1);
        const source = await readChangedSource(file);
        checkForMissedSave(context.server, file, source);
        const {
          clicks: total,
          composition,
          fingerprint: next,
        } = readSlide(
          source,
          file,
          totals.get(key),
          motionNames,
          slideRemarkPlugins(current.config),
          current.theme && { componentNames, previous: compositions.get(key) },
        );
        const wasFailed = failures.delete(file);
        if (wasFailed) reporting.fixed(file);
        const previous = metadata.get(key);
        metadata.set(key, next);
        totals.set(key, total);
        compositions.set(key, composition);
        const wasScanFailed = scanFailures.size > 0;
        const scanned = wasScanFailed ? await scanDeck() : undefined;
        void refreshRemote(context.server, scanned);
        const graph = this.environment.moduleGraph;
        const notes = graph.getModuleById(`\0${prefix}notes`);
        if (notes) graph.invalidateModule(notes);
        const failedLoad = failedLoads.delete(file);
        if (next === previous && !wasFailed && !failedLoad && !wasScanFailed) {
          this.environment.hot.send({
            type: "custom",
            event: NOTES_CHANGED,
            data: { timestamp: context.timestamp },
          });
          return;
        }
        const manifest = graph.getModuleById(`\0${prefix}manifest`);
        if (manifest) graph.invalidateModule(manifest);
        this.environment.hot.send({ type: "full-reload" });
        return [];
      } catch (cause) {
        if (!(cause instanceof DeckError)) throw cause;
        if (cause !== configError) {
          rememberScan(cause);
          const graph = this.environment.moduleGraph;
          const manifest = graph.getModuleById(`\0${prefix}manifest`);
          if (manifest) graph.invalidateModule(manifest);
        }
        this.error(cause);
      }
    },
  };
  // MDX returns Rollup's Plugin type; Vite 8 uses Rolldown's narrower source-map type.
  const compiler = () => {
    const mdxPlugin = mdx({
      // Slides are `.mdx`. A `.md` file a deck imports (its text with `?raw`, say) is not a
      // slide and must not be compiled into a component.
      mdExtensions: [],
      remarkPlugins: [
        remarkFrontmatter,
        removeNotes,
        ...slideRemarkPlugins(current.config),
        mermaidFences,
        checkMedia(
          current.dir,
          () => motionNames,
          () => base,
        ),
        checkComponents(() => componentNames),
      ],
      rehypePlugins: [
        ...slideRehypePlugins(current.config),
        codeBlocks,
        ...(current.theme ? [nameParts] : []),
      ],
    });
    return {
      ...mdxPlugin,
      async transform(source: string, id: string) {
        try {
          const result = await mdxPlugin.transform(source, id);
          if (result) {
            compiled.add(id);
            reporting.fixed(id);
          }
          return result;
        } catch (cause) {
          if (!compiled.has(id)) failedLoads.add(id);
          const error = compileError(cause, id);
          if (serving) reporting.report(error);
          this.error(error);
        }
      },
      enforce: "pre",
    } as Plugin;
  };
  const plugins: Plugin[] = [plugin, compiler(), ...react({ include: /\.(mdx|jsx|tsx)$/ })];
  return {
    plugins,
    async stop() {
      closing = true;
      await configRestart.stop();
      clearTimeout(reloadTimer);
      stopSaveChecks();
      changedModules.clear();
    },
  };
}
