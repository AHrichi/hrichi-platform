/** `short` is the label on a phone, where eight tabs share the width. */
export const VIEWS: readonly {
  readonly path: string;
  readonly label: string;
  readonly short?: string;
}[] = [
  { path: 'today', label: 'Today' },
  { path: 'week', label: 'Week' },
  { path: 'learn', label: 'Learn' },
  { path: 'plan', label: 'Plan' },
  { path: 'progress', label: 'Progress' },
  { path: 'jobs', label: 'Jobs' },
  // Newer views go last, so every key opens what it always did.
  { path: 'review', label: 'Review' },
  { path: 'roadmap', label: 'Roadmap', short: 'Map' },
];
