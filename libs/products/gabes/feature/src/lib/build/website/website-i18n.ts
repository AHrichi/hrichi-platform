import { computed, inject, Injectable } from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import type { Lang } from '@ah/products/gabes/domain';
import { BuildI18n } from '../build-i18n';
import { WEBSITE_AR } from './i18n/website-copy.ar';
import { type WebsiteCopy, WEBSITE_EN } from './i18n/website-copy.en';
import { WEBSITE_FR } from './i18n/website-copy.fr';
import { TICKET_AR } from './i18n/ticket-copy.ar';
import { type TicketCopy, TICKET_EN } from './i18n/ticket-copy.en';
import { TICKET_FR } from './i18n/ticket-copy.fr';

const TICKETS: Readonly<Record<Lang, TicketCopy>> = {
  en: TICKET_EN,
  fr: TICKET_FR,
  ar: TICKET_AR,
};

const COPY: Readonly<Record<Lang, WebsiteCopy>> = {
  en: WEBSITE_EN,
  fr: WEBSITE_FR,
  ar: WEBSITE_AR,
};

/** The Website and Requests pages' words; they load with the pages. */
@Injectable({ providedIn: 'root' })
export class WebsiteI18n {
  readonly build = inject(BuildI18n);
  readonly lang = this.build.lang;
  readonly t = computed(() => COPY[this.lang()]);
  /** The ticket designer's words. */
  readonly tk = computed(() => TICKETS[this.lang()]);

  /** A failed call, said for the team. */
  failure(error: unknown): string {
    return this.t().errors[remoteErrorKind(error)];
  }

  /** A moment, short, in the app's language. */
  when(iso: string | null): string {
    if (!iso) return '';
    return new Intl.DateTimeFormat(
      this.lang() === 'ar' ? 'ar-TN' : this.lang(),
      {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Africa/Tunis',
      },
    ).format(new Date(iso));
  }

  day(day: string): string {
    return new Intl.DateTimeFormat(
      this.lang() === 'ar' ? 'ar-TN' : this.lang(),
      {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC',
      },
    ).format(new Date(`${day}T12:00:00Z`));
  }
}

/** The words in every language, for the parity test. */
export const WEBSITE_COPY = COPY;

/** The ticket designer's words in every language, for the parity test. */
export const TICKET_COPY = TICKETS;
