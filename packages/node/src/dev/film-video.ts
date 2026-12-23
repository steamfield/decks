/** Streams a filmed step to ffmpeg without exposing an unverified recording. */
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rename, rm } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { DeckError } from "./errors";

function encoder(path: string, fps: number) {
  const child = spawn(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-vcodec",
      "png",
      "-i",
      "pipe:0",
      "-c:v",
      "libx264",
      "-crf",
      "14",
      // Untagged video is guessed as BT.601 or BT.709 by size, which shifts a deck's colours.
      "-vf",
      "pad=ceil(iw/2)*2:ceil(ih/2)*2,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
      "-colorspace",
      "bt709",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "bt709",
      "-movflags",
      "+faststart",
      path,
    ],
    { stdio: ["pipe", "ignore", "pipe"] },
  );
  let stderr = "";
  child.stderr.setEncoding("utf8").on("data", (chunk) => {
    stderr = (stderr + chunk).slice(-4096);
  });
  let failure: Error | undefined;
  child.on("error", (cause) => {
    failure = new DeckError(
      `Cannot start ffmpeg: ${cause.message}. Install ffmpeg on PATH.`,
      undefined,
      undefined,
      { cause },
    );
  });
  const closed = new Promise<Error | undefined>((resolve) => {
    child.once("close", (code, signal) => {
      if (failure) return resolve(failure);
      if (code === 0 && child.stdin.writableFinished) return resolve(undefined);
      const detail =
        stderr
          .trim()
          .split(/[\r\n]/)
          .at(-1) || "input closed early";
      resolve(
        new DeckError(
          `ffmpeg exited (${signal ?? code}) writing ${path}: ${detail}. Check the encoder and output directory.`,
        ),
      );
    });
  });
  return { child, closed };
}

/**
 * Publishes an H.264 mp4 only after both the source and encoder succeed.
 * @throws {DeckError} When ffmpeg cannot start or encode. Frame errors propagate.
 */
export async function encodeVideo(
  frames: AsyncIterable<Buffer>,
  out: string,
  fps: number,
): Promise<void> {
  const temp = `${out}.${randomUUID()}.mp4`;
  const { child, closed } = encoder(temp, fps);
  let sourceError: unknown;
  async function* input() {
    try {
      yield* frames;
    } catch (cause) {
      // An encoder that already exited may also interrupt the frame producer.
      if (child.pid !== undefined && child.exitCode === null && child.signalCode === null)
        sourceError = cause;
      child.kill("SIGKILL");
      throw cause;
    }
  }
  try {
    const [write] = await Promise.allSettled([pipeline(input(), child.stdin), closed]);
    const failure = await closed;
    if (sourceError instanceof Error) {
      if (failure) sourceError.cause = failure;
      throw sourceError;
    }
    if (failure) {
      if (write.status === "rejected" && !failure.cause) failure.cause = write.reason;
      throw failure;
    }
    if (write.status === "rejected") throw write.reason;
    await rename(temp, out);
  } finally {
    await rm(temp, { force: true });
  }
}
