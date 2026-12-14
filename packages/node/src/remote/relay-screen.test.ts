import type { RemoteIntent, RemoteServerMessage } from "@react-decks/core";
import { expect, onTestFinished, test, vi } from "vitest";
import { waitForWatcher } from "../dev/server.test-support";
import { createRelay } from "./relay";
import {
  connectRemote,
  connectWindow,
  firstDeck,
  play,
  remoteFixture,
} from "./remote.test-support";

function setup() {
  const relay = createRelay(firstDeck);
  const messages: RemoteServerMessage[] = [];
  const send = (message: RemoteServerMessage) => messages.push(message);
  relay.connect(send);
  const intents: RemoteIntent[] = [];
  const window = (intent: RemoteIntent) => intents.push(intent);
  return { relay, messages, send, intents, window };
}
const initial = { type: "position", slide: 1, click: 0, elapsed: null } as const;

test("a window's blank report reaches the remote, and a remote's screen intent reaches the window", async () => {
  const app = await remoteFixture();
  const window = await connectWindow(app.devUrl);
  await window.report({ ...play, screen: "white" });
  const remote = await connectRemote(app);
  await remote.at(1, { ...initial, screen: "white" });
  remote.send({ type: "screen", screen: null });
  await waitForWatcher(() => expect(window.intents).toEqual([{ type: "screen", screen: null }]));
  expect(remote.messages).toEqual([
    { type: "deck", deck: firstDeck },
    { ...initial, screen: "white" },
  ]);
});

test("pushes the position again when only the screen changes, and drops screen once it shows", () => {
  const { relay, messages, window } = setup();
  relay.report(window, play);
  relay.report(window, { ...play, screen: "black" });
  relay.report(window, { ...play, screen: "black", focused: false });
  relay.report(window, { ...play, screen: "white" });
  relay.report(window, play);
  expect(messages.slice(2)).toEqual([
    initial,
    { ...initial, screen: "black" },
    { ...initial, screen: "white" },
    initial,
  ]);
});

test("blanking the screen does not start the talk timer, and moving while blank keeps screen", () => {
  vi.useFakeTimers({ toFake: ["Date", "performance"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const { relay, messages, window } = setup();
  relay.report(window, play);
  relay.report(window, { ...play, screen: "black" });
  vi.advanceTimersByTime(1000);
  relay.report(window, { ...play, click: 1, screen: "black" });
  vi.advanceTimersByTime(500);
  relay.report(window, { ...play, click: 2, screen: "black" });
  expect(messages.slice(2)).toEqual([
    initial,
    { ...initial, screen: "black" },
    { ...initial, click: 1, elapsed: 0, screen: "black" },
    { ...initial, click: 2, elapsed: 500, screen: "black" },
  ]);
});

test("a remote that connects while the room is blank receives the screen with the position", () => {
  const { relay, window } = setup();
  relay.report(window, { ...play, screen: "black" });
  const late: RemoteServerMessage[] = [];
  relay.connect((message) => late.push(message));
  expect(late).toEqual([
    { type: "deck", deck: firstDeck },
    { ...initial, screen: "black" },
  ]);
});

test("forwards a screen intent to the targeted window only", () => {
  const { relay, window, intents, send } = setup();
  const presenter: RemoteIntent[] = [];
  relay.report(window, play);
  relay.report((intent) => presenter.push(intent), { ...play, view: "presenter" });
  relay.receive(send, { type: "screen", screen: "black" });
  expect([intents, presenter]).toEqual([[{ type: "screen", screen: "black" }], []]);
});
