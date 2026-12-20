import { screen } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";
import { deliver, install, setupWindowSync } from "../deck.test-support";

it("without randomUUID a synced deck uses sixteen random bytes and still renders", async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  install(crypto, "randomUUID", undefined);
  const byteCounts: number[] = [];
  install(crypto, "getRandomValues", (bytes: Uint8Array) => {
    byteCounts.push(bytes.length);
    bytes.set(Array.from({ length: 16 }, (_, index) => index));
    return bytes;
  });
  const { received } = setupWindowSync("#/2");
  await deliver();
  expect(byteCounts).toEqual([16]);
  expect(received).toEqual([{ type: "hello", from: "000102030405060708090a0b0c0d0e0f" }]);
  expect(screen.getByRole("heading", { name: "Title 2" })).toBeVisible();
});
