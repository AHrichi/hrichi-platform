import type { ProcedureKind } from '@ah/products/gabes/domain/howto';

/**
 * The guides hub's and the step runner's words in English (ADR-0040). Only
 * those pages import them. French and Arabic follow this shape.
 */
export const GUIDES_EN = {
  hub: {
    search: 'Find a guide',
    searchHint: 'A word in any language: ladder, échelle, سلم.',
    found: (count: string) => `Guides found: ${count}`,
    none: 'No guide has all of these words. Try one word.',
    carryOn: 'Carry on where you left off',
    stepOf: (step: string, total: string) => `Step ${step} of ${total}`,
    ready: 'Getting ready',
    checking: 'Checking the work',
    pages: 'Every kind of guide',
    draft: 'Draft',
  },
  kinds: {
    safety: 'Safety guide',
    knot: 'Knot',
    gear: 'Gear',
  } satisfies Record<ProcedureKind, string>,
  run: {
    back: 'Guides',
    progress: 'How far along',
    notFound: 'There is no guide at this address.',
    draft:
      'Not approved by the owner in this language yet: follow it with someone who knows the job.',
    ready: 'Get ready',
    readyLead: 'Tick each one as it is done.',
    wear: 'Wear it',
    never: 'Never',
    start: 'Start',
    left: (count: string) => `Still to tick: ${count}`,
    step: (step: string, total: string) => `Step ${step} of ${total}`,
    previous: 'Back',
    next: 'Next step',
    lastStep: 'Last step done',
    check: 'Check it before you trust it',
    finish: 'Done',
    done: 'Done',
    doneBody: (time: string) =>
      `Every step done, at ${time}. Opened from a task? Mark it done here and the team sees it.`,
    again: 'Do it again',
    card: 'The whole card',
    awake: 'The screen stays on while a guide is open.',
  },
};

export type GuidesCopy = typeof GUIDES_EN;
