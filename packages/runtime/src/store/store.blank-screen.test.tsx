import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { deliver, setup, setupWindowSync } from "../deck.test-support";
import { createDeckStore } from "../index";

const blank = () => screen.queryByRole("region", { name: "Blank screen" });

describe("blank screen keys in the play view", () => {
  it.each([
    // jsdom's keyboard has no Period or Comma code; e2e/blank-screen.spec.ts presses those.
    ["b", "black"],
    ["w", "white"],
  ])("%s blanks the screen %s and pressing it again shows the slide", async (key, colour) => {
    const { store } = setup("#/2?clicks=1");
    const user = userEvent.setup();
    await screen.findByRole("heading", { name: "Title 2" });
    await user.keyboard(key);
    expect(blank()).toBeVisible();
    expect(store.getState().screen).toBe(colour);
    await user.keyboard(key);
    expect(blank()).toBeNull();
    expect(store.getState().screen).toBeUndefined();
  });

  it.each(["?embedded#/2", "?decks-bridge#/2"])(
    "b and w do nothing in a deck a host page drives (%s)",
    async (location) => {
      const { store } = setup(location);
      const user = userEvent.setup();
      await screen.findByRole("heading", { name: "Title 2" });
      await user.keyboard("bw");
      expect(store.getState().screen).toBeUndefined();
      expect(blank()).toBeNull();
    },
  );

  it("w while black switches to white, and b while white back to black", async () => {
    const { store } = setup("#/2?clicks=1");
    const user = userEvent.setup();
    await user.keyboard("b");
    await user.keyboard("w");
    expect(store.getState().screen).toBe("white");
    await user.keyboard("b");
    expect(store.getState().screen).toBe("black");
    expect(blank()).toBeVisible();
  });

  it("blanking never writes the screen into the URL, and a reload starts with the slide", async () => {
    const { store, source } = setup("#/2?clicks=1");
    await userEvent.setup().keyboard("b");
    expect(store.getState().screen).toBe("black");
    expect(window.location.hash + window.location.search).toBe("#/2?clicks=1");
    const reloaded = createDeckStore(source.manifest);
    onTestFinished(() => reloaded.destroy());
    expect(reloaded.getState().nav).toEqual({ slide: 2, click: 1 });
    expect(reloaded.getState().screen).toBeUndefined();
  });

  it("setScreen rejects a colour other than black, white or null", () => {
    const { store } = setup("#/2");
    // A plain JavaScript caller (an embed host, a script tag) is not held to the types.
    const setScreen = (screen: unknown) => Reflect.apply(store.setScreen, store, [screen]);
    expect(() => setScreen("red")).toThrow('Unknown screen "red": use "black", "white" or null.');
    expect(store.getState().screen).toBeUndefined();
  });
});

describe("while blank, a step only shows the slide", () => {
  it.each([
    "{ArrowRight}",
    " ",
    "{PageDown}",
    "{ArrowLeft}",
    "{PageUp}",
    "{ArrowDown}",
    "{ArrowUp}",
  ])("%s removes the blank without moving, and the next press moves", async (key) => {
    const { store } = setup("#/2?clicks=1");
    const user = userEvent.setup();
    await user.keyboard("b");
    await user.keyboard(key);
    expect(blank()).toBeNull();
    expect(store.getState().nav).toEqual({ slide: 2, click: 1 });
    expect(window.location.hash).toBe("#/2?clicks=1");
    await user.keyboard(key);
    expect(store.getState().nav).not.toEqual({ slide: 2, click: 1 });
  });
});

describe("while blank, a jump shows the slide and moves", () => {
  it.each([
    ["Home", (user: ReturnType<typeof userEvent.setup>) => user.keyboard("{Home}"), "#/1"],
    ["End", (user: ReturnType<typeof userEvent.setup>) => user.keyboard("{End}"), "#/5"],
  ])("%s", async (_name, press, hash) => {
    const { store } = setup("#/2?clicks=1");
    const user = userEvent.setup();
    await user.keyboard("b");
    await press(user);
    expect(store.getState().screen).toBeUndefined();
    expect(window.location.hash).toBe(hash);
  });

  it("go to a slide, as the go-to dialog and a slide's own link call it", async () => {
    const { store } = setup("#/2?clicks=1");
    const user = userEvent.setup();
    await user.keyboard("b");
    act(() => store.dispatch({ type: "go", slide: 4 }));
    expect(store.getState()).toMatchObject({ nav: { slide: 4, click: 0 }, screen: undefined });
    expect(blank()).toBeNull();
  });

  it("choosing a slide in the overview", async () => {
    const { store } = setup("#/2?clicks=1");
    await userEvent.setup().keyboard("b");
    act(() => store.setView("play", { slide: 3, click: 0 }));
    expect(store.getState()).toMatchObject({ nav: { slide: 3, click: 0 }, screen: undefined });
  });

  it("an edited URL or a back gesture", async () => {
    const { store } = setup("#/2?clicks=1");
    await userEvent.setup().keyboard("b");
    act(() => {
      window.history.replaceState(null, "", "/#/4");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(store.getState()).toMatchObject({ nav: { slide: 4, click: 0 }, screen: undefined });
  });

  it("opening the overview without choosing a slide keeps the screen blank", async () => {
    const { store } = setup("#/2?clicks=1");
    await userEvent.setup().keyboard("b");
    act(() => store.setView("overview"));
    expect(store.getState().screen).toBe("black");
  });
});

describe("the presenter window", () => {
  it.each([
    ["b", "Audience screen is black. Press b to show it."],
    ["w", "Audience screen is white. Press w to show it."],
  ])("%s keeps the slide boxes and shows the banner", async (key, banner) => {
    setup("#/presenter/2?clicks=1");
    await userEvent.setup().keyboard(key);
    expect(screen.getByText(banner)).toBeVisible();
    expect(screen.getByRole("region", { name: "Current slide" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Next" })).toBeVisible();
    expect(blank()).toBeNull();
  });
});

describe("blank screen across windows", () => {
  const nav = { slide: 2, click: 1 };
  function syncedRoom() {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    return setupWindowSync("#/presenter/2?clicks=1");
  }

  it("a remote state with the same position and a new screen applies, and so does clearing it", async () => {
    const { store, peer } = syncedRoom();
    const remote = peer("peer", 0, { nav });
    await deliver();
    remote.publish({ nav, screen: "white" });
    await deliver();
    expect(store.getState().screen).toBe("white");
    expect(screen.getByText(/^Audience screen is white\./)).toBeVisible();
    remote.publish({ nav });
    await deliver();
    expect(store.getState().screen).toBeUndefined();
    expect(screen.queryByText(/^Audience screen is/)).toBeNull();
  });

  it("blanking publishes the screen with the position on the stamped state channel", async () => {
    const { store, received } = syncedRoom();
    await deliver();
    act(() => store.setScreen("white"));
    await deliver();
    const states = received.flatMap((message) => (message.type === "state" ? [message] : []));
    expect(states.map(({ stamp, state }) => ({ seq: stamp.seq, state }))).toEqual([
      { seq: 1, state: { nav, screen: "white" } },
    ]);
  });

  it("a window opened while the room is blank joins blank", async () => {
    const { store, peer } = syncedRoom();
    await deliver();
    act(() => store.setScreen("black"));
    await deliver();
    const newcomer = peer("newcomer", Number.MAX_SAFE_INTEGER, { nav: { slide: 1, click: 0 } });
    await deliver();
    expect(newcomer.applied).toEqual([{ nav, screen: "black" }]);
  });

  it.each(["local first", "remote first"])(
    "both windows toggling before either receives end in the same state (%s)",
    async (order) => {
      const { store, peer } = syncedRoom();
      const remote = peer("peer", 0, { nav });
      await deliver();
      const toggleRemote = () => remote.publish({ nav, screen: "white" });
      const toggleLocal = () => act(() => store.setScreen("black"));
      if (order === "local first") {
        toggleLocal();
        toggleRemote();
      } else {
        toggleRemote();
        toggleLocal();
      }
      await deliver();
      // The peer's session started first, so its stamp wins the tie on sequence.
      expect(store.getState().screen).toBe("white");
      expect(remote.applied).toEqual([]);
    },
  );

  it("a window that restarts mid-change joins the new screen", async () => {
    const { store, peer } = syncedRoom();
    const first = peer("peer", 0, { nav });
    await deliver();
    act(() => store.setScreen("black"));
    first.close();
    const restarted = peer("peer-restarted", Number.MAX_SAFE_INTEGER, { nav });
    await deliver();
    expect(restarted.applied).toEqual([{ nav, screen: "black" }]);
    expect(store.getState().screen).toBe("black");
  });

  it("a third window joining mid-change ends with the same screen as the other two", async () => {
    const { store, peer } = syncedRoom();
    const second = peer("second", 0, { nav });
    await deliver();
    act(() => store.setScreen("black"));
    const third = peer("third", Number.MAX_SAFE_INTEGER, { nav: { slide: 1, click: 0 } });
    await deliver();
    act(() => store.setScreen(null));
    await deliver();
    expect(second.applied.at(-1)).toEqual({ nav });
    expect(third.applied.at(-1)).toEqual({ nav });
    expect(store.getState().screen).toBeUndefined();
  });
});
