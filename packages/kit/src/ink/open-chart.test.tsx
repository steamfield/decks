/** Chart mounting follows the live change's release signal. */
import { act, screen } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";
import { setup } from "../kit.test-support";
import { slideChartTheme } from "../theme/chart-theme";
import { installTheme, resolveTheme, theme } from "../theme/theme";
import { OpenChart } from "./open-chart";

function Tickets({ styled = false }: { styled?: boolean }) {
  return (
    <OpenChart
      spec={{
        width: 600,
        ...(styled && { theme: slideChartTheme }),
        height: 400,
        mark: "bar",
        data: [{ desk: "North", tickets: 84 }],
        encoding: {
          x: { field: "desk", type: "nominal" },
          y: { field: "tickets", type: "quantitative" },
        },
      }}
    />
  );
}

function live(direction: string) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const html = document.documentElement;
  html.dataset.deckNav = direction;
  html.dataset.deckLive = "";
  html.dataset.deckTransition = "carry";
  onTestFinished(() => {
    vi.unstubAllGlobals();
    delete html.dataset.deckNav;
    delete html.dataset.deckLive;
    delete html.dataset.deckTransition;
  });
  return html;
}

it("mounts the arriving chart when the live change releases entrances", async () => {
  const html = live("forward");
  await setup(Tickets);
  expect(screen.queryByRole("img")).toBeNull();
  await act(async () => {
    delete html.dataset.deckTransition;
  });
  expect(screen.getByRole("img")).toBeInTheDocument();
});

it("shows the chart immediately on Back", async () => {
  live("backward");
  await setup(Tickets);
  expect(screen.getByRole("img")).toBeInTheDocument();
  expect(screen.getByLabelText("North: 84")).toBeInTheDocument();
});

it("prints axis labels in the deck's text colour with the slide theme", async () => {
  installTheme(resolveTheme());
  live("backward");
  await setup(() => <Tickets styled />);
  expect(screen.getByText("North", { selector: "text" })).toHaveStyle({ fill: theme().text.muted });
});
