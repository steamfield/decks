import { describe, expect, it, onTestFinished, vi } from "vitest";
import {
  createMemoryHub,
  createSyncSession,
  type DeckSignal,
  type MemoryHub,
  type SyncMessage,
} from "./sync";
import { connect, tab } from "./sync.test-support";

function listener(hub: MemoryHub, id: string) {
  const signals: DeckSignal[] = [];
  const session = createSyncSession({
    id,
    startedAt: 1000,
    transport: connect(hub),
    current: () => ({ nav: { slide: 1, click: 0 } }),
    onRemote: () => {},
    onSignal: (signal) => signals.push(signal),
  });
  onTestFinished(() => session.close());
  return { session, signals };
}

describe("signals between windows", () => {
  it("delivers a signal to every other participant", async () => {
    const hub = createMemoryHub();
    const sender = listener(hub, "a");
    const first = listener(hub, "b");
    const second = listener(hub, "c");
    await vi.runAllTimersAsync();
    sender.session.signal({ kind: "laser", x: 960, y: 540 });
    await vi.runAllTimersAsync();
    expect(first.signals).toEqual([{ kind: "laser", x: 960, y: 540 }]);
    expect(second.signals).toEqual([{ kind: "laser", x: 960, y: 540 }]);
    expect(sender.signals).toEqual([]);
  });

  it("leaves the stamp and the shared state alone", async () => {
    const hub = createMemoryHub();
    const sender = listener(hub, "a");
    const peer = tab(hub, "b", { slide: 4, click: 1 }, 2000);
    await vi.runAllTimersAsync();
    const before = [sender.session.getStamp(), peer.session.getStamp()];
    sender.session.signal({ kind: "video-toggle" });
    await vi.runAllTimersAsync();
    expect([sender.session.getStamp(), peer.session.getStamp()]).toEqual(before);
    expect(peer.received).toEqual([{ nav: { slide: 1, click: 0 } }]);
  });

  it("never replays a signal to a window that joins later", async () => {
    const hub = createMemoryHub();
    const sender = listener(hub, "a");
    sender.session.signal({ kind: "laser", x: 1, y: 2 });
    await vi.runAllTimersAsync();
    const late = listener(hub, "b");
    const seen: SyncMessage[] = [];
    connect(hub).subscribe((message) => seen.push(message));
    await vi.runAllTimersAsync();
    // The late join's answers arrived, so the absence follows a delivery that happened.
    expect(seen.map((message) => message.type)).toContain("state");
    expect(late.signals).toEqual([]);
    expect(seen.filter((message) => message.type === "signal")).toEqual([]);
  });

  it("sends nothing after the session closes", async () => {
    const hub = createMemoryHub();
    const sender = listener(hub, "a");
    const peer = listener(hub, "b");
    await vi.runAllTimersAsync();
    sender.session.close();
    sender.session.signal({ kind: "laser-off" });
    peer.session.signal({ kind: "laser-off" });
    await vi.runAllTimersAsync();
    expect(peer.signals).toEqual([]);
    expect(sender.signals).toEqual([]);
  });
});
