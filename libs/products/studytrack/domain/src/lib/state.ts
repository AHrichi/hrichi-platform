import { isIsoDay } from './dates';
import { type Card, normalizeCard } from './review';
import { MATERIAL_TYPES, type MaterialType } from './materials.data';
import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
  CHANNELS,
  type Channel,
  isOwnSkill,
  isSkillNumber,
  isOwnPhase,
  isPhaseId,
  type PhaseId,
  PHASES,
  PLAN_VERSION,
} from './plan.data';

/** Which pace sets the end date. */
export type EndMode = 'auto' | 'plan' | 'recent';

export interface Settings {
  /** Study hours a week, everything included, when `same` is on. */
  wh: number;
  /**
   * The same hours every week (`wh`) instead of the plan's own weeks. Left
   * out when off, so `wh` saved for the plan before ADR-0059, which had one
   * number for every week, changes nothing in this one.
   */
  same?: true;
  /** Mon to Sun: 1 on a study day. */
  days: number[];
  /** Hours for one week, by week number, before anything else. */
  ov: Record<string, number>;
  mode: EndMode;
  /** Referrals aimed for each month. */
  refm: number;
}

export interface LogEntry {
  id: string;
  /** The day studied, `YYYY-MM-DD`. */
  d: string;
  /** The skill's number. */
  s: number;
  h: number;
  n: string;
  /** When it was logged (ms). */
  at: number;
  /**
   * What the learner recalled before logging, book closed (ADR-0038).
   * Left out when they wrote nothing, so older logs keep their shape.
   */
  r?: string;
}

/** The most a recall may hold. */
export const RECALL_MAX = 1000;

export interface Task {
  id: string;
  t: string;
  x: boolean;
}

export interface Application {
  id: string;
  d: string;
  co: string;
  role: string;
  ch: Channel;
  st: ApplicationStatus;
  /** Reached an interview at some point. */
  iv: boolean;
}

/** What can happen to an application, besides sending it (its `d`). */
export const JOB_EVENTS = [
  'ready',
  'wrote',
  'replied',
  'interview',
  'offer',
  'rejected',
  'noreply',
] as const;
export type JobEventKind = (typeof JOB_EVENTS)[number];

export interface JobEvent {
  /** The day, `YYYY-MM-DD`. */
  d: string;
  k: JobEventKind;
}

/**
 * What following an application up takes (ADR-0063). Kept beside
 * `Application`, not in it: an earlier version saves an application without
 * the fields it doesn't know. Whatever is empty is left out.
 */
export interface JobTrack {
  /** The ad's address. */
  u?: string;
  /** Who to write to: a name, an address, a phone number. */
  who?: string;
  /** The day of the next step, when the learner set one. */
  nx?: string;
  /** The name of the CV's file. The file stays on its device. */
  cv?: string;
  /** What happened, in the order it was noted. */
  ev?: JobEvent[];
}

/** The texts kept with an application, each a record of its own. */
export const JOB_TEXTS = ['ad', 'letter', 'answers', 'notes'] as const;
export type JobText = (typeof JOB_TEXTS)[number];
/** The most one of them may hold: about four pages. */
export const JOB_TEXT_MAX = 12_000;
/** The most events kept for one application. */
export const JOB_EVENTS_MAX = 40;

/** A text's key in `TrackState.jt`: `application:letter`. */
export function jobTextKey(id: string, kind: JobText): string {
  return `${id}:${kind}`;
}

export interface MyMaterial {
  id: string;
  s: number;
  t: string;
  u: string;
  k: MaterialType;
}

/** Append only: a tick is kept by the habit's id. */
export const HABITS = [
  'noai',
  'bug',
  'talk',
  'french',
  'mock',
  'contact',
] as const;
export type Habit = (typeof HABITS)[number];

export type MaterialStatus = 'doing' | 'done';

/** The plan's dates, moved to where the learner was on a day (ADR-0058). */
export interface Replan {
  /** The day they were moved, `YYYY-MM-DD`: the new dates count from it. */
  d: string;
  /** Plan hours done before that day. */
  h: number;
  /** Each gate's new target, phases 1 to 4. */
  g: string[];
  /** Plan hours due by each gate. */
  p: number[];
  /** The plan they were counted for (PLAN_VERSION); left out before 2. */
  v?: number;
  /**
   * The plan's own dates with a gate or more put on another day by hand
   * (ADR-0075): nothing was counted again, so `d` is the plan's first day.
   */
  hand?: true;
  /**
   * Every phase's gate and hours due, in order, once the phases aren't the
   * four the plan was built with (ADR-0076). `g` and `p` then hold what is
   * nearest to it in four, for a version that knows no others.
   */
  x?: PhaseDate[];
}

/** One phase's gate: its day, and the plan hours due by then. */
export interface PhaseDate {
  f: PhaseId;
  g: string;
  p: number;
}

/**
 * A phase as the learner changed it, or one they added (ADR-0076). One of
 * the plan's own keeps only what differs.
 */
export interface PhaseMark {
  name?: string;
  /** Its rank among the phases, like a skill's in its phase. */
  o?: number;
  /** The plan's phase was removed: what it held went to this one. */
  x?: PhaseId;
}

/** A check the learner wrote for a phase's gate (ADR-0076). */
export interface OwnCheck {
  f: PhaseId;
  t: string;
  /** The day it was ticked. */
  d?: string;
  /** No longer asked for; kept because it was ticked. */
  x?: true;
}

/** Where a skill is studied (ADR-0075). */
export interface Place {
  f: PhaseId;
  /**
   * Its rank in the phase, lowest first. Not a position: a skill put between
   * two others takes a number between theirs, so that only its own record
   * changes, and two devices can move two skills at once.
   */
  o: number;
}

/** A skill the learner added (ADR-0075). */
export interface OwnSkill {
  name: string;
  h: number;
}

/** The longest name a skill of their own may have. */
export const OWN_NAME_MAX = 60;
/** The longest name a phase may have. */
export const PHASE_NAME_MAX = 40;
/** The most phases a plan may have. */
export const PHASES_MAX = 10;
/** The longest check they may write. */
export const CHECK_MAX = 200;
/** The most hours a skill may take. */
export const SKILL_HOURS_MAX = 400;

/**
 * Everything the learner has entered. The shape is the single-page
 * tracker's, so a backup from it restores here unchanged. Maps keyed by a
 * number (a skill, a milestone's index) use the number as a string.
 */
export interface TrackState {
  v: 1;
  set: Settings;
  /** Estimates the learner changed, by skill. */
  est: Record<string, number>;
  /** The day each finished skill was marked done. */
  done: Record<string, string>;
  logs: LogEntry[];
  /** To-dos by day. */
  tasks: Record<string, Task[]>;
  /** Ticked milestones by index: the day ticked. */
  ms: Record<string, string>;
  /** Ticked gate checks by `phase-index`. */
  gc: Record<string, string>;
  /**
   * What the learner can do, ticked by `skill-index` (ADR-0059): the day.
   */
  can: Record<string, string>;
  /** By skill: 1 when the learner parked it, 0 when they brought it back. */
  park: Record<string, 0 | 1>;
  /** By skill: where the learner put it, when that isn't the plan's place. */
  pos: Record<string, Place>;
  /** Their own skills, by number (from OWN_FIRST). */
  own: Record<string, OwnSkill>;
  /** Phases they added or changed, by the phase's number (ADR-0076). */
  ph: Record<string, PhaseMark>;
  /** Gate checks they wrote, by id. */
  ck: Record<string, OwnCheck>;
  /** The plan's gate checks they don't want asked, by `phase-index`. */
  off: Record<string, 1>;
  /** Weekly habits by week number. */
  hab: Record<string, Partial<Record<Habit, boolean>>>;
  apps: Application[];
  /** Following each application up, by its id (ADR-0063). */
  jobs: Record<string, JobTrack>;
  /** The ad, the letter, the answers and the notes, by `jobTextKey`. */
  jt: Record<string, string>;
  /** The projected end each day it changed: a day, or `none`. */
  hist: Record<string, string>;
  /** Material status by id. */
  res: Record<string, MaterialStatus>;
  myres: MyMaterial[];
  /** Fluent Python chapters read: the day. */
  fp: Record<string, string>;
  /**
   * The page each PDF is open at, or the second a YouTube video was left
   * at, by material id (ADR-0036). New here: the
   * single-page tracker had no reader, so its backups restore with none.
   */
  pl: Record<string, number>;
  /**
   * Review cards with their schedule (ADR-0038). New here too: older
   * backups restore with none.
   */
  cards: Card[];
  /**
   * The learner's own dates, once they recalculated them (ADR-0058); null
   * for the plan's. New here too.
   */
  re: Replan | null;
  /**
   * The plan this was saved by. A version from before it leaves it out, and
   * drops what it doesn't know: seeing it gone is how that is noticed.
   */
  plan: typeof PLAN_VERSION;
  /**
   * The same for what a tracker can hold (DATA_VERSION). Apart from `plan`,
   * which also says which plan the learner's own dates were counted for.
   */
  ver: typeof DATA_VERSION;
  /** When anything last changed here (ms). */
  updated: number;
}

/**
 * Raised when the tracker holds something the version before it would drop:
 * 3 brought the follow-up of applications (ADR-0063), 4 the plan the
 * learner can change (ADR-0075), 5 its phases (ADR-0076).
 */
export const DATA_VERSION = 5;

export function defaultSettings(): Settings {
  return { wh: 25, days: [1, 1, 1, 1, 1, 0, 0], ov: {}, mode: 'auto', refm: 1 };
}

export function blankState(): TrackState {
  return {
    v: 1,
    set: defaultSettings(),
    est: {},
    done: {},
    logs: [],
    tasks: {},
    ms: {},
    gc: {},
    can: {},
    park: {},
    pos: {},
    own: {},
    ph: {},
    ck: {},
    off: {},
    hab: {},
    apps: [],
    jobs: {},
    jt: {},
    hist: {},
    res: {},
    myres: [],
    fp: {},
    pl: {},
    cards: [],
    re: null,
    plan: PLAN_VERSION,
    ver: DATA_VERSION,
    updated: 0,
  };
}

/** A material's id: the plan's (`fluent`) or one the learner added (`u…`). */
export function isMaterialId(id: unknown): id is string {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(id);
}

/** What a gate check of the plan is kept by: `phase-index`. */
const isCheckId = (id: string) => /^[1-4]-\d$/.test(id);

/** A page number in a PDF. */
export function isPage(page: unknown): page is number {
  return (
    Number.isInteger(page) &&
    (page as number) >= 1 &&
    (page as number) <= 100_000
  );
}

/** A link a page may open: https only, no quotes or spaces. */
export function isSafeUrl(url: unknown): url is string {
  return typeof url === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(url);
}

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 64;

const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.slice(0, max) : '';

const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value >= min &&
  value <= max;

/** The entries of a map whose values pass `keep`, each as `pick` returns it. */
function mapOf<T>(
  value: unknown,
  pick: (entry: unknown, key: string) => T | undefined,
  longestKey = 40,
): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObject(value)) return out;
  for (const [key, entry] of Object.entries(value)) {
    if (key.length > longestKey) continue;
    const picked = pick(entry, key);
    if (picked !== undefined) out[key] = picked;
  }
  return out;
}

const dayValue = (entry: unknown) => (isIsoDay(entry) ? entry : undefined);

export function normalizeSettings(value: unknown): Settings {
  const set = defaultSettings();
  if (!isObject(value)) return set;
  if (inRange(value['wh'], 1, 80)) set.wh = value['wh'];
  if (value['same'] === true) set.same = true;
  const days = value['days'];
  if (
    Array.isArray(days) &&
    days.length === 7 &&
    days.some((d) => d === 1 || d === true)
  ) {
    set.days = days.map((d) => (d === 1 || d === true ? 1 : 0));
  }
  set.ov = mapOf(value['ov'], (entry, key) =>
    /^\d{1,3}$/.test(key) &&
    (typeof entry === 'number' ||
      (typeof entry === 'string' && entry !== '')) &&
    inRange(Number(entry), 0, 80)
      ? Number(entry)
      : undefined,
  );
  const mode = value['mode'];
  if (mode === 'plan' || mode === 'recent' || mode === 'auto') set.mode = mode;
  if (inRange(value['refm'], 0, 10)) set.refm = value['refm'];
  return set;
}

export function normalizeLog(value: unknown): LogEntry | null {
  if (!isObject(value)) return null;
  const h = Number(value['h']);
  const s = Number(value['s']);
  if (!isId(value['id']) || !isIsoDay(value['d']) || !isSkillNumber(s))
    return null;
  if (!(h > 0 && h <= 24)) return null;
  const log: LogEntry = {
    id: value['id'],
    d: value['d'],
    s,
    h,
    n: text(value['n'], 500),
    at: Number(value['at']) || 0,
  };
  const r = text(value['r'], RECALL_MAX).trim();
  if (r) log.r = r;
  return log;
}

export function normalizeTask(value: unknown): Task | null {
  if (!isObject(value) || !isId(value['id'])) return null;
  const t = text(value['t'], 300).trim();
  return t ? { id: value['id'], t, x: value['x'] === true } : null;
}

export function normalizeApplication(value: unknown): Application | null {
  if (!isObject(value) || !isId(value['id']) || !isIsoDay(value['d'])) {
    return null;
  }
  const co = text(value['co'], 140).trim();
  if (!co) return null;
  const ch = value['ch'];
  const st = value['st'];
  const status = APPLICATION_STATUSES.some((s) => s.id === st)
    ? (st as ApplicationStatus)
    : 'applied';
  return {
    id: value['id'],
    d: value['d'],
    co,
    role: text(value['role'], 140).trim(),
    ch: typeof ch === 'string' && ch in CHANNELS ? (ch as Channel) : 'board',
    st: status,
    iv: value['iv'] === true || status === 'interview' || status === 'offer',
  };
}

/** An application's follow-up; null when nothing in it is worth keeping. */
export function normalizeJobTrack(value: unknown): JobTrack | null {
  if (!isObject(value)) return null;
  const track: JobTrack = {};
  if (isSafeUrl(value['u'])) track.u = value['u'].slice(0, 2000);
  const who = text(value['who'], 200).trim();
  if (who) track.who = who;
  if (isIsoDay(value['nx'])) track.nx = value['nx'];
  const cv = text(value['cv'], 200).trim();
  if (cv) track.cv = cv;
  const events = Array.isArray(value['ev']) ? value['ev'] : [];
  const ev = events
    .filter(
      (e): e is JobEvent =>
        isObject(e) &&
        isIsoDay(e['d']) &&
        JOB_EVENTS.includes(e['k'] as JobEventKind),
    )
    .map(({ d, k }) => ({ d, k }))
    .slice(-JOB_EVENTS_MAX);
  if (ev.length) track.ev = ev;
  return Object.keys(track).length ? track : null;
}

/** Texts by `jobTextKey`, without the blank ones. */
export function normalizeJobTexts(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isObject(value)) return out;
  for (const [key, entry] of Object.entries(value)) {
    const at = key.lastIndexOf(':');
    if (!isId(key.slice(0, at)) || at < 0) continue;
    if (!JOB_TEXTS.includes(key.slice(at + 1) as JobText)) continue;
    const words = text(entry, JOB_TEXT_MAX);
    if (words.trim()) out[key] = words;
  }
  return out;
}

export function normalizeMyMaterial(value: unknown): MyMaterial | null {
  if (!isObject(value) || !isId(value['id'])) return null;
  const t = text(value['t'], 140).trim();
  const s = Number(value['s']);
  if (!t || !isSafeUrl(value['u']) || !isSkillNumber(s)) return null;
  const k = value['k'];
  return {
    id: value['id'],
    s,
    t,
    u: value['u'].slice(0, 2000),
    k:
      typeof k === 'string' && k in MATERIAL_TYPES
        ? (k as MaterialType)
        : 'docs',
  };
}

/** A skill's place; the rank only has to be a number worth sorting by. */
function normalizePlace(value: unknown): Place | undefined {
  if (!isObject(value)) return undefined;
  const { f, o } = value;
  // A phase of their own may not have arrived yet.
  if (!isPhaseId(f)) return undefined;
  return inRange(o, -1e7, 1e7) ? { f, o } : undefined;
}

/** A phase they changed or added; undefined when it says nothing. */
function normalizePhase(value: unknown, n: PhaseId): PhaseMark | undefined {
  if (!isObject(value) || !isPhaseId(n)) return undefined;
  const mark: PhaseMark = {};
  const name = text(value['name'], PHASE_NAME_MAX).trim();
  if (name) mark.name = name;
  if (inRange(value['o'], -1e7, 1e7)) mark.o = value['o'];
  if (isOwnPhase(n)) {
    return name && mark.o !== undefined ? mark : undefined;
  }
  const { x } = value;
  if (isPhaseId(x) && x !== n) mark.x = x;
  return Object.keys(mark).length ? mark : undefined;
}

/** A gate check they wrote; undefined without its words. */
function normalizeOwnCheck(value: unknown): OwnCheck | undefined {
  if (!isObject(value)) return undefined;
  const t = text(value['t'], CHECK_MAX).trim();
  const { f } = value;
  if (!t || !isPhaseId(f)) return undefined;
  const check: OwnCheck = { f, t };
  if (isIsoDay(value['d'])) check.d = value['d'];
  if (value['x'] === true) check.x = true;
  return check;
}

/** Every phase's date, when they are in order; else undefined. */
function normalizePhaseDates(value: unknown): PhaseDate[] | undefined {
  if (!Array.isArray(value) || !value.length || value.length > 2 * PHASES_MAX)
    return undefined;
  const dates: PhaseDate[] = [];
  for (const entry of value) {
    if (!isObject(entry)) return undefined;
    const { f, g, p } = entry;
    if (!isPhaseId(f) || !isIsoDay(g) || !inRange(p, 0, 20_000))
      return undefined;
    const last = dates[dates.length - 1];
    if (last && (g < last.g || p < last.p)) return undefined;
    dates.push({ f, g, p });
  }
  return dates;
}

/** A skill they added; undefined without a name or its hours. */
function normalizeOwnSkill(value: unknown): OwnSkill | undefined {
  if (!isObject(value)) return undefined;
  const name = text(value['name'], OWN_NAME_MAX).trim();
  const { h } = value;
  return name && inRange(h, 0, SKILL_HOURS_MAX) ? { name, h } : undefined;
}

/** Moved dates that make sense: in order, with hours that only grow. */
export function normalizeReplan(value: unknown): Replan | null {
  if (!isObject(value) || !isIsoDay(value['d'])) return null;
  const { d, h, g, p } = value;
  if (!inRange(h, 0, 20_000)) return null;
  if (!Array.isArray(g) || !Array.isArray(p)) return null;
  if (g.length !== PHASES.length || p.length !== PHASES.length) return null;
  const days: string[] = [];
  const hours: number[] = [];
  for (let i = 0; i < PHASES.length; i++) {
    const day: unknown = g[i];
    const due: unknown = p[i];
    if (!isIsoDay(day) || !inRange(due, 0, 20_000)) return null;
    // ISO days sort as text.
    if (i > 0 && (day < days[i - 1] || due < hours[i - 1])) return null;
    days.push(day);
    hours.push(due);
  }
  if (days[days.length - 1] <= d) return null;
  const replan: Replan = { d, h, g: days, p: hours };
  if (inRange(value['v'], 2, 99)) replan.v = value['v'];
  if (value['hand'] === true) replan.hand = true;
  const x = normalizePhaseDates(value['x']);
  if (x && x[x.length - 1].g > d) replan.x = x;
  return replan;
}

/** One map, one list, one id: keeps the first of each id. */
function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => !seen.has(item.id) && !!seen.add(item.id));
}

function listOf<T extends { id: string }>(
  value: unknown,
  pick: (entry: unknown) => T | null,
): T[] {
  return Array.isArray(value)
    ? uniqueById(value.map(pick).filter((x): x is T => x !== null))
    : [];
}

/**
 * Any value as a valid state: a backup pasted in, a record from another
 * device, or what this device saved. Whatever doesn't fit is dropped.
 */
export function normalizeState(value: unknown): TrackState {
  const state = blankState();
  if (!isObject(value)) return state;
  state.set = normalizeSettings(value['set']);
  state.est = mapOf(value['est'], (entry, key) =>
    isSkillNumber(Number(key)) && inRange(entry, 0, SKILL_HOURS_MAX)
      ? entry
      : undefined,
  );
  state.done = mapOf(value['done'], (entry, key) =>
    isSkillNumber(Number(key)) ? dayValue(entry) : undefined,
  );
  state.logs = listOf(value['logs'], normalizeLog);
  state.tasks = mapOf(value['tasks'], (entry, key) => {
    if (!isIsoDay(key)) return undefined;
    const tasks = listOf(entry, normalizeTask);
    return tasks.length ? tasks : undefined;
  });
  state.ms = mapOf(value['ms'], (entry, key) =>
    /^\d{1,3}$/.test(key) ? dayValue(entry) : undefined,
  );
  state.gc = mapOf(value['gc'], (entry, key) =>
    isCheckId(key) ? dayValue(entry) : undefined,
  );
  state.can = mapOf(value['can'], (entry, key) =>
    /^\d{1,2}-\d{1,2}$/.test(key) && isSkillNumber(Number(key.split('-')[0]))
      ? dayValue(entry)
      : undefined,
  );
  state.park = mapOf(value['park'], (entry, key) =>
    isSkillNumber(Number(key)) && (entry === 0 || entry === 1)
      ? entry
      : undefined,
  );
  state.pos = mapOf(value['pos'], (entry, key) =>
    isSkillNumber(Number(key)) ? normalizePlace(entry) : undefined,
  );
  state.own = mapOf(value['own'], (entry, key) =>
    isOwnSkill(Number(key)) ? normalizeOwnSkill(entry) : undefined,
  );
  state.ph = mapOf(value['ph'], (entry, key) =>
    normalizePhase(entry, Number(key)),
  );
  state.ck = mapOf(value['ck'], (entry, key) =>
    isMaterialId(key) ? normalizeOwnCheck(entry) : undefined,
  );
  state.off = mapOf(value['off'], (entry, key) =>
    isCheckId(key) && entry === 1 ? entry : undefined,
  );
  state.hab = mapOf(value['hab'], (entry, key) => {
    if (!/^\d{1,3}$/.test(key) || !isObject(entry)) return undefined;
    const ticked: Partial<Record<Habit, boolean>> = {};
    for (const habit of HABITS) if (entry[habit] === true) ticked[habit] = true;
    return Object.keys(ticked).length ? ticked : undefined;
  });
  state.apps = listOf(value['apps'], normalizeApplication);
  // One whose application isn't here stays: on a sync, it can come first.
  state.jobs = mapOf(
    value['jobs'],
    (entry) => normalizeJobTrack(entry) ?? undefined,
    64,
  );
  state.jt = normalizeJobTexts(value['jt']);
  state.hist = mapOf(value['hist'], (entry, key) =>
    isIsoDay(key) && (entry === 'none' || isIsoDay(entry)) ? entry : undefined,
  );
  state.res = mapOf(value['res'], (entry) =>
    entry === 'doing' || entry === 'done' ? entry : undefined,
  );
  state.myres = listOf(value['myres'], normalizeMyMaterial);
  state.fp = mapOf(value['fp'], (entry, key) =>
    /^\d{1,2}$/.test(key) ? dayValue(entry) : undefined,
  );
  state.pl = mapOf(value['pl'], (entry, key) =>
    isMaterialId(key) && isPage(entry) ? entry : undefined,
  );
  state.cards = listOf(value['cards'], normalizeCard);
  state.re = normalizeReplan(value['re']);
  state.updated = Number(value['updated']) || 0;
  return state;
}

/** Whether pasted text is a backup of this tracker (or the page before it). */
export function parseBackup(raw: string): TrackState | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  return isObject(value) && Array.isArray(value['logs'])
    ? normalizeState(value)
    : null;
}

/** A short random id, unique enough for one learner's records. */
export function newId(now = Date.now()): string {
  const random =
    typeof crypto !== 'undefined' && 'getRandomValues' in crypto
      ? Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) =>
          b.toString(36).padStart(2, '0'),
        ).join('')
      : Math.random().toString(36).slice(2, 10);
  return now.toString(36) + random;
}
