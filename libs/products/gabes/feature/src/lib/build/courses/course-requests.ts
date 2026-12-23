import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import type { CourseRequestChange } from '@ah/products/gabes/data-access';
import {
  courseName,
  type CourseRequest,
  type CourseRequestStatus,
  type CourseSession,
  datesFor,
  sessionCounts,
} from '@ah/products/gabes/domain';
import { whatsAppLink } from '@ah/products/gabes/domain/site';
import { AhBadge, AhButton, type BadgeVariant } from '@ah/ui';
import { RefCard } from '../search/ref-card';
import { CourseStore } from './course-store';
import { COURSES_COPY, CoursesI18n, sessionWhen } from './courses-i18n';
import { GuestForm } from './guest-form';
import { SessionForm } from './session-form';

const VARIANT: Readonly<Record<CourseRequestStatus, BadgeVariant>> = {
  new: 'accent',
  confirmed: 'success',
  declined: 'neutral',
};
/** Those to answer first, then who comes, then who doesn't. */
const ORDER: Readonly<Record<CourseRequestStatus, number>> = {
  new: 0,
  confirmed: 1,
  declined: 2,
};

/** What is open inside a card: one thing at a time, on one card. */
interface Open {
  readonly id: string;
  readonly what: 'dates' | 'plan' | 'change';
}

/**
 * Who asked for a course (ADR-0056): answer, give a date or plan one for
 * them, mark paid. The same cards on a date's page and in the list of who
 * waits for one.
 */
@Component({
  selector: 'ga-course-requests',
  imports: [AhBadge, AhButton, GuestForm, RefCard, SessionForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './course-requests.html',
  styleUrls: ['../build.scss', '../camps/camps.scss', './courses.scss'],
})
export class CourseRequests {
  protected readonly i18n = inject(CoursesI18n);
  protected readonly store = inject(CourseStore);

  readonly requests = input.required<readonly CourseRequest[]>();
  /** The date they are on; null: they wait for one. */
  readonly session = input<CourseSession | null>(null);

  protected readonly open = signal<Open | null>(null);
  protected readonly message = signal<{
    readonly text: string;
    readonly link: string | null;
  } | null>(null);
  private readonly notes = signal<Readonly<Record<string, string>>>({});

  protected readonly rows = computed(() =>
    [...this.requests()].sort(
      (a, b) =>
        ORDER[a.status] - ORDER[b.status] ||
        a.createdAt.localeCompare(b.createdAt),
    ),
  );

  protected variant(r: CourseRequest): BadgeVariant {
    return VARIANT[r.status];
  }

  protected course(r: CourseRequest): string {
    return this.i18n.name(this.store.byId().get(r.courseId));
  }

  protected isOpen(r: CourseRequest, what: Open['what']): boolean {
    const o = this.open();
    return o?.id === r.id && o.what === what;
  }

  protected toggle(r: CourseRequest, what: Open['what']): void {
    this.message.set(null);
    this.open.set(this.isOpen(r, what) ? null : { id: r.id, what });
  }

  /** What they wished for, or the date that was called off. */
  protected wish(r: CourseRequest): string {
    const t = this.i18n.t();
    const was = r.sessionId
      ? this.store.sessions().find((s) => s.id === r.sessionId)
      : null;
    if (was) return t.folk.calledOff(this.i18n.span(was));
    if (r.wishDay) {
      return t.folk.wish(
        this.i18n.list([this.i18n.day(r.wishDay), t.slots[r.slot]]),
      );
    }
    return r.slot === 'any' ? '' : t.folk.wish(t.slots[r.slot]);
  }

  protected dates(r: CourseRequest) {
    return datesFor(r, this.store.sessions(), this.store.today()).map((s) => {
      const left = sessionCounts(s, this.store.requests(), []).placesLeft;
      return { session: s, left, enough: left >= r.people };
    });
  }

  protected async giveDate(
    r: CourseRequest,
    session: CourseSession,
  ): Promise<void> {
    const done = await this.store.run(() =>
      this.store.remote.changeRequest(r.id, {
        sessionId: session.id,
        status: 'confirmed',
      }),
    );
    if (done) this.told(r, session);
  }

  protected planned(r: CourseRequest, sessionId: string): void {
    const session = this.store.sessions().find((s) => s.id === sessionId);
    if (session) this.told(r, session);
  }

  protected change(
    r: CourseRequest,
    change: CourseRequestChange,
  ): Promise<boolean> {
    this.message.set(null);
    return this.store.run(() => this.store.remote.changeRequest(r.id, change));
  }

  protected async confirm(r: CourseRequest): Promise<void> {
    const session = this.session();
    if ((await this.change(r, { status: 'confirmed' })) && session) {
      this.told(r, session);
    }
  }

  protected setPaid(r: CourseRequest): Promise<boolean> {
    return this.change(r, {
      paidAt: r.paidAt ? null : new Date().toISOString(),
    });
  }

  protected value(event: Event): string {
    return (event.target as HTMLTextAreaElement).value;
  }

  protected noteOf(r: CourseRequest): string {
    return this.notes()[r.id] ?? r.staffNote;
  }

  protected setNote(id: string, event: Event): void {
    const v = this.value(event);
    this.notes.update((all) => ({ ...all, [id]: v }));
  }

  protected async saveNote(r: CourseRequest): Promise<void> {
    if (await this.change(r, { staffNote: this.noteOf(r).trim() })) {
      this.notes.update((all) =>
        Object.fromEntries(Object.entries(all).filter(([k]) => k !== r.id)),
      );
    }
  }

  /** WhatsApp, in their language: where their request stands. */
  protected reply(r: CourseRequest): string | null {
    const words = COURSES_COPY[r.lang].folk;
    const course = this.titleFor(r);
    const session = this.session();
    if (!session) return whatsAppLink(r.phone, words.replyAsk(r.name, course));
    const when = sessionWhen(r.lang, session);
    return whatsAppLink(
      r.phone,
      r.status === 'confirmed'
        ? words.replyConfirmed(r.name, course, when, r.ref)
        : words.replyNew(r.name, course, when),
    );
  }

  /** Confirmed: said here, with the message to send them. */
  private told(r: CourseRequest, session: CourseSession): void {
    this.open.set(null);
    this.message.set({
      text: this.i18n.t().folk.done(r.name, this.i18n.when(session)),
      link: whatsAppLink(
        r.phone,
        COURSES_COPY[r.lang].folk.replyConfirmed(
          r.name,
          this.titleFor(r),
          sessionWhen(r.lang, session),
          r.ref,
        ),
      ),
    });
  }

  private titleFor(r: CourseRequest): string {
    const course = this.store.byId().get(r.courseId);
    return course ? courseName(course.title, r.lang) : '';
  }
}
