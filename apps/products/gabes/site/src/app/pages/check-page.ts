import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  cleanReference,
  isTicketCode,
  type Lang,
  pathOf,
  type RequestState,
  text,
} from '@ah/products/gabes/domain/site';
import { SITE_API, SiteError, type SiteErrorKind } from '../data/site-api';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { Icon } from '../ui/icon';
import { linkOf, myRequests, myTickets } from './page-kit';

/**
 * "Where is my booking?" (ADR-0041, the check page): a visitor types the
 * reference the booking form gave them, or a cinema ticket's code, and
 * sees where it stands. A request shows its plan and status, never the
 * name or phone; a ticket code opens the ticket page. From `?ref=`, so a
 * link can be shared; the references sent from this phone are listed.
 */
@Component({
  selector: 'gs-check-page',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="wrap page">
      <h1>{{ ui().check.title }}</h1>
      @if (!ready()) {
        <p class="muted" role="status">{{ ui().common.loading }}</p>
      } @else if (state(); as st) {
        <article class="card pad result" [attr.data-status]="st.status">
          <p class="kicker">{{ ui().check.yourRequest }}</p>
          <p class="ref">
            <bdi dir="ltr">{{ st.ref }}</bdi>
          </p>
          <p class="status">
            <span class="dot" aria-hidden="true"></span>
            {{ ui().check.status[st.status] }}
          </p>
          <p class="next">{{ ui().check.next[st.status] }}</p>
          <dl class="facts">
            <div>
              <dt>
                {{ wished() ? ui().check.wishedDay : ui().check.day }}
              </dt>
              <dd>{{ dayLabel() || ui().check.noDay }}</dd>
            </div>
            @if (slotLabel(); as slot) {
              <div>
                <dt>{{ ui().check.slot }}</dt>
                <dd>{{ slot }}</dd>
              </div>
            }
            <div>
              <dt>{{ ui().check.people }}</dt>
              <dd>{{ st.people }}</dd>
            </div>
            <div>
              <dt>
                {{
                  st.kind === 'course' ? ui().check.course : ui().check.visit
                }}
              </dt>
              <dd>{{ visitLabel() }}</dd>
            </div>
          </dl>
          <div class="cta">
            @if (whatsapp(); as wa) {
              <a class="btn wa" [href]="wa" target="_blank" rel="noopener"
                ><gs-icon name="whatsapp" /> {{ ui().check.write }}</a
              >
            }
            <a class="btn ghost" [routerLink]="here()">{{
              ui().check.again
            }}</a>
          </div>
        </article>
      } @else {
        <p class="lead muted">{{ ui().check.lead }}</p>
        @if (looking()) {
          <p class="muted" role="status">{{ ui().common.loading }}</p>
        } @else if (missing()) {
          <p class="notice" role="alert">{{ ui().check.notFound }}</p>
        } @else if (error(); as e) {
          <p class="notice" role="alert">{{ ui().errors[e] }}</p>
        }
        <form
          class="lookup card pad"
          (submit)="$event.preventDefault(); lookup()"
        >
          <label class="field">
            <span>{{ ui().check.ref }}</span>
            <input
              class="input code"
              name="ref"
              dir="ltr"
              autocapitalize="characters"
              autocomplete="off"
              spellcheck="false"
              maxlength="12"
              [value]="typed()"
              (input)="typed.set($any($event.target).value)"
            />
          </label>
          <button class="btn" type="submit" [disabled]="!validTyped()">
            {{ ui().check.button }}
          </button>
        </form>
        @if (mine().length) {
          <p class="muted">{{ ui().check.mine }}</p>
          <ul class="mine">
            @for (m of mine(); track m) {
              <li>
                <a [routerLink]="here()" [queryParams]="{ ref: m }"
                  ><gs-icon name="calendar" /> <bdi dir="ltr">{{ m }}</bdi></a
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
    h1,
    .lead {
      text-align: center;
      margin: 0;
    }
    .muted {
      /* Softer than the ink, still 4.5:1 on the sand (WCAG 1.4.3). */
      color: color-mix(in oklab, var(--ink) 80%, transparent);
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

    /* The result: one card, the status first and in colour. */
    .result {
      --tone: var(--accent);
      inline-size: min(560px, 100%);
      display: grid;
      gap: 0.6rem;
      border-block-start: 6px solid var(--tone);
    }
    .result[data-status='confirmed'] {
      --tone: var(--color-green-600);
    }
    .result[data-status='declined'] {
      --tone: var(--color-red-700);
    }
    .result[data-status='done'] {
      --tone: var(--color-dusk-500);
    }
    .result p {
      margin: 0;
    }
    .kicker {
      text-transform: uppercase;
      letter-spacing: 0.12em;
      font-size: 0.8rem;
      font-weight: 700;
      color: color-mix(in oklab, var(--ink) 80%, transparent);
    }
    .ref {
      font-family: ui-monospace, Menlo, Consolas, monospace;
      letter-spacing: 0.2em;
      font-size: 1.1rem;
      font-weight: 700;
    }
    .status {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 1.6rem;
      font-weight: 800;
      color: var(--tone);
    }
    .dot {
      inline-size: 0.8rem;
      block-size: 0.8rem;
      border-radius: 50%;
      background: var(--tone);
      box-shadow: 0 0 0 4px color-mix(in srgb, var(--tone) 22%, transparent);
    }
    .result[data-status='new'] .dot {
      animation: pulse 1.8s ease-in-out infinite;
    }
    @keyframes pulse {
      50% {
        box-shadow: 0 0 0 8px color-mix(in srgb, var(--tone) 8%, transparent);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .result[data-status='new'] .dot {
        animation: none;
      }
    }
    .facts {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
      gap: 0.75rem;
      margin: 0.5rem 0 0;
    }
    .facts div {
      padding: 0.6rem 0.75rem;
      border-radius: 12px;
      background: rgb(36 21 44 / 5%);
    }
    .facts dt {
      font-size: 0.8rem;
      color: color-mix(in oklab, var(--ink) 80%, transparent);
    }
    .facts dd {
      margin: 0.15rem 0 0;
      font-weight: 700;
    }
    .cta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-block-start: 0.5rem;
    }
  `,
})
export class CheckPage {
  readonly lang = input.required<Lang>();
  readonly ref = input<string | undefined>();

  private readonly store = inject(SiteStore);
  private readonly api = inject(SITE_API);
  private readonly meta = inject(PageMetaService);
  private readonly router = inject(Router);

  protected readonly ready = signal(false);
  protected readonly state = signal<RequestState | null>(null);
  protected readonly looking = signal(false);
  protected readonly missing = signal(false);
  protected readonly error = signal<SiteErrorKind | null>(null);
  protected readonly typed = signal('');
  protected readonly mine = signal<string[]>([]);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly here = computed(() => pathOf(this.lang(), 'check'));
  protected readonly validTyped = computed(() =>
    isTicketCode(cleanReference(this.typed())),
  );
  protected readonly dayLabel = computed(() => {
    const day = this.state()?.day;
    if (!day) return '';
    return new Intl.DateTimeFormat(locale(this.lang()), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${day}T00:00:00Z`));
  });
  /** A course with no date agreed (ADR-0056): the day is only a wish. */
  protected readonly wished = computed(() => {
    const st = this.state();
    return st?.kind === 'course' && !st.dated && !!st.day;
  });
  /** '' says nothing: an open day and a camp have their own hours. */
  protected readonly slotLabel = computed(() => {
    const st = this.state();
    if (!st || st.kind === 'open-day' || st.kind === 'camp') return '';
    if (st.time) return st.time;
    if (st.kind === 'course' && (st.dated || st.slot === 'any')) return '';
    return this.ui().book.slots[st.slot];
  });
  protected readonly visitLabel = computed(() => {
    const st = this.state();
    const ui = this.ui();
    if (!st) return '';
    if (st.kind === 'open-day') return ui.check.openDay;
    if (st.kind === 'camp') return ui.check.camp;
    if (st.kind === 'course') return text(st.title, this.lang());
    return ui.book.kinds[st.kind];
  });
  protected readonly whatsapp = computed(() => {
    const st = this.state();
    const number = this.store.content().contact.whatsapp.replace(/\D/g, '');
    if (!st || !number || st.status === 'done') return null;
    return `https://wa.me/${number}?text=${encodeURIComponent(st.ref)}`;
  });

  constructor() {
    effect(() => {
      const lang = this.lang();
      this.meta.set({
        lang,
        page: 'check',
        brand: this.store.content().brandName,
        title: UI[lang].check.title,
        description: UI[lang].check.lead,
        noindex: true,
      });
    });
    effect(() => {
      const ref = this.ref();
      if (!this.ready()) return;
      untracked(() => void this.load(ref));
    });
    afterNextRender(() => {
      this.mine.set(myRequests());
      this.ready.set(true);
    });
  }

  private async load(raw: string | undefined): Promise<void> {
    this.state.set(null);
    this.missing.set(false);
    this.error.set(null);
    const ref = cleanReference(raw ?? '');
    if (!ref) return;
    this.typed.set(ref);
    if (!isTicketCode(ref)) {
      this.missing.set(true);
      return;
    }
    this.looking.set(true);
    try {
      const st = await this.api.requestStatus(ref);
      if (st) {
        this.state.set(st);
        return;
      }
      // Not a request: perhaps a cinema ticket, which has its own page.
      if (myTickets().includes(ref) || (await this.api.ticket(ref))) {
        const l = linkOf(pathOf(this.lang(), 'ticket', ref));
        void this.router.navigate([l.path], {
          queryParams: l.query,
          replaceUrl: true,
        });
        return;
      }
      this.missing.set(true);
    } catch (e) {
      this.error.set(e instanceof SiteError ? e.kind : 'offline');
    } finally {
      this.looking.set(false);
    }
  }

  protected lookup(): void {
    const ref = cleanReference(this.typed());
    if (!isTicketCode(ref)) return;
    const l = linkOf(pathOf(this.lang(), 'check', ref));
    void this.router.navigate([l.path], { queryParams: l.query });
  }
}

function locale(lang: Lang): string {
  return lang === 'ar' ? 'ar-TN' : lang === 'en' ? 'en-GB' : 'fr-TN';
}
