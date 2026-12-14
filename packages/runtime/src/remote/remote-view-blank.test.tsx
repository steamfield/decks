import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, onTestFinished } from "vitest";
import { install, makeSource } from "../deck.test-support";
import { mountDeck } from "../index";
import { recordingLink, remotePage } from "./remote.test-support";

async function mountWindow(url = "/#/2?clicks=1") {
  history.replaceState(null, "", url);
  install(document, "hasFocus", () => true);
  const remote = recordingLink();
  const root = document.createElement("div");
  document.body.append(root);
  let stop: (() => void) | undefined;
  onTestFinished(() => {
    act(() => stop?.());
    root.remove();
    history.replaceState(null, "", "/");
  });
  await act(async () => {
    stop = mountDeck(makeSource(), root, { remote: remote.link });
  });
  return remote;
}

const position = { type: "position", slide: 1, click: 0, elapsed: null } as const;
const shown = { slide: 2, click: 1, view: "play", focused: true } as const;

it("Blank screen sends the black screen intent", async () => {
  const page = remotePage();
  page.present();
  expect(screen.queryByRole("button", { name: "Show slide" })).toBeNull();
  await userEvent.setup().click(screen.getByRole("button", { name: "Blank screen" }));
  expect(page.sent).toEqual([{ type: "screen", screen: "black" }]);
});

it.each(["black", "white"] as const)(
  "while the screen is %s the page says so and Show slide sends the null screen intent",
  async (colour) => {
    const page = remotePage();
    page.present();
    page.deliver({ ...position, screen: colour });
    expect(screen.getByRole("status")).toHaveTextContent(`Screen is ${colour}`);
    expect(screen.queryByRole("button", { name: "Blank screen" })).toBeNull();
    await userEvent.setup().click(screen.getByRole("button", { name: "Show slide" }));
    expect(page.sent).toEqual([{ type: "screen", screen: null }]);
    page.deliver(position);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "Blank screen" })).toBeVisible();
  },
);

it("the blank controls are disabled while the page is disconnected", () => {
  const page = remotePage();
  page.present();
  page.deliver({ ...position, screen: "black" });
  act(() => page.sockets[0]?.close());
  expect(screen.getByRole("button", { name: "Show slide" })).toBeDisabled();
});

it("a window reports its screen, and reports again when only the screen changes", async () => {
  const { reports, emit } = await mountWindow();
  emit({ type: "screen", screen: "white" });
  emit({ type: "screen", screen: "white" });
  emit({ type: "screen", screen: null });
  expect(reports).toEqual([shown, { ...shown, screen: "white" }, shown]);
});

it("a remote Next while blank shows the slide without moving, and the next one moves", async () => {
  const { reports, emit } = await mountWindow();
  emit({ type: "screen", screen: "black" });
  emit({ type: "next" });
  emit({ type: "next" });
  expect(reports).toEqual([shown, { ...shown, screen: "black" }, shown, { ...shown, click: 2 }]);
});
