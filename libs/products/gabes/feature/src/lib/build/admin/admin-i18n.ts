import { computed, inject, Injectable } from '@angular/core';
import type { Lang } from '@ah/products/gabes/domain';
import { BuildI18n } from '../build-i18n';
import { ADMIN_AR } from './i18n/admin-copy.ar';
import { type AdminCopy, ADMIN_EN } from './i18n/admin-copy.en';
import { ADMIN_FR } from './i18n/admin-copy.fr';

const COPY: Readonly<Record<Lang, AdminCopy>> = {
  en: ADMIN_EN,
  fr: ADMIN_FR,
  ar: ADMIN_AR,
};

/** The action log's and the resources page's words; they load with them. */
@Injectable({ providedIn: 'root' })
export class AdminI18n {
  readonly build = inject(BuildI18n);
  readonly lang = this.build.lang;
  readonly t = computed(() => COPY[this.lang()]);

  /** "3 minutes ago", "yesterday", in the app's language. */
  ago(iso: string, now: Date): string {
    const seconds = (Date.parse(iso) - now.getTime()) / 1000;
    const format = new Intl.RelativeTimeFormat(this.build.app.locale(), {
      numeric: 'auto',
    });
    const abs = Math.abs(seconds);
    const r = (size: number) => Math.round(seconds / size);
    if (abs < 45) return format.format(0, 'minute');
    if (abs < 3600) return format.format(r(60), 'minute');
    if (abs < 86_400) return format.format(r(3600), 'hour');
    if (abs < 30 * 86_400) return format.format(r(86_400), 'day');
    if (abs < 365 * 86_400) return format.format(r(30 * 86_400), 'month');
    return format.format(r(365 * 86_400), 'year');
  }

  /** A size in the units people read: KB, MB or GB, decimal. */
  bytes(n: number): string {
    const t = this.t().resources;
    const d = (v: number, digits: number) => this.build.n(v, digits);
    if (n >= 1e9) return t.gigabytes(d(n / 1e9, 2));
    if (n >= 1e6) return t.megabytes(d(n / 1e6, n >= 1e8 ? 0 : 1));
    return t.kilobytes(d(Math.max(n, 0) / 1e3, 0));
  }
}

/** The words in every language, for the parity test. */
export const ADMIN_COPY = COPY;
