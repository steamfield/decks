import { act, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { mountDocsTools } from "./docs-tools";
import { installIntersectionObserver } from "./site.test-support";

const slot = (name: string, props: object = {}) => {
  document.body.innerHTML = `<div data-docs-tool="${name}" data-props='${JSON.stringify(props)}'><img alt="still"></div>`;
  return document.querySelector("[data-docs-tool]") as HTMLElement;
};
const Greeting = ({ to }: { to: string }) => createElement("p", null, `Hello ${to}`);

let stop = () => {};
afterEach(() => {
  act(() => stop());
  document.body.innerHTML = "";
});

it("puts the tool, with its props, over the still picture once it nears the viewport", async () => {
  const intersect = installIntersectionObserver();
  const element = slot("greeting", { to: "docs" });
  stop = mountDocsTools(document, { greeting: async () => Greeting });
  expect(screen.getByRole("img", { name: "still" })).toBeInTheDocument();
  await act(async () => intersect(element));
  expect(screen.getByText("Hello docs")).toBeInTheDocument();
  expect(screen.queryByRole("img", { name: "still" })).toBeNull();
});

it("keeps the still picture and reports the error when the tool's code does not load", async () => {
  const reported: unknown[] = [];
  vi.spyOn(console, "error").mockImplementation((...args) => reported.push(args.at(-1)));
  const intersect = installIntersectionObserver();
  const element = slot("greeting");
  const failure = new Error("chunk missing");
  stop = mountDocsTools(document, { greeting: () => Promise.reject(failure) });
  await act(async () => intersect(element));
  expect(screen.getByRole("img", { name: "still" })).toBeInTheDocument();
  expect(reported).toEqual([failure]);
  vi.restoreAllMocks();
});

it("does not mount a tool whose code arrives after the page let it go", async () => {
  const intersect = installIntersectionObserver();
  const element = slot("greeting", { to: "docs" });
  let arrive: (tool: typeof Greeting) => void = () => {};
  stop = mountDocsTools(document, {
    greeting: () => new Promise((resolve) => (arrive = resolve)),
  });
  intersect(element);
  stop();
  await act(async () => arrive(Greeting));
  expect(screen.getByRole("img", { name: "still" })).toBeInTheDocument();
});
