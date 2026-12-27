import { describe, expect, test } from "vitest";
import { reviewReport } from "./review-report";

const file = "talk/slides/02-reveal.mdx";
const passed = { code: 0, output: "All decks check out.\n" };
const noLayoutFindings = { code: 0, output: "no layout findings in 1 slide\n" };

/** The report for slide 2 of three steps, every click captured, unless a field says otherwise. */
function report(review: Partial<Parameters<typeof reviewReport>[0]>) {
  const { text, isError } = reviewReport({
    slide: 2,
    files: [file],
    steps: 3,
    unverified: [],
    check: passed,
    inspect: noLayoutFindings,
    ...review,
  });
  return { isError, sections: text.split("\n\n") };
}

test("opens with the clean verdict when nothing was found and every step ran", () => {
  expect(report({})).toEqual({
    isError: false,
    sections: [
      "No problems; every click captured and checked.",
      `Slide 2 (${file}).`,
      "Every click was captured.",
      "decks check: nothing on this slide.",
      "Layout at every click: no findings on this slide.",
    ],
  });
});

describe("clicks without an image", () => {
  test("are counted in the verdict but are not an error while another click was captured", () => {
    const unverified = ["click 1: cannot draw click 1"];
    expect(report({ unverified })).toEqual({
      isError: false,
      sections: [
        "0 problems, 1 click unverified.",
        `Slide 2 (${file}).`,
        "Unverified, no image:\nclick 1: cannot draw click 1",
        "decks check: nothing on this slide.",
        "Layout at every click: no findings on this slide.",
      ],
    });
  });

  test("make the review an error when no click was captured", () => {
    const unverified = ["click 0 (arrival): a", "click 1: b", "click 2: c"];
    expect(report({ unverified })).toMatchObject({
      isError: true,
      sections: expect.arrayContaining(["0 problems, 3 clicks unverified."]),
    });
  });
});

describe("layout lines", () => {
  test("list this slide's contrast notes without counting them as problems", () => {
    const note = (slide: number) =>
      `note: slide ${slide} click 1 (02-reveal.mdx): contrast 2.1:1, needs 4.5:1: p "Faint"`;
    const unmeasured = "note: contrast not measured for 3 texts";
    const output = `${note(2)}\n${note(12)}\n${unmeasured}\nno layout findings in 1 slide\n`;
    const { sections } = report({ inspect: { code: 0, output } });
    expect([sections[0], sections[4]]).toEqual([
      "No problems; every click captured and checked.",
      `Layout at every click: no findings on this slide.\n${note(2)}\n${unmeasured}`,
    ]);
  });

  test("keep slide 1's findings and leave out slides 10 and 11", () => {
    const output = [
      'slide 1 click 1 (01-cover.mdx): outside by 30px right: h2 "Passing headline"',
      'slide 10 click 0 (10-end.mdx): outside by 4px left: p "Ten"',
      'slide 11 click 1 (11-more.mdx): clipped by 9px bottom: p "Eleven"',
      "3 findings in 3 slides",
    ].join("\n");
    const { sections } = report({ slide: 1, inspect: { code: 1, output } });
    expect([sections[0], sections.at(-1)]).toEqual([
      "1 problem.",
      'Layout at every click (decks inspect --every-click):\nslide 1 click 1 (01-cover.mdx): outside by 30px right: h2 "Passing headline"',
    ]);
  });

  test("count the findings an `... and N more` line stands for, on this slide only", () => {
    const output = [
      'slide 1 click 2 (01-cover.mdx): outside by 30px right: h2 "A"',
      "... and 3 more on slide 1 click 2",
      'slide 12 click 2 (12-x.mdx): outside by 30px right: h2 "B"',
      "... and 5 more on slide 12 click 2",
      "10 findings in 2 slides",
    ].join("\n");
    const { sections } = report({ slide: 1, inspect: { code: 1, output } });
    expect([sections[0], sections.at(-1)]).toEqual([
      "4 problems.",
      'Layout at every click (decks inspect --every-click):\nslide 1 click 2 (01-cover.mdx): outside by 30px right: h2 "A"\n... and 3 more on slide 1 click 2',
    ]);
  });

  test("are unverified when inspect printed no summary", () => {
    const output = "decks inspect: Cannot capture slide 2 click 1 (02-reveal.mdx): boom\n";
    const { sections } = report({ inspect: { code: 1, output } });
    expect([sections[0], sections.at(-1)]).toEqual([
      "0 problems, layout unverified.",
      "Unverified, layout at every click: decks inspect --every-click did not finish: decks inspect: Cannot capture slide 2 click 1 (02-reveal.mdx): boom",
    ]);
  });
});

describe("check lines", () => {
  test("keep this deck's slide and leave out the same file name in another deck", () => {
    const output = [
      "my-talk: notes: my-talk/slides/02-reveal.mdx has [click] cues for 1 click(s), but the slide has 2",
      `talk: notes: ${file} has [click] cues for 1 click(s), but the slide has 2`,
      "1 error-level prose hit(s); run `decks lint` for all hits.",
      "",
      "my-talk/slides/02-reveal.mdx:3:5  error  not-just-reveal  not just a chart",
    ].join("\n");
    const { sections } = report({ check: { code: 1, output } });
    expect([sections[0], sections[3]]).toEqual([
      "1 problem.",
      `decks check:\ntalk: notes: ${file} has [click] cues for 1 click(s), but the slide has 2`,
    ]);
  });

  test("count a lint hit on the slide at error level and leave out a warning", () => {
    const output = [
      "1 error-level prose hit(s); run `decks lint` for all hits.",
      "",
      `${file}:3:5  error  not-just-reveal  not just a chart`,
      `${file}:7:1  warn  hedge-words  arguably`,
    ].join("\n");
    const { sections } = report({ check: { code: 1, output } });
    expect([sections[0], sections[3]]).toEqual([
      "1 problem.",
      `decks check:\n${file}:3:5  error  not-just-reveal  not just a chart`,
    ]);
  });

  test("list a note on the slide as an unverified click count, not a problem", () => {
    const note = `talk: note: ${file}:9 declares clicks: 2, but its line-trend series is not an array literal, so check cannot count its beats. Check with decks shot at click 2 that its last beat shows.`;
    const { sections } = report({ check: { code: 0, output: `${note}\nAll decks check out.\n` } });
    expect([sections[0], sections[3]]).toEqual([
      "0 problems, click count unverified.",
      `decks check:\n${note}`,
    ]);
  });

  test("match the registry's absolute path in check lines and the folder's in lint lines", () => {
    const absolute = `/Users/ana/Decks/${file}`;
    const output = [
      `talk: math: ${absolute}:4 KaTeX parse error`,
      "1 error-level prose hit(s); run `decks lint` for all hits.",
      "",
      `${file}:3:5  error  not-just-reveal  not just a chart`,
    ].join("\n");
    const { sections } = report({ files: [absolute, file], check: { code: 1, output } });
    expect([sections[0], sections[3]]).toEqual([
      "2 problems.",
      `decks check:\ntalk: math: ${absolute}:4 KaTeX parse error\n${file}:3:5  error  not-just-reveal  not just a chart`,
    ]);
  });

  test("are unverified when check failed without a problem line", () => {
    const output = `decks check: TypeError: cannot read "dir"\n    at readRegistry (registry.ts:70:3)\nThis is a bug in react-decks.\n`;
    const { sections } = report({ check: { code: 1, output } });
    expect([sections[0], sections[3]]).toEqual([
      "0 problems, decks check unverified.",
      `Unverified, decks check did not finish:\n${output.trim()}`,
    ]);
  });

  test("pass for this slide when check failed only on another deck", () => {
    const output = "other: slide name: other/slides/1-intro.mdx (name it NN-words.mdx)\n";
    const { sections } = report({ check: { code: 1, output } });
    expect([sections[0], sections[3]]).toEqual([
      "No problems; every click captured and checked.",
      "decks check: nothing on this slide.",
    ]);
  });
});
