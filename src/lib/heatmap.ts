/**
 * Picks the most common viewport, by whatever `getCount` counts. On a tie, the first one wins.
 *
 * Both places that choose a heatmap's size use this, so they can't drift apart: the server, when it
 * sizes the page snapshot, and the heatmap screen, when it picks which screen width to open on.
 */
export function pickMostCommonViewport<T extends { width: number }>(
  viewports: Iterable<T>,
  getCount: (viewport: T) => number,
): T | null {
  let best: T | null = null;

  for (const viewport of viewports) {
    if (!best || getCount(viewport) > getCount(best)) {
      best = viewport;
    }
  }

  return best;
}
