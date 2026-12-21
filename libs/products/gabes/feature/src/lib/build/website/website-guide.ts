import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AhButton } from '@ah/ui';
import { GUIDE_AR } from './i18n/website-guide.ar';
import { GUIDE_EN, type GuidePartId } from './i18n/website-guide.en';
import { GUIDE_FR } from './i18n/website-guide.fr';
import { WebsiteI18n } from './website-i18n';
import type { WebsiteTab } from './website-screen';

const GUIDES = { en: GUIDE_EN, fr: GUIDE_FR, ar: GUIDE_AR } as const;

/** Each part: the tab it is about and its tour step (`gabes-wizard.ts`). */
const PARTS: readonly {
  readonly id: GuidePartId;
  readonly tab: WebsiteTab | null;
  readonly step: string;
}[] = [
  { id: 'start', tab: null, step: 'website-publish' },
  { id: 'theme', tab: 'theme', step: 'website-seasons' },
  { id: 'layout', tab: 'layout', step: 'website-layout' },
  { id: 'texts', tab: 'texts', step: 'website-texts' },
  { id: 'activities', tab: 'activities', step: 'website-activities' },
  { id: 'offers', tab: 'offers', step: 'website-offers' },
  { id: 'events', tab: 'events', step: 'website-events' },
  { id: 'faq', tab: 'faq', step: 'website-faq' },
  { id: 'contact', tab: 'contact', step: 'website-contact' },
  { id: 'cinema', tab: 'cinema', step: 'website-cinema' },
  { id: 'after', tab: null, step: 'build-requests' },
];

/**
 * The Website page's guide: how to set up and run the public website, in
 * the order a first setup takes. Each part opens its tab; "Show me" starts
 * the tour at that part's step, which points at the real controls.
 */
@Component({
  selector: 'ga-website-guide',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './website-guide.html',
  styleUrls: ['../build.scss', './website-guide.scss'],
})
export class WebsiteGuide {
  private readonly copy = inject(WebsiteI18n);

  readonly openTab = output<WebsiteTab>();
  readonly showMe = output<{ step: string; opener: HTMLElement | null }>();

  protected readonly g = computed(() => GUIDES[this.copy.lang()]);
  protected readonly parts = computed(() =>
    PARTS.map((p) => ({ ...p, text: this.g().parts[p.id] })),
  );

  protected jump(id: string): void {
    document
      .getElementById(`guide-${id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
