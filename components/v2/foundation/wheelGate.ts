/** How long the wheel must be truly still before a scroll counts as a new gesture. */
export const SETTLE_QUIET_MS = 350;

/**
 * Tells a fresh wheel gesture from the tail of one already running. It reads
 * each event's own timeStamp, the moment the hand moved, and never the time it
 * was handled: drawing a new page can freeze the browser for half a second,
 * and the events queued behind that freeze are handled with a long gap that
 * only looks like a pause (measured 555 ms; Adrian, 19 December 2026: "if I
 * keep on scrolling up it goes out again"). A timer is no better, because it
 * can fire before the queued events are handled. Nothing counts as fresh while
 * a zoom is still flying (`data-zoom` on the root). Call it for every wheel
 * event; it starts counting from the moment it is made.
 */
export function wheelGate(quietMs = SETTLE_QUIET_MS): (e: Event) => boolean {
  let last = performance.now();
  return (e: Event) => {
    const t = e.timeStamp;
    const fresh = t - last > quietMs && !document.documentElement.dataset.zoom;
    last = Math.max(last, t);
    return fresh;
  };
}
