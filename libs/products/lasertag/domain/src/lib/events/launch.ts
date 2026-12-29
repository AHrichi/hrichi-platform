import * as v from 'valibot';

/**
 * Opening the app's features one by one (ADR-0070, ADR-0073), so the first
 * players learn one thing at a time: two games and their numbers first, then
 * who leads, then more ways to play, then friends and clans, and so on.
 * What isn't open yet only hides in the app: nothing is lost, and the games
 * played meanwhile count from the first day.
 */
export const LAUNCH_FEATURES = [
  'leaderboard',
  /** Infection, and the blasters beyond the first (`FIRST_MODES`). */
  'modes',
  'friends',
  'clans',
  'progress',
  'heatmap',
  'booking',
] as const;
export type LaunchFeature = (typeof LAUNCH_FEATURES)[number];

export const LAUNCH_STEPS = [
  /** Games, their numbers, the badge, the events: always there. */
  { id: 'stats', adds: [] },
  { id: 'board', adds: ['leaderboard'] },
  { id: 'modes', adds: ['modes'] },
  { id: 'teams', adds: ['friends', 'clans'] },
  { id: 'season', adds: ['progress'] },
  /** Real gear only knows where a player is once an arena has beacons. */
  { id: 'maps', adds: ['heatmap'] },
  { id: 'booking', adds: ['booking'] },
] as const satisfies readonly {
  readonly id: string;
  readonly adds: readonly LaunchFeature[];
}[];
export type LaunchStepId = (typeof LAUNCH_STEPS)[number]['id'];

/** What is open: a list, or null while nobody chose, which opens it all. */
export type Launch = readonly LaunchFeature[] | null;

export const LaunchBodySchema = v.object({
  features: v.nullable(
    v.pipe(
      v.array(v.picklist(LAUNCH_FEATURES)),
      v.maxLength(LAUNCH_FEATURES.length),
    ),
  ),
});

export const isOpen = (launch: Launch, feature: LaunchFeature) =>
  launch === null || launch.includes(feature);

/** Everything open once the step at `index` is reached. */
export function featuresAt(index: number): LaunchFeature[] {
  return LAUNCH_STEPS.slice(0, index + 1).flatMap((s) => [...s.adds]);
}

/** The last step that is fully open, all the steps before it too. */
export function launchStep(launch: Launch): number {
  const shut = LAUNCH_STEPS.findIndex((s) =>
    s.adds.some((f) => !isOpen(launch, f)),
  );
  return shut < 0 ? LAUNCH_STEPS.length - 1 : shut - 1;
}

/** A stored list; anything unreadable opens everything, as before. */
export function storedLaunch(json: string | null): Launch {
  if (!json) return null;
  try {
    const parsed = v.safeParse(LaunchBodySchema, {
      features: JSON.parse(json),
    });
    return parsed.success ? parsed.output.features : null;
  } catch {
    return null;
  }
}
