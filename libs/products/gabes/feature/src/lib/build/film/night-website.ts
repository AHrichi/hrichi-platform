import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import type { SiteScreening } from '@ah/products/gabes/data-access';
import type { Localized, SiteImage } from '@ah/products/gabes/domain/site';
import { AhButton, AhHint, AhSelect, AhSwitch } from '@ah/ui';
import { ImageField } from '../website/image-field';
import { LocField } from '../website/loc-field';
import { SITE_ADMIN } from '../website/site-admin.token';
import { TrailerField } from '../website/trailer-field';
import { WebsiteI18n } from '../website/website-i18n';

const EMPTY: Localized = { ar: '', fr: '', en: '' };

/**
 * What visitors see of one movie night: whether it is on the website, its
 * poster, story and trailer, and how long they have to pay (ADR-0041). The
 * switch acts at once; the rest is saved with the button that appears.
 */
@Component({
  selector: 'ga-night-website',
  imports: [
    AhButton,
    AhHint,
    AhSelect,
    AhSwitch,
    ImageField,
    LocField,
    TrailerField,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './night-website.html',
  styleUrls: ['../build.scss', './film.scss'],
})
export class NightWebsite {
  protected readonly copy = inject(WebsiteI18n);
  private readonly remote = inject(SITE_ADMIN);

  readonly night = input.required<SiteScreening>();
  readonly changed = output<SiteScreening>();

  protected readonly empty = EMPTY;
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly message = signal('');
  private readonly id = computed(() => this.night().id);
  /** What is typed and not saved. Another night drops it; this one coming
   * back from a save of its switch doesn't. */
  protected readonly edited = linkedSignal<
    string,
    Partial<SiteScreening> | null
  >({ source: this.id, computation: () => null });
  protected readonly shown = computed<SiteScreening>(() => ({
    ...this.night(),
    ...this.edited(),
  }));
  protected readonly poster = computed<SiteImage | null>(() => {
    const url = this.shown().posterUrl;
    return url ? { url, alt: EMPTY } : null;
  });

  /** The times to pay a night can give, and "no limit". */
  protected readonly payOptions = computed(() => {
    const n = this.copy.t().nights;
    return [
      { value: '', label: n.payNone },
      ...[2, 4, 6, 12, 24, 48].map((h) => ({
        value: String(h),
        label: n.payHours(h),
      })),
    ];
  });

  protected edit(change: Partial<SiteScreening>): void {
    this.message.set('');
    this.edited.update((e) => ({ ...e, ...change }));
  }

  protected setPayWithin(value: string | null): void {
    this.edit({ payWithinHours: value ? Number(value) : null });
  }

  /** At once, as a switch does; what is typed waits for its own button. */
  protected async setOnSite(on: boolean): Promise<void> {
    const n = this.night();
    await this.store({ ...n, published: on }, () => {
      const t = this.copy.t().nights;
      return on ? t.nowOnSite(n.title) : t.offSite(n.title);
    });
  }

  protected async save(): Promise<void> {
    const done = await this.store(
      this.shown(),
      () => this.copy.t().nights.savedNight,
    );
    if (done) this.edited.set(null);
  }

  private async store(n: SiteScreening, said: () => string): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.problem.set('');
    this.message.set('');
    try {
      await this.remote.setScreeningPublic(n.id, {
        published: n.published,
        posterUrl: n.posterUrl,
        synopsis: n.synopsis,
        trailerYoutube: n.trailerYoutube,
        trailerVideoUrl: n.trailerVideoUrl,
        payWithinHours: n.payWithinHours,
      });
      this.changed.emit(n);
      this.message.set(said());
      return true;
    } catch (error) {
      this.problem.set(this.copy.failure(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
