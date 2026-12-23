import { computed, inject, Injectable, signal } from '@angular/core';
import type { Lang, StaffMember, WorkTask } from '@ah/products/gabes/domain';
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

  guideTitle(id: string | null): string | null {
    if (!id) return null;
    const p = procedureById(id);
    return p ? this.build.local(p.title) : null;
  }

  time(iso: string): string {
    return `${this.build.day(iso.slice(0, 10))} ${this.build.app.time(iso)}`;
  }
}
