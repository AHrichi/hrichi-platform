import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { type HubArea, pagesIn } from '../app-areas';
import { BuildI18n } from '../build-i18n';
import { PageLead } from '../help/page-lead';
import { PageTiles } from './page-tiles';

/**
 * An area's own page (Site, Guides, Tools): what the area is for, and a
 * tile into each of its pages. The bottom bar on a phone opens it.
 */
@Component({
  selector: 'ga-area-screen',
  imports: [PageLead, PageTiles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let a = i18n.t().areas[area()];
    <h1>{{ a.title }}</h1>
    <ga-lead [page]="area()" />
    <ga-page-tiles [pages]="pages()" [label]="a.title" />
  `,
  styleUrl: '../build.scss',
})
export class AreaScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly area = toSignal(
    inject(ActivatedRoute).data.pipe(map((d) => d['area'] as HubArea)),
    { initialValue: 'site' as HubArea },
  );
  protected readonly pages = computed(() => pagesIn(this.area()));
}
