import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { GsNumberStepper } from '@ah/products/gabes/site-ui';
import {
  breadcrumbJsonLd,
  canSignUp,
  dinars,
  type Lang,
  type Localized,
  maxPeople,
  openDaySignupInput,
  openDaySignupProblems,
  openDayState,
  pathOf,
  placesLeft,
  text,
  tunisInstant,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import { SITE_API, SiteError, type SiteErrorKind } from '../data/site-api';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { Countdown } from '../ui/countdown';
import { Icon } from '../ui/icon';
import { PageHead } from '../ui/page-head';
import {
  describe,
  keywordsOf,
  longDay,
  placesLine,
  rememberRequest,
} from './page-kit';

/**
 * The open day (ADR-0043): when it is, what entry costs, the places left,
 * a countdown, and the sign-up: a name, a phone, how many. The server
 * keeps the limit; the reference goes to the check page like any request.
 */
@Component({
  selector: 'gs-open-day-page',
  imports: [PageHead, Countdown, Icon, RouterLink, GsNumberStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './open-day-page.html',
  styleUrl: './open-day-page.scss',
})
export class OpenDayPage {
  readonly lang = input.required<Lang>();

  protected readonly store = inject(SiteStore);
  private readonly api = inject(SITE_API);
  private readonly injector = inject(Injector);
  private readonly meta = inject(PageMetaService);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());
  protected readonly od = this.store.openDay;

  protected readonly state = computed(() =>
    openDayState(this.od(), this.store.now()),
  );
  protected readonly left = computed(() =>
    placesLeft(this.od(), this.store.openDayTaken()),
  );
  protected readonly places = computed(() =>
    placesLine(this.od().limit, this.left(), this.lang()),
  );
  protected readonly max = computed(() =>
    Math.max(1, maxPeople(this.od(), this.store.openDayTaken())),
  );
  protected readonly open = computed(() =>
    canSignUp(this.od(), this.store.now(), this.store.openDayTaken()),
  );
  protected readonly start = computed(
    () => tunisInstant(this.od().day, this.od().from) ?? 0,
  );
  protected readonly when = computed(() =>
    this.ui().openDay.when(
      longDay(this.od().day, this.lang()),
      this.od().from,
      this.od().to,
    ),
  );
  protected readonly entry = computed(() => {
    const o = this.od();
    return o.entry === 'special' && o.priceMillimes !== null
      ? this.ui().openDay.special(dinars(o.priceMillimes))
      : this.ui().openDay.free;
  });
  /** Under the title: what it is, else the entry (the card has the when). */
  protected readonly lead = computed(() => {
    // No open day, or it is over: the card says so, once.
    const st = this.state();
    if (st === 'off' || st === 'past') return '';
    return this.t(this.od().body) || this.entry();
  });
  protected readonly title = computed(
    () => this.t(this.od().title) || this.ui().openDay.kicker,
  );

  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly people = signal(1);
  protected readonly tried = signal(false);
  protected readonly sending = signal(false);
  protected readonly error = signal<SiteErrorKind | null>(null);
  protected readonly done = signal<{ ref: string; people: number } | null>(
    null,
  );

  private readonly draft = computed(() => ({
    name: this.name(),
    phone: this.phone(),
    people: this.people(),
  }));
  protected readonly problems = computed(() =>
    this.tried() ? openDaySignupProblems(this.draft(), this.max()) : [],
  );
  protected readonly has = (p: string) => this.problems().includes(p as never);

  protected readonly whatsapp = computed(() =>
    whatsAppLink(
      this.store.content().contact.whatsapp,
      `${this.ui().openDay.kicker} · ${this.when()}`,
    ),
  );
  protected readonly checkPath = computed(() => pathOf(this.lang(), 'check'));
  protected readonly homePath = computed(() => pathOf(this.lang(), 'home'));
  protected readonly trail = computed(() => [
    { name: this.ui().crumbs.home, path: pathOf(this.lang(), 'home') },
    { name: this.ui().openDay.kicker, path: pathOf(this.lang(), 'openday') },
  ]);

  constructor() {
    // The form's puzzle (ADR-0048) is solved while the visitor fills it in.
    afterNextRender(() => this.api.prepareForm());
    effect(() => {
      const lang = this.lang();
      const c = this.store.content();
      const on = this.state() !== 'off';
      this.meta.set({
        lang,
        page: 'openday',
        brand: c.brandName,
        title: on ? this.title() : UI[lang].openDay.kicker,
        description: describe(
          on
            ? `${this.when()}. ${this.t(this.od().body)}`
            : UI[lang].openDay.none,
        ),
        keywords: keywordsOf(c, lang, UI[lang].openDay.kicker),
        noindex: !on,
        jsonLd: [breadcrumbJsonLd(this.trail())],
      });
    });
  }

  protected async send(): Promise<void> {
    this.tried.set(true);
    if (openDaySignupProblems(this.draft(), this.max()).length) return;
    if (this.sending()) return;
    this.sending.set(true);
    this.error.set(null);
    try {
      const r = await this.api.signUpOpenDay(
        openDaySignupInput(this.draft(), this.lang()),
      );
      rememberRequest(r.ref);
      this.done.set({ ref: r.ref, people: r.people });
      afterNextRender(() => window.scrollTo({ top: 0, behavior: 'smooth' }), {
        injector: this.injector,
      });
    } catch (e) {
      this.error.set(e instanceof SiteError ? e.kind : 'offline');
    } finally {
      this.sending.set(false);
    }
  }
}
