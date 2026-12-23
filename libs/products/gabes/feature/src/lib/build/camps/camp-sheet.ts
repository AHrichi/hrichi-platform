import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import {
  addDays,
  byTime,
  type Camp,
  type CampBooking,
  campCounts,
  campSize,
  type Supply,
  supplyTotal,
} from '@ah/products/gabes/domain';
import { lines, text } from '@ah/products/gabes/domain/site';
import { CampStore } from './camp-store';
import { CampsI18n } from './camps-i18n';

/**
 * The camp on paper (ADR-0050), for a night with no signal: who comes with
 * boxes to tick, their tents, the programme, the team, what to pack and
 * the rules. Only ever printed; the page above it isn't.
 */
@Component({
  selector: 'ga-camp-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let c = camp();
    <header>
      <h1>{{ c.title }}</h1>
      <p>{{ i18n.stay(c) }} · {{ c.arrive }} → {{ c.leave }}</p>
      <p>
        {{
          t.folk.summary(
            i18n.num(counts().people),
            i18n.num(counts().adults),
            i18n.num(counts().children)
          )
        }}
      </p>
    </header>

    <h2>{{ t.sheet.people }}</h2>
    <table>
      <thead>
        <tr>
          <th>{{ t.sheet.group }}</th>
          <th>{{ t.sheet.count }}</th>
          <th>{{ t.sheet.tents }}</th>
          <th>{{ t.sheet.phone }}</th>
          <th>{{ t.sheet.notes }}</th>
          @for (n of nights(); track n) {
            <th class="tick">{{ t.sheet.evening }} {{ n }}</th>
            <th class="tick">{{ t.sheet.morning }} {{ n }}</th>
          }
        </tr>
      </thead>
      <tbody>
        @for (b of people(); track b.id) {
          <tr>
            <td>{{ b.name }}</td>
            <td>{{ i18n.party(b) }}</td>
            <td>{{ tents(b) }}</td>
            <td dir="ltr">{{ b.phone }}</td>
            <td>{{ notes(b) }}</td>
            @for (n of nights(); track n) {
              <td class="tick"></td>
              <td class="tick"></td>
            }
          </tr>
        }
      </tbody>
    </table>

    @if (days().length) {
      <h2>{{ t.plan.programme.title }}</h2>
      <div class="columns">
        @for (d of days(); track d.label) {
          <section>
            <h3>{{ d.label }}</h3>
            <ul>
              @for (r of d.rows; track r.id) {
                <li>
                  <b dir="ltr">{{ r.at }}</b> {{ r.what }}
                  @if (r.who) {
                    ({{ r.who }})
                  }
                </li>
              }
            </ul>
          </section>
        }
      </div>
    }

    @if (c.plan.shifts.length) {
      <h2>{{ t.plan.team.title }}</h2>
      <ul class="columns">
        @for (s of shifts(); track s.id) {
          <li>
            {{ s.task }}
            @if (s.from) {
              <b dir="ltr"
                >{{ i18n.day(dayOf(s.day)) }} {{ s.from }}–{{ s.to }}</b
              >
            }
            : {{ s.who || '…………………' }}
          </li>
        }
      </ul>
    }

    @if (c.plan.supplies.length) {
      <h2>{{ t.plan.supplies.title }}</h2>
      <ul class="columns boxes">
        @for (s of c.plan.supplies; track s.id) {
          <li>{{ amount(s) }} {{ s.name }}</li>
        }
      </ul>
    }

    @if (rules().length) {
      <h2>{{ t.site.rules }}</h2>
      <ul class="columns">
        @for (r of rules(); track $index) {
          <li>{{ r }}</li>
        }
      </ul>
    }
    <footer>
      <p>{{ t.sheet.printed(printedAt()) }}</p>
      <p>{{ t.sheet.private }}</p>
    </footer>
  `,
  styles: `
    :host {
      display: none;
    }
    @media print {
      :host {
        display: block;
        color: #000;
        font-size: 9.5pt;
        line-height: 1.3;
      }
      h1 {
        margin: 0;
        font-size: 18pt;
      }
      h2 {
        margin: 3.5mm 0 1.5mm;
        padding-block-end: 0.5mm;
        border-block-end: 1pt solid currentcolor;
        font-size: 12pt;
        break-after: avoid;
      }
      h3 {
        margin: 0 0 1mm;
        font-size: 10pt;
      }
      p {
        margin: 0;
      }
      table {
        inline-size: 100%;
        border-collapse: collapse;
      }
      th,
      td {
        padding: 1.2mm 1.5mm;
        border: 0.5pt solid currentcolor;
        text-align: start;
        vertical-align: top;
      }
      tr {
        break-inside: avoid;
      }
      .tick {
        inline-size: 13mm;
        font-size: 8pt;
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .columns {
        columns: 2;
        column-gap: 8mm;
      }
      .columns > * {
        break-inside: avoid;
        margin-block-end: 0.7mm;
      }
      .boxes li::before {
        content: '☐ ';
      }
      b {
        white-space: nowrap;
      }
      footer {
        margin-block-start: 4mm;
        font-size: 8pt;
      }
    }
  `,
})
export class CampSheet {
  protected readonly i18n = inject(CampsI18n);
  private readonly store = inject(CampStore);

  readonly camp = input.required<Camp>();
  readonly bookings = input.required<readonly CampBooking[]>();

  protected readonly people = computed(() =>
    this.bookings()
      .filter((b) => b.status === 'confirmed')
      .sort((a, b) => a.name.localeCompare(b.name, this.i18n.lang())),
  );
  /** Those who come for sure: the sheet is for the night itself. */
  protected readonly counts = computed(() => campCounts(this.people()));
  /** Boxes for each night; past four they'd leave no room for the names. */
  protected readonly nights = computed(() =>
    Array.from({ length: Math.min(4, this.camp().nights) }, (_, i) => i + 1),
  );
  protected readonly days = computed(() => {
    const rows = byTime(this.camp().plan.programme, (p) => p.at);
    return Array.from({ length: this.camp().nights + 1 }, (_, day) => ({
      label: this.i18n
        .t()
        .plan.dayN(this.i18n.num(day + 1), this.i18n.day(this.dayOf(day))),
      rows: rows.filter((r) => r.day === day),
    })).filter((d) => d.rows.length);
  });
  protected readonly shifts = computed(() =>
    byTime(this.camp().plan.shifts, (s) => s.from),
  );
  protected readonly rules = computed(() =>
    lines(text(this.store.settings().rules, this.i18n.lang())),
  );
  protected readonly printedAt = computed(() => {
    // With each load, so a sheet says how fresh its names are.
    this.store.bookings();
    return this.i18n.when(new Date().toISOString());
  });

  protected dayOf(day: number): string {
    return addDays(this.camp().startsOn, day);
  }

  protected tents(b: CampBooking): string {
    const names = b.pitches.map(
      (id) =>
        this.store.settings().pitches.find((p) => p.id === id)?.name ?? '?',
    );
    return this.i18n.list(
      b.ownTent ? [...names, this.i18n.t().folk.ownTentTag] : names,
    );
  }

  protected notes(b: CampBooking): string {
    return [b.note, b.staffNote].filter(Boolean).join(' / ');
  }

  protected amount(s: Supply): string {
    const n = this.i18n.amount(
      supplyTotal(s, campSize(this.camp(), this.bookings())),
    );
    return s.unit ? `${n} ${s.unit}` : `${n} ×`;
  }
}
