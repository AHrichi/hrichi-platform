import { computed, inject, Injectable, signal } from '@angular/core';
import {
  DEFAULT_SITE_CONTENT,
  type SiteActivity,
} from '@ah/products/gabes/domain/site';
import { ParkSession } from '../../park/park-session';
import { SITE_ADMIN } from '../website/site-admin.token';
import { CalendarI18n } from './calendar-i18n';

/**
 * The activities' names, as the website has them. Someone without the
 * website's right gets the ones it started with; a name nobody knows any
 * more reads as its address does.
 */
@Injectable({ providedIn: 'root' })
export class CalendarActivities {
  private readonly i18n = inject(CalendarI18n);
  private readonly site = inject(SITE_ADMIN);
  private readonly session = inject(ParkSession);
  private readonly list = signal<readonly SiteActivity[]>(
    DEFAULT_SITE_CONTENT.activities,
  );
  private asked = false;

  readonly options = computed(() =>
    this.list()
      .filter((a) => a.visible)
      .map((a) => ({ value: a.slug, label: this.nameOf(a) })),
  );

  load(): void {
    if (this.asked || !this.session.can('site.manage')) return;
    this.asked = true;
    this.site.edition().then(
      (e) => this.list.set(e.draft.activities),
      () => (this.asked = false),
    );
  }

  names(slugs: readonly string[]): string {
    return slugs
      .map((slug) => {
        const known = this.list().find((a) => a.slug === slug);
        return known ? this.nameOf(known) : slug.replace(/-/g, ' ');
      })
      .join(this.i18n.lang() === 'ar' ? '، ' : ', ');
  }

  private nameOf(a: SiteActivity): string {
    return (
      a.name[this.i18n.lang()].trim() || a.name.fr || a.name.en || a.name.ar
    );
  }
}
