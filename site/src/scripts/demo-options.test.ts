import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { wireDemoOptions } from "./demo-options";

/** A choice figure as src/lib/demo-figure.ts renders it, without its stage. */
function figure() {
  document.body.innerHTML = `<figure data-deck-demo="choice">
    <fieldset><legend>transition</legend>
      <label><input type="radio" name="demo-option-1" checked>push</label>
      <label><input type="radio" name="demo-option-1">cube</label>
      <label><input type="radio" name="demo-option-1">iris</label>
    </fieldset>
    <div data-demo-option="push" data-demo-href="/d/guide-demos/#/57" data-selected=""></div>
    <div data-demo-option="cube" data-demo-href="/d/guide-demos/#/75"></div>
    <div data-demo-option="iris" data-demo-href="/d/guide-demos/#/69"></div>
    <figcaption><a href="/d/guide-demos/#/57">open this slide in a new tab</a></figcaption>
  </figure>`;
  return document.querySelector("figure") as HTMLElement;
}
const selected = () =>
  [...document.querySelectorAll("[data-selected]")].map((option) =>
    option.getAttribute("data-demo-option"),
  );
afterEach(() => {
  document.body.innerHTML = "";
});

it("shows the picked option's code and slide link, and reports its position", async () => {
  const picks: number[] = [];
  wireDemoOptions(figure(), (index) => picks.push(index));
  await userEvent.click(screen.getByRole("radio", { name: "iris" }));
  expect(selected()).toEqual(["iris"]);
  expect(screen.getByRole("link")).toHaveAttribute("href", "/d/guide-demos/#/69");
  await userEvent.click(screen.getByRole("radio", { name: "cube" }));
  expect(selected()).toEqual(["cube"]);
  expect(screen.getByRole("link")).toHaveAttribute("href", "/d/guide-demos/#/75");
  expect(picks).toEqual([2, 1]);
});

it("reports the option the browser restored from the last visit, which fires no event", () => {
  const picks: number[] = [];
  const root = figure();
  (screen.getByRole("radio", { name: "cube" }) as HTMLInputElement).checked = true;
  wireDemoOptions(root, (index) => picks.push(index));
  expect(selected()).toEqual(["cube"]);
  expect(picks).toEqual([1]);
});

it("stops following the radios once released", async () => {
  const picks: number[] = [];
  const release = wireDemoOptions(figure(), (index) => picks.push(index));
  await userEvent.click(screen.getByRole("radio", { name: "cube" }));
  release();
  await userEvent.click(screen.getByRole("radio", { name: "iris" }));
  expect(picks).toEqual([1]);
  expect(selected()).toEqual(["cube"]);
});
