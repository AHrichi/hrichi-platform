import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import {
  type Lang,
  PATH_WORDS,
  pathOf,
  shownActivities,
  SITE_LANGS,
  text,
  shownSections,
  shownOffers,
  openDayState,
  siteLogo,
  tunisInstant,
} from '@ah/products/gabes/domain/site';
import { filter } from 'rxjs';
import { SiteStore } from '../data/site-store';
import { LANG_NAMES, LANG_SHORT, UI } from '../i18n/ui-copy';
import { Icon } from '../ui/icon';
import { Motif } from '../ui/motif';
import { SeasonParticles } from '../ui/season-particles';
import { Countdown } from '../ui/countdown';

/** The same address in another language (`/fr/activites/x` → `/en/activities/x`). */
export function swapLang(url: string, to: Lang): string {
  const [path = '', query = ''] = url.split('?');
  const [, from, ...rest] = path.split('/');
  if (!SITE_LANGS.includes(from as Lang)) return pathOf(to, 'home');
  const words = Object.values(PATH_WORDS);
  const parts = rest.map((part, i) => {
    const w = words.find((x) => x[from as Lang] === part);
    // The first word, and "places" after "cinema", are translated.
    return w && (i === 0 || rest[0] === PATH_WORDS.cinema[from as Lang])
      ? w[to]
      : part;
  });
  const out = ['', to, ...parts].join('/');
  return query ? `${out}?${query}` : out;
}

/**
 * The frame of every page (ADR-0041): header and menu, the season's colours
 * on the whole page, the banner, the footer with every activity and offer
 * (links search engines follow), and the WhatsApp button.
 */
@Component({
  selector: 'gs-site-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    Icon,
    Motif,
    SeasonParticles,
    Countdown,
  ],
  templateUrl: './site-shell.html',
  styleUrl: './site-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:resize)': 'menuOpen() && measureMenu()' },
})
export class SiteShell {
  readonly lang = input.required<Lang>();

  protected readonly store = inject(SiteStore);
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly c = this.store.content;
  /** The owner's logo, else the park's own (built into the site). */
  protected readonly logo = computed(() => siteLogo(this.c()));
  protected readonly menuOpen = signal(false);
  private readonly header =
    viewChild.required<ElementRef<HTMLElement>>('header');
  /** Where the header ends on the screen: lower under a banner. */
  protected readonly menuTop = signal<number | null>(null);
  protected readonly url = signal(this.router.url);
  protected readonly langs = SITE_LANGS;
  protected readonly langNames = LANG_NAMES;
  protected readonly langShort = LANG_SHORT;
  protected readonly year = new Date().getFullYear();

  protected readonly t = (l: Parameters<typeof text>[0]) =>
    text(l, this.lang());
  protected readonly path = (page: Parameters<typeof pathOf>[1], id?: string) =>
    pathOf(this.lang(), page, id);
  protected readonly other = (to: Lang) => swapLang(this.url(), to);

  protected readonly activities = computed(() => shownActivities(this.c()));
  /**
   * The menus follow the home page: a section the owner hides (or the
   * cinema activity, for the movie nights) takes its links out of the
   * header, the phone menu and the footer too.
   */
  private readonly shown = computed(() => new Set(shownSections(this.c())));
  protected readonly showCinema = computed(() => this.shown().has('cinema'));
  /** There from the day the park gives a course (ADR-0056). */
  protected readonly showCourses = computed(
    () => this.store.site().courses.length > 0,
  );
  protected readonly offers = computed(() =>
    this.shown().has('offers') ? shownOffers(this.c(), this.store.now()) : [],
  );
  protected readonly firstOffer = computed(() => this.offers()[0] ?? null);
  protected readonly banner = computed(() => this.t(this.c().texts.banner));
  /** The open day's line (ADR-0043): on, to come, banner switched on. */
  protected readonly openDayBanner = computed(() => {
    const o = this.store.openDay();
    const state = openDayState(o, this.store.now());
    if (!o.banner || (state !== 'soon' && state !== 'on')) return null;
    return {
      state,
      start: tunisInstant(o.day, o.from) ?? 0,
      title: this.t(o.title) || this.ui().openDay.kicker,
    };
  });
  protected readonly whatsapp = computed(() =>
    this.c().contact.whatsapp.replace(/\D/g, ''),
  );
  /**
   * Booking, seats, tickets and asking for a course are tasks: nothing floats over them, so the
   * visitor keeps their mind on the form.
   */
  protected readonly quiet = computed(() => {
    const [path = '', query = ''] = this.url().split('?');
    const [, , first, second] = path.split('/');
    const w = (k: keyof typeof PATH_WORDS) => PATH_WORDS[k][this.lang()];
    return (
      first === w('book') ||
      first === w('ticket') ||
      first === w('check') ||
      (first === w('courses') && /(^|&)c=/.test(query)) ||
      (first === w('cinema') && second === w('seats'))
    );
  });
  protected readonly particles = computed(() => this.c().theme.particles);
  /** The season's three drawings, or null when the owner turned them off. */
  protected readonly motifs = computed(() =>
    this.c().theme.motifs ? this.store.look().motifs : null,
  );
  /** The footer's border of drawings, repeated. */
  protected readonly motifRow = Array.from({ length: 13 }, (_, i) => i % 3);

  protected readonly phoneHref = computed(
    () => `tel:${this.c().contact.phone.replace(/[^\d+]/g, '')}`,
  );

  constructor() {
    effect(() => {
      const lang = this.lang();
      const look = this.store.look();
      this.store.lang.set(lang);
      const html = this.doc.documentElement;
      html.setAttribute('lang', lang);
      html.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      html.setAttribute('data-season', this.store.season());
      html.setAttribute('data-day', this.store.today());
      const design = this.store.content().layout.design;
      html.setAttribute('data-font', design.font);
      html.setAttribute('data-corners', design.corners);
      html.style.setProperty('--accent', look.accent);
      html.style.setProperty('--on-accent', look.onAccent);
      html.style.setProperty('--glow', look.glow);
      html.style.setProperty('--sky-0', look.sky[0]);
      html.style.setProperty('--sky-1', look.sky[1]);
      html.style.setProperty('--sky-2', look.sky[2]);
      this.doc
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', look.sky[0]);
    });
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.url.set(e.urlAfterRedirects);
        this.closeMenu();
      });
    afterNextRender(() => {
      void this.store.refresh();
    });
    // The menu starts there. A banner may come, go or change words while
    // the menu is open.
    afterRenderEffect({
      read: () => {
        this.openDayBanner();
        this.banner();
        if (this.menuOpen()) this.measureMenu();
      },
    });
  }

  /** Also when the phone is turned: the banner may take two lines. */
  protected measureMenu(): void {
    const header = this.header().nativeElement;
    // Without its line: the menu hangs from inside it. Rounded down, so no
    // sliver of the page shows under the menu.
    const foot = header.getBoundingClientRect().top + header.clientHeight;
    this.menuTop.set(Math.max(0, Math.floor(foot)));
  }

  protected toggleMenu(): void {
    this.menuOpen.update((v) => !v);
    if (this.browser)
      this.doc.body.style.overflow = this.menuOpen() ? 'hidden' : '';
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
    if (this.browser) this.doc.body.style.overflow = '';
  }
}
