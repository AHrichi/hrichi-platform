import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  costOf,
  DEVICES,
  type PartId,
  PARTS,
  shoppingList,
} from '@ah/products/lasertag/domain/gear';
import { AhButton, AhStepper } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { copyText, kept } from '../kept';
import { TeamI18n } from '../team-i18n';

type Prices = Partial<Record<PartId, number>>;

function readPrices(stored: unknown): Prices {
  const from = (stored ?? {}) as Record<string, unknown>;
  const prices: Prices = {};
  for (const { id } of PARTS) {
    const price = from[id];
    if (typeof price === 'number' && Number.isFinite(price) && price >= 0) {
      prices[id] = price;
    }
  }
  return prices;
}

/** The shopping list for so many kits, at the prices someone found. */
@Component({
  selector: 'lt-parts-page',
  imports: [AhButton, AhStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './parts-page.html',
  styleUrls: ['../../screens/screen.scss', './pages.scss', './parts-page.scss'],
})
export class PartsPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);

  protected readonly kits = signal(2);
  private readonly store = kept('prices', readPrices);
  protected readonly prices = this.store.value.asReadonly();
  protected readonly copied = signal(false);

  protected readonly lines = computed(() => {
    const t = this.team.t();
    return shoppingList(this.kits()).map(({ part, qty }) => ({
      id: part.id,
      name: t.parts.names[part.id][0],
      what: t.parts.names[part.id][1],
      spec: part.spec,
      qty,
      price: this.prices()[part.id],
      devices: DEVICES.filter((d) => part.qty[d])
        .map((d) => t.devices[d])
        .join(', '),
    }));
  });
  protected readonly cost = computed(() =>
    costOf(shoppingList(this.kits()), this.prices()),
  );
  protected readonly perKit = computed(
    () => costOf(shoppingList(1, 0), this.prices()).total,
  );

  /** Typed in dinars; the app's money is in millimes. */
  protected money(dinars: number): string {
    return this.i18n.money(Math.round(dinars * 1000), 'TND');
  }

  protected setPrice(id: PartId, typed: string): void {
    const price = Number(typed.trim().replace(',', '.'));
    const next = { ...this.prices() };
    if (typed.trim() === '' || !Number.isFinite(price) || price < 0) {
      delete next[id];
    } else {
      next[id] = price;
    }
    this.store.save(next);
  }

  protected async copy(): Promise<void> {
    const text = this.lines()
      .map((l) => `${l.qty} x ${l.name}: ${l.spec}`)
      .join('\n');
    this.copied.set(await copyText(text));
  }
}
