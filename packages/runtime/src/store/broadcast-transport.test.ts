import type { SyncMessage } from "@react-decks/core";
import { expect, it, onTestFinished } from "vitest";
import { createBroadcastTransport } from "../index";

it("ignores unknown or incomplete broadcast messages before delivering a valid sentinel", async () => {
  const id = crypto.randomUUID();
  const sender = new BroadcastChannel(id);
  const transport = createBroadcastTransport(id);
  onTestFinished(() => {
    sender.close();
    transport.close();
  });
  const received: SyncMessage[] = [];
  const delivered = new Promise<void>((resolve) =>
    transport.subscribe((message) => {
      received.push(message);
      if (message.type === "hello") resolve();
    }),
  );
  for (const value of [
    null,
    {},
    { type: "new-version" },
    { type: "state", from: "old" },
    { type: "state", from: "old", stamp: {}, state: { nav: {} } },
    {
      type: "state",
      from: "old",
      stamp: { seq: 1, started: 1, origin: "old" },
      state: { nav: { slide: 1, click: 0 }, screen: "grey" },
    },
    { type: "signal", from: "old" },
    { type: "signal", from: "old", signal: { kind: "laser", x: "1", y: 2 } },
    { type: "signal", from: "old", signal: { kind: "confetti" } },
  ])
    sender.postMessage(value);
  sender.postMessage({ type: "hello", from: "sentinel" });
  await delivered;
  expect(received).toEqual([{ type: "hello", from: "sentinel" }]);
});

it("delivers every kind of signal another window sends", async () => {
  const id = crypto.randomUUID();
  const sender = new BroadcastChannel(id);
  const transport = createBroadcastTransport(id);
  onTestFinished(() => {
    sender.close();
    transport.close();
  });
  const signals: SyncMessage[] = [
    { type: "signal", from: "a", signal: { kind: "laser", x: 960, y: 540 } },
    { type: "signal", from: "a", signal: { kind: "laser-off" } },
    { type: "signal", from: "a", signal: { kind: "video-toggle" } },
    { type: "signal", from: "a", signal: { kind: "video-query" } },
    {
      type: "signal",
      from: "a",
      signal: { kind: "video-state", slide: 7, playing: true, time: 2, duration: 6, muted: false },
    },
  ];
  const received: SyncMessage[] = [];
  const delivered = new Promise<void>((resolve) =>
    transport.subscribe((message) => {
      received.push(message);
      if (received.length === signals.length) resolve();
    }),
  );
  for (const message of signals) sender.postMessage(message);
  await delivered;
  expect(received).toEqual(signals);
});
