import type { DutyRole } from '@ah/products/gabes/domain';

/**
 * The app's words in English. French and Arabic follow this shape exactly
 * (`GabesCopy`), so a missing string fails the build; `copy.spec.ts` checks
 * that every function takes the same arguments.
 */
export const EN = {
  app: {
    name: 'Gabes Adventure',
    skip: 'Skip to content',
    nav: 'Main',
    board: 'Status board',
    language: 'Language',
    demo: 'Demo park: every name and reading here is made up.',
  },
  board: {
    title: 'Today at the park',
    lead: 'What may run right now. Anything missing or unclear keeps an activity closed.',
    loading: 'Loading today…',
    error: 'Today’s data couldn’t load.',
    retry: 'Try again',
    open: 'Open',
    paused: 'Paused',
    closed: 'Closed',
    onDuty: 'On duty',
    nobody: 'Nobody yet',
    lastGust: 'Last gust',
    gustAt: (gust: string, time: string) => `${gust} km/h at ${time}`,
    noGust: 'No reading yet',
    reportFault: 'Report a fault',
    faultNote: 'Reported from the status board',
    reportedFault: (activity: string) =>
      `Fault reported: ${activity} is closed until someone clears it.`,
  },
  reasons: {
    noOpeningCheck: 'The opening checklist isn’t done.',
    failedCheck: 'A check failed. Someone allowed to must clear it.',
    closedForDay: 'Closed for the day.',
    missingCrew: (roles: string) => `Missing on duty: ${roles}.`,
    noWindLimit: 'No wind limit is set. Set one in the admin panel.',
    noWindReading: 'No wind reading yet. Take one at the tower.',
    staleWindReading: (minutes: string) =>
      `The last wind reading is ${minutes} minutes old.`,
    tooWindy: (gust: string, limit: string) =>
      `Gusts of ${gust} km/h, over its limit of ${limit} km/h.`,
  },
  roles: {
    'tower-operator': 'Tower operator',
    'landing-operator': 'Landing operator',
    rescuer: 'Rescuer',
    'first-aider': 'First-aider',
    instructor: 'Instructor',
    host: 'Host',
  } satisfies Record<DutyRole, string>,
};

export type GabesCopy = typeof EN;
