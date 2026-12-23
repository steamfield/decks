/** Temporary word boxes for plain headings. React retains ownership of the original text. */
function bounds(text: Text, start: number, length: number) {
  const range = document.createRange();
  range.setStart(text, start);
  range.setEnd(text, start + length);
  return range.getBoundingClientRect();
}

function decorated(el: HTMLElement) {
  const style = getComputedStyle(el);
  return (
    style.clipPath !== "none" ||
    style.backgroundImage !== "none" ||
    style.backgroundColor !== "rgba(0, 0, 0, 0)" ||
    style.textDecorationLine !== "none" ||
    [
      style.borderTopWidth,
      style.borderBottomWidth,
      style.borderLeftWidth,
      style.borderRightWidth,
    ].some((width) => parseFloat(width) > 0) ||
    ["::before", "::after"].some((pseudo) => {
      const paint = getComputedStyle(el, pseudo);
      return (
        paint.content !== "none" &&
        paint.display !== "none" &&
        paint.visibility === "visible" &&
        paint.opacity !== "0"
      );
    })
  );
}

/** Keep a split only when each word still occupies its original line and position. */
export function splitHeading(el: HTMLElement | SVGElement) {
  const text = el.firstChild;
  if (!(el instanceof HTMLElement) || !(text instanceof Text) || text.nextSibling) return;
  const matches = Array.from(text.data.matchAll(/\S+/gu));
  if (matches.length < 2 || decorated(el)) return;
  const boxes = matches.map((m) => bounds(text, m.index, m[0].length));
  const words = wrapWords(el, text);
  try {
    const rounding = 1;
    const moved = words.elements.some((span, i) => {
      const node = span.firstChild;
      if (!(node instanceof Text)) return true;
      const box = bounds(node, 0, node.length);
      const before = boxes[i];
      return (
        !before ||
        Math.abs(box.x - before.x) > rounding ||
        Math.abs(box.y - before.y) > rounding ||
        Math.abs(box.width - before.width) > rounding ||
        Math.abs(box.height - before.height) > rounding
      );
    });
    if (!moved) return words;
  } catch (error) {
    words.dispose();
    throw error;
  }
  words.dispose();
}

/** Watch both a retained text node and a React replacement of the heading's contents. */
function wrapWords(el: HTMLElement, text: Text) {
  const elements: HTMLElement[] = [];
  const original = text.data;
  const nodes = original.split(/(\s+)/u).map((part, index) => {
    if (index % 2 || !part) return document.createTextNode(part);
    const span = document.createElement("deck-word");
    span.style.display = "inline-block";
    span.textContent = part;
    elements.push(span);
    return span;
  });
  // React can still insert a sibling before this node while the words are moving.
  text.data = "";
  el.append(...nodes);
  const observer = new MutationObserver(dispose);
  observer.observe(el, { childList: true, characterData: true, subtree: true });
  function dispose(records = observer.takeRecords()) {
    observer.disconnect();
    if (!elements.length) return;
    for (const node of nodes) node.remove();
    if (text.parentNode === el && !records.some((record) => record.target === text))
      text.data = original;
    elements.length = 0;
  }
  return { elements, dispose };
}
