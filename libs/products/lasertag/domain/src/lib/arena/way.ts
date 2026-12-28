import { type ArenaThemeId } from '../booking/themes';
import type { EventKind } from '../events/events';
import type { Launch, LaunchFeature } from '../events/launch';
import type { VenueCheck } from '../venue-admin';

/**
 * From the first question to a season (ADR-0070): every step of the
 * removable arena, in the order that risks the least. Each phase ends with
 * something to see before going on. What the app can see for itself, it
 * ticks; the rest is ticked by the manager, who alone knows.
 */
export const ASPECTS = ['paper', 'arena', 'gear', 'app', 'events'] as const;
export type Aspect = (typeof ASPECTS)[number];

export const WAY = [
  {
    id: 'answers',
    steps: [
      { id: 'minors-law', aspect: 'paper' },
      { id: 'toy-law', aspect: 'paper' },
      { id: 'land', aspect: 'paper' },
      { id: 'safety-asked', aspect: 'paper' },
      { id: 'first-plan', aspect: 'arena', seen: true },
    ],
  },
  {
    id: 'prototypes',
    steps: [
      { id: 'two-kits', aspect: 'gear', seen: true },
      { id: 'shell-printed', aspect: 'gear' },
      { id: 'range-night', aspect: 'gear' },
      { id: 'range-day', aspect: 'gear' },
      { id: 'stats-tried', aspect: 'app' },
    ],
  },
  {
    id: 'friends',
    steps: [
      { id: 'six-kits', aspect: 'gear', seen: true },
      { id: 'materials', aspect: 'arena' },
      { id: 'set-up-timed', aspect: 'arena' },
      { id: 'wind-tried', aspect: 'arena' },
      { id: 'launch-chosen', aspect: 'app', seen: true },
      { id: 'demo-done', aspect: 'events', seen: true },
    ],
  },
  {
    id: 'tournament',
    steps: [
      { id: 'insurance', aspect: 'paper' },
      { id: 'fire-safety', aspect: 'paper' },
      { id: 'full-arena', aspect: 'arena' },
      { id: 'twelve-kits', aspect: 'gear', seen: true },
      { id: 'gear-test', aspect: 'gear' },
      { id: 'phones-on', aspect: 'app', seen: true },
      { id: 'tournament-announced', aspect: 'events', seen: true },
      { id: 'rehearsal', aspect: 'events' },
      { id: 'tournament-done', aspect: 'events', seen: true },
    ],
  },
  {
    id: 'season',
    steps: [
      { id: 'maps-open', aspect: 'app', seen: true },
      { id: 'teams-open', aspect: 'app', seen: true },
      { id: 'second-plan', aspect: 'arena', seen: true },
      { id: 'theme-tried', aspect: 'arena', seen: true },
      { id: 'gear-care', aspect: 'gear' },
      { id: 'four-events', aspect: 'events', seen: true },
    ],
  },
  {
    id: 'next',
    steps: [
      { id: 'numbers-read', aspect: 'paper' },
      { id: 'winter-chosen', aspect: 'arena' },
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
    'maps-open': opened('heatmap', 'leaderboard'),
    'teams-open': opened('friends', 'clans'),
    'second-plan': plans >= 2,
    'theme-tried': over.some((e) => e.theme !== null),
    'four-events': over.length >= 4,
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
