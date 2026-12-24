import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import type { Command } from "../../lib/player/protocol";
import { STAGE_TIMEOUT_MS } from "../../lib/stage/controller";
import { ThemeSwitch } from "./ThemeSwitch";

const props = {
  builds: ["planes", "spot"].map((theme) => ({
    theme,
    src: `/d/theme-${theme}/index.html`,
    poster: { base: `/posters/theme-${theme}`, width: 1920, height: 1080 },
  })),
  steps: [
    { slide: 1, beat: 0 },
    { slide: 2, beat: 0 },
    { slide: 2, beat: 1 },
  ],
  slideTitles: ["Support moved", "Three things held it up"],
};

/** happy-dom loads no iframe page, so each deck's window is a stand-in recording commands. */
function decks() {
  return [...document.querySelectorAll("iframe")].map((frame) => {
    const sent: Command[] = [];
    const win = { postMessage: (message: Command) => sent.push(message) };
    Object.defineProperty(frame, "contentWindow", { value: win, configurable: true });
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          data: { type: "decks:ready" },
          origin: window.location.origin,
          source: win as unknown as Window,
        }),
      );
    });
    return { last: () => sent.at(-1) };
  });
}

describe("ThemeSwitch", () => {
  it("shows the slide the reader was on in the theme they pick", async () => {
    const user = userEvent.setup();
    render(<ThemeSwitch {...props} />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(
      screen.getByRole("img", { name: '"Three things held it up" in the planes theme' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "spot" }));
    expect(
      screen.getByRole("img", { name: '"Three things held it up" in the spot theme' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /planes theme/ })).toBeNull();
    expect(screen.getByText("Slide 2 of 2")).toBeInTheDocument();
  });

  it("plays a move in the deck on show and puts the hidden one where it goes", async () => {
    const user = userEvent.setup();
    render(<ThemeSwitch {...props} />);
    const [planes, spot] = decks();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(planes?.last()).toMatchObject({ cmd: "go", slide: 2, beat: 0, direction: "forward" });
    expect(spot?.last()).toMatchObject({ cmd: "show", slide: 2, beat: 0 });
    await user.click(screen.getByRole("radio", { name: "spot" }));
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(planes?.last()).toMatchObject({ cmd: "show", slide: 1, beat: 0 });
    expect(spot?.last()).toMatchObject({ cmd: "go", slide: 1, beat: 0, direction: "backward" });
  });

  it("stops at the deck's first and last steps", async () => {
    const user = userEvent.setup();
    render(<ThemeSwitch {...props} />);
    const next = screen.getByRole("button", { name: "Next" });
    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
    await user.click(next);
    expect(next).toBeEnabled();
    await user.click(next);
    expect(next).toBeDisabled();
  });

  it("offers the deck itself when it does not answer", async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<ThemeSwitch {...props} />);
    await act(() => vi.advanceTimersByTimeAsync(STAGE_TIMEOUT_MS));
    expect(screen.getByRole("alert")).toHaveTextContent("The deck did not load.");
    expect(screen.getByRole("link", { name: "Open it on its own page" })).toHaveAttribute(
      "href",
      "/d/theme-planes/index.html",
    );
  });

  it("server-renders the first theme's cover, with controls that wait for the script", () => {
    const host = document.createElement("div");
    host.innerHTML = renderToString(<ThemeSwitch {...props} />);
    document.body.append(host);
    onTestFinished(() => host.remove());
    expect(host.querySelector("iframe")).toBeNull();
    expect(
      within(host).getByRole("img", { name: '"Support moved" in the planes theme' }),
    ).toBeInTheDocument();
    for (const control of [
      ...within(host).getAllByRole("button"),
      ...within(host).getAllByRole("radio"),
    ])
      expect(control).toBeDisabled();
  });
});
