import { computed, inject, Injectable } from '@angular/core';
import type { Lang } from '@ah/products/gabes/domain';
import { BuildI18n } from '../build-i18n';
import type { AppVideo } from './app-video.model';
import { APP_VIDEOS_COPY_AR } from './i18n/app-videos-copy.ar';
import {
  APP_VIDEOS_COPY_EN,
  type AppVideosCopy,
} from './i18n/app-videos-copy.en';
import { APP_VIDEOS_COPY_FR } from './i18n/app-videos-copy.fr';

const COPY: Readonly<Record<Lang, AppVideosCopy>> = {
  en: APP_VIDEOS_COPY_EN,
  fr: APP_VIDEOS_COPY_FR,
  ar: APP_VIDEOS_COPY_AR,
};

/** The words around the app's own videos; they load with their pages. */
@Injectable({ providedIn: 'root' })
export class AppVideosI18n {
  readonly build = inject(BuildI18n);
  readonly lang = this.build.lang;
  readonly t = computed(() => COPY[this.lang()]);

  /** "1:02 · 6 MB": how long it is, and what it costs on a phone's plan. */
  about(video: AppVideo, lang: Lang): string {
    const s = video.seconds[lang];
    const time = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const mb = this.build.n(video.bytes[lang] / 1_000_000, 0);
    return `${time} · ${this.t().size(mb)}`;
  }
}
