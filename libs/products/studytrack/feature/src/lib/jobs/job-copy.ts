import {
  type Application,
  formatDay,
  formatWeekday,
  type JobMoment,
  type JobStep,
  type JobTask,
  type JobText,
} from '@ah/products/studytrack/domain';

/** What a task's button notes. */
export type JobAction = 'sent' | 'wrote' | 'close';

export interface TaskWords {
  readonly text: string;
  readonly tone: 'ok' | 'warn' | 'weekly';
  readonly action?: { readonly kind: JobAction; readonly label: string };
}

/** `today`, `yesterday`, `8 days ago`, `tomorrow`, `on Thu 7 Jan`. */
export function when(day: number, today: number): string {
  const days = today - day;
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days === -1) return 'tomorrow';
  return days > 0 ? `${days} days ago` : `on ${formatWeekday(day)}`;
}

/** What to do about an application, and the button that notes it as done. */
export function taskWords(task: JobTask, today: number): TaskWords {
  const { step, due, since, wrote } = task;
  switch (step) {
    case 'send':
      return {
        text: `Ready since ${formatDay(since)}, not sent yet.`,
        tone: 'warn',
        action: { kind: 'sent', label: 'I sent it' },
      };
    case 'write':
      return {
        text: wrote
          ? `You wrote ${when(since, today)}, no answer yet. Write again.`
          : `Sent ${when(since, today)}, no answer yet. Write to them.`,
        tone: 'warn',
        action: { kind: 'wrote', label: 'I wrote to them' },
      };
    case 'close':
      return {
        text: `You wrote twice, the last time ${when(since, today)}. Close it and move on.`,
        tone: 'weekly',
        action: { kind: 'close', label: 'No reply' },
      };
    case 'answer':
      return {
        text: `They replied ${when(since, today)}. Answer them.`,
        tone: 'ok',
        action: { kind: 'wrote', label: 'I answered' },
      };
    case 'set-date':
      return {
        text: 'An interview without a date. Set the day on its page.',
        tone: 'ok',
      };
    case 'interview':
      return {
        text: `Your interview is ${when(due, today)}. Read the ad and what you sent again.`,
        tone: 'ok',
      };
    case 'thank':
      return {
        text: `The interview was ${when(due, today)}. Say thank you and ask what comes next.`,
        tone: 'ok',
        action: { kind: 'wrote', label: 'I wrote to them' },
      };
    case 'decide':
      return {
        text:
          due > since
            ? `You have an offer. Answer it by ${formatWeekday(due)}.`
            : 'You have an offer to answer.',
        tone: 'ok',
      };
  }
}

/** The step in a few words, for one that comes later. */
export const LATER: Readonly<Record<JobStep, string>> = {
  send: 'Send it',
  write: 'Write to them',
  close: 'Close it if they still say nothing',
  answer: 'Answer them',
  'set-date': 'Set the date of the interview',
  interview: 'Interview',
  thank: 'Say thank you',
  decide: 'Answer the offer',
};

/** What the day of the next step means, for its field. */
export const DAY_LABEL: Readonly<Record<JobStep, string>> = {
  send: 'Send it on',
  write: 'Write to them on',
  close: 'Close it on',
  answer: 'Answer them on',
  'set-date': 'Day of the interview',
  interview: 'Day of the interview',
  thank: 'Day of the interview',
  decide: 'Answer the offer by',
};

export const MOMENTS: Readonly<Record<JobMoment['kind'], string>> = {
  ready: 'Ready to send',
  sent: 'Sent',
  wrote: 'You wrote to them',
  replied: 'They replied',
  interview: 'Interview stage',
  offer: 'Offer',
  rejected: 'Rejected',
  noreply: 'Closed: no reply',
};

/** The texts of an application, in the order its page shows them. */
export const TEXTS: readonly {
  readonly kind: JobText;
  readonly heading: string;
  /** A few letters for the list. */
  readonly short: string;
  readonly hint: string;
}[] = [
  {
    kind: 'letter',
    heading: 'Cover letter',
    short: 'Letter',
    hint: 'Paste the letter you wrote for this job',
  },
  {
    kind: 'answers',
    heading: 'What you sent',
    short: 'Answers',
    hint: 'Your message, and your answers to the questions of the form',
  },
  {
    kind: 'ad',
    heading: 'The ad',
    short: 'Ad',
    hint: 'Paste the ad: it often goes offline before the interview',
  },
  {
    kind: 'notes',
    heading: 'Notes',
    short: 'Notes',
    hint: 'What they said, the salary, the questions they asked',
  },
];

/** `Backend developer at Acme`, or `Acme`. */
export function jobName(app: Application): string {
  return app.role ? `${app.role} at ${app.co}` : app.co;
}
