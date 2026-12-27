/**
 * The text review_slide returns: a verdict line, then what could not be captured and the slide's
 * own lines from `decks check` and `decks inspect --every-click`, picked out of their output.
 * Pure, so the filters can be tested on recorded CLI output.
 */

/** A CLI run's exit code and its stdout and stderr together. */
interface CliRun {
  readonly code: number;
  readonly output: string;
}

/** One section of the report, with how many problems it names and whether it ran to the end. */
interface Section {
  readonly text: string;
  readonly problems: number;
  readonly verified: boolean;
  /** Check notes on the slide: a template whose beats check could not count. */
  readonly notes?: number;
}

/** What inspect prints when it finished, findings or not. */
const inspectFinished = /^(?:no layout findings in|\d+ findings? in) /m;

/**
 * The shapes of the problem lines `decks check` prints (see cli/commands/check.ts). A failed
 * check with none of them crashed, so its silence about the slide is not a pass.
 */
const checkProblemShapes = [
  /^[^\s:]+: (?:notes|math|media|clicks|slide name): /,
  /^(?:unregistered|missing|alias collision|no slides): /,
  /^\d+ error-level prose hit/,
  // A deck whose config or slides cannot load: `talk: talk/deck.config.ts: unknown key ...`.
  /^[^\s:]+: \S+\.(?:mdx|ts|tsx|json)(?::\d+)*: /,
];

const checkNote = /^[^\s:]+: note: /;

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/**
 * The slide's lines in the check output. Check prints a path after its prefix
 * (`talk: notes: talk/slides/...`); lint prints it at the start of a hit
 * (`talk/slides/...:3:5  error  id  text`), and only error-level hits count.
 */
function checkSection(files: readonly string[], check: CliRun): Section {
  const lines = check.output.split("\n");
  if (check.code !== 0 && !lines.some((line) => checkProblemShapes.some((s) => s.test(line))))
    return {
      text: `Unverified, decks check did not finish:\n${check.output.trim()}`,
      problems: 0,
      verified: false,
    };
  const paths = files.map(escapeRegExp).join("|");
  const ours = new RegExp(`^(?:${paths}):\\d+:\\d+  error  |: (?:${paths})(?=[:\\s]|$)`);
  const found = lines.filter((line) => ours.test(line));
  if (found.length === 0)
    return { text: "decks check: nothing on this slide.", problems: 0, verified: true };
  return {
    text: `decks check:\n${found.join("\n")}`,
    problems: found.filter((line) => !checkNote.test(line)).length,
    verified: true,
    notes: found.filter((line) => checkNote.test(line)).length,
  };
}

/** The slide's lines in `decks inspect --every-click`'s output; `... and N more` counts N. */
function layoutSection(slide: number, inspect: CliRun): Section {
  if (!inspectFinished.test(inspect.output))
    return {
      text: `Unverified, layout at every click: decks inspect --every-click did not finish: ${inspect.output.trim()}`,
      problems: 0,
      verified: false,
    };
  const finding = new RegExp(`^slide ${slide} click \\d+ \\(`);
  const more = new RegExp(`^\\.{3} and (\\d+) more on slide ${slide} click \\d+$`);
  // Faint text may be deliberate, so inspect prints it as a note and it is not a problem here.
  const note = new RegExp(`^note: (?:slide ${slide} click \\d+ \\(|contrast not measured )`);
  const lines = inspect.output.split("\n");
  const notes = lines.filter((line) => note.test(line)).map((line) => `\n${line}`);
  let problems = 0;
  const found = lines.filter((line) => {
    const omitted = more.exec(line);
    if (omitted) problems += Number(omitted[1]);
    else if (finding.test(line)) problems += 1;
    else return false;
    return true;
  });
  if (found.length === 0)
    return {
      text: `Layout at every click: no findings on this slide.${notes.join("")}`,
      problems,
      verified: true,
    };
  return {
    text: `Layout at every click (decks inspect --every-click):\n${found.join("\n")}${notes.join("")}`,
    problems,
    verified: true,
  };
}

/** `2 problems, 1 click unverified.`, or the one sentence for a clean, complete review. */
function verdict(problems: number, unverifiedClicks: number, check: Section, layout: Section) {
  const unverified = [
    ...(unverifiedClicks > 0 ? [`${plural(unverifiedClicks, "click")} unverified`] : []),
    ...(check.verified ? [] : ["decks check unverified"]),
    // A note means check could not count the slide's beats, so the declared clicks may stop short.
    ...(check.notes ? ["click count unverified"] : []),
    ...(layout.verified ? [] : ["layout unverified"]),
  ];
  if (problems === 0 && unverified.length === 0)
    return "No problems; every click captured and checked.";
  return `${[plural(problems, "problem"), ...unverified].join(", ")}.`;
}

/**
 * The review_slide report. It is an error only when no click could be captured: findings and
 * unverified steps are the review's result, named in its verdict line.
 *
 * @param review.files - The slide's path as `decks check` prints it (the registry's `dir` joined
 * with the file), then as lint prints it (from the decks folder) when that differs.
 * @param review.steps - Arrival and every click: the slide's click count plus one.
 * @param review.unverified - One line per click whose image could not be captured.
 */
export function reviewReport(review: {
  slide: number;
  files: readonly string[];
  steps: number;
  unverified: readonly string[];
  check: CliRun;
  inspect: CliRun;
}): { text: string; isError: boolean } {
  const { slide, files, steps, unverified } = review;
  const check = checkSection(files, review.check);
  const layout = layoutSection(slide, review.inspect);
  const sections = [
    verdict(check.problems + layout.problems, unverified.length, check, layout),
    `Slide ${slide} (${files[0]}).`,
    unverified.length > 0
      ? `Unverified, no image:\n${unverified.join("\n")}`
      : "Every click was captured.",
    check.text,
    layout.text,
  ];
  return { text: sections.join("\n\n"), isError: unverified.length >= steps };
}
