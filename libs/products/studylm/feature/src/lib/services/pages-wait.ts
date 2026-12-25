import { type Pause, pauseFor } from './lesson-generator';

/**
 * How long one lesson, deck or quiz waits before it asks for the official
 * pages again. What the AI writes without them is often wrong, and the free
 * model that reads them is seldom busy for long. A bulk run waits by itself
 * (`BUSY_WAITS_MS`).
 */
export const PAGES_WAITS_MS = [30_000, 60_000, 120_000] as const;

/** The official pages couldn't be read, because the AI that opens them is busy. */
export function isPagesBusy(error: unknown): boolean {
  return (error as { pagesBusy?: boolean } | null)?.pagesBusy === true;
}

export interface PagesWait {
  signal?: AbortSignal;
  /** When the pages are tried again; null once they are being tried. */
  waiting(until: number | null): void;
  pause?: Pause;
  now?: () => number;
}

/**
 * Runs `write`, and again after each wait while the pages can't be read.
 * When they stay out of reach the failure goes to the caller, who offers to
 * have it written from memory; that is never done unasked.
 */
export async function whenPagesOpen<T>(
  write: () => Promise<T>,
  {
    signal = new AbortController().signal,
    waiting,
    pause = pauseFor,
    now = Date.now,
  }: PagesWait,
): Promise<T> {
  for (const ms of PAGES_WAITS_MS) {
    try {
      return await write();
    } catch (error) {
      if (signal.aborted || !isPagesBusy(error)) throw error;
    }
    waiting(now() + ms);
    try {
      await pause(ms, signal);
    } finally {
      waiting(null);
    }
  }
  return write();
}
