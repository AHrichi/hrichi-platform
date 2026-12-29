import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  ARENA_THEME_IDS,
  ARENA_THEMES,
  type ArenaThemeId,
} from '@ah/products/lasertag/domain';
import {
  DECOR,
  readyMade,
  THEME_ARENA,
} from '@ah/products/lasertag/domain/arena';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { VenueDesk } from '../../state/venue-desk';
import { ArenaMap } from '../../ui/arena-map';
import { TeamI18n } from '../team-i18n';
import { ArenaWords } from './arena-words';
import { pageOf } from '../team-map';
import { ArenaDesk } from './arena-desk';

/**
 * The four themes the arena can wear (ADR-0070): cheap ways to dress it,
 * the layout that suits it, and the colours on the players' app. Each card
 * wears its own colours, so choosing is looking.
 */
@Component({
  selector: 'lt-themes-page',
  imports: [AhAlert, AhButton, ArenaMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './themes-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './themes-page.scss',
  ],
})
export class ThemesPage {
  private readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly words = inject(ArenaWords);
  protected readonly desk = inject(ArenaDesk);
  protected readonly venue = inject(VenueDesk);
  private readonly router = inject(Router);

  protected readonly wearing = computed(
    () => this.venue.venue()?.theme ?? null,
  );
  /** Said out loud when it changes: the badge is on one card among four. */
  protected readonly worn = computed(() => {
    const t = this.words.t().themes;
    const theme = this.wearing();
    return theme && theme in t.names
      ? t.wearingNow(t.names[theme as ArenaThemeId])
      : '';
  });
  protected readonly themes = computed(() => {
    const t = this.words.t();
    return ARENA_THEME_IDS.map((id) => {
      const { plan } = readyMade(THEME_ARENA[id]);
      const { name, widthM, lengthM } = plan;
      const [width, length] = [widthM, lengthM].map((n) => this.i18n.num(n));
      return {
        id,
        look: ARENA_THEMES[id].look,
        name: t.themes.names[id],
        line: t.themes.lines[id],
        decor: DECOR[id].map((d) => t.themes.decorOf[d]),
        layout: t.themes.layout(name),
        picture: t.picture(name, width, length),
        map: { widthM, lengthM, measured: true, plan },
      };
    });
  });

  protected openLayout(theme: ArenaThemeId): void {
    const { plan, players } = readyMade(THEME_ARENA[theme]);
    this.desk.open(plan, null, players);
    void this.router.navigateByUrl(pageOf('arena-plan').path);
  }

  protected wear(theme: ArenaThemeId | null): void {
    void this.venue.manage((api, slug) => api.setTheme(slug, theme));
  }
}
