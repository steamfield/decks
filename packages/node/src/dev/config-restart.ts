/**
 * Keeps a dev server on the configuration its deck has on disk: `deck.config.ts`, the theme it names
 * and whether its stylesheet imports the kit's. A change to any of them restarts the server, and a
 * mistake in one is stored while the server goes on with the last configuration that loaded.
 */
import { existsSync, statSync, watch } from "node:fs";
import { join, relative } from "node:path";
import { normalizePath, type PluginOption, type ViteDevServer } from "vite";
import { readSource } from "../mdx/read-source";
import { loadDeck, type ResolvedDeck } from "./config";
import type { errorReporting } from "./error-reporting";
import { DeckError, displayPath } from "./errors";
import { readThemeSetup, STYLES_FILE, THEME_FILE, type ThemeSetup } from "./theme";

type ServerConfig = ViteDevServer["config"];

/** What a running dev server was set up from. A changed `key` needs a restart. */
interface Configuration {
  readonly key: string;
  readonly theme: ThemeSetup;
}

/** What a restart needs from the plugins it restarts. */
interface RestartedPlugins {
  /** The current reporting, which is replaced when Vite supplies its own logger. */
  reporting(): ReturnType<typeof errorReporting>;
  /** Takes over `deck` and returns the plugins a server for it runs. */
  use(deck: ResolvedDeck): PluginOption[];
  /** Shows a stored error in the pages `server` has open. */
  showError(server: ViteDevServer, error: DeckError): void;
}

/** Follows the configuration of `deck` for as long as its dev server runs, restarts included. */
export function createConfigRestart(deck: ResolvedDeck, plugins: RestartedPlugins) {
  const configFile = normalizePath(join(deck.dir, "deck.config.ts"));
  const deckPath = (file: string) => normalizePath(relative(deck.dir, file));
  // Vite replaces a server's config when it restarts, so an error is gone with the config it hit.
  const errors = new WeakMap<ServerConfig, DeckError>();
  let running = deck;
  let configured: Configuration | undefined;
  let restarting = Promise.resolve();
  let closing = false;
  let recheck: (() => void) | undefined;

  const readConfiguration = async (afterChange: boolean): Promise<Configuration> => {
    const source = await readSource(configFile, afterChange);
    const theme = await readThemeSetup(deck.dir, afterChange);
    return { key: JSON.stringify([source, theme.key]), theme };
  };

  /** When each file a load reads was last written. */
  const lastWrites = () =>
    [configFile, join(deck.dir, THEME_FILE), join(deck.dir, STYLES_FILE)]
      .map((file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs)
      .join();

  const followConfiguration = async (server: ViteDevServer) => {
    // Re-read after restart too: a save can arrive while the watcher is closed.
    for (;;) {
      if (closing) return;
      const writes = lastWrites();
      const latest = await readConfiguration(true);
      if (closing) return;
      if (latest.key === configured?.key && !errors.has(server.config)) {
        configured = latest;
        return;
      }
      let loaded: ResolvedDeck;
      try {
        loaded = await loadDeck(deck.dir, deck.name);
      } catch (cause) {
        // The load can catch a save half-written, and that save can leave the same source.
        if (lastWrites() !== writes) continue;
        throw cause;
      }
      // A save between the read and the load would restart twice, once for each source.
      if ((await readConfiguration(true)).key !== latest.key) continue;
      if (closing) return;
      server.config.inlineConfig.plugins = plugins.use(loaded);
      const previousConfig = server.config;
      await server.restart();
      // Vite logs creation failures and resolves restart without replacing the server.
      if (server.config === previousConfig) {
        plugins.use(running);
        return;
      }
      running = loaded;
      configured = latest;
      const repaired = errors.get(previousConfig);
      if (repaired) {
        errors.delete(previousConfig);
        const file = repaired.file ?? configFile;
        plugins.reporting().fixed(file, `${deckPath(file)} is valid again, restarting.`);
      }
    }
  };

  const storeError = (server: ViteDevServer, error: DeckError) => {
    const file = error.file ?? configFile;
    const earlier = errors.get(server.config)?.file;
    // Loading stops at the first error, so the earlier file may be broken still. Forgetting its
    // report lets the same mistake be reported when it is found again.
    if (earlier && earlier !== file) plugins.reporting().forget(earlier);
    errors.set(server.config, error);
    plugins
      .reporting()
      .report(error, `${deckPath(file)} is invalid, still serving the last valid config:`);
    plugins.showError(server, error);
  };

  const check = (server: ViteDevServer) => {
    if (closing || !server.httpServer?.listening) return;
    restarting = restarting
      .then(() => followConfiguration(server))
      .catch((cause: unknown) => {
        if (closing) return;
        if (cause instanceof DeckError) {
          storeError(server, cause);
          return;
        }
        const error = cause instanceof Error ? cause : new Error(String(cause));
        server.config.logger.error(error.stack ?? error.message);
        server.ws.send({
          type: "error",
          err: { message: error.message, stack: error.stack ?? "" },
        });
      });
  };

  return {
    /** Records what the first server is set up from. A restarted one keeps its own record. */
    async begin() {
      configured ??= await readConfiguration(false);
    },

    /** The error that keeps the server with this config on an earlier configuration. */
    errorOf: (config: ServerConfig) => errors.get(config),

    /** While an error is stored, the theme files the server runs with, by their name in the deck. */
    heldThemeFiles: (config: ServerConfig) =>
      errors.has(config) ? configured?.theme.sources : undefined,

    /** Follows changes to the configuration from now on. Call it once `server` is listening. */
    watch(server: ViteDevServer) {
      const { logger } = server.config;
      const report = (cause: unknown) =>
        logger.error(
          `cannot watch ${displayPath(configFile)}: ${cause instanceof Error ? cause.message : String(cause)}`,
        );
      try {
        // Vite's watcher can drop a second save while its change throttle is active.
        const configWatch = watch(deck.dir, { persistent: false }, (_event, name) => {
          if (name !== null && name !== "deck.config.ts" && name !== THEME_FILE) return;
          // An editor that saves by delete and rename reports the delete first.
          if (existsSync(configFile)) check(server);
        });
        configWatch.on("error", report);
        server.httpServer?.once("close", () => configWatch.close());
      } catch (cause) {
        report(cause);
      }
      recheck = () => check(server);
      recheck();
    },

    /**
     * Handles a change to a theme file. True when it may need a restart or clear the stored error,
     * so it is not an ordinary module update.
     */
    async themeFileChanged(config: ServerConfig): Promise<boolean> {
      const theme = await readThemeSetup(deck.dir, true);
      if (errors.has(config) || theme.key !== configured?.theme.key) {
        recheck?.();
        return true;
      }
      configured = { ...configured, theme };
      return false;
    },

    /** Stops following changes, and waits for a restart that has begun. */
    async stop() {
      closing = true;
      await restarting;
    },
  };
}
