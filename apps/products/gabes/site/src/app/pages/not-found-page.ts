import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
} from '@angular/core';
import type { Lang } from '@ah/products/gabes/domain/site';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { NotFoundBlock } from '../ui/not-found-block';

@Component({
  selector: 'gs-not-found-page',
  imports: [NotFoundBlock],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<gs-not-found-block [lang]="lang()" />`,
})
export class NotFoundPage {
  readonly lang = input.required<Lang>();
  private readonly store = inject(SiteStore);
  private readonly meta = inject(PageMetaService);

  constructor() {
    effect(() => {
      const lang = this.lang();
      this.meta.set({
        lang,
        page: 'home',
        brand: this.store.content().brandName,
        title: UI[lang].notFound.title,
        description: UI[lang].notFound.body,
        noindex: true,
      });
    });
  }
}
