import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  addDays,
  byTime,
  type Camp,
  type CampBooking,
  type CampCheck,
  type CampPlan,
  type CampShift,
  campSize,
  CHECK_MOMENTS,
  type CheckMoment,
  MAX_PLAN_ROWS,
  newRowId,
  type ProgrammeItem,
  type Supply,
  SUPPLY_PER,
  type SupplyPer,
  supplyTotal,
} from '@ah/products/gabes/domain';
import { AhButton, AhCheckItem } from '@ah/ui';
import { ParkSession } from '../../park/park-session';
import { CampStore } from './camp-store';
import { CampsI18n } from './camps-i18n';

export type CampListKind = keyof CampPlan;

type Row = ProgrammeItem | Supply | CampShift | CampCheck;

/**
 * One list of a camp's plan (ADR-0050): the programme, what to pack and
 * buy, who does what, or the checks. Each line reads as a sentence and
 * opens to be changed; a tick or a change is saved by itself.
 */
@Component({
  selector: 'ga-camp-list',
  imports: [AhButton, AhCheckItem],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './camp-list.html',
  styleUrls: ['../build.scss', './camps.scss'],
})
export class CampList {
  protected readonly i18n = inject(CampsI18n);
  private readonly store = inject(CampStore);
  private readonly session = inject(ParkSession);

  readonly camp = input.required<Camp>();
  readonly bookings = input.required<readonly CampBooking[]>();
  readonly kind = input.required<CampListKind>();
  /** Names to offer in the "Who" boxes. */
  readonly people = input<readonly string[]>([]);

  protected readonly moments = CHECK_MOMENTS;
  protected readonly pers = SUPPLY_PER;
  protected readonly lists = ['kit', 'food'] as const;
  /** The line open to be changed. */
  protected readonly editing = signal<string | null>(null);

  protected readonly full = computed(
    () => this.camp().plan[this.kind()].length >= MAX_PLAN_ROWS,
  );
  protected readonly days = computed(() =>
    Array.from({ length: this.camp().nights + 1 }, (_, day) => ({
      day,
      label: this.i18n
        .t()
        .plan.dayN(
          this.i18n.num(day + 1),
          this.i18n.day(addDays(this.camp().startsOn, day)),
        ),
    })),
  );

  protected readonly programme = computed(() =>
    this.byDay(byTime(this.camp().plan.programme, (p) => p.at)),
  );
  protected readonly shifts = computed(() =>
    this.byDay(byTime(this.camp().plan.shifts, (s) => s.from)),
  );
  protected readonly size = computed(() =>
    campSize(this.camp(), this.bookings()),
  );
  protected readonly supplies = computed(() =>
    this.lists.map((list) => ({
      list,
      rows: this.camp().plan.supplies.filter((s) => s.list === list),
    })),
  );
  protected readonly checks = computed(() =>
    this.moments.map((when) => {
      const rows = this.camp().plan.checks.filter((c) => c.when === when);
      return { when, rows, ticked: rows.some((c) => c.doneAt) };
    }),
  );

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  // ------------------------------------------------------------- lines --

  protected amount(s: Supply): string {
    const n = this.i18n.amount(supplyTotal(s, this.size()));
    return s.unit ? `${n} ${s.unit}` : n;
  }

  protected rule(s: Supply): string {
    const t = this.i18n.t().plan.supplies;
    if (s.per === 'camp') return t.once;
    const each = this.i18n.amount(s.each);
    return t.rule(s.unit ? `${each} ${s.unit}` : each, t.pers[s.per]);
  }

  protected hours(s: CampShift): string {
    return [s.from, s.to].filter(Boolean).join(' – ');
  }

  protected doneBy(c: CampCheck): string | undefined {
    return c.doneAt
      ? this.i18n.t().plan.checks.doneBy(c.doneBy, this.i18n.when(c.doneAt))
      : undefined;
  }

  // ----------------------------------------------------------- changes --

  protected setProgramme(id: string, change: Partial<ProgrammeItem>): void {
    this.change('programme', id, change);
  }

  protected setSupply(id: string, change: Partial<Supply>): void {
    this.change('supplies', id, change);
  }

  protected setShift(id: string, change: Partial<CampShift>): void {
    this.change('shifts', id, change);
  }

  protected setCheck(id: string, change: Partial<CampCheck>): void {
    this.change('checks', id, change);
  }

  protected tick(c: CampCheck, on: boolean): void {
    this.setCheck(c.id, {
      doneAt: on ? new Date().toISOString() : null,
      doneBy: on ? (this.session.me()?.fullName ?? '') : '',
    });
  }

  /** A new evening: the same checks, nothing ticked. */
  protected again(when: CheckMoment): void {
    void this.store.changePlan(this.camp().id, (plan) => ({
      ...plan,
      checks: plan.checks.map((c) =>
        c.when === when ? { ...c, doneAt: null, doneBy: '' } : c,
      ),
    }));
  }

  /** "1.5" or "1,5"; anything else leaves the number as it was. */
  protected setEach(s: Supply, event: Event): void {
    const n = Number(this.value(event).trim().replace(',', '.'));
    if (Number.isFinite(n) && n >= 0 && n <= 10_000) {
      this.setSupply(s.id, { each: n });
    }
  }

  protected asPer(event: Event): SupplyPer {
    return this.value(event) as SupplyPer;
  }

  protected asList(event: Event): Supply['list'] {
    return this.value(event) as Supply['list'];
  }

  protected asMoment(event: Event): CheckMoment {
    return this.value(event) as CheckMoment;
  }

  protected remove(id: string): void {
    const kind = this.kind();
    this.editing.set(null);
    void this.store.changePlan(this.camp().id, (plan) => ({
      ...plan,
      [kind]: (plan[kind] as readonly Row[]).filter((r) => r.id !== id),
    }));
  }

  /** A line to fill in, open at once. */
  protected add(at: { list?: Supply['list']; when?: CheckMoment } = {}): void {
    const id = newRowId();
    const t = this.i18n.t().plan;
    const rows: { readonly [K in CampListKind]: Row } = {
      programme: { id, day: 0, at: '18:00', what: t.programme.new, who: '' },
      supplies: {
        id,
        list: at.list ?? 'kit',
        name: t.supplies.new,
        each: 1,
        per: 'camp',
        unit: '',
        done: false,
      },
      shifts: { id, task: t.team.new, who: '', day: 0, from: '', to: '' },
      checks: {
        id,
        when: at.when ?? 'before',
        text: t.checks.new,
        doneAt: null,
        doneBy: '',
      },
    };
    const kind = this.kind();
    void this.store.changePlan(this.camp().id, (plan) => ({
      ...plan,
      [kind]: [...(plan[kind] as readonly Row[]), rows[kind]],
    }));
    this.open(id);
  }

  protected open(id: string): void {
    this.editing.set(id);
    // Into its first box, with the words selected: typing replaces them.
    setTimeout(() => {
      const box = globalThis.document?.getElementById(`line-${id}`);
      box?.focus();
      if (box instanceof HTMLInputElement) box.select();
    });
  }

  protected close(event: Event): void {
    event.preventDefault();
    this.editing.set(null);
  }

  private change<K extends CampListKind>(
    kind: K,
    id: string,
    change: Partial<CampPlan[K][number]>,
  ): void {
    void this.store.changePlan(this.camp().id, (plan) => ({
      ...plan,
      [kind]: (plan[kind] as readonly Row[]).map((r) =>
        r.id === id ? { ...r, ...change } : r,
      ),
    }));
  }

  private byDay<T extends { readonly day: number }>(
    rows: readonly T[],
  ): { readonly label: string; readonly rows: readonly T[] }[] {
    // A shorter stay keeps the lines of the days it lost, on its last day.
    const last = this.camp().nights;
    return this.days()
      .map(({ day, label }) => ({
        label,
        rows: rows.filter((r) => Math.min(r.day, last) === day),
      }))
      .filter((d) => d.rows.length);
  }
}
