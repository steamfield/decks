/// <reference types="vite/client" />

import { clicksForSlide } from "@react-decks/core";
import {
  lazy,
  type ReactElement,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { ErrorBoundary } from "react-error-boundary";
import { type RenderContext, SlideContext, useDeckContext, useDeckSelector } from "../hooks";
import { registerSettleProbe } from "../settle/settle";
import { failedImports } from "../transitions/failed-imports";
import { DeckCredit } from "./deck-credit";
import { ThemeShapes, useThemeFacts } from "./theme-facts";
import "./layers.css";

export function SlideHost({
  no,
  context,
  clicks,
}: {
  no: number;
  context: RenderContext;
  clicks?: number;
}): ReactElement {
  const { source, modules } = useDeckContext();
  const [componentStack, setComponentStack] = useState<string | null | undefined>();
  const leaving = useDeckSelector((state) =>
    context === "slide" && state.leaving?.slide === no ? state.leaving : undefined,
  );
  const renderedClick = useDeckSelector(
    (state) => clicks ?? leaving?.click ?? clicksForSlide(no, state.nav, source.manifest),
  );
  const meta = source.manifest.slides[no - 1];
  const active = useDeckSelector((state) => context === "slide" && state.nav.slide === no);
  const value = useMemo(() => {
    if (!meta) throw new Error(`Unknown slide ${no}`);
    return { meta, context, clicks };
  }, [meta, context, clicks, no]);
  const theme = useThemeFacts(value.meta, renderedClick);
  const hidden = context === "slide" && !active && !leaving;
  const module = modules.get(value.meta.id);
  const layers = source.frontmatter[value.meta.id]?.layers;
  const Above = layers !== false && layers !== "below" ? source.layers?.above : undefined;
  const Below = layers !== false && layers !== "above" ? source.layers?.below : undefined;
  const Credit = source.layers?.credit ?? DeckCredit;
  if (!module) throw new Error(`Missing slide module for ${value.meta.id}`);
  const { Loader, startedPending, loadState } = useMemo(() => {
    const loaded = module.resolved?.default;
    const loadState = { failed: false };
    return {
      Loader: loaded
        ? undefined
        : lazy(() => {
            const failure = failedImports.get(module);
            failedImports.delete(module);
            return (failure ?? module.load())
              .then(() => ({ default: Loaded }))
              .catch((cause: unknown) => {
                loadState.failed = true;
                throw cause;
              });
          }),
      startedPending: loaded === undefined,
      loadState,
    };
  }, [module]);
  // The credit arrives with the slide, so a slide still loading stays empty.
  const content = (
    <>
      {Loader && !module.resolved && <Loader />}
      <SlideContent no={no} />
      <ThemeShapes root={theme.root} click={renderedClick} shown={!hidden} />
      {Credit && (
        <div data-deck-layer="credit">
          <Credit />
        </div>
      )}
    </>
  );
  return (
    <div
      data-deck-slide={no}
      data-deck-click={renderedClick}
      data-deck-context={context}
      data-deck-active={active ? "" : undefined}
      data-deck-credit={Credit ? "" : undefined}
      {...theme.attributes}
      hidden={hidden}
      inert={!!leaving}
    >
      <SlideContext value={value}>
        <ErrorBoundary
          // A failed import that has since loaded retries; a slide that throws reports once.
          resetKeys={[
            module,
            loadState.failed && module.resolved !== undefined,
            Loader,
            renderedClick,
          ]}
          onReset={() => setComponentStack(undefined)}
          onError={(error, info) => {
            // A neighbouring slide can fail while the browser is capturing the active one.
            console.error(
              `Slide ${no} (${value.meta.file}) failed to render: ${error instanceof Error ? error.message : String(error)}`,
            );
            setComponentStack(info.componentStack);
          }}
          fallbackRender={({ error }) => (
            <>
              <ReloadFailedSlide />
              <p>
                {module.resolved || !loadState.failed
                  ? `Slide ${value.meta.id} (${value.meta.file}) failed to render: ${error instanceof Error ? error.message : String(error)}`
                  : `Slide ${value.meta.id} failed to load. See the terminal or the error overlay.`}
              </p>
              {import.meta.env.DEV && componentStack && <pre>{componentStack}</pre>}
            </>
          )}
        >
          {Below && (
            <div data-deck-layer="below">
              <Below />
            </div>
          )}
          {startedPending ? <Suspense fallback={<LoadingSlide />}>{content}</Suspense> : content}
          {Above && (
            <div
              data-deck-layer="above"
              style={active ? { viewTransitionName: "deck-layer-above" } : undefined}
            >
              <Above />
            </div>
          )}
        </ErrorBoundary>
      </SlideContext>
    </div>
  );
}

// Suspense can retry after a held move commits. Only the loader changes identity,
// so the mounted slide keeps its state and refs across navigation.
function Loaded() {
  return null;
}

function SlideContent({ no }: { no: number }) {
  const { source, modules } = useDeckContext();
  const meta = source.manifest.slides[no - 1];
  const Slide = meta && modules.get(meta.id)?.resolved?.default;
  return Slide ? <Slide components={source.components} /> : null;
}

function LoadingSlide() {
  useLayoutEffect(() => registerSettleProbe(() => true, "slide load"), []);
  return null;
}

function ReloadFailedSlide() {
  useEffect(() => {
    // A failed lazy import or an unmounted render subtree cannot reliably refresh itself.
    const reload = () => window.location.reload();
    import.meta.hot?.on("vite:afterUpdate", reload);
    return () => import.meta.hot?.off("vite:afterUpdate", reload);
  }, []);
  return null;
}
