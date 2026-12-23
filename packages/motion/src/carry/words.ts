/** Temporary word boxes for plain headings. React retains ownership of the original text. */
function bounds(text: Text, start: number, length: number) {
  const range = document.createRange();
  range.setStart(text, start);
  range.setEnd(text, start + length);
  return range.getBoundingClientRect();
}

/** Keep a split only when each word still occupies its original line and position. */
export function splitHeading(el: HTMLElement | SVGElement) {
  const text = el.firstChild;
  if (!(el instanceof HTMLElement) || !(text instanceof Text) || text.nextSibling) return;
  const matches = Array.from(text.data.matchAll(/\S+/gu));
  if (matches.length < 2) return;
  const boxes = matches.map((m) => bounds(text, m.index, m[0].length));
  const words = wrapWords(el, text);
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
  words.dispose();
}

/** Watch both a retained text node and a React replacement of the heading's contents. */
export function wrapWords(el: HTMLElement, text: Text) {
  const elements: HTMLElement[] = [];
  const nodes = text.data.split(/(\s+)/u).map((part, index) => {
    if (index % 2 || !part) return part;
    const span = document.createElement("span");
    span.style.display = "inline-block";
    span.textContent = part;
    elements.push(span);
    return span;
  });
  el.replaceChildren(...nodes);
  const observer = new MutationObserver(dispose);
  observer.observe(text, { characterData: true });
  observer.observe(el, { childList: true, characterData: true, subtree: true });
  function dispose() {
    observer.disconnect();
    if (!elements.length) return;
    if (!elements[0]?.parentNode && !el.children.length) text.data = el.textContent;
    if (elements[0]?.parentNode === el || !el.children.length) el.replaceChildren(text);
    elements.length = 0;
  }
  return { elements, dispose };
}
