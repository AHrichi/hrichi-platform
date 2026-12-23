import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Lang } from '@ah/products/gabes/domain';
import {
  TUTORIAL_TOPICS,
  type TutorialTopic,
  tutorialsFor,
} from '@ah/products/gabes/domain/howto';
import { BuildI18n } from '../build-i18n';
import { LANG_NAMES, VideoCard } from '../shared/video-card';
import { PageLead } from '../help/page-lead';

/**
 * How-to videos (ADR-0037): other people's YouTube videos on using the
 * tools and staying safe at height, by topic, in the reader's language
 * first. They show the general way; the maker and a real course win.
 */
@Component({
  selector: 'ga-howto-screen',
  imports: [PageLead, RouterLink, VideoCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './howto-screen.html',
  styleUrls: ['../build.scss', './howto-screen.scss'],
})
export class HowtoScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly topics = TUTORIAL_TOPICS;
  protected readonly langs: readonly Lang[] = ['ar', 'fr', 'en'];
  protected readonly langNames = LANG_NAMES;

  protected readonly topic = signal<TutorialTopic | null>(null);
  protected readonly only = signal<Lang | null>(null);

  protected readonly videos = computed(() =>
    tutorialsFor(this.topic(), this.i18n.lang(), this.only()),
  );

  protected count(topic: TutorialTopic | null): number {
    return tutorialsFor(topic, this.i18n.lang(), this.only()).length;
  }
}
