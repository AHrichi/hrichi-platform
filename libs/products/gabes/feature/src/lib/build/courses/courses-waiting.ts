import { computed, inject, Injectable, signal } from '@angular/core';
import { ParkSession } from '../../park/park-session';
import { COURSE_REMOTE } from './course-remote.token';

/**
 * How many people wait for a course date. They are on no day, so the
 * calendar can't show them: Today says it, and the Visitors tab counts them.
 */
@Injectable({ providedIn: 'root' })
export class CoursesWaiting {
  private readonly remote = inject(COURSE_REMOTE);
  private readonly session = inject(ParkSession);

  private readonly known = signal(0);
  readonly count = computed(() =>
    this.session.can('courses.manage') ? this.known() : 0,
  );

  async look(): Promise<void> {
    if (!this.session.can('courses.manage')) return;
    try {
      this.known.set(await this.remote.waiting());
    } catch {
      // No signal: the last count stays until the next look.
    }
  }

  /** The courses' own pages just read them all. */
  set(count: number): void {
    this.known.set(count);
  }
}
