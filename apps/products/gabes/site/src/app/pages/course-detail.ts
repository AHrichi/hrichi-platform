import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import {
  formatDinars,
  type Lang,
  linesOf,
  type Localized,
  paragraphs,
  pathOf,
  type PublicCourse,
  text,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import { SiteStore } from '../data/site-store';
import { COURSES } from '../i18n/courses-copy';
import { UI } from '../i18n/ui-copy';
import { ActivityArt } from '../ui/activity-art';
import { Icon } from '../ui/icon';
import { PageHead } from '../ui/page-head';
import { CourseForm } from './course-form';
import { longDay } from './page-kit';

/**
 * One course (ADR-0056): what the owner wrote about it, its price, and the
 * form to ask for it. A part the owner left empty isn't shown.
 */
@Component({
  selector: 'gs-course-detail',
  imports: [ActivityArt, CourseForm, Icon, PageHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './course-detail.html',
  styleUrls: ['./detail-page.scss', './course-detail.scss'],
})
export class CourseDetail {
  readonly lang = input.required<Lang>();
  readonly course = input.required<PublicCourse>();

  private readonly store = inject(SiteStore);
  private readonly form = viewChild.required(CourseForm);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly copy = computed(() => COURSES[this.lang()]);
  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());

  protected readonly trail = computed(() => {
    const lang = this.lang();
    return [
      { name: this.ui().crumbs.home, path: pathOf(lang, 'home') },
      { name: this.copy().title, path: pathOf(lang, 'courses') },
      {
        name: this.t(this.course().title),
        path: pathOf(lang, 'courses', this.course().slug),
      },
    ];
  });
  protected readonly about = computed(() =>
    paragraphs(this.t(this.course().body.about)),
  );
  protected readonly lists = computed(() => {
    const b = this.course().body;
    const c = this.copy();
    return [
      { title: c.learn, items: linesOf(this.t(b.learn)) },
      { title: c.audience, items: linesOf(this.t(b.audience)) },
      { title: c.bring, items: linesOf(this.t(b.bring)) },
    ].filter((l) => l.items.length);
  });
  protected readonly facts = computed(() => {
    const c = this.course();
    const t = this.copy();
    const ui = this.ui().common;
    const next = c.sessions.find((s) => s.placesLeft > 0);
    return [
      next ? t.next(longDay(next.startsOn, this.lang())) : t.toAgree,
      c.body.durationMinutes === null
        ? ''
        : ui.duration(c.body.durationMinutes),
      c.body.minAge === null ? '' : ui.minAge(c.body.minAge),
      c.body.instructor.trim() ? t.instructor(c.body.instructor.trim()) : '',
    ].filter(Boolean);
  });
  protected readonly prices = computed(() => {
    const c = this.course();
    const money = (m: number) => formatDinars(m, this.lang());
    const t = this.copy();
    const out: string[] = [];
    if (c.personMillimes !== null) out.push(t.person(money(c.personMillimes)));
    if (c.groupMillimes !== null) {
      out.push(t.group(money(c.groupMillimes), c.maxPeople));
    }
    return out;
  });
  protected readonly whatsapp = computed(() =>
    whatsAppLink(
      this.store.content().contact.whatsapp,
      this.t(this.course().title),
    ),
  );

  protected toForm(): void {
    this.form().show();
  }
}
