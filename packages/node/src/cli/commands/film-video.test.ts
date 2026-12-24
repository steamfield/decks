/** Verifies the PNG stream at the encoder boundary. */
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PNG } from "pngjs";
import { expect, it, onTestFinished, vi } from "vitest";
import { fixture, skipBrowserTests } from "../../dev/server.test-support";
import { runDecks } from "../cli-run.test-support";

// A loaded worker needs about 11 seconds per CLI build and two Chromium passes.
const timeout = 90_000;
async function run(dir: string, args: string[]) {
  return runDecks(dir, ["film", dir, ...args]);
}

function samples(stream: Buffer) {
  const end = Buffer.from("49454e44ae426082", "hex");
  const reds = [];
  let start = 0;
  while (start < stream.length) {
    const i = stream.indexOf(end, start);
    if (i < 0) throw new Error(`Truncated PNG at ${start}`);
    const { data, width, height } = PNG.sync.read(stream.subarray(start, i + end.length));
    expect([width, height]).toEqual([160, 90]);
    reds.push(data[(45 * width + 80) * 4]);
    start = i + end.length;
  }
  return reds;
}

it.skipIf(skipBrowserTests)(
  "streams every 60 Hz pose in order and holds the end, including a motionless click",
  { timeout },
  async () => {
    const { dir } = await fixture(onTestFinished, {
      "slides/01-first.mdx": "---\nclicks: 2\n---\n<Reveal />",
      "components/Reveal.tsx": `import {useLayoutEffect,useRef} from "react";
import {useSlide} from "@react-decks/runtime";
export function Reveal(){
 const {clicks} = useSlide();
 const ref = useRef(null);
 useLayoutEffect(()=>{if(clicks===1) ref.current.animate([{opacity:0},{opacity:1}],{duration:100,fill:"forwards"})},[clicks]);
 return <div style={{position:"absolute",inset:0,background:"black"}}><div ref={ref} style={{position:"absolute",inset:0,background:"white"}}/></div>;
}`,
    });
    await writeFile(
      join(dir, "ffmpeg"),
      '#!/bin/sh\nfor out do :; done\nexec /bin/cat > "$out"\n',
      { mode: 0o755 },
    );
    vi.stubEnv("PATH", `${dir}:${process.env.PATH}`);
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    const out = join(dir, "film");
    expect(await run(dir, ["1", "--video", "--width", "160", "--height", "90"])).toEqual({
      code: 0,
      stdout: `${out}\n`,
      stderr: "",
    });
    for (const click of ["1", "2"]) {
      const reds = samples(await readFile(join(out, `01-${click}.mp4`)));
      const poses = click === "1" ? [0, 17, 33, 50, 67, 83, 100] : [100];
      expect(reds.map((red) => Math.round((Number(red) * 100) / 255))).toEqual([
        ...poses,
        ...Array(30).fill(100),
      ]);
    }
  },
);
