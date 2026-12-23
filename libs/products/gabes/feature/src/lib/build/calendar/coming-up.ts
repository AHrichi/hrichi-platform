import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { addDays, byClock, keyOf } from '@ah/products/gabes/domain';
import { AhButton, AhFoldSection } from '@ah/ui';
import { CalendarI18n } from './calendar-i18n';
import { CalendarItemLine } from './calendar-item';
import { CalendarStore } from './calendar-store';

const DAYS = 14;
const MOST = 5;

/**
 * The next things planned, on the Today page: each opens on the calendar.
 * With no signal and nothing read before, it stays away.
 */
@Component({
  selector: 'ga-coming-up',
  imports: [AhButton, AhFoldSection, CalendarItemLine, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().soon;
    @if (known()) {
      <section aria-labelledby="coming-up-title">
        <ah-fold-section
          [heading]="t.title"
          key="gabes-build-home-soon"
          headingId="coming-up-title"
        >
          @if (items().length) {
            <ul>
              @for (i of items(); track keyOf(i)) {
                <li>
                  <ga-calendar-item [item]="i" [withDay]="true" [link]="true" />
                </li>
              }
            </ul>
          } @else {
            <p>{{ t.none }}</p>
          }
          <a ahButton="secondary" routerLink="/calendar">{{ t.open }}</a>
        </ah-fold-section>
      </section>
    }
  `,
  styles: `
    section {
      margin-block-end: var(--space-5);
    }

    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
      gap: var(--space-2);
      margin: 0 0 var(--space-3);
      padding: 0;
      list-style: none;
    }

    p {
      margin: 0 0 var(--space-3);
      color: var(--color-text-muted);
    }
  `,
})
export class ComingUp {
  protected readonly i18n = inject(CalendarI18n);
  private readonly store = inject(CalendarStore);
  protected readonly keyOf = keyOf;

  private readonly until = computed(() => addDays(this.store.today(), DAYS));
  protected readonly known = computed(() =>
    this.store.has(this.store.today(), this.until()),
  );
  protected readonly items = computed(() =>
    this.store
      .all()
      .filter(
        (i) =>
          !i.cancelled && i.to >= this.store.today() && i.from <= this.until(),
      )
      .sort((a, b) => a.from.localeCompare(b.from) || byClock(a, b))
      .slice(0, MOST),
  );

  constructor() {
    this.store.opened();
    void this.store.need(this.store.today(), this.until());
  }
}
