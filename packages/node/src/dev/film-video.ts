/** Encodes a filmed step's frames as a video file through the `ffmpeg` on PATH. */

/**
 * Writes `frames` (PNG images of one size, in order) to `out` as an H.264 mp4 at `fps`.
 * `out` appears only when every frame arrived and the encoder succeeded.
 *
 * @throws {DeckError} When ffmpeg is not on PATH or exits with an error.
 */
export async function encodeVideo(
  _frames: AsyncIterable<Buffer>,
  _out: string,
  _fps: number,
): Promise<void> {
  throw new Error("not implemented");
}
