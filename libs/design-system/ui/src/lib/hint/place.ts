/**
 * Puts a bubble above its anchor, or below when there is no room, and keeps
 * it on the screen. The bubble is in the top layer (`popover`), so nothing
 * clips it, a dialog included.
 */
export function placeBubble(anchor: Element, bubble: HTMLElement): void {
  const doc = anchor.ownerDocument;
  if (!doc.defaultView) return;
  put(anchor, bubble);
  // Its words may be the first in their font, which then loads and changes
  // the bubble's size: placed again once it is there.
  if (doc.fonts?.status === 'loading') {
    const { left, insetBlockStart } = bubble.style;
    void doc.fonts.ready.then(() => {
      // Not if it has closed, or gone to another word since.
      const still =
        bubble.isConnected &&
        bubble.style.left === left &&
        bubble.style.insetBlockStart === insetBlockStart;
      if (still) put(anchor, bubble);
    });
  }
}

function put(anchor: Element, bubble: HTMLElement): void {
  const gap = 8;
  const a = anchor.getBoundingClientRect();
  const b = bubble.getBoundingClientRect();
  const wide = anchor.ownerDocument.documentElement.clientWidth;
  const above = a.top - b.height - gap;
  const top = above >= gap ? above : a.bottom + gap;
  const centred = a.left + a.width / 2 - b.width / 2;
  const left = Math.max(gap, Math.min(centred, wide - b.width - gap));
  bubble.style.insetBlockStart = `${Math.round(top)}px`;
  bubble.style.insetInlineStart = 'auto';
  bubble.style.left = `${Math.round(left)}px`;
}

/** Shown in the top layer where the browser has one. */
export function raise(bubble: HTMLElement): void {
  if (typeof bubble.showPopover === 'function') {
    if (!bubble.matches(':popover-open')) bubble.showPopover();
  }
}
