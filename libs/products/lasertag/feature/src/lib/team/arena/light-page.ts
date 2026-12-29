import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { layoutOf } from '@ah/products/lasertag/domain';
import {
  coverFor,
  COVERS,
  lightInside,
  longestLine,
  reachIn,
  SKIES,
  SUN_WAYS,
  WALL_CLOTHS,
} from '@ah/products/lasertag/domain/arena';
import { AhAlert, AhNumberField } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { kept } from '../kept';
import { goodRange, keptRange } from '../range-results';
import { TeamI18n } from '../team-i18n';
import { ArenaWords } from './arena-words';
import { ArenaDesk } from './arena-desk';

/** What this kind of gear is expected to do, until someone measures it. */
const GUESS_M = 30;

/**
 * Sun and shade (ADR-0070): how far a shot still counts at each hour under
 * each cover, what is enough for the arena being drawn, and the cheap ways
 * to keep the light out. Rough numbers from a data sheet: the range test in
 * the real place has the last word, and the page starts from it.
 */
@Component({
  selector: 'lt-light-page',
  imports: [AhAlert, AhNumberField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './light-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './light-page.scss',
  ],
})
export class LightPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly words = inject(ArenaWords);
  private readonly desk = inject(ArenaDesk);

  protected readonly skies = SKIES;
  protected readonly ways = SUN_WAYS;
  protected readonly cloths = WALL_CLOTHS;

  /** Typed here, else measured on "Gear test", else a guess. */
  private readonly typed = kept('light', (stored) =>
    typeof stored === 'number' && stored > 0 ? stored : null,
  );
  protected readonly measured = goodRange(keptRange().value());
  protected readonly range = computed(
    () => this.typed.value() ?? this.measured ?? GUESS_M,
  );
  protected readonly rangeHint = computed(() => {
    const t = this.words.t().light;
    return this.measured === null
      ? t.rangeGuess
      : t.rangeMeasured(this.i18n.num(this.measured));
  });

  protected readonly needM = computed(
    () => longestLine(layoutOf(this.desk.plan()))?.m ?? 0,
  );
  protected readonly need = computed(() =>
    this.words
      .t()
      .light.need(this.i18n.num(this.needM()), this.desk.plan().name),
  );

  /** For each hour, the least that is enough. */
  protected readonly answers = computed(() => {
    const t = this.words.t().light;
    return SKIES.map(({ id, lux }) => {
      const cover = coverFor(lux, this.needM(), this.range());
      return {
        id,
        enough: cover !== null,
        text: cover ? t.best(t.sky[id], t.cover[cover]) : t.bestNone(t.sky[id]),
      };
    });
  });
  protected readonly rows = computed(() =>
    COVERS.map((cover) => ({
      id: cover.id,
      cells: SKIES.map(({ id, lux }) => {
        const m = this.range() * reachIn(lightInside(lux, cover.id));
        return { id, m: Math.round(m), enough: m >= this.needM() };
      }),
    })),
  );

  protected setRange(metres: number | null): void {
    this.typed.save(metres !== null && metres > 0 ? metres : null);
  }
}
