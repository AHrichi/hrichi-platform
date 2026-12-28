import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  FIRST_VENUE_BOOKING,
  type LobbyCall,
  type LobbyNews,
  type LobbyTheme,
  localDay,
  type ModeId,
  themeOn,
} from '@ah/products/lasertag/domain';
import { BarqI18n } from '../../i18n/barq-i18n';
import { themeLine } from '../../i18n/theme-line';
import { demoLobby, LOBBY_NAME } from '../../state/lobby-link';
import { BoltMark } from '../../ui/bolt-mark';

/**
 * The lobby TV: no sign-in, no buttons, big type. It listens to the
 * counter's page on the same computer (a BroadcastChannel), so it keeps
 * going without internet. Calls are announced politely to screen readers,
 * and the flash on a call stays still under reduced motion.
 */
@Component({
  selector: 'lt-lobby-screen',
  imports: [BoltMark],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lobby-screen.html',
  styleUrl: './lobby-screen.scss',
  host: { '[attr.data-look]': 'theme()?.look ?? null' },
})
export class LobbyScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly message = signal<LobbyNews>({
    type: 'idle',
    next: null,
  });
  /** What the arena wears, from the counter; until it speaks, the calendar's. */
  protected readonly theme = computed<LobbyTheme | null>(() => {
    const said = this.message().theme;
    if (said !== undefined) return said;
    return themeOn(localDay(new Date(), FIRST_VENUE_BOOKING));
  });
  protected readonly banner = computed(() => {
    const theme = this.theme();
    return theme && themeLine(this.i18n.t(), theme.id);
  });

  constructor() {
    if (typeof BroadcastChannel === 'undefined') return;
    const name = inject(LOBBY_NAME);
    const demo = inject(ActivatedRoute).snapshot.queryParamMap.has('demo');
    const channel = new BroadcastChannel(demo ? demoLobby(name) : name);
    channel.addEventListener('message', (event: MessageEvent) => {
      const data = event.data as LobbyNews;
      if (
        data?.type === 'idle' ||
        data?.type === 'live' ||
        data?.type === 'result'
      ) {
        this.message.set(data);
      }
    });
    // Ask the counter for where things stand, if it's already running.
    channel.postMessage({ type: 'hello' });
    inject(DestroyRef).onDestroy(() => channel.close());
  }

  protected teamName(team: string): string {
    return (this.i18n.t().teams as Record<string, string>)[team] ?? team;
  }

  protected mode(id: ModeId): string {
    return this.i18n.t().modes[id];
  }

  protected clock(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  protected call(c: LobbyCall): string {
    const calls = this.i18n.t().lobby.calls;
    const name = this.i18n.ltr(c.name);
    if (c.kind === 'streak') return calls.streak(name, this.i18n.num(c.count));
    return calls[c.kind](name);
  }

  protected result(
    winner: string,
    names: readonly { slot: number; name: string }[],
  ): string {
    const results = this.i18n.t().results as Record<
      string,
      string | ((n: string) => string)
    >;
    if (winner.startsWith('slot:')) {
      const slot = Number(winner.slice(5));
      const name = names.find((n) => n.slot === slot)?.name ?? '?';
      return this.i18n.t().results.solo(this.i18n.ltr(name));
    }
    const text = results[winner];
    return typeof text === 'string' ? text : this.i18n.t().results.draw;
  }

  protected teams(
    scores: Readonly<Record<string, number>>,
  ): { team: string; score: number }[] {
    return Object.entries(scores).map(([team, score]) => ({ team, score }));
  }
}
