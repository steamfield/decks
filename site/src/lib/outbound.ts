const surfaces = [
  "header",
  "hero",
  "footer",
  "docs",
  "blog",
  "product_block",
  "playground",
  "page",
] as const;
type Surface = (typeof surfaces)[number];

export type OutboundProps = {
  destination: "github";
  target_repo: string;
  product: "decks";
  surface: Surface;
  link_kind: "star" | "source";
};

function surfaceOf(anchor: HTMLAnchorElement): Surface {
  const override = anchor.closest("[data-track-surface]")?.getAttribute("data-track-surface");
  const surface = surfaces.find((value) => value === override);
  if (surface) return surface;
  if (anchor.closest("header")) return "header";
  if (anchor.closest("footer")) return "footer";
  const path = anchor.ownerDocument.location?.pathname;
  if (path?.startsWith("/docs")) return "docs";
  if (path?.startsWith("/blog")) return "blog";
  return "page";
}

export function githubIntent(anchor: HTMLAnchorElement): OutboundProps | null {
  let url: URL;
  try {
    url = new URL(anchor.href);
  } catch {
    // An invalid href has no destination to classify.
    return null;
  }
  if (url.host !== "github.com" && url.host !== "www.github.com") return null;

  const [, owner, repo, section, action, next] = url.pathname.split("/");
  if (!owner || !repo) return null;
  const targetRepo = `${owner.toLowerCase()}/${repo.toLowerCase().replace(/\.git$/, "")}`;
  if (targetRepo !== "steamfield/decks") return null;
  if (
    section === "releases" &&
    (action === "download" || (action === "latest" && next === "download"))
  ) {
    return null;
  }

  return {
    destination: "github",
    target_repo: targetRepo,
    product: "decks",
    surface: surfaceOf(anchor),
    link_kind: anchor.closest('[data-part="github-star"]') ? "star" : "source",
  };
}

const watched = new WeakSet<Document>();

export function watchOutboundClicks(doc: Document, send: (props: OutboundProps) => void): void {
  if (watched.has(doc)) return;
  watched.add(doc);

  const onClick = (event: MouseEvent) => {
    if (event.type === "auxclick" && event.button !== 1) return;
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest("a[href]");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    const props = githubIntent(anchor);
    if (props) send(props);
  };
  doc.addEventListener("click", onClick, { capture: true, passive: true });
  doc.addEventListener("auxclick", onClick, { capture: true, passive: true });
}
