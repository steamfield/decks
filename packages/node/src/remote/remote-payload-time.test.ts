import { test } from "vitest";
import { connectRemote, deckConfig, remoteFixture } from "./remote.test-support";

test("the remote payload carries the talk length and each slide's planned time", async () => {
  const remote = await connectRemote(
    await remoteFixture({
      "deck.config.ts": deckConfig("Test deck").replace(
        "export default {",
        "export default { duration: 20,",
      ),
      "slides/01-first.mdx": "---\ntime: 3\n---\n# Opening",
      "slides/02-second.mdx": "# Middle",
    }),
  );
  await remote.at(0, {
    type: "deck",
    deck: {
      title: "Test deck",
      duration: 20,
      slides: [
        { id: "01-first", title: "01-first", clicks: 0, time: 3, notes: [] },
        { id: "02-second", title: "02-second", clicks: 0, notes: [] },
      ],
    },
  });
});
