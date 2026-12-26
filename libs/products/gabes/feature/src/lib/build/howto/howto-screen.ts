import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { foldForSearch, type Lang } from '@ah/products/gabes/domain';
import {
  TUTORIAL_TOPICS,
  type TutorialTopic,
  tutorialsFor,
} from '@ah/products/gabes/domain/howto';
import { AhTabs } from '@ah/ui';
import { map } from 'rxjs';
import { BuildI18n } from '../build-i18n';
import { LANG_NAMES, VideoCard } from '../shared/video-card';
import { PageLead } from '../help/page-lead';
import { inParts, More } from '../shared/in-parts';
import { AppVideoList } from './app-video-list';
import { AppVideosI18n } from './app-videos-i18n';

type Tab = 'app' | 'build';

/**
 * How-to videos, in two tabs. The app and the website: our own, on running
 * the visitors' side, each on a page of its own (`WatchScreen`). Building
 * work (ADR-0037): other people's YouTube videos on using the tools and
 * staying safe at height, by topic, in the reader's language first. They
 * show the general way; the maker and a real course win.
 */
@Component({
  selector: 'ga-howto-screen',
  imports: [AhTabs, AppVideoList, More, PageLead, RouterLink, VideoCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './howto-screen.html',
  styleUrls: ['../build.scss', './howto-screen.scss'],
})
export class HowtoScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly appVideos = inject(AppVideosI18n);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly asked = toSignal(
    this.route.queryParamMap.pipe(map((q) => q.get('tab'))),
  );
  protected readonly tab = computed<Tab>(() =>
    this.asked() === 'build' ? 'build' : 'app',
  );
  protected readonly tabs = computed(() => {
    const t = this.appVideos.t().tabs;
    return [
      { id: 'app' as Tab, label: t.app },
      { id: 'build' as Tab, label: t.build },
    ];
  });

  protected readonly topics = TUTORIAL_TOPICS;
  protected readonly langs: readonly Lang[] = ['ar', 'fr', 'en'];
  protected readonly langNames = LANG_NAMES;

  protected readonly topic = signal<TutorialTopic | null>(null);
  protected readonly only = signal<Lang | null>(null);

  protected readonly word = signal('');

  protected readonly videos = computed(() => {
    const all = tutorialsFor(this.topic(), this.i18n.lang(), this.only());
    const word = foldForSearch(this.word());
    return word
      ? all.filter((v) => foldForSearch(JSON.stringify(v)).includes(word))
      : all;
  });
  /** Six at first: the page was thirty screens of videos on a phone. */
  protected readonly parts = inParts(this.videos, 6);

  protected setTab(tab: Tab): void {
    void this.router.navigate([], {
      queryParams: { tab: tab === 'app' ? null : tab },
      replaceUrl: true,
    });
  }

  protected count(topic: TutorialTopic | null): number {
    return tutorialsFor(topic, this.i18n.lang(), this.only()).length;
  }
}
