import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  type MatchView,
  recapFacts,
  type RecapLine,
  recapLines,
} from '@ah/products/lasertag/domain';
import { AhButton } from '@ah/ui';
import { BarqI18n } from '../i18n/barq-i18n';
import { RecapTeller } from '../state/recap-teller';
import { VenueToday } from '../state/venue-today';

/**
 * The recap of the player's own game: lines from the facts, always there,
 * and, for adults when the assistant is on, the same facts told by a
 * commentator. The AI gets numbers only, never names (ADR-0033).
 */
@Component({
  selector: 'lt-match-recap',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @if (lines().length) {
      <section class="card recap" aria-labelledby="recap-title">
        <h2 id="recap-title">{{ t.recap.title }}</h2>
        <p class="lines">
          @for (line of lines(); track $index) {
            <span>{{ say(line) }}</span>
          }
        </p>
        @if (canTell()) {
          <div class="actions">
            <button
              ahButton="secondary"
              size="sm"
              type="button"
              [disabled]="state() === 'telling'"
              (click)="tell()"
            >
              {{ state() === 'telling' ? t.recap.telling : t.recap.tell }}
            </button>
          </div>
        }
        <div aria-live="polite">
          @if (told(); as text) {
            <blockquote class="told" dir="auto">{{ text }}</blockquote>
            <p class="hint">{{ t.recap.told }}</p>
          } @else if (state() === 'busy') {
            <p class="hint">{{ t.recap.busy }}</p>
          } @else if (state() === 'failed') {
            <p class="hint">{{ t.recap.failed }}</p>
          }
        </div>
      </section>
    }
  `,
  styleUrls: ['../screens/screen.scss'],
  styles: `
    .lines {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      font-size: var(--font-size-300);
    }

    .told {
      margin: 0;
      padding-inline-start: var(--space-4);
      border-inline-start: 3px solid var(--color-accent-default);
      font-style: italic;
      white-space: pre-wrap;
    }
  `,
})
export class MatchRecap {
  protected readonly i18n = inject(BarqI18n);
  private readonly teller = inject(RecapTeller);
  private readonly venue = inject(VenueToday);

  readonly view = input.required<MatchView>();
  /** Minors get the lines only: their games don't go to an AI. */
  readonly minor = input(false);

  private readonly facts = computed(() => recapFacts(this.view()));
  protected readonly lines = computed(() => {
    const f = this.facts();
    // The page says the result above, and asks them back below. Where they
    // went is the heat map's news: it waits for its day.
    const said = ['won', 'lost', 'draw', 'next'];
    if (!this.venue.opens('heatmap')) said.push('zone');
    return (f ? recapLines(f) : []).filter((line) => !said.includes(line.key));
  });
  protected readonly available = signal(false);
  protected readonly canTell = computed(
    () => this.available() && !this.minor(),
  );
  protected readonly state = signal<'idle' | 'telling' | 'busy' | 'failed'>(
    'idle',
  );
  protected readonly told = signal<string | null>(null);

  constructor() {
    void this.teller.available().then((on) => this.available.set(on));
  }

  protected async tell(): Promise<void> {
    const facts = this.facts();
    if (!facts) return;
    this.state.set('telling');
    const result = await this.teller.tell(facts, this.i18n.lang());
    if (result.ok) {
      this.told.set(result.text);
      this.state.set('idle');
    } else {
      this.state.set(result.reason === 'busy' ? 'busy' : 'failed');
    }
  }

  protected say(line: RecapLine): string {
    const r = this.i18n.t().recap;
    const n = (value: number) => this.i18n.num(value);
    switch (line.key) {
      case 'won':
      case 'lost':
      case 'draw':
        return r[line.key](n(line.placement), n(line.players));
      case 'mvp':
        return r.mvp;
      case 'tags':
        return r.tags(n(line.tags), n(line.deaths));
      case 'streak':
        return r.streak(n(line.streak));
      case 'sharp':
        return r.sharp(n(line.accuracy), n(line.shots));
      case 'headshots':
        return r.headshots(n(line.headshots));
      case 'assists':
        return r.assists(n(line.assists));
      case 'infections':
        return r.infections(n(line.infections));
      case 'survived':
        return r.survived;
      case 'infected':
        return r.infected(n(Math.round(line.seconds)));
      case 'zone':
        return r.zone(n(line.share), this.i18n.t().zones[line.zone]);
      case 'next':
        return r.next;
    }
  }
}
