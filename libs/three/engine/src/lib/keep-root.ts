/**
 * Makes a canvas remember the page it was in. three's controls ask it for
 * that when they let go, to take their key listener off. Angular removes the
 * page before it cleans up, so they used to ask a canvas that was already
 * out: the listener stayed, and kept the whole page in memory at each visit.
 */
export function keepRoot(canvas: HTMLCanvasElement): void {
  const root = canvas.getRootNode();
  canvas.getRootNode = () => root;
}
