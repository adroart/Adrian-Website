/**
 * Given as the `ref` of the thank-you that replaces a form once the studio has the request, so it runs when that
 * message appears and never on a failed send. The form is several screens long on a phone and its button is at the
 * end; without this the page stays down there and the message is out of sight above. It goes straight there, with no
 * long glide, and does not move at all when the whole message is already in view. Focus follows, because the button
 * that held it is gone, so a screen reader reads the message out.
 */
export function arriveAtSent(node: HTMLElement | null): void {
  if (!node) return;
  const { top, bottom } = node.getBoundingClientRect();
  const clear = parseFloat(getComputedStyle(node).scrollMarginTop) || 0;
  if (top < clear || bottom > window.innerHeight) node.scrollIntoView({ block: 'start', behavior: 'instant' });
  node.focus({ preventScroll: true });
}
