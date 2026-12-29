import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import {
  EVENING_COSTS,
  type EveningNumbers,
  eveningSum,
} from '@ah/products/lasertag/domain';
import { AhNumberField } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { kept } from '../kept';
import { TeamI18n } from '../team-i18n';

type NumberId = keyof EveningNumbers;
const IDS: readonly NumberId[] = [
  'price',
  'players',
  'each',
  'share',
  ...EVENING_COSTS,
  'spent',
];

/** Sound numbers only: what a browser kept may be anything. */
function numbersOf(stored: unknown): EveningNumbers {
  const from = (stored ?? {}) as Record<string, unknown>;
  return Object.fromEntries(
    IDS.map((id) => [id, from[id]]).filter(
      ([, n]) => typeof n === 'number' && Number.isFinite(n) && n >= 0,
    ),
  );
}

/**
 * Does an evening pay? The owner's own numbers, typed here and kept on this
 * device: they are nobody else's business, and the app has none of its own.
 */
@Component({
  selector: 'lt-evening-money',
  imports: [AhNumberField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './evening-money.html',
  styleUrls: ['../../screens/screen.scss', '../pages/pages.scss'],
})
export class EveningMoney {
  private readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  readonly currency = input('TND');

  private readonly typed = kept<EveningNumbers>('evening', numbersOf);
  protected readonly numbers = this.typed.value.asReadonly();
  protected readonly costs = EVENING_COSTS;

  /** The answer, in sentences. */
  protected readonly answer = computed(() => {
    const t = this.team.t().events.money;
    const sum = eveningSum(this.numbers());
    if (!sum) return [];
    const money = this.i18n.money(
      Math.round(Math.abs(sum.left) * 1000),
      this.currency(),
    );
    return [
      sum.left < 0 ? t.short(money) : t.leaves(money),
      sum.even === null ? t.never : t.even(this.i18n.num(sum.even)),
      ...(sum.back === null ? [] : [t.back(this.i18n.num(sum.back))]),
    ];
  });

  protected set(id: NumberId, value: number | null): void {
    this.typed.save(numbersOf({ ...this.numbers(), [id]: value }));
  }
}
