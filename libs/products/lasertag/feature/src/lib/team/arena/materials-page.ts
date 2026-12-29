import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  type Anchoring,
  ANCHORING_START,
  holdBay,
  setUpMinutes,
  setUpWork,
  SUPPLIES,
  suppliesFor,
  supplyCost,
  type SupplyGroup,
  weightsPerPost,
} from '@ah/products/lasertag/domain/arena';
import { AhAlert, AhButton, AhFoldSection, AhStepper } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { copyText } from '../../ui/copy-text';
import { kept } from '../kept';
import { keptPrices } from '../prices';
import { TeamI18n } from '../team-i18n';
import { ArenaWords } from './arena-words';
import { ArenaDesk } from './arena-desk';

const GROUPS: readonly SupplyGroup[] = [
  'fence',
  'inside',
  'roof',
  'light',
  'safety',
];
const WIND = { min: 20, max: 80, step: 5 } as const;
const BRACE = { min: 1, max: 3, step: 0.5 } as const;

/** The numbers that make sense; for the others, what was there before. */
function anchoringOf(given: unknown, before: Anchoring): Anchoring {
  const { windKmh, braceM } = (given ?? {}) as Partial<Anchoring>;
  const sound = (n: unknown, { min, max }: typeof WIND | typeof BRACE) =>
    typeof n === 'number' && n >= min && n <= max;
  return {
    windKmh: sound(windKmh, WIND) ? (windKmh as number) : before.windKmh,
    braceM: sound(braceM, BRACE) ? (braceM as number) : before.braceM,
  };
}

/**
 * What to buy for the arena being drawn (ADR-0070): quantities, the weight
 * that holds it in the wind, and how long it takes to put up. Prices are
 * the owner's: typed here, kept here.
 */
@Component({
  selector: 'lt-materials-page',
  imports: [AhAlert, AhButton, AhFoldSection, AhStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './materials-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    '../pages/parts-page.scss',
    './materials-page.scss',
  ],
})
export class MaterialsPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly words = inject(ArenaWords);
  private readonly desk = inject(ArenaDesk);

  protected readonly wind = WIND;
  protected readonly brace = BRACE;

  private readonly anchoring = kept('anchoring', (stored) =>
    anchoringOf(stored, ANCHORING_START),
  );
  protected readonly how = this.anchoring.value.asReadonly();
  protected readonly people = signal(4);
  protected readonly copied = signal(false);
  protected readonly typed = keptPrices(
    'arena-prices',
    SUPPLIES.map((s) => s.id),
  );

  protected readonly of = computed(() => {
    const t = this.words.t();
    const { name, widthM, lengthM } = this.desk.plan();
    const size = t.size(this.i18n.num(widthM), this.i18n.num(lengthM));
    return t.materials.of(name, size);
  });
  protected readonly hold = computed(() => {
    const plan = this.desk.plan();
    return this.words
      .t()
      .materials.hold(
        this.i18n.num(holdBay(plan.wallM, this.how()).weightKg),
        this.i18n.num(weightsPerPost(plan, this.how())),
      );
  });

  private readonly list = computed(() =>
    suppliesFor(this.desk.plan(), this.how()),
  );
  protected readonly groups = computed(() => {
    const t = this.words.t().materials;
    const prices = this.typed.prices();
    return GROUPS.map((id) => ({
      id,
      title: t.group[id],
      lines: this.list()
        .filter((l) => l.group === id)
        .map((l) => ({
          id: l.id,
          name: t.names[l.id][0],
          what: t.names[l.id][1],
          qty: `${this.i18n.num(l.qty)} ${t.unit[l.unit]}`.trim(),
          each: t.each[l.unit],
          price: prices[l.id],
        })),
    })).filter((g) => g.lines.length > 0);
  });
  protected readonly cost = computed(() =>
    supplyCost(this.list(), this.typed.prices()),
  );

  protected readonly time = computed(() => {
    const all = setUpMinutes(this.desk.plan(), this.how(), this.people());
    return this.words
      .t()
      .materials.time(
        this.i18n.num(Math.floor(all / 60)),
        String(all % 60).padStart(all >= 60 ? 2 : 1, '0'),
      );
  });
  protected readonly jobs = computed(() => {
    const t = this.words.t().materials;
    return setUpWork(this.desk.plan(), this.how()).map(({ job, minutes }) =>
      t.job(t.jobs[job], this.i18n.num(minutes)),
    );
  });

  protected setHow(change: Partial<Anchoring>): void {
    this.anchoring.save(anchoringOf(change, this.how()));
  }

  /** Typed in dinars; the app's money is in millimes. */
  protected money(dinars: number): string {
    return this.i18n.money(Math.round(dinars * 1000), 'TND');
  }

  protected async copy(): Promise<void> {
    const text = [
      this.of(),
      ...this.groups().flatMap((g) => [
        '',
        g.title,
        ...g.lines.map((l) => `${l.qty} x ${l.name}: ${l.what}`),
      ]),
    ].join('\n');
    this.copied.set(await copyText(text));
  }
}
