import {
  computed,
  DOCUMENT,
  effect,
  inject,
  Injectable,
  signal,
} from '@angular/core';

/** The platform's looks this app offers (design-system tokens, ADR-0008). */
export type StudyLook = 'plain' | 'paper' | 'greenhouse' | 'desert';

export const LOOKS: readonly { id: StudyLook; name: string }[] = [
  { id: 'plain', name: 'Plain' },
  { id: 'paper', name: 'Paper' },
  { id: 'greenhouse', name: 'Greenhouse' },
  { id: 'desert', name: 'Desert' },
];

const DEVICE_KEY = 'studytrack.device';
const FOLD_KEY = 'studytrack.fold';
const SITES_KEY = 'studytrack.sites';

/** Where the learner wants a website: in the app, or in its own tab. */
export type SiteChoice = 'inside' | 'tab';

/** Sections folded unless the learner opens them. */
const FOLDED_FIRST: Readonly<Record<string, boolean>> = {
  'learn:add-your-own': true,
  'plan:settings': true,
  'week:study-hours-this-week': true,
};

function read(key: string): Record<string, unknown> {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '{}') as unknown;
    return typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Blocked storage: the choice lasts as long as the page.
  }
}

/**
 * Choices that belong to one device, not the tracker: its look, whether
 * things move, and which sections are folded (a phone and a laptop want
 * different ones). They never sync. Light or dark is the platform's own
 * preference (`PreferencesStore`).
 */
@Injectable({ providedIn: 'root' })
export class StudyPrefs {
  private readonly document = inject(DOCUMENT);
  private readonly saved = read(DEVICE_KEY);

  readonly look = signal<StudyLook>(
    LOOKS.some((l) => l.id === this.saved['look'])
      ? (this.saved['look'] as StudyLook)
      : 'plain',
  );
  readonly motion = signal(this.saved['motion'] !== 'off');
  private readonly reduced = signal(
    this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')
      .matches ?? false,
  );
  /** Things may move: the learner allows it and the device doesn't ask not to. */
  readonly moving = computed(() => this.motion() && !this.reduced());

  private readonly folds = signal<Record<string, boolean>>(
    Object.fromEntries(
      Object.entries(read(FOLD_KEY)).map(([k, v]) => [
        k,
        v === 1 || v === true,
      ]),
    ),
  );

  /**
   * What the learner said about a website, by host (ADR-0060): it shows in
   * the app, or it belongs in its own tab. Browsers differ, so it's kept
   * per device.
   */
  private readonly sites = signal<Readonly<Record<string, SiteChoice>>>(
    Object.fromEntries(
      Object.entries(read(SITES_KEY)).filter(
        (entry): entry is [string, SiteChoice] =>
          entry[1] === 'inside' || entry[1] === 'tab',
      ),
    ),
  );

  constructor() {
    const root = this.document.documentElement;
    effect(() => {
      const look = this.look();
      if (look === 'plain') root.removeAttribute('data-look');
      else root.setAttribute('data-look', look);
      root.setAttribute('data-motion', this.motion() ? 'on' : 'off');
      write(DEVICE_KEY, { look, motion: this.motion() ? 'on' : 'off' });
    });
    this.document.defaultView
      ?.matchMedia?.('(prefers-reduced-motion: reduce)')
      .addEventListener?.('change', (e) => this.reduced.set(e.matches));
  }

  /** Whether a section is folded: the learner's choice, else its default. */
  folded(key: string, byDefault = false): boolean {
    const chosen = this.folds()[key];
    return chosen ?? FOLDED_FIRST[key] ?? byDefault;
  }

  /** The learner's choice for a website; undefined when they made none. */
  site(host: string): SiteChoice | undefined {
    return Object.hasOwn(this.sites(), host) ? this.sites()[host] : undefined;
  }

  /** Remembers the choice for a website, or forgets it. */
  setSite(host: string, choice: SiteChoice | null): void {
    if (!host) return;
    const rest = Object.entries(this.sites()).filter(([h]) => h !== host);
    this.sites.set(
      Object.fromEntries(choice ? [...rest, [host, choice]] : rest),
    );
    write(SITES_KEY, this.sites());
  }

  setFolded(keys: string | readonly string[], folded: boolean): void {
    const next = { ...this.folds() };
    for (const key of typeof keys === 'string' ? [keys] : keys) {
      next[key] = folded;
    }
    this.folds.set(next);
    write(
      FOLD_KEY,
      Object.fromEntries(Object.entries(next).map(([k, v]) => [k, v ? 1 : 0])),
    );
  }
}
