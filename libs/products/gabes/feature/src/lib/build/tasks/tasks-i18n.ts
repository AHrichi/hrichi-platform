import { computed, inject, Injectable, signal } from '@angular/core';
import {
  type BuildTask,
  type Lang,
  type StaffMember,
  type TaskConflict,
  taskEnd,
  type WorkTask,
} from '@ah/products/gabes/domain';
import { isolate } from '../../i18n/isolate';
import { procedureById } from '@ah/products/gabes/domain/howto';
import { ParkSession } from '../../park/park-session';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { TASKS_AR } from './i18n/tasks-copy.ar';
import { type TasksCopy, TASKS_EN } from './i18n/tasks-copy.en';
import { TASKS_FR } from './i18n/tasks-copy.fr';

const COPY: Readonly<Record<Lang, TasksCopy>> = {
  en: TASKS_EN,
  fr: TASKS_FR,
  ar: TASKS_AR,
};

/** The words in every language, for the parity test. */
export const TASKS_COPY = COPY;

/** The lengths a task can be planned for, in minutes. */
export const TASK_LENGTHS: readonly number[] = [
  15, 30, 45, 60, 90, 120, 180, 240, 360, 480,
];

/**
 * What the task pages share (ADR-0054): their words, the team's names (any
 * active staff member may read the list) and how a task is said.
 */
@Injectable({ providedIn: 'root' })
export class TasksI18n {
  readonly build = inject(BuildI18n);
  private readonly store = inject(BuildStore);
  private readonly session = inject(ParkSession);
  private readonly remote = inject(PARK_REMOTE);
  readonly lang = this.build.lang;
  readonly t = computed(() => COPY[this.lang()]);

  /** The active team, by name; empty until loaded or when offline. */
  readonly staff = signal<readonly StaffMember[]>([]);
  private loading: Promise<void> | null = null;

  /** Who uses this phone: their staff id, or the demo's first member. */
  readonly me = computed(
    () =>
      this.session.me()?.staffId ??
      (this.store.demo ? (this.staff()[0]?.id ?? null) : null),
  );

  loadStaff(): Promise<void> {
    this.loading ??= this.remote
      .staffList()
      .then((all) => this.staff.set(all.filter((s) => s.active)))
      .catch(() => {
        // Offline: names wait for the next visit; ids still work.
        this.loading = null;
      });
    return this.loading;
  }

  nameOf(id: string | null): string {
    const t = this.t();
    if (id === null) return t.someone;
    if (id === this.me()) return t.you;
    return this.staff().find((s) => s.id === id)?.fullName ?? t.someone;
  }

  people(task: WorkTask): string {
    if (task.people.length === 0) return this.t().anyone;
    return this.build.app.list(task.people.map((id) => this.nameOf(id)));
  }

  /** "08:30–10:00", "08:30", or "During the day". */
  when(task: WorkTask, end: string | null): string {
    if (task.start === null) return this.t().allDay;
    return end ? `${task.start}–${end}` : task.start;
  }

  duration(minutes: number): string {
    const f = this.t().form;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const parts = [
      h > 0 ? f.hours(this.build.n(h, 0)) : '',
      m > 0 ? f.mins(this.build.n(m, 0)) : '',
    ].filter(Boolean);
    return parts.join(' ');
  }

  /** Where, in words: the element's and palm's codes, then the place. */
  where(task: WorkTask): string {
    const s = this.store.state();
    const element = task.elementId ? s.elements.get(task.elementId) : null;
    const palm = task.palmId ? s.palms.get(task.palmId) : null;
    return [element?.code, palm?.code, task.where.trim()]
      .filter(Boolean)
      .join(' · ');
  }

  /** Another task's hours, with its day when it isn't this one's. */
  private hours(other: WorkTask, task: WorkTask): string {
    const time = other.start ? this.when(other, taskEnd(other)) : '';
    const day = other.day === task.day ? '' : this.build.day(other.day);
    return [day, time].filter(Boolean).join(', ') || this.t().allDay;
  }

  /** The kinds of work, in words. */
  works(kinds: readonly BuildTask[]): string {
    const names = this.build.t().weather.tasks;
    return this.build.app.list(kinds.map((k) => names[k]));
  }

  itemName(id: string): string {
    const item = this.store.state().items.get(id);
    return item ? this.build.local(item.name) : '';
  }

  /** What another task takes from this one's hours: "Busy: …". */
  busy(other: WorkTask, task: WorkTask): string {
    return this.t().checks.busy(isolate(other.title), this.hours(other, task));
  }

  /** What is wrong, in a line, after its name (ADR-0057). */
  conflict(task: WorkTask, c: TaskConflict): string {
    const t = this.t().checks;
    const build = this.build.t();
    const n = (v: number) => this.build.n(v, 2);
    const s = this.store.state();
    const where = () =>
      isolate((task.elementId && s.elements.get(task.elementId)?.code) || '');
    switch (c.kind) {
      case 'person':
        return t.person(
          this.build.app.list(c.people.map((p) => isolate(this.nameOf(p)))),
          isolate(c.other.title),
          this.hours(c.other, task),
        );
      case 'place':
        return t.place(
          isolate(this.where({ ...task, where: '' })),
          isolate(c.other.title),
          this.hours(c.other, task),
        );
      case 'tool':
        return t.tool(this.itemName(c.itemId), n(c.needed), n(c.have));
      case 'order':
        return t.order(isolate(c.other.title), this.hours(c.other, task));
      case 'weather': {
        const reasons = build.weather.reasons;
        return t.weather(
          this.works(c.work),
          this.build.app.list(c.reasons.map((r) => reasons[r])),
          c.from,
          c.to,
        );
      }
      case 'material':
        return t.material(this.itemName(c.itemId), n(c.needed), n(c.have));
      case 'permit':
        return t.permit(build.safety.kinds[c.permit]);
      case 'palm':
        return t.palm(
          this.build.app.list(
            c.palmIds.map((id) => isolate(s.palms.get(id)?.code ?? '?')),
          ),
        );
      case 'closed':
        return t.closed(
          where(),
          this.build.app.list(c.why.map((w) => t.why[w])),
        );
    }
  }

  /** The page where it is put right; null when the task itself is. */
  conflictLink(c: TaskConflict): {
    readonly text: string;
    readonly path: string;
    readonly query?: Readonly<Record<string, string>>;
  } | null {
    const text = this.t().checks.links;
    switch (c.kind) {
      case 'permit':
        return {
          text: text.permit,
          path: '/guides/safety',
          query: { tab: 'permits' },
        };
      case 'weather':
        return {
          text: text.weather,
          path: '/tools/weather',
          query: { task: c.work[0] ?? 'height' },
        };
      case 'material':
      case 'tool':
        return { text: text[c.kind], path: '/tools/stock' };
      case 'palm':
        return { text: text.palm, path: '/site/palms' };
      case 'closed':
        return { text: text.closed, path: '/site/elements' };
      default:
        return null;
    }
  }

  guideTitle(id: string | null): string | null {
    if (!id) return null;
    const p = procedureById(id);
    return p ? this.build.local(p.title) : null;
  }

  time(iso: string): string {
    return `${this.build.day(iso.slice(0, 10))} ${this.build.app.time(iso)}`;
  }
}
