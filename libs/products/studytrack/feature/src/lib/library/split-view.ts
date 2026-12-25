/** The first Chrome with "Open link in split view" on a link's menu. */
const SPLIT_VIEW = 145;

interface Brands {
  readonly mobile?: boolean;
  readonly brands?: readonly { brand: string; version: string }[];
}

/**
 * Whether the browser can show a link beside the app by itself: Chrome on a
 * computer, in a tab. That is the nearest thing to "in the app" for a site
 * that refuses to be shown there (ADR-0060). An installed app's window has
 * no such menu entry to count on.
 */
export function canSplit(view: Window | null): boolean {
  const agent = (view?.navigator as { userAgentData?: Brands } | undefined)
    ?.userAgentData;
  if (!agent || agent.mobile) return false;
  if (!view?.matchMedia?.('(display-mode: browser)').matches) return false;
  return !!agent.brands?.some(
    (b) => b.brand === 'Google Chrome' && Number(b.version) >= SPLIT_VIEW,
  );
}
