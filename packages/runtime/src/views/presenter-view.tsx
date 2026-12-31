import { navigate } from "@react-decks/core";
import { type CSSProperties, type ReactElement, useCallback, useEffect, useState } from "react";
import { SlideFrame } from "../canvas/slide-frame";
import { useDeckContext, useDeckSelector } from "../hooks";
import { SlideHost } from "../slides/slide-host";
import type { NoteHtml } from "../source";
import { BlankBanner } from "./blank-screen";
import { LaserPointer } from "./laser-pointer";
import { PresenterClock } from "./presenter-clock";
import { PresenterVideo } from "./presenter-video";
import "./presenter-view.css";

type DeckNotes = Readonly<Record<string, readonly NoteHtml[]>>;

/**
 * How the presenter calls `loadNotes`. The dev server's loader calls `onChange` when the notes it
 * returned are out of date, until `signal` aborts. A deck's own loader can ignore the argument.
 */
type NotesLoader = (watch: { signal: AbortSignal; onChange: () => void }) => Promise<DeckNotes>;

export function PresenterView(): ReactElement {
  const { source } = useDeckContext();
  const nav = useDeckSelector((state) => state.nav);
  const aspect = useDeckSelector((state) => state.audienceAspect);
  const [notes, setNotes] = useState<DeckNotes | Error | null>(null);
  // The current click's notes go to the top of the panel, so the presenter reads down from
  // there without scrolling: earlier clicks scroll away and the next ones stay below.
  const revealNote = useCallback((element: HTMLDivElement | null) => {
    element?.scrollIntoView?.({ block: "start" });
  }, []);
  const meta = source.manifest.slides[nav.slide - 1];
  const next = navigate(nav, { type: "next" }, source.manifest);
  const end = next.slide === nav.slide && next.click === nav.click;
  const ratio = aspect ?? source.manifest.canvas.width / source.manifest.canvas.height;
  // The boxes fit their region in both directions, which needs the ratio in CSS as a number.
  const box: CSSProperties & { "--rd-aspect": number } = {
    aspectRatio: ratio,
    "--rd-aspect": ratio,
  };
  const segments = notes && !(notes instanceof Error) && meta ? (notes[meta.id] ?? []) : [];
  let active = -1;
  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index];
    if (segment && segment.click <= nav.click) active = index;
  }
  const hasNotes = segments.some((segment) => segment.html.trim() !== "");
  useEffect(() => {
    const loader: NotesLoader | undefined = source.loadNotes;
    if (!loader) return;
    let request = new AbortController();
    const load = () => {
      // Whichever load started last wins, however late an earlier one answers.
      request.abort();
      request = new AbortController();
      const { signal } = request;
      loader({ signal, onChange: load }).then(
        (result) => {
          if (!signal.aborted) setNotes(result);
        },
        (cause: unknown) => {
          if (signal.aborted) return;
          const error = new Error(cause instanceof Error ? cause.message : String(cause), {
            cause,
          });
          console.error("Notes failed to load", error);
          setNotes(error);
        },
      );
    };
    load();
    return () => request.abort();
  }, [source]);
  return (
    <div className="rd-presenter-view">
      <section aria-label="Current slide" className="rd-presenter-current">
        <div className="rd-presenter-box" style={box}>
          <SlideFrame main>
            <SlideHost key={nav.slide} no={nav.slide} clicks={nav.click} context="presenter" />
            <LaserPointer />
          </SlideFrame>
          <BlankBanner />
        </div>
      </section>
      <section aria-label="Next" className="rd-presenter-next">
        <div className="rd-presenter-box" style={box}>
          {end ? (
            <p>End of deck</p>
          ) : (
            <SlideFrame>
              <SlideHost key={next.slide} no={next.slide} clicks={next.click} context="preview" />
            </SlideFrame>
          )}
        </div>
      </section>
      <section key={meta?.id} aria-label="Notes" className="rd-presenter-notes">
        {notes instanceof Error ? (
          <p>{`Notes failed to load: ${notes.message}. Reload to retry.`}</p>
        ) : source.loadNotes && notes === null ? null : !hasNotes ? (
          <p>No notes for this slide</p>
        ) : (
          segments.map((segment, index) => (
            <div
              key={segment.click}
              ref={index === active ? revealNote : undefined}
              aria-current={index === active ? "true" : undefined}
              // biome-ignore lint/security/noDangerouslySetInnerHtml: Note HTML is compiled at build time from the deck author's own markdown.
              dangerouslySetInnerHTML={{ __html: segment.html }}
            />
          ))
        )}
      </section>
      <footer role="contentinfo" aria-label="Presentation status" className="rd-presenter-status">
        <span>{`${nav.slide} / ${source.manifest.slides.length}`}</span>
        {meta && meta.clicks > 0 && <span>{`click ${nav.click} of ${meta.clicks}`}</span>}
        <PresenterVideo />
        <PresenterClock />
      </footer>
    </div>
  );
}
