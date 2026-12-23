import { act, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { expect, it, onTestFinished, vi } from "vitest";
import { install, makeSource } from "../deck.test-support";
import { mountDeck, registerSettleProbe } from "../index";

it.each(["#/1", "#/presenter/1", "#/overview", "#/print"])(
  "settled waits for a lazy slide to render in %s",
  async (hash) => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    window.history.replaceState(null, "", `/${hash}`);
    const source = makeSource();
    const module = Promise.withResolvers<{ default: () => ReactElement }>();
    const root = document.createElement("div");
    document.body.append(root);
    let unmount = () => {};
    act(() => {
      unmount = mountDeck(
        {
          ...source,
          slides: Object.fromEntries(
            source.manifest.slides.map(({ id }) => [
              id,
              id === "slide-1"
                ? () => module.promise
                : async () => ({ default: () => <p>{id}</p> }),
            ]),
          ),
        },
        root,
      );
    });
    onTestFinished(() => {
      act(unmount);
      root.remove();
      window.history.replaceState(null, "", "/");
    });
    const results: string[] = [];
    const wait = window.__deck?.settled().then(() => results.push("settled"));
    await act(async () => vi.advanceTimersByTimeAsync(100));
    expect(results).toEqual([]);
    await act(async () => {
      module.resolve({ default: () => <h1>Lazy slide arrived</h1> });
    });
    await act(async () => vi.advanceTimersByTimeAsync(500));
    await wait;
    expect(screen.getByRole("heading", { name: "Lazy slide arrived" })).toBeVisible();
    expect(results).toEqual(["settled"]);
  },
);

it("settled waits two consecutive quiet frames and unregister removes a busy probe", async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const root = document.createElement("div");
  document.body.append(root);
  let unmount = () => {};
  act(() => {
    unmount = mountDeck(makeSource(), root);
  });
  onTestFinished(() => {
    act(unmount);
    root.remove();
  });
  await act(async () => vi.advanceTimersByTimeAsync(20));
  expect(screen.getByRole("heading", { name: "Title 1" })).toBeVisible();
  let busy = true;
  const remove = registerSettleProbe(() => busy);
  onTestFinished(remove);
  const results: string[] = [];
  const wait = window.__deck?.settled().then(() => results.push("settled"));
  await act(async () => vi.advanceTimersToNextFrame());
  expect(results).toEqual([]);
  busy = false;
  await act(async () => vi.advanceTimersToNextFrame());
  expect(results).toEqual([]);
  busy = true;
  await act(async () => vi.advanceTimersToNextFrame());
  remove();
  await act(async () => vi.advanceTimersToNextFrame());
  expect(results).toEqual([]);
  await act(async () => vi.advanceTimersToNextFrame());
  await wait;
  expect(results).toEqual(["settled"]);
  act(unmount);
  expect(window.__deck).toBeUndefined();
});

it("reports active probes to capture tools until they become idle or unregister", async () => {
  const root = document.createElement("div");
  let unmount = () => {};
  await act(async () => {
    unmount = mountDeck(makeSource(), root);
  });
  onTestFinished(() => act(unmount));
  let pending = true;
  const unregister = registerSettleProbe(function chart() {
    return pending;
  });
  onTestFinished(unregister);
  const anonymous = registerSettleProbe(() => true);
  onTestFinished(anonymous);
  expect(window.__deck?.busy()).toEqual(["chart", "settle probe"]);
  pending = false;
  expect(window.__deck?.busy()).toEqual(["settle probe"]);
  anonymous();
  expect(window.__deck?.busy()).toEqual([]);
});

it("reports a labelled busy probe by its label", async () => {
  const root = document.createElement("div");
  let unmount = () => {};
  await act(async () => {
    unmount = mountDeck(makeSource(), root);
  });
  onTestFinished(() => act(unmount));
  const unregister = registerSettleProbe(() => true, "chart update");
  onTestFinished(unregister);
  expect(window.__deck?.busy()).toEqual(["chart update"]);
});

it("film preload waits for the hidden neighbour of the destination", async () => {
  const source = makeSource();
  const neighbour = Promise.withResolvers<{ default: () => ReactElement }>();
  const root = document.createElement("div");
  let unmount = () => {};
  await act(async () => {
    unmount = mountDeck(
      {
        ...source,
        slides: { ...source.slides, "slide-3": () => neighbour.promise },
      },
      root,
    );
  });
  onTestFinished(() => act(unmount));
  const result: string[] = [];
  const ready = window.__deck?.preload(2).then(() => result.push("ready"));
  await act(async () => {
    await window.__deck?.preload(1);
  });
  expect(result).toEqual([]);
  neighbour.resolve({ default: () => <h1>Third slide</h1> });
  await ready;
  expect(result).toEqual(["ready"]);
});

it("A rejected jump shows the target failure without retrying a transient error", async () => {
  const base = makeSource();
  const failure = Promise.withResolvers<{ default: () => ReactElement }>();
  install(window, "requestIdleCallback", () => 1);
  install(window, "cancelIdleCallback", () => {});
  let first = true;
  const source = {
    ...base,
    slides: {
      ...base.slides,
      "slide-5": async () => {
        if (!first) return { default: () => <p>Retried</p> };
        first = false;
        return failure.promise;
      },
    },
  };
  window.history.replaceState(null, "", "/#/1");
  const root = document.createElement("div");
  document.body.append(root);
  let unmount = () => {};
  onTestFinished(() => {
    act(unmount);
    root.remove();
    window.history.replaceState(null, "", "/");
  });
  await act(async () => {
    unmount = mountDeck(source, root);
  });
  await act(async () => {
    window.location.hash = "#/5";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  expect(screen.getByRole("heading", { name: "Title 1" })).toBeVisible();
  await act(async () => {
    failure.reject(new Error("slide-5 unavailable"));
  });
  expect(await screen.findByText(/Slide slide-5 failed to load/)).toBeVisible();

  for (const no of [1, 4, 5]) {
    await act(async () => {
      window.history.replaceState(null, "", `/#/${no}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    if (no === 4) expect(await screen.findByText("Retried")).not.toBeVisible();
  }
  expect(await screen.findByText("Retried")).toBeVisible();
});
