import { type ArenaThemeId } from '../booking/themes';
import type { EventKind } from '../events/events';
import type { Launch, LaunchFeature } from '../events/launch';
import type { VenueCheck } from '../venue-admin';

/**
 * From one kit on a table to a company (ADR-0073): every step, in the order
 * that costs the least. The first evenings borrow a place, so an arena comes
 * once the evenings have shown that people want to play. Each phase ends with
 * something to see before going on. What the app can see for itself, it
 * ticks; the rest is ticked by the manager, who alone knows.
 */
export const ASPECTS = ['paper', 'arena', 'gear', 'app', 'events'] as const;
export type Aspect = (typeof ASPECTS)[number];

export const WAY = [
  {
    id: 'table',
    steps: [
      { id: 'partners-page', aspect: 'paper' },
      { id: 'law-asked', aspect: 'paper' },
      { id: 'parts-bought', aspect: 'gear' },
      { id: 'first-hit', aspect: 'gear' },
      { id: 'range-night', aspect: 'gear' },
    ],
  },
  {
    id: 'prototypes',
    steps: [
      { id: 'toy-law', aspect: 'paper' },
      { id: 'shell-printed', aspect: 'gear' },
      { id: 'two-kits', aspect: 'gear', seen: true },
      { id: 'stats-tried', aspect: 'app' },
    ],
  },
  {
    id: 'friends',
    steps: [
      { id: 'place-lent', aspect: 'paper' },
      { id: 'place-walked', aspect: 'arena' },
      { id: 'six-kits', aspect: 'gear', seen: true },
      { id: 'launch-chosen', aspect: 'app', seen: true },
      { id: 'demo-done', aspect: 'events', seen: true },
      { id: 'players-asked', aspect: 'events' },
    ],
  },
  {
    id: 'paid',
    steps: [
      { id: 'minors-law', aspect: 'paper' },
      { id: 'place-agreed', aspect: 'paper' },
      { id: 'insurance', aspect: 'paper' },
      { id: 'fire-safety', aspect: 'paper' },
      { id: 'gear-test', aspect: 'gear' },
      { id: 'phones-on', aspect: 'app', seen: true },
      { id: 'paid-evening', aspect: 'events', seen: true },
      { id: 'board-open', aspect: 'app', seen: true },
      { id: 'four-events', aspect: 'events', seen: true },
    ],
  },
  {
    id: 'regular',
    steps: [
      { id: 'twelve-kits', aspect: 'gear', seen: true },
      { id: 'gear-care', aspect: 'gear' },
      { id: 'own-company', aspect: 'paper' },
      { id: 'modes-open', aspect: 'app', seen: true },
      { id: 'tournament-announced', aspect: 'events', seen: true },
      { id: 'rehearsal', aspect: 'events' },
      { id: 'tournament-done', aspect: 'events', seen: true },
      { id: 'teams-open', aspect: 'app', seen: true },
      { id: 'season-open', aspect: 'app', seen: true },
      { id: 'numbers-read', aspect: 'paper' },
    ],
  },
  {
    id: 'arena',
    steps: [
      { id: 'first-plan', aspect: 'arena', seen: true },
      { id: 'land', aspect: 'paper' },
      { id: 'safety-asked', aspect: 'paper' },
      { id: 'range-day', aspect: 'gear' },
      { id: 'materials', aspect: 'arena' },
      { id: 'set-up-timed', aspect: 'arena' },
      { id: 'wind-tried', aspect: 'arena' },
      { id: 'full-arena', aspect: 'arena' },
      { id: 'maps-open', aspect: 'app', seen: true },
      { id: 'theme-tried', aspect: 'arena', seen: true },
      { id: 'second-plan', aspect: 'arena', seen: true },
    ],
  },
  {
    id: 'company',
    steps: [
      { id: 'winter-chosen', aspect: 'arena' },
      { id: 'booking-open', aspect: 'app', seen: true },
      { id: 'people-paid', aspect: 'paper' },
      { id: 'second-place', aspect: 'events' },
    ],
  },
] as const satisfies readonly {
  readonly id: string;
  readonly steps: readonly {
    readonly id: string;
    readonly aspect: Aspect;
    readonly seen?: true;
  }[];
}[];
export type PhaseId = (typeof WAY)[number]['id'];
type Step = (typeof WAY)[number]['steps'][number];
export type WayId = Step['id'];
export type WaySeen = Extract<Step, { seen: true }>['id'];
export type WayManual = Exclude<WayId, WaySeen>;

export interface WayInput {
  readonly checks: Readonly<Partial<Record<VenueCheck, string>>>;
  /** Kits ready to play with. */
  readonly kits: number;
  /** Arenas drawn and saved. */
  readonly plans: number;
  readonly launch: Launch;
  /** News can reach phones. */
  readonly phonesOn: boolean;
  readonly events: readonly {
    readonly kind: EventKind;
    /** Per player; null when it isn't said, 0 when it's free. */
    readonly price: number | null;
    readonly theme: ArenaThemeId | null;
    readonly announced: boolean;
    readonly over: boolean;
  }[];
}

export interface WayLine {
  readonly id: WayId;
  readonly aspect: Aspect;
  /** The app sees it; nobody ticks it. */
  readonly seen: boolean;
  readonly done: boolean;
  /** When someone ticked it. */
  readonly at: string | null;
}
export interface WayPhase {
  readonly id: PhaseId;
  readonly lines: readonly WayLine[];
  readonly left: number;
}

export function wayPhases(input: WayInput): WayPhase[] {
  const { kits, plans, launch, events } = input;
  const over = events.filter((e) => e.over);
  const paid = over.filter((e) => (e.price ?? 0) > 0);
  // Opened on purpose: a venue that never chose has everything open.
  const opened = (...features: LaunchFeature[]) =>
    launch !== null && features.every((f) => launch.includes(f));
  const seen: Record<WaySeen, boolean> = {
    'first-plan': plans >= 1,
    'two-kits': kits >= 2,
    'six-kits': kits >= 6,
    'launch-chosen': launch !== null,
    'demo-done': over.some((e) => e.kind === 'demo'),
    'twelve-kits': kits >= 12,
    'phones-on': input.phonesOn,
    'tournament-announced': events.some(
      (e) => e.kind === 'tournament' && e.announced,
    ),
    'tournament-done': over.some((e) => e.kind === 'tournament'),
    'paid-evening': paid.length >= 1,
    'four-events': paid.length >= 4,
    'board-open': opened('leaderboard'),
    'modes-open': opened('modes'),
    'teams-open': opened('friends', 'clans'),
    'season-open': opened('progress'),
    'maps-open': opened('heatmap'),
    'booking-open': opened('booking'),
    'second-plan': plans >= 2,
    'theme-tried': over.some((e) => e.theme !== null),
  };
  return WAY.map((phase) => {
    const lines = phase.steps.map((step): WayLine => {
      if ('seen' in step) {
        return { ...step, done: seen[step.id], at: null };
      }
      const at = input.checks[step.id] ?? null;
      return { ...step, seen: false, done: at !== null, at };
    });
    return {
      id: phase.id,
      lines,
      left: lines.filter((l) => !l.done).length,
    };
  });
}

/** The phase to work on: the first with something left; null at the end. */
export const phaseNow = (phases: readonly WayPhase[]) =>
  phases.find((p) => p.left > 0) ?? null;
