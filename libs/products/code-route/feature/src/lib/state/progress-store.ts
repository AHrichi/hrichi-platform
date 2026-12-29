import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { APP_MODE } from '@ah/platform/app-mode';
import {
  CHAPTERS,
  type ExamResult,
  type Fault,
  FAULTS,
  keepMarks,
  type LessonId,
  LESSON_IDS,
  type Mark,
  rulesOf,
  type Skill,
  SKILLS,
  skillScore,
  type VehicleId,
  vehicleOf,
  VEHICLES,
  weakestSkill,
  withFaults,
} from '@ah/products/code-route/domain';

export type CameraView = 'cockpit' | 'chase' | 'top';
export const VIEWS: readonly CameraView[] = ['cockpit', 'chase', 'top'];

export interface LessonRecord {
  /** The best accuracy, from 0 to 1. */
  readonly best: number;
  readonly times: number;
}

/** A filmed exam's sheet: a choice per question, and the ones marked wrong. */
export interface AnswerSheet {
  readonly answers: Readonly<Record<string, number>>;
  readonly wrong: readonly number[];
}

export interface Progress {
  /** Rules marked as known, by id. */
  readonly known: readonly string[];
  /** Questions missed, by id, oldest first. */
  readonly mistakes: readonly string[];
  readonly exams: readonly ExamResult[];
  readonly marks: readonly Mark[];
  /** Days with something done, as `YYYY-MM-DD`. */
  readonly days: readonly string[];
  readonly lessons: Readonly<Partial<Record<LessonId, LessonRecord>>>;
  readonly sheets: Readonly<Record<string, AnswerSheet>>;
  readonly car: VehicleId;
  /** The faults chosen for the car, or null for its own. */
  readonly faults: readonly Fault[] | null;
  readonly easyClutch: boolean;
  readonly sound: boolean;
  readonly view: CameraView;
}

export const BLANK: Progress = {
  known: [],
  mistakes: [],
  exams: [],
  marks: [],
  days: [],
  lessons: {},
  sheets: {},
  car: 'hatch',
  faults: null,
  easyClutch: true,
  sound: true,
  view: 'chase',
};

const EXAMS_KEPT = 30;
const DAYS_KEPT = 60;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const strings = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
const objects = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter(isObject) : [];

/** Takes what is stored as it comes, and keeps only what makes sense. */
export function readProgress(raw: unknown): Progress {
  if (!isObject(raw)) return BLANK;
  const flag = (key: string, fallback: boolean): boolean =>
    typeof raw[key] === 'boolean' ? (raw[key] as boolean) : fallback;
  const lessons = isObject(raw['lessons']) ? raw['lessons'] : {};
  const sheets = isObject(raw['sheets']) ? raw['sheets'] : {};
  return {
    known: strings(raw['known']),
    mistakes: strings(raw['mistakes']),
    exams: objects(raw['exams']).filter(
      (e) =>
        typeof e['right'] === 'number' &&
        typeof e['total'] === 'number' &&
        typeof e['at'] === 'number' &&
        ['practice', 'exam', 'survival'].includes(String(e['mode'])),
    ) as unknown as ExamResult[],
    marks: objects(raw['marks']).filter(
      (m) =>
        SKILLS.includes(m['skill'] as Skill) && typeof m['right'] === 'boolean',
    ) as unknown as Mark[],
    days: strings(raw['days']),
    lessons: Object.fromEntries(
      Object.entries(lessons).filter(
        ([id, record]) =>
          LESSON_IDS.includes(id as LessonId) &&
          isObject(record) &&
          typeof record['best'] === 'number' &&
          typeof record['times'] === 'number',
      ),
    ) as Progress['lessons'],
    sheets: Object.fromEntries(
      Object.entries(sheets).filter(
        ([, sheet]) =>
          isObject(sheet) &&
          isObject(sheet['answers']) &&
          Array.isArray(sheet['wrong']),
      ),
    ) as unknown as Progress['sheets'],
    car: VEHICLES.find((v) => v.id === raw['car'])?.id ?? BLANK.car,
    faults: Array.isArray(raw['faults'])
      ? FAULTS.filter((f) => (raw['faults'] as unknown[]).includes(f))
      : null,
    easyClutch: flag('easyClutch', BLANK.easyClutch),
    sound: flag('sound', BLANK.sound),
    view: VIEWS.find((view) => view === raw['view']) ?? BLANK.view,
  };
}

const dayOf = (at: Date): string =>
  [at.getFullYear(), at.getMonth() + 1, at.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');

/** Days in a row up to today, or up to yesterday while today is open. */
export function daysInARow(days: readonly string[], now: Date): number {
  const done = new Set(days);
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  if (!done.has(dayOf(day))) day.setDate(day.getDate() - 1);
  let count = 0;
  while (done.has(dayOf(day))) {
    count++;
    day.setDate(day.getDate() - 1);
  }
  return count;
}

/** All rules there are to know: the course's sections of rules. */
export const RULE_COUNT = CHAPTERS.reduce(
  (sum, chapter) => sum + rulesOf(chapter).length,
  0,
);

/**
 * What the learner has done, on this device only. Inside the portfolio the
 * demo keeps its own, apart from the installed app's.
 */
@Injectable({ providedIn: 'root' })
export class ProgressStore {
  private readonly key =
    inject(APP_MODE) === 'embedded-demo'
      ? 'code-route.demo.v1'
      : 'code-route.v1';
  private readonly state = signal<Progress>(this.load());

  readonly known = computed(() => new Set(this.state().known));
  readonly mistakes = computed(() => this.state().mistakes);
  readonly exams = computed(() => this.state().exams);
  readonly lessons = computed(() => this.state().lessons);
  readonly easyClutch = computed(() => this.state().easyClutch);
  readonly sound = computed(() => this.state().sound);
  readonly view = computed(() => this.state().view);
  readonly streak = computed(() => daysInARow(this.state().days, new Date()));
  readonly drives = computed(() =>
    Object.values(this.lessons()).reduce((sum, l) => sum + (l?.times ?? 0), 0),
  );

  readonly scores = computed(() =>
    SKILLS.map((skill) => skillScore(skill, this.state().marks)),
  );
  /** Over every kept decision; null before the first one. */
  readonly accuracy = computed(() => {
    const { marks } = this.state();
    return marks.length
      ? marks.filter((mark) => mark.right).length / marks.length
      : null;
  });
  readonly weakest = computed(() => weakestSkill(this.state().marks));

  /** The car as it is driven: with its own faults, or the chosen ones. */
  readonly vehicle = computed(() => {
    const { car, faults } = this.state();
    const vehicle = vehicleOf(car);
    return faults ? withFaults(vehicle, faults) : vehicle;
  });

  constructor() {
    // The same learner in another tab: the newest save counts.
    const follow = (event: StorageEvent): void => {
      if (event.key === this.key) this.state.set(this.load());
    };
    globalThis.addEventListener?.('storage', follow);
    inject(DestroyRef).onDestroy(() =>
      globalThis.removeEventListener?.('storage', follow),
    );
  }

  private load(): Progress {
    try {
      return readProgress(JSON.parse(localStorage.getItem(this.key) ?? 'null'));
    } catch {
      return BLANK;
    }
  }

  private change(next: Partial<Progress>): void {
    this.state.update((state) => ({ ...state, ...next }));
    try {
      localStorage.setItem(this.key, JSON.stringify(this.state()));
    } catch {
      // Storage refused or full: it still counts until the page closes.
    }
  }

  private today(): Pick<Progress, 'days'> {
    const day = dayOf(new Date());
    const { days } = this.state();
    return {
      days: days.includes(day) ? days : [...days, day].slice(-DAYS_KEPT),
    };
  }

  setKnown(rule: string, known: boolean): void {
    const rest = this.state().known.filter((id) => id !== rule);
    this.change({ known: known ? [...rest, rule] : rest, ...this.today() });
  }

  /** A missed question comes back until it is answered right. */
  answered(question: string, right: boolean): void {
    const rest = this.state().mistakes.filter((id) => id !== question);
    this.change({ mistakes: right ? rest : [...rest, question] });
  }

  finishedExam(result: ExamResult): void {
    this.change({
      exams: [...this.state().exams, result].slice(-EXAMS_KEPT),
      ...this.today(),
    });
  }

  addMarks(marks: readonly Mark[]): void {
    this.change({
      marks: keepMarks(this.state().marks, marks),
      ...this.today(),
    });
  }

  finishedLesson(id: LessonId, accuracy: number | null): void {
    const before = this.state().lessons[id];
    this.change({
      lessons: {
        ...this.state().lessons,
        [id]: {
          best: Math.max(before?.best ?? 0, accuracy ?? 0),
          times: (before?.times ?? 0) + 1,
        },
      },
    });
  }

  sheet(exam: string): AnswerSheet {
    return this.state().sheets[exam] ?? { answers: {}, wrong: [] };
  }
  setSheet(exam: string, sheet: AnswerSheet): void {
    this.change({ sheets: { ...this.state().sheets, [exam]: sheet } });
  }

  chooseCar(car: VehicleId): void {
    this.change({ car, faults: null });
  }
  setFault(fault: Fault, on: boolean): void {
    const now = this.vehicle().faults.filter((f) => f !== fault);
    this.change({ faults: on ? [...now, fault] : now });
  }
  resetFaults(): void {
    this.change({ faults: null });
  }

  set(choice: Partial<Pick<Progress, 'easyClutch' | 'sound' | 'view'>>): void {
    this.change(choice);
  }

  /** Forgets what was learnt; the car and the settings stay. */
  erase(): void {
    const { known, mistakes, exams, marks, days, lessons, sheets } = BLANK;
    this.change({ known, mistakes, exams, marks, days, lessons, sheets });
  }
}
