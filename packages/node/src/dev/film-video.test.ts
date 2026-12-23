/** Failure paths use a local executable so hosts need no encoder. */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, it, onTestFinished, vi } from "vitest";
import { encodeVideo } from "./film-video";
import { fixture } from "./server.test-support";

async function output(script?: string) {
  const { dir } = await fixture(onTestFinished);
  vi.stubEnv("PATH", dir);
  onTestFinished(() => {
    vi.unstubAllEnvs();
  });
  if (script)
    await writeFile(join(dir, "ffmpeg"), `#!/bin/sh\nfor out do :; done\n${script}\n`, {
      mode: 0o755,
    });
  const out = join(dir, "old.mp4");
  await writeFile(out, "original");
  const files = await readdir(dir);
  return {
    out,
    async unchanged() {
      expect(await readdir(dir)).toEqual(files);
      expect(await readFile(out, "utf8")).toBe("original");
    },
  };
}

async function* frames() {
  yield Buffer.alloc(1024 * 1024);
}

it("asks for H.264 at the given rate, playable everywhere and with even sides", async () => {
  const { out } = await output('/bin/cat > /dev/null\necho "$@" > "$out"');
  await encodeVideo(frames(), out, 60);
  const args = await readFile(out, "utf8");
  expect(args).toMatch(/-framerate 60 .*-i pipe:0 /);
  expect(args).toContain("-c:v libx264 ");
  expect(args).toContain("pad=ceil(iw/2)*2:ceil(ih/2)*2,");
  expect(args).toContain("format=yuv420p ");
});

it("names the missing encoder and keeps the output", async () => {
  const { out, unchanged } = await output();
  await expect(encodeVideo(frames(), out, 60)).rejects.toThrow("Install ffmpeg on PATH");
  await unchanged();
});

it("reports an early encoder exit with its last diagnostic", async () => {
  const { out, unchanged } = await output(
    'echo partial > "$out"\necho first >&2\necho "bad codec" >&2\nexit 9',
  );
  await expect(encodeVideo(frames(), out, 60)).rejects.toThrow(/ffmpeg exited \(9\).*bad codec/);
  await unchanged();
});

it("keeps the source error and discards partial output after a late failure", async () => {
  const { out, unchanged } = await output('exec /bin/cat > "$out"');
  const error = new Error("page failed");
  async function* broken() {
    yield* frames();
    throw error;
  }
  await expect(encodeVideo(broken(), out, 60)).rejects.toBe(error);
  expect(error.cause).toBeInstanceOf(Error);
  await unchanged();
});
