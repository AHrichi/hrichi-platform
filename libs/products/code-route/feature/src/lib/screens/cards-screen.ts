import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  seededRandom,
  shuffled,
  SIGNS,
  type SignFamily,
} from '@ah/products/code-route/domain';
import { AhButton, AhFlipCard, AhSelect } from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { CrIcon } from '../ui/icon';
import { SignPicture } from '../ui/sign-picture';

const FAMILIES: readonly SignFamily[] = [
  ...new Set(SIGNS.map((sign) => sign.family)),
];

/** The signs on cards: the ones not known come back at the end. */
@Component({
  selector: 'cr-cards-screen',
  imports: [AhButton, AhFlipCard, AhSelect, CrIcon, RouterLink, SignPicture],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cards-screen.html',
  styleUrls: ['./screen.scss', './cards-screen.scss'],
})
export class CardsScreen {
  protected readonly i18n = inject(RouteI18n);
  private readonly random = seededRandom(Math.floor(Math.random() * 1e9));

  protected readonly family = signal<SignFamily | 'all' | null>('all');
  protected readonly families = computed(() => {
    const t = this.i18n.t();
    return [
      { value: 'all' as const, label: t.cards.all },
      ...FAMILIES.map((value) => ({ value, label: t.families[value] })),
    ];
  });
  private readonly turn = signal(0);
  protected readonly pile = linkedSignal(() => {
    this.turn();
    const family = this.family();
    return shuffled(
      this.random,
      SIGNS.filter((s) => !family || family === 'all' || s.family === family),
    );
  });
  protected readonly card = computed(() => this.pile()[0] ?? null);
  protected readonly flipped = linkedSignal<unknown, boolean>({
    source: this.pile,
    computation: () => false,
  });

  protected knew(): void {
    this.pile.update((pile) => pile.slice(1));
  }
  protected later(): void {
    this.pile.update((pile) => [...pile.slice(1), pile[0]]);
  }
  protected restart(): void {
    this.turn.update((n) => n + 1);
  }
}
