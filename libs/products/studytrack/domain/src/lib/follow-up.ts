import { DAY_MS, parseDay } from './dates';
import type { ApplicationStatus } from './plan.data';
import {
  type Application,
  JOB_TEXTS,
  type JobEvent,
  type JobEventKind,
  type JobTrack,
  jobTextKey,
  normalizeJobTrack,
  type TrackState,
} from './state';

/** Days without an answer before writing to them, again too. */
export const FOLLOW_UP_DAYS = 7;
/** After this many messages without an answer, writing more won't help. */
export const FOLLOW_UPS = 2;
/** Days after the last message before calling it no reply. */
export const CLOSE_DAYS = 14;
/** An interview shows among what to do this many days ahead. */
export const PREPARE_DAYS = 2;

/** What an application asks of the learner next. */
export type JobStep =
  /** Ready, not sent. */
  | 'send'
  /** They haven't answered: write to them. */
  | 'write'
  /** They won't: call it no reply. */
  | 'close'
  /** They wrote: answer. */
  | 'answer'
  /** An interview without a date. */
  | 'set-date'
  | 'interview'
  /** The interview was: say thank you, ask what comes next. */
  | 'thank'
  /** An offer to answer. */
  | 'decide';

export interface JobTask {
  readonly app: Application;
  readonly step: JobStep;
  /** The day to do it. */
  readonly due: number;
  /** The day the last thing happened. */
  readonly since: number;
  /** That was the learner writing to them. */
  readonly wrote: boolean;
}

/** Where an application stands, in the four groups the list shows. */
export type JobStage = 'send' | 'waiting' | 'replies' | 'closed';

export function jobStage(status: ApplicationStatus): JobStage {
  switch (status) {
    case 'ready':
      return 'send';
    case 'applied':
      return 'waiting';
    case 'rejected':
    case 'noreply':
      return 'closed';
    default:
      return 'replies';
  }
}

/** Events in the order of their days; the same day, in the order noted. */
const inOrder = (events: readonly JobEvent[] = []): JobEvent[] =>
  [...events].sort((a, b) => a.d.localeCompare(b.d));

/** What an application asks for next, and when; null once it's closed. */
export function jobTask(
  state: Pick<TrackState, 'jobs'>,
  app: Application,
  today: number,
): JobTask | null {
  const track: JobTrack = state.jobs[app.id] ?? {};
  const sent = parseDay(app.d);
  const events = inOrder(track.ev).filter((e) => e.k !== 'ready');
  const last = events.at(-1);
  const since = last ? Math.max(sent, parseDay(last.d)) : sent;
  const wroteLast = last?.k === 'wrote';
  const set = track.nx ? parseDay(track.nx) : null;
  const task = (step: JobStep, due: number): JobTask => ({
    app,
    step,
    due: set ?? due,
    since,
    wrote: wroteLast,
  });
  switch (app.st) {
    case 'ready':
      return task('send', sent);
    case 'applied':
      return events.filter((e) => e.k === 'wrote').length >= FOLLOW_UPS
        ? task('close', since + CLOSE_DAYS)
        : task('write', since + FOLLOW_UP_DAYS);
    case 'replied':
      return wroteLast
        ? task('write', since + FOLLOW_UP_DAYS)
        : task('answer', since);
    case 'interview':
      if (set !== null) return task(set >= today ? 'interview' : 'thank', set);
      return wroteLast
        ? task('write', since + FOLLOW_UP_DAYS)
        : task('set-date', since);
    case 'offer':
      return task('decide', since);
    default:
      return null;
  }
}

/** The most pressing first: what has a person waiting at the other end. */
const URGENCY: readonly JobStep[] = [
  'interview',
  'decide',
  'answer',
  'thank',
  'set-date',
  'send',
  'write',
  'close',
];

export interface JobTasks {
  /** To do today, or late. */
  readonly now: readonly JobTask[];
  /** Later, the soonest first. */
  readonly later: readonly JobTask[];
}

/** What every application asks for: now, and later. */
export function jobTasks(
  state: Pick<TrackState, 'apps' | 'jobs'>,
  today: number,
): JobTasks {
  const now: JobTask[] = [];
  const later: JobTask[] = [];
  for (const app of state.apps) {
    const task = jobTask(state, app, today);
    if (!task) continue;
    const from = task.step === 'interview' ? task.due - PREPARE_DAYS : task.due;
    (from <= today ? now : later).push(task);
  }
  now.sort(
    (a, b) =>
      URGENCY.indexOf(a.step) - URGENCY.indexOf(b.step) || a.due - b.due,
  );
  later.sort((a, b) => a.due - b.due);
  return { now, later };
}

/** One line of an application's history. */
export interface JobMoment {
  readonly day: string;
  readonly kind: JobEventKind | 'sent';
  /** Its place in the follow-up's events; null for the application's day. */
  readonly index: number | null;
}

/** What happened with an application, from the first day to the last. */
export function jobHistory(
  state: Pick<TrackState, 'jobs'>,
  app: Application,
): JobMoment[] {
  const moments: JobMoment[] = [
    { day: app.d, kind: app.st === 'ready' ? 'ready' : 'sent', index: null },
    ...(state.jobs[app.id]?.ev ?? []).map(({ d, k }, index) => ({
      day: d,
      kind: k,
      index,
    })),
  ];
  // The same day, it was ready before it was sent, and sent before the rest.
  const rank = (m: JobMoment) =>
    m.kind === 'ready' ? 0 : m.kind === 'sent' ? 1 : 2;
  return moments.sort(
    (a, b) => a.day.localeCompare(b.day) || rank(a) - rank(b),
  );
}

/** How far each status is, to tell a step on from a step back. */
const FAR: Readonly<Record<ApplicationStatus, number>> = {
  ready: 0,
  applied: 1,
  replied: 2,
  interview: 3,
  offer: 4,
  rejected: 5,
  noreply: 5,
};

/** Saves a follow-up in its usual shape, or takes it away when empty. */
export function setJobTrack(
  state: TrackState,
  id: string,
  change: (track: JobTrack) => void,
): void {
  const track: JobTrack = structuredClone(state.jobs[id] ?? {});
  change(track);
  const kept = normalizeJobTrack(track);
  if (kept) state.jobs[id] = kept;
  else delete state.jobs[id];
}

/**
 * Moves an application to another status, today. Sending one gives it
 * today's date and keeps the day it was ready. A step taken and taken back on
 * the same day leaves no trace. The day set for the next step goes: it
 * was for the step before.
 */
export function moveJob(
  state: TrackState,
  id: string,
  to: ApplicationStatus,
  today: string,
): void {
  const app = state.apps.find((a) => a.id === id);
  if (!app || app.st === to) return;
  const from = app.st;
  setJobTrack(state, id, (track) => {
    const ev = track.ev ?? [];
    delete track.nx;
    if (to === 'ready') {
      const at = ev.findIndex((e) => e.k === 'ready');
      if (at >= 0) app.d = ev.splice(at, 1)[0].d;
    } else if (from === 'ready') {
      ev.unshift({ d: app.d, k: 'ready' });
      app.d = today;
    }
    const slip = ev.map((e) => e.k === from && e.d === today).lastIndexOf(true);
    if (FAR[to] <= FAR[from] && slip >= 0) ev.splice(slip, 1);
    const last = ev.filter((e) => e.k !== 'ready' && e.k !== 'wrote').at(-1);
    if (to !== 'ready' && to !== 'applied' && last?.k !== to) {
      ev.push({ d: today, k: to });
    }
    track.ev = ev;
  });
  app.st = to;
  if (to === 'interview' || to === 'offer') app.iv = true;
}

/** Notes that the learner wrote to them today: a week starts again. */
export function wroteToThem(
  state: TrackState,
  id: string,
  today: string,
): void {
  setJobTrack(state, id, (track) => {
    delete track.nx;
    (track.ev ??= []).push({ d: today, k: 'wrote' });
  });
}

/** Changes the day of a moment, or takes it out of the history. */
export function changeMoment(
  state: TrackState,
  id: string,
  index: number | null,
  day: string | null,
): void {
  const app = state.apps.find((a) => a.id === id);
  if (!app) return;
  if (index === null) {
    if (day) app.d = day;
    return;
  }
  setJobTrack(state, id, ({ ev }) => {
    if (!ev?.[index]) return;
    if (day) ev[index].d = day;
    else ev.splice(index, 1);
  });
}

/** Takes an application away, with everything kept about it. */
export function removeJob(state: TrackState, id: string): void {
  state.apps = state.apps.filter((a) => a.id !== id);
  delete state.jobs[id];
  for (const kind of JOB_TEXTS) delete state.jt[jobTextKey(id, kind)];
}

/**
 * An address as the learner pastes it: `https://` is added when it has none.
 * Null when it isn't one a page may open.
 */
export function jobLink(typed: string): string | null {
  const words = typed.trim();
  if (!words) return null;
  const address = /^[a-z][a-z0-9+.-]*:/i.test(words)
    ? words
    : `https://${words}`;
  if (!/^https:\/\/[^\s"'<>]+$/i.test(address)) return null;
  try {
    const url = new URL(address);
    return url.hostname.includes('.') && !url.username ? address : null;
  } catch {
    return null;
  }
}

export type MessageLanguage = 'fr' | 'en';

const dayInWords = (day: number, language: MessageLanguage): string => {
  const words = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
  }).format(day * DAY_MS);
  return language === 'fr' ? words.replace(/^1 /, '1er ') : words;
};

/**
 * A short message to send: a thank-you when the interview is over, else a
 * question about where the application is. The learner makes it theirs.
 */
export function followUpMessage(
  task: JobTask,
  language: MessageLanguage,
): string {
  const { app, step, due } = task;
  const sent = dayInWords(parseDay(app.d), language);
  const thanks = step === 'thank';
  const lines =
    language === 'fr'
      ? [
          'Bonjour,',
          thanks
            ? `Merci pour notre échange du ${dayInWords(due, language)}${app.role ? ` au sujet du poste « ${app.role} »` : ''}. Il a confirmé mon envie de rejoindre ${app.co}.`
            : `Le ${sent}, j'ai envoyé ma candidature à ${app.co}${app.role ? ` pour le poste « ${app.role} »` : ''}. Ce poste m'intéresse toujours.`,
          thanks
            ? 'Quelle est la prochaine étape, et quand puis-je espérer un retour ?'
            : 'Avez-vous pu regarder ma candidature, et quelle est la prochaine étape ?',
          'Je reste disponible pour un échange quand cela vous convient.',
          'Cordialement,',
        ]
      : [
          'Hello,',
          thanks
            ? `Thank you for the interview on ${dayInWords(due, language)}${app.role ? ` about the ${app.role} position` : ''}. It confirmed that I would like to join ${app.co}.`
            : `On ${sent}, I applied to ${app.co}${app.role ? ` for the ${app.role} position` : ''}. I am still interested.`,
          thanks
            ? 'What is the next step, and when can I expect to hear from you?'
            : 'Have you had a chance to look at my application, and what is the next step?',
          'I am available for a call whenever it suits you.',
          'Kind regards,',
        ];
  return lines.join('\n\n');
}
