import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

/**
 * "Show me the fix" (ADR-0047). A page lists what is wrong; a tap on one
 * takes the person to the very field, opens whatever folds it away, focuses
 * it, makes it glow and says next to it what to add.
 *
 * Places are dot paths, like the page's data: `texts.heroTitle.ar`,
 * `faq.2.q`, `openDay.to`. A field says which place it holds with
 * `[ahFixAt]`. For a problem, the field nearest its place wins: the same
 * place; else the deepest field the place is inside (`faq.2` for
 * `faq.2.q.ar`); else the first field inside it (`openDay` finds
 * `openDay.day`).
 *
 * Folded things open themselves: the field sends `ah-reveal` (it bubbles),
 * which `ah-fold-section`, `ah-accordion-item` and any container of an app
 * may answer; a `<details>` around it is opened here. What is not in the
 * page yet (another tab, another step) is the page's to show: its resolver
 * runs first.
 */

/** The event a field sends up before it is shown: "open, I'm in here". */
export const AH_REVEAL = 'ah-reveal';

export interface AhRevealDetail {
  /** The problem's place, as the list gave it. */
  readonly path: string;
}

/** One thing to fix, as a page lists it. */
export interface AhFixItem {
  /** Where it is in the page's data: `openDay.to`. */
  readonly path: string;
  /** Where it is, said for a person: "Open day · Times". */
  readonly where: string;
  /** What to do there: "The end must come after the start." */
  readonly what: string;
}

/**
 * The page's part to show first for a place (a tab, a step, a dialog).
 * It may answer with the place to look for, if the field's differs.
 */
export type AhFixResolver = (path: string) => string | void;

/** The registered place that best holds `path`, or null. */
export function bestFixPath(
  path: string,
  registered: readonly string[],
): string | null {
  let inside: string | null = null;
  let under: string | null = null;
  for (const r of registered) {
    if (r === path) return r;
    if (path.startsWith(`${r}.`)) {
      if (inside === null || r.length > inside.length) inside = r;
    } else if (under === null && r.startsWith(`${path}.`)) {
      under = r;
    }
  }
  return inside ?? under;
}

const CONTROLS =
  'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])';
const FOCUSABLE = `${CONTROLS}, button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])`;

/** The control to put the cursor in: what is wrong first, then any. */
function controlIn(el: HTMLElement): HTMLElement | null {
  if (el.matches(FOCUSABLE)) return el;
  const shown = (list: NodeListOf<HTMLElement>) =>
    [...list].find((c) => !c.closest('[hidden]')) ?? null;
  return (
    shown(el.querySelectorAll<HTMLElement>('[aria-invalid="true"]')) ??
    shown(el.querySelectorAll<HTMLElement>(CONTROLS)) ??
    shown(el.querySelectorAll<HTMLElement>(FOCUSABLE))
  );
}

/** The field shown now, and what it needs. */
export interface AhFixShown {
  readonly path: string;
  readonly message: string;
}

/**
 * The page's fixes: provide it on the page (`providers: [FixLocator]`),
 * tag its fields with `[ahFixAt]`, list the problems with `ah-fix-list`.
 */
@Injectable()
export class FixLocator {
  private readonly doc = inject(DOCUMENT);
  private readonly targets = new Map<string, Set<HTMLElement>>();
  private resolver: AhFixResolver | null = null;
  private readonly shownNow = signal<AhFixShown | null>(null);
  private readonly saidNow = signal('');

  /** The field that glows, and what it needs; null when none does. */
  readonly shown = this.shownNow.asReadonly();
  /** Said to screen readers when a field is shown. */
  readonly said = this.saidNow.asReadonly();

  /** A field holds this place; the returned function forgets it. */
  register(path: string, el: HTMLElement): () => void {
    let set = this.targets.get(path);
    if (!set) this.targets.set(path, (set = new Set()));
    set.add(el);
    return () => {
      set.delete(el);
      if (!set.size && this.targets.get(path) === set) {
        this.targets.delete(path);
      }
    };
  }

  /** What to show before looking for a field: a tab, a step. */
  setResolver(resolver: AhFixResolver | null): void {
    this.resolver = resolver;
  }

  /**
   * Takes the person to the field of `path`: shows its part, opens what
   * folds it, scrolls to it, focuses it and makes it glow with `message`.
   * False when no field holds that place.
   */
  async go(path: string, message = ''): Promise<boolean> {
    const lookFor = this.resolver?.(path) || path;
    const found = await this.waitFor(lookFor);
    if (!found) return false;
    const [key, el] = found;

    el.dispatchEvent(
      new CustomEvent<AhRevealDetail>(AH_REVEAL, {
        bubbles: true,
        detail: { path },
      }),
    );
    for (
      let d = el.closest('details');
      d;
      d = d.parentElement?.closest('details') ?? null
    ) {
      d.open = true;
    }
    // Folds open, and hidden boxes appear, at the next renders.
    await this.frame();
    await this.frame();

    const reduce =
      this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')
        .matches ?? false;
    el.scrollIntoView?.({
      block: 'center',
      behavior: reduce ? 'auto' : 'smooth',
    });
    controlIn(el)?.focus({ preventScroll: true });
    this.shownNow.set({ path: key, message });
    // Said again even when it is the same words, for the second tap.
    this.saidNow.set('');
    await this.frame();
    this.saidNow.set(message);
    return true;
  }

  /** The glow goes: the person is fixing it (or another was shown). */
  clear(path?: string): void {
    const now = this.shownNow();
    if (now && (path === undefined || now.path === path)) {
      this.shownNow.set(null);
    }
  }

  /** The field for `path`, once its part is in the page (a second, at most). */
  private async waitFor(path: string): Promise<[string, HTMLElement] | null> {
    for (let i = 0; i < 60; i++) {
      const found = this.find(path);
      if (found) return found;
      await this.frame();
    }
    return null;
  }

  private find(path: string): [string, HTMLElement] | null {
    const live = [...this.targets.entries()]
      .map(([k, set]) => [k, [...set].filter((e) => e.isConnected)] as const)
      .filter(([, els]) => els.length > 0);
    // In the page's order, so "the first field inside" is the first seen.
    live.sort(([, a], [, b]) =>
      a[0].compareDocumentPosition(b[0]) & Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1,
    );
    const key = bestFixPath(
      path,
      live.map(([k]) => k),
    );
    const els = live.find(([k]) => k === key)?.[1];
    return key && els ? [key, els[0]] : null;
  }

  private frame(): Promise<void> {
    const win = this.doc.defaultView;
    return new Promise((done) => {
      if (win?.requestAnimationFrame) win.requestAnimationFrame(() => done());
      else setTimeout(done, 16);
    });
  }
}
