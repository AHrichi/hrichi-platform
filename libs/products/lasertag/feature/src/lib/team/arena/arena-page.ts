import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  arenaOf,
  type ArenaPlan,
  type MatchArena,
} from '@ah/products/lasertag/domain';
import {
  emptyArena,
  READY_MADE_ARENAS,
  samePlan,
} from '@ah/products/lasertag/domain/arena';
import { GUIDES } from '@ah/products/lasertag/domain/gear';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { VenueDesk } from '../../state/venue-desk';
import { ArenaMap } from '../../ui/arena-map';
import { TeamI18n } from '../team-i18n';
import { pageOf } from '../team-map';
import { ArenaDesk } from './arena-desk';

const CARDS = [
  'arena-simulator',
  'arena-light',
  'arena-materials',
  'arena-themes',
] as const;
const EMPTY_SIZE = { widthM: 20, lengthM: 10 };

/**
 * The Arena's door (ADR-0070): what is set up now, the drawing being worked
 * on, the saved ones and the ready-made ones to start from, then a card for
 * each page that helps to build it.
 */
@Component({
  selector: 'lt-arena-page',
  imports: [AhAlert, AhButton, ArenaMap, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './arena-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './arena-page.scss',
  ],
})
export class ArenaPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly desk = inject(ArenaDesk);
  private readonly venue = inject(VenueDesk);
  private readonly router = inject(Router);

  protected readonly guides = GUIDES.filter((g) => g.kind === 'arena');
  protected readonly cards = computed(() => {
    const t = this.team.t();
    return CARDS.map((key) => ({
      key,
      path: pageOf(key).path,
      title: t.pages[key].title,
      text: t.arena.cards[key],
    }));
  });

  protected readonly map = computed(() => this.venue.venue()?.maps[0] ?? null);
  protected readonly inUse = computed<MatchArena | null>(() => {
    const map = this.map();
    return map && (map.plan || map.size) ? arenaOf(map) : null;
  });
  protected readonly inUseText = computed(() => {
    const t = this.team.t().arena;
    const map = this.map();
    if (map?.plan) return t.nowPlan(map.plan.name);
    return map?.size ? t.nowMeasured : t.nowNothing;
  });

  protected readonly mine = computed(() => this.card(this.desk.plan()));
  protected readonly saved = computed(() => {
    const used = this.map()?.plan;
    return (
      this.desk.saved()?.map((a) => ({
        id: a.id,
        ...this.card(a.plan),
        used: !!used && samePlan(used, a.plan),
      })) ?? null
    );
  });
  protected readonly ready = computed(() => {
    const t = this.team.t().arena;
    return READY_MADE_ARENAS.map((r) => ({
      id: r.id,
      players: r.players,
      text: t.readyMade[r.id],
      ...this.card(r.plan),
    }));
  });
  /** The saved drawing someone is about to delete. */
  protected readonly leaving = signal<string | null>(null);

  constructor() {
    effect(() => {
      this.desk.team();
      untracked(() => void this.desk.load());
    });
  }

  private card(plan: ArenaPlan) {
    const t = this.team.t().arena;
    const [width, length] = [plan.widthM, plan.lengthM].map((n) =>
      this.i18n.num(n),
    );
    const { widthM, lengthM } = plan;
    return {
      plan,
      name: plan.name,
      size: t.size(width, length),
      picture: t.picture(plan.name, width, length),
      map: { widthM, lengthM, measured: true, plan },
    };
  }

  protected open(plan: ArenaPlan, id: string | null, players?: number): void {
    this.desk.open(plan, id, players);
    void this.router.navigateByUrl(pageOf('arena-plan').path);
  }

  protected openEmpty(): void {
    const { startEmpty } = this.team.t().arena;
    this.open(emptyArena(startEmpty, EMPTY_SIZE), null, 12);
  }

  protected async remove(id: string): Promise<void> {
    if (await this.desk.delete(id)) this.leaving.set(null);
  }
}
