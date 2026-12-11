// @vitest-environment happy-dom
import { getByText } from "@testing-library/dom";
import { expect, it, onTestFinished } from "vitest";
import { type OutboundProps, watchOutboundClicks } from "./outbound";

const repo = "https://github.com/steamfield/decks";
const deckSource = {
  destination: "github",
  target_repo: "steamfield/decks",
  product: "decks",
  link_kind: "source",
};

function setup(markup: string) {
  const doc = document.implementation.createHTMLDocument();
  const sent: OutboundProps[] = [];
  watchOutboundClicks(doc, (props) => sent.push(props));
  doc.body.innerHTML = markup;
  return { doc, sent, target: getByText(doc.body, "Decks on GitHub") };
}

function activate(target: Element, type = "click", button = 0) {
  const event = new MouseEvent(type, { button, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

it("tracks a header star link even if the target stops bubbling", () => {
  const { sent, target } = setup(
    `<header><a href="${repo}" data-part="github-star"><span>Decks on GitHub</span></a></header>`,
  );
  target.addEventListener("click", (event) => event.stopPropagation());

  activate(target);

  expect(sent).toEqual([{ ...deckSource, surface: "header", link_kind: "star" }]);
});

it("reports the bare repo for a footer releases link", () => {
  const { sent, target } = setup(
    '<footer><a href="https://www.github.com/Steamfield/Decks.GIT/releases?source=footer#latest"><span>Decks on GitHub</span></a></footer>',
  );

  activate(target);

  expect(sent).toEqual([{ ...deckSource, surface: "footer" }]);
});

it("uses the nearest valid surface marker ahead of the header", () => {
  const { sent, target } = setup(
    `<header data-track-surface="header"><section data-track-surface="hero"><a href="${repo}"><span>Decks on GitHub</span></a></section></header>`,
  );

  activate(target);

  expect(sent).toEqual([{ ...deckSource, surface: "hero" }]);
});

it.each([
  ["/docs/getting-started/", "docs"],
  ["/blog/launch/", "blog"],
  ["/other/", "page"],
])("uses the %s path when the nearest surface marker is invalid", (path, surface) => {
  const previous = window.location.href;
  onTestFinished(() => window.history.replaceState(null, "", previous));
  window.history.replaceState(null, "", path);
  const { sent, target } = setup(
    `<main data-track-surface="hero"><a href="${repo}/releases/tag/v1" data-track-surface="unknown"><span>Decks on GitHub</span></a></main>`,
  );

  activate(target);

  expect(sent).toEqual([{ ...deckSource, surface }]);
});

it("tracks a middle click and ignores a right click", () => {
  const { sent, target } = setup(
    `<a href="${repo}" data-track-surface="page"><span>Decks on GitHub</span></a>`,
  );

  activate(target, "auxclick", 2);
  activate(target, "auxclick", 1);

  expect(sent).toEqual([{ ...deckSource, surface: "page" }]);
});

it.each([
  ["a repo outside the allowlist", "https://github.com/someone/another-repo"],
  ["a GitHub profile", "https://github.com/someone"],
  ["a non-GitHub URL", "https://github.com.example.test/steamfield/decks"],
  ["a versioned release asset", `${repo}/releases/download/v1/decks.tgz`],
  ["a latest release asset", `${repo}/releases/latest/download/decks.tgz`],
  ["an unparsable href", "https://["],
])("ignores %s", (_label, href) => {
  const { sent, target } = setup(`<a href="${href}"><span>Decks on GitHub</span></a>`);

  activate(target);

  expect(sent).toEqual([]);
});

it("tracks each click once after registering twice", () => {
  const { doc, sent, target } = setup(
    `<a href="${repo}" data-track-surface="page"><span>Decks on GitHub</span></a>`,
  );
  watchOutboundClicks(doc, (props) => sent.push(props));

  activate(target);
  activate(target);

  const expected = { ...deckSource, surface: "page" };
  expect(sent).toEqual([expected, expected]);
});

it("tracks a link click without canceling its default action", () => {
  const { sent, target } = setup(
    `<a href="${repo}" data-track-surface="page"><span>Decks on GitHub</span></a>`,
  );

  const event = activate(target);

  expect(event.defaultPrevented).toBe(false);
  expect(sent).toEqual([{ ...deckSource, surface: "page" }]);
});
