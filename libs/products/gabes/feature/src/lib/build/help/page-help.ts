import { computed, inject, Injectable } from '@angular/core';
import type { Lang } from '@ah/products/gabes/domain';
import { GabesI18n } from '../../i18n/gabes-i18n';
import { AREAS, pageAt } from '../app-areas';
import { PAGE_HELP_AR } from './i18n/page-help.ar';
import {
  type HelpKey,
  PAGE_HELP_EN,
  type PageHelpCopy,
} from './i18n/page-help.en';
import { PAGE_HELP_FR } from './i18n/page-help.fr';

export const PAGE_HELP: Readonly<Record<Lang, PageHelpCopy>> = {
  en: PAGE_HELP_EN,
  fr: PAGE_HELP_FR,
  ar: PAGE_HELP_AR,
};

/** What the "?" explains at this address: its page, or its area's own. */
export function helpKeyAt(url: string): HelpKey | null {
  const path = url.split(/[?#]/)[0] ?? '';
  const area = AREAS.find((a) => a.path === path);
  if (area) return area.key === 'today' ? 'home' : area.key;
  return pageAt(url)?.key ?? null;
}

/** Each page's one line and its three steps, in the app's language. */
@Injectable({ providedIn: 'root' })
export class PageHelp {
  private readonly app = inject(GabesI18n);
  readonly lang = this.app.lang;
  readonly t = computed(() => PAGE_HELP[this.app.lang()]);
}
