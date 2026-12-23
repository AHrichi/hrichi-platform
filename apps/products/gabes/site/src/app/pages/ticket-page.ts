import { isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  PLATFORM_ID,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  absolute,
  type CinemaTicket,
  findSeat,
  formatDinars,
  isTicketCode,
  type Lang,
  pathOf,
  rowLetter,
  text,
} from '@ah/products/gabes/domain/site';
import { SITE_API, SiteError, type SiteErrorKind } from '../data/site-api';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { Icon } from '../ui/icon';
import { TicketCard } from '../ui/ticket-card';
import { linkOf, myTickets, screeningWhen } from './page-kit';

/**
 * A movie night's ticket, from `?code=` (ADR-0041). The address is the
 * ticket: anyone holding it can show it at the gate, as with a paper one.
 * Without a code: a box to type one, and the ones booked on this phone.
 */
@Component({
  selector: 'gs-ticket-page',
  imports: [RouterLink, Icon, TicketCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="wrap page">
      @if (!ready()) {
        <h1>{{ ui().ticket.title }}</h1>
        <p class="muted" role="status">{{ ui().common.loading }}</p>
      } @else if (ticket(); as tk) {
        <h1 class="sr-only">{{ ui().ticket.title }}</h1>
        <gs-ticket-card
          [lang]="lang()"
          [brand]="store.content().brandName"
          [title]="tk.screeningTitle"
          [when]="when()"
          [seats]="seatLabels()"
          [total]="total()"
          [people]="tk.people"
          [name]="tk.name"
          [code]="tk.code"
          [url]="url()"
          [status]="tk.status"
          [payBy]="tk.payBy"
          [paid]="tk.paid"
        />
        <p class="save no-print">{{ ui().ticket.saveHint }}</p>
        <div class="cta no-print">
          <a class="btn wa" [href]="share()" target="_blank" rel="noopener"
            ><gs-icon name="whatsapp" /> {{ ui().ticket.share }}</a
          >
          <button type="button" class="btn ghost" (click)="print()">
            {{ ui().ticket.print }}
          </button>
          <a class="btn ghost" [routerLink]="cinema()">{{
            ui().cinema.programme
          }}</a>
        </div>
      } @else {
        <h1>{{ ui().ticket.lookup }}</h1>
        @if (looking()) {
          <p class="muted" role="status">{{ ui().common.loading }}</p>
        } @else if (missing()) {
          <p class="notice" role="alert">{{ ui().ticket.notFound }}</p>
        } @else if (error(); as e) {
          <p class="notice" role="alert">{{ ui().errors[e] }}</p>
        }
        <form
          class="lookup card pad"
          (submit)="$event.preventDefault(); lookup()"
        >
          <label class="field">
            <span>{{ ui().ticket.code }}</span>
            <input
              class="input code"
              name="code"
              dir="ltr"
              autocapitalize="characters"
              autocomplete="off"
              spellcheck="false"
              maxlength="8"
              [value]="typed()"
              (input)="typed.set($any($event.target).value)"
            />
          </label>
          <button class="btn" type="submit" [disabled]="!validTyped()">
            {{ ui().ticket.lookupButton }}
          </button>
        </form>
        @if (mine().length) {
          <ul class="mine">
            @for (m of mine(); track m) {
              <li>
                <a [routerLink]="here()" [queryParams]="{ code: m }"
                  ><gs-icon name="ticket" /> <bdi dir="ltr">{{ m }}</bdi></a
                >
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
  styles: `
    .page {
      padding-block: 2rem 4rem;
      display: grid;
      justify-items: center;
      gap: 1rem;
    }
    h1 {
      text-align: center;
    }
    .muted {
      color: color-mix(in oklab, var(--ink) 80%, transparent);
    }
    .save {
      margin: 0;
      color: rgb(36 21 44 / 70%);
      text-align: center;
    }
    .cta {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.75rem;
    }
    .lookup {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
      align-items: end;
      inline-size: min(520px, 100%);
    }
    .lookup .field {
      flex: 1;
      min-inline-size: 12rem;
    }
    .code {
      font-family: ui-monospace, Menlo, Consolas, monospace;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      font-size: 1.3rem;
    }
    .mine {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      justify-content: center;
    }
    .mine a {
      display: inline-flex;
      gap: 0.4rem;
      align-items: center;
      padding: 0.45rem 0.9rem;
      border-radius: 999px;
      background: #fff;
      box-shadow: var(--gs-shadow);
      text-decoration: none;
      font-weight: 700;
      letter-spacing: 0.1em;
    }
  `,
})
export class TicketPage {
  readonly lang = input.required<Lang>();
  readonly code = input<string | undefined>();

  protected readonly store = inject(SiteStore);
  private readonly api = inject(SITE_API);
  private readonly meta = inject(PageMetaService);
  private readonly router = inject(Router);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly ready = signal(false);
  protected readonly ticket = signal<CinemaTicket | null>(null);
  protected readonly looking = signal(false);
  protected readonly missing = signal(false);
  protected readonly error = signal<SiteErrorKind | null>(null);
  protected readonly typed = signal('');
  protected readonly mine = signal<string[]>([]);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly here = computed(() => pathOf(this.lang(), 'ticket'));
  protected readonly cinema = computed(() => pathOf(this.lang(), 'cinema'));
  protected readonly validTyped = computed(() =>
    isTicketCode(this.clean(this.typed())),
  );

  protected readonly when = computed(() => {
    const tk = this.ticket();
    if (!tk) return '';
    const w = screeningWhen(tk.startsAt, this.lang());
    return `${w.day} · ${w.time}`;
  });
  protected readonly seatLabels = computed(() => {
    const tk = this.ticket();
    if (!tk) return [];
    const plan = this.store.content().cinema;
    return tk.seats.map((id) => {
      const s = findSeat(plan, id);
      return s
        ? `${text(s.zone.name, this.lang())} · ${rowLetter(s.row)}${s.n + 1}`
        : id;
    });
  });
  /** The price; '' when the night has none (the card says what then). */
  protected readonly total = computed(() => {
    const t = this.ticket()?.totalMillimes ?? null;
    return t === null ? '' : formatDinars(t, this.lang());
  });
  protected readonly url = computed(() =>
    absolute(pathOf(this.lang(), 'ticket', this.ticket()?.code)),
  );
  protected readonly share = computed(
    () =>
      `https://wa.me/?text=${encodeURIComponent(`${this.ticket()?.screeningTitle ?? ''} · ${this.when()}\n${this.url()}`)}`,
  );

  constructor() {
    effect(() => {
      const lang = this.lang();
      this.meta.set({
        lang,
        page: 'ticket',
        brand: this.store.content().brandName,
        title: UI[lang].ticket.title,
        description: UI[lang].ticket.saveHint,
        noindex: true,
      });
    });
    effect(() => {
      const code = this.code();
      if (!this.ready()) return;
      untracked(() => void this.load(code));
    });
    afterNextRender(() => {
      this.mine.set(myTickets());
      this.ready.set(true);
    });
  }

  private clean(s: string): string {
    return s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  private async load(raw: string | undefined): Promise<void> {
    this.ticket.set(null);
    this.missing.set(false);
    this.error.set(null);
    const code = this.clean(raw ?? '');
    if (!code) return;
    this.typed.set(code);
    if (!isTicketCode(code)) {
      this.missing.set(true);
      return;
    }
    this.looking.set(true);
    try {
      const tk = await this.api.ticket(code);
      this.ticket.set(tk);
      this.missing.set(!tk);
    } catch (e) {
      this.error.set(e instanceof SiteError ? e.kind : 'offline');
    } finally {
      this.looking.set(false);
    }
  }

  protected lookup(): void {
    const code = this.clean(this.typed());
    if (!isTicketCode(code)) return;
    const l = linkOf(pathOf(this.lang(), 'ticket', code));
    void this.router.navigate([l.path], { queryParams: l.query });
  }

  protected print(): void {
    if (this.browser) window.print();
  }
}
