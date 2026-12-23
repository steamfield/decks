import { once } from "node:events";
import { access, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { PNG } from "pngjs";
import { expect, it, onTestFinished, vi } from "vitest";
import { cli, fixture, skipBrowserTests } from "../../dev/server.test-support";

// One CLI build, two Chromium passes and two stills on a loaded worker.
const timeout = 90_000;

/**
 * A local server that answers its nth request with a reveal of n * 300 ms, so each page that
 * loads the slide gets a longer reveal than the one before: the two film passes disagree.
 */
async function lengtheningReveal() {
  let requests = 0;
  const server = createServer((_, response) => {
    requests++;
    response.writeHead(200, {
      "access-control-allow-origin": "*",
      "content-type": "application/json",
    });
    response.end(String(requests * 300));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  onTestFinished(() => new Promise<void>((done) => server.close(() => done())));
  const address = server.address();
  if (typeof address !== "object" || !address) throw new Error(`No TCP address: ${address}`);
  const { port } = address;
  return fixture(onTestFinished, {
    "slides/01-first.mdx": "---\nclicks: 1\n---\n<Reveal />",
    "styles/index.css":
      ".field { position: absolute; inset: 0; background: black } .ink { position: absolute; inset: 0; background: white }",
    "components/Reveal.tsx": `import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { registerSettleProbe, useSlide } from "@react-decks/runtime";
const length = fetch("http://127.0.0.1:${port}/").then((response) => response.json());
export function Reveal() {
  const { clicks } = useSlide();
  const ink = useRef(null);
  const [duration, setDuration] = useState(0);
  useEffect(() => { length.then(setDuration); }, []);
  useLayoutEffect(() => registerSettleProbe(() => duration === 0), [duration]);
  useLayoutEffect(() => {
    if (clicks && duration) ink.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration, fill: "forwards" });
  }, [clicks, duration]);
  return <div className="field"><div ref={ink} className="ink" style={{ opacity: 0 }} /></div>;
}`,
  });
}

/** The red channel at the centre of a PNG file: 0 over the black field, 255 under the ink. */
async function centre(path: string) {
  const { data, width, height } = PNG.sync.read(await readFile(path));
  return data[(width * Math.floor(height / 2) + Math.floor(width / 2)) * 4];
}

it.skipIf(skipBrowserTests).each(["film.png", "x.mp4"])(
  "writes the settled before and after stills and names both durations when the passes disagree for %s",
  { timeout },
  async (out) => {
    const { dir } = await lengtheningReveal();
    const stem = out.split(".")[0];
    const options = out === "x.mp4" ? ["--video", "--out", out] : [];
    await writeFile(
      join(dir, "ffmpeg"),
      '#!/bin/sh\nfor out do :; done\nexec /bin/cat > "$out"\n',
      { mode: 0o755 },
    );
    vi.stubEnv("PATH", `${dir}:${globalThis.process.env.PATH}`);
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    const process = cli(dir, [
      "film",
      dir,
      "1",
      "1",
      ...options,
      "--width",
      "320",
      "--height",
      "180",
    ]);
    const [code] = await process.exit;
    const before = join(dir, `${stem}-before.png`);
    const after = join(dir, `${stem}-after.png`);
    expect({ code, ...process.output() }).toEqual({
      code: 1,
      stdout: "",
      stderr: `decks film: unverified: slide 1 click 1 motion (passes measured 300 ms and 600 ms); stills written: ${before}, ${after}\nslide 1 click 1 measured 300 ms in the first pass and 600 ms in the second pass.\n`,
    });
    expect([await centre(before), await centre(after)]).toEqual([0, 255]);
    await expect(access(join(dir, out))).rejects.toThrow("ENOENT");
  },
);
