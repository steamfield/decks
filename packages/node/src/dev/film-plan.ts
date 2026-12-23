/** Navigation, filenames and sampling for film. */
import { join, resolve } from "node:path";
import { DeckError } from "./errors";
import type { Step } from "./play-step";

/** One step to film and the files it writes. */
export type Job = ReturnType<typeof filmPlan>["jobs"][number];

/** Plan in deck order. Back reverses each key press while keeping its filename.
 * @throws {DeckError} For conflicting options or an unreachable step.
 */
export function filmPlan(
  clicks: number[],
  slide: number | undefined,
  click: number | undefined,
  all: boolean,
  back: boolean,
  video: boolean,
  output?: string,
) {
  if (all && slide !== undefined)
    throw new DeckError(`Cannot combine --all with slide ${slide}. Remove the slide or --all.`);
  if (!all && slide === undefined) throw new DeckError("Pass a slide number or --all.");
  if (slide !== undefined) {
    const max = clicks[slide - 1];
    if (max === undefined)
      throw new DeckError(`Unknown slide ${slide}. Use 1 through ${clicks.length}.`);
    if (click !== undefined && click > max)
      throw new DeckError(`Slide ${slide} has ${max} clicks, got ${click}.`);
  }
  const steps: Step[] = [];
  clicks.forEach((max, i) => {
    if (slide !== undefined && slide !== i + 1) return;
    for (let n = click ?? (i === 0 ? 1 : 0); n <= (click ?? max); n++) {
      if (!i && !n) break;
      const from = n ? { slide: i + 1, click: n - 1 } : { slide: i, click: clicks[i - 1] ?? 0 };
      const to = { slide: i + 1, click: n };
      steps.push(back ? { from: to, to: from } : { from, to });
    }
  });
  if (!steps.length) throw new DeckError("nothing precedes slide 1 click 0; film a later step");
  const batch = all || steps.length > 1;
  const ext = video ? ".mp4" : ".png";
  const out = resolve(output ?? (batch ? "film" : `film${ext}`));
  if (batch && /\.(png|mp4)$/i.test(output ?? ""))
    throw new DeckError(
      `Invalid --out "${output}". ${steps.length} steps need a directory; name a click to film one.`,
    );
  if (!batch && video && !out.endsWith(ext))
    throw new DeckError(`Invalid --out "${output}". Use a .mp4 path with --video.`);
  const jobs = steps.map((step) => {
    const { slide, click } = back ? step.from : step.to;
    const stem = join(out, `${String(slide).padStart(2, "0")}-${click}`);
    return {
      step,
      path: batch ? stem + ext : out,
      settled: batch ? `${stem}-settled.png` : undefined,
    };
  });
  return { out, batch, jobs };
}

/** Candidate times including both endpoints. */
export function frameTimes(span: number, count: number) {
  return Array.from({ length: count }, (_, i) => Math.round((i * span) / (count - 1)));
}

/** More candidates than slots let a short burst occupy several frames. */
export function sampleTimes(span: number, count: number, video: boolean) {
  if (!span) return [0];
  if (!video) return frameTimes(span, Math.min(span + 1, count * 3));
  const times = [];
  for (let tick = 0; Math.round((tick * 1000) / 60) < span; tick++)
    times.push(Math.round((tick * 1000) / 60));
  return [...times, span];
}

/** Pick the closest cumulative pixel distances, reserving one candidate per remaining slot. */
export function sheetIndices(distances: number[], count: number) {
  const last = distances.length - 1;
  const total = distances[last] ?? 0;
  if (last < count || !total) return frameTimes(last, Math.min(last + 1, count));
  const selected = [0];
  let i = 0;
  for (let slot = 1; slot < count - 1; slot++) {
    const target = (total * slot) / (count - 1);
    i++;
    while (
      i < last - (count - 1 - slot) &&
      Math.abs((distances[i + 1] ?? 0) - target) <= Math.abs((distances[i] ?? 0) - target)
    )
      i++;
    selected.push(i);
  }
  return [...selected, last];
}
