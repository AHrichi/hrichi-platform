import type { SyncAppSpec } from '@ah/shared/sync';
import { isIsoDay } from './dates';
import { normalizeCard } from './review';
import {
  defaultSettings,
  type Habit,
  HABITS,
  normalizeApplication,
  normalizeJobTexts,
  normalizeJobTrack,
  normalizeLog,
  normalizeMyMaterial,
  normalizeReplan,
  normalizeSettings,
  normalizeState,
  normalizeTask,
  type TrackState,
} from './state';

/**
 * What Study Track syncs (ADR-0034). The tracker is split into small
 * records, one per thing the learner changes on its own — a session, a
 * task, a tick — so edits made on two devices at once both survive. The
 * same record edited on both: the later edit wins.
 */
export const STUDY_SYNC = {
  app: 'studytrack',
  kinds: {
    /** `me`: hours a week and how they apply, study days, end date, referrals. */
    settings: { maxBytes: 1_024 },
    /** By week number: that week's hours. */
    'week-hours': { maxBytes: 256 },
    /** `week:habit`, while ticked. */
    habit: { maxBytes: 256 },
    /** By skill: a changed estimate. */
    estimate: { maxBytes: 256 },
    /** By skill: the day it was marked done. */
    done: { maxBytes: 256 },
    /** By id: one study session, with what was recalled (ADR-0038). */
    log: { maxBytes: 8_192 },
    /** By id: one to-do, with its day. */
    task: { maxBytes: 1_024 },
    /** By index: the day a milestone was ticked. */
    milestone: { maxBytes: 256 },
    /** By `phase-index`: the day a gate check was ticked. */
    'gate-check': { maxBytes: 256 },
    /** By id: one job application. */
    application: { maxBytes: 1_024 },
    /** By application: its link, contact, next step and dates (ADR-0063). */
    'job-track': { maxBytes: 12_288 },
    /** By `application:letter`, `:ad`…: one of its texts (ADR-0063). */
    'job-text': { maxBytes: 73_728 },
    /** By material id: in progress or done. */
    material: { maxBytes: 256 },
    /** By id: a material the learner added. */
    'my-material': { maxBytes: 4_096 },
    /** By chapter: the day a Fluent Python chapter was read. */
    chapter: { maxBytes: 256 },
    /** By day: the projected end recorded that day. */
    history: { maxBytes: 256 },
    /** By material id: the page its PDF is open at (ADR-0036). */
    place: { maxBytes: 128 },
    /** By id: one review card and its schedule (ADR-0038). */
    card: { maxBytes: 8_192 },
    /** `me`: the learner's own dates, once recalculated (ADR-0058). */
    replan: { maxBytes: 2_048 },
    /** By `skill-index`: the day a "you can" was ticked (ADR-0059). */
    'can-do': { maxBytes: 256 },
    /** By skill: parked by the learner, or brought back (ADR-0059). */
    parked: { maxBytes: 128 },
    /** By skill: its phase and its rank there, once moved (ADR-0075). */
    'skill-place': { maxBytes: 128 },
    /** By number: a skill the learner added (ADR-0075). */
    'own-skill': { maxBytes: 512 },
    /** By phase: one the learner changed or added (ADR-0076). */
    phase: { maxBytes: 512 },
    /** By id: a gate check they wrote, and its tick (ADR-0076). */
    'own-check': { maxBytes: 1_024 },
    /** By `phase-index`: a check of the plan they took out (ADR-0076). */
    'check-off': { maxBytes: 128 },
  },
  // What Claude may read and change (ADR-0064): the applications, and
  // nothing about the studies.
  connector: ['application', 'job-track', 'job-text'],
} as const satisfies SyncAppSpec;

export type StudyKind = keyof typeof STUDY_SYNC.kinds;

/** A record's content: its kind, key and data. */
export interface StudyPart {
  readonly kind: StudyKind;
  readonly key: string;
  readonly data: object;
}

/** A change to sync: a record's new data, or its deletion. */
export interface StudyChange {
  readonly kind: StudyKind;
  readonly key: string;
  readonly data?: object;
  readonly deleted?: true;
}

/** A record as it arrives from another device. */
export interface StudyPulled {
  readonly kind: string;
  readonly key: string;
  readonly deleted?: boolean;
  readonly data?: unknown;
}

export function partId(part: { kind: string; key: string }): string {
  return `${part.kind}\u0000${part.key}`;
}

const day = (d: string) => ({ d });

/** The whole tracker as records. */
export function studyParts(state: TrackState): StudyPart[] {
  const settings: Partial<TrackState['set']> = { ...state.set };
  // Each week's own hours are records of their own, below.
  delete settings.ov;
  const parts: StudyPart[] = [{ kind: 'settings', key: 'me', data: settings }];
  const each = <T>(
    kind: StudyKind,
    map: Record<string, T>,
    data: (value: T) => object,
  ) => {
    for (const [key, value] of Object.entries(map)) {
      parts.push({ kind, key, data: data(value) });
    }
  };
  each('week-hours', state.set.ov, (h) => ({ h }));
  for (const [week, ticked] of Object.entries(state.hab)) {
    for (const habit of HABITS) {
      if (ticked[habit]) {
        parts.push({
          kind: 'habit',
          key: `${week}:${habit}`,
          data: { on: true },
        });
      }
    }
  }
  each('estimate', state.est, (h) => ({ h }));
  each('done', state.done, day);
  for (const log of state.logs)
    parts.push({ kind: 'log', key: log.id, data: log });
  for (const [d, tasks] of Object.entries(state.tasks)) {
    for (const task of tasks) {
      parts.push({ kind: 'task', key: task.id, data: { ...task, d } });
    }
  }
  each('milestone', state.ms, day);
  each('gate-check', state.gc, day);
  each('can-do', state.can, day);
  each('parked', state.park, (p) => ({ p }));
  each('skill-place', state.pos, (place) => place);
  each('own-skill', state.own, (own) => own);
  each('phase', state.ph, (phase) => phase);
  each('own-check', state.ck, (check) => check);
  each('check-off', state.off, (off) => ({ off }));
  for (const app of state.apps) {
    parts.push({ kind: 'application', key: app.id, data: app });
  }
  each('job-track', state.jobs, (track) => track);
  each('job-text', state.jt, (t) => ({ t }));
  each('material', state.res, (status) => ({ status }));
  for (const mine of state.myres) {
    parts.push({ kind: 'my-material', key: mine.id, data: mine });
  }
  each('chapter', state.fp, day);
  each('history', state.hist, (end) => ({ end }));
  each('place', state.pl, (p) => ({ p }));
  for (const card of state.cards) {
    parts.push({ kind: 'card', key: card.id, data: card });
  }
  if (state.re) parts.push({ kind: 'replan', key: 'me', data: state.re });
  return parts;
}

/** The last skill and the habits of the plan before ADR-0059. */
const LAST_SKILL_BEFORE = 35;
const HABITS_BEFORE: readonly string[] = HABITS.slice(0, 3);

/**
 * The records an earlier version can't hold, whichever it is (ADR-0059,
 * ADR-0063, ADR-0075, ADR-0076): it reads the tracker without them, and loses them when it
 * saves it. The device keeps them aside, for the day a tab left open in
 * that version does. The texts aren't among them: they have a place of
 * their own on the device, where an earlier version doesn't write.
 */
export function newerParts(state: TrackState): StudyPart[] {
  return studyParts(state).filter(({ kind, key, data }) => {
    switch (kind) {
      case 'can-do':
      case 'parked':
      case 'job-track':
      case 'skill-place':
      case 'own-skill':
      case 'phase':
      case 'own-check':
      case 'check-off':
        return true;
      // It would read both as sent.
      case 'application':
        return ['ready', 'replied'].includes(String(field(data, 'st')));
      case 'settings':
        return field(data, 'same') === true;
      case 'replan':
        return field(data, 'v') !== undefined;
      case 'habit':
        return !HABITS_BEFORE.includes(key.split(':')[1]);
      case 'estimate':
      case 'done':
        return Number(key) > LAST_SKILL_BEFORE;
      case 'log':
      case 'card':
      case 'my-material':
        return Number(field(data, 's')) > LAST_SKILL_BEFORE;
      default:
        return false;
    }
  });
}

/** What changed between two versions: new or changed records, and deletions. */
export function changedParts(
  before: TrackState,
  after: TrackState,
): StudyChange[] {
  const old = new Map(studyParts(before).map((p) => [partId(p), p]));
  const changes: StudyChange[] = [];
  for (const part of studyParts(after)) {
    const id = partId(part);
    const was = old.get(id);
    old.delete(id);
    if (!was || JSON.stringify(was.data) !== JSON.stringify(part.data)) {
      changes.push(part);
    }
  }
  for (const gone of old.values()) {
    changes.push({ kind: gone.kind, key: gone.key, deleted: true });
  }
  return changes;
}

type Loose = Record<string, unknown>;
const field = (data: unknown, name: string): unknown =>
  typeof data === 'object' && data !== null ? (data as Loose)[name] : undefined;

function setOrDelete<T>(
  map: Record<string, T>,
  key: string,
  value: T | undefined,
): void {
  if (value === undefined) delete map[key];
  else map[key] = value;
}

function upsert<T extends { id: string }>(
  list: T[],
  key: string,
  value: T | null,
): T[] {
  const rest = list.filter((item) => item.id !== key);
  if (!value) return rest;
  const at = list.findIndex((item) => item.id === key);
  if (at < 0) return [...rest, value];
  rest.splice(at, 0, value);
  return rest;
}

/**
 * Other devices' records saved into a copy of the tracker. Each record's
 * data is checked as a backup would be: what doesn't fit is a deletion,
 * and kinds this version doesn't know are left alone.
 */
export function applyParts(
  state: TrackState,
  records: readonly StudyPulled[],
): TrackState {
  const next = normalizeState(structuredClone(state));
  for (const record of records) {
    const data = record.deleted ? undefined : record.data;
    const key = record.key;
    const raw = (name: string) => field(data, name);
    switch (record.kind) {
      case 'settings': {
        const ov = next.set.ov;
        next.set =
          data === undefined
            ? defaultSettings()
            : normalizeSettings({ ...(data as Loose), ov: {} });
        next.set.ov = ov;
        break;
      }
      case 'replan':
        next.re = data === undefined ? null : normalizeReplan(data);
        break;
      case 'week-hours': {
        const h = raw('h');
        const checked = normalizeSettings({ ov: { [key]: h } }).ov[key];
        setOrDelete(next.set.ov, key, checked);
        break;
      }
      case 'habit': {
        const [week, habit] = key.split(':');
        if (!/^\d{1,3}$/.test(week) || !HABITS.includes(habit as Habit)) break;
        const ticked = { ...next.hab[week] };
        if (raw('on') === true) ticked[habit as Habit] = true;
        else delete ticked[habit as Habit];
        setOrDelete(
          next.hab,
          week,
          Object.keys(ticked).length ? ticked : undefined,
        );
        break;
      }
      case 'estimate':
        setOrDelete(
          next.est,
          key,
          normalizeState({ est: { [key]: raw('h') } }).est[key],
        );
        break;
      case 'done':
        setOrDelete(
          next.done,
          key,
          normalizeState({ done: { [key]: raw('d') } }).done[key],
        );
        break;
      case 'milestone':
        setOrDelete(
          next.ms,
          key,
          normalizeState({ ms: { [key]: raw('d') } }).ms[key],
        );
        break;
      case 'gate-check':
        setOrDelete(
          next.gc,
          key,
          normalizeState({ gc: { [key]: raw('d') } }).gc[key],
        );
        break;
      case 'can-do':
        setOrDelete(
          next.can,
          key,
          normalizeState({ can: { [key]: raw('d') } }).can[key],
        );
        break;
      case 'parked':
        setOrDelete(
          next.park,
          key,
          normalizeState({ park: { [key]: raw('p') } }).park[key],
        );
        break;
      case 'skill-place':
        setOrDelete(
          next.pos,
          key,
          normalizeState({ pos: { [key]: data } }).pos[key],
        );
        break;
      case 'own-skill':
        setOrDelete(
          next.own,
          key,
          normalizeState({ own: { [key]: data } }).own[key],
        );
        break;
      case 'phase':
        setOrDelete(
          next.ph,
          key,
          normalizeState({ ph: { [key]: data } }).ph[key],
        );
        break;
      case 'own-check':
        setOrDelete(
          next.ck,
          key,
          normalizeState({ ck: { [key]: data } }).ck[key],
        );
        break;
      case 'check-off':
        setOrDelete(
          next.off,
          key,
          normalizeState({ off: { [key]: raw('off') } }).off[key],
        );
        break;
      case 'chapter':
        setOrDelete(
          next.fp,
          key,
          normalizeState({ fp: { [key]: raw('d') } }).fp[key],
        );
        break;
      case 'material':
        setOrDelete(
          next.res,
          key,
          normalizeState({ res: { [key]: raw('status') } }).res[key],
        );
        break;
      case 'place':
        setOrDelete(
          next.pl,
          key,
          normalizeState({ pl: { [key]: raw('p') } }).pl[key],
        );
        break;
      case 'history':
        setOrDelete(
          next.hist,
          key,
          normalizeState({ hist: { [key]: raw('end') } }).hist[key],
        );
        break;
      case 'log':
        next.logs = upsert(
          next.logs,
          key,
          data === undefined
            ? null
            : normalizeLog({ ...(data as Loose), id: key }),
        );
        break;
      case 'application':
        next.apps = upsert(
          next.apps,
          key,
          data === undefined
            ? null
            : normalizeApplication({ ...(data as Loose), id: key }),
        );
        break;
      case 'job-track':
        setOrDelete(next.jobs, key, normalizeJobTrack(data) ?? undefined);
        break;
      case 'job-text':
        setOrDelete(next.jt, key, normalizeJobTexts({ [key]: raw('t') })[key]);
        break;
      case 'card':
        next.cards = upsert(
          next.cards,
          key,
          data === undefined
            ? null
            : normalizeCard({ ...(data as Loose), id: key }),
        );
        break;
      case 'my-material':
        next.myres = upsert(
          next.myres,
          key,
          data === undefined
            ? null
            : normalizeMyMaterial({ ...(data as Loose), id: key }),
        );
        break;
      case 'task': {
        const task =
          data === undefined
            ? null
            : normalizeTask({ ...(data as Loose), id: key });
        const d = raw('d');
        const taskDay = isIsoDay(d) ? d : undefined;
        let placed = false;
        for (const [onDay, tasks] of Object.entries(next.tasks)) {
          const at = tasks.findIndex((t) => t.id === key);
          if (at < 0) continue;
          if (task && onDay === taskDay) {
            tasks[at] = task;
            placed = true;
          } else {
            tasks.splice(at, 1);
            if (!tasks.length) delete next.tasks[onDay];
          }
        }
        if (task && taskDay && !placed) (next.tasks[taskDay] ??= []).push(task);
        break;
      }
      default:
        // A kind from a newer version: leave it for that version.
        break;
    }
  }
  return normalizeState(next);
}
