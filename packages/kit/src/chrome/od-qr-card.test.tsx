import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { OdQrCard } from "../index";

it("renders a QR code encoding the supplied URL with its accessible label", () => {
  const url = "https://example.com/talk";
  const view = render(<OdQrCard url={url} label="the talk" sublabel="Read more" />);
  const code = screen.getByRole("img", { name: "QR code to the talk" });
  // The encoded modules are the observable output; the rerender below shows they follow the URL.
  const previous = code.querySelector("path")?.getAttribute("d");
  expect(previous).toMatch(/\S/);
  expect(screen.getByText("Read more")).toBeVisible();
  view.rerender(<OdQrCard url="https://example.com/other" ariaLabel="Other talk" />);
  const other = screen.getByRole("img", { name: "Other talk" });
  const current = other.querySelector("path")?.getAttribute("d");
  expect(current).toMatch(/\S/);
  expect(current).not.toBe(previous);
});
