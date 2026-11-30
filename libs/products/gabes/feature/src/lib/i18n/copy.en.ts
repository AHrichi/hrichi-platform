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
    checklists: 'Checklists',
    noSignal: 'No signal (demo)',
    waiting: (count: string) => `Checks waiting to send: ${count}`,
    sendNow: 'Send now',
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
    openingChecklist: 'Opening checklist',
    closingChecklist: 'Closing checklist',
    savedOnPhone:
      'A checklist is saved on this phone. It counts once it’s sent.',
    refused: (reason: string) => `The server refused a check: ${reason}`,
  },
  checklist: {
    opening: (activity: string) => `Opening checklist: ${activity}`,
    closing: (activity: string) => `Closing checklist: ${activity}`,
    lead: 'Answer every line. A line that isn’t OK needs a note, and keeps the activity closed.',
    ok: 'OK',
    notOk: 'Not OK',
    note: 'What did you find?',
    save: 'Save checklist',
    back: 'Back to the board',
    unanswered: 'Answer every line.',
    needsNote: 'Say what you found on each line that isn’t OK.',
    empty: 'There’s no checklist for this yet. Write it under Checklists.',
    notFound: 'This activity doesn’t exist.',
    savedPassed: (activity: string) => `Checklist saved for ${activity}.`,
    savedFailed: (activity: string) =>
      `Checklist saved for ${activity}. A line isn’t OK, so it stays closed.`,
  },
  admin: {
    title: 'Checklists',
    lead: 'Write each activity’s opening and closing checklist in the three languages. Staff get the new list as soon as it’s saved.',
    placeholder:
      'The demo lists are placeholders, not a safety checklist. Write yours from the makers’ manuals, with your inspector.',
    activity: 'Activity',
    kind: 'Checklist',
    opening: 'Opening',
    closing: 'Closing',
    line: (n: string) => `Line ${n}`,
    arabic: 'Arabic',
    french: 'French',
    english: 'English',
    moveUp: (n: string) => `Move line ${n} up`,
    moveDown: (n: string) => `Move line ${n} down`,
    remove: (n: string) => `Remove line ${n}`,
    add: 'Add a line',
    save: 'Save checklist',
    saved: 'Checklist saved.',
    incomplete: 'Every line needs all three languages.',
    offline:
      'No signal: the checklist wasn’t saved. Try again with a connection.',
    failed: 'The checklist couldn’t be saved.',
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
