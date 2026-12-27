import {
  inject,
  Injectable,
  InjectionToken,
  type OnDestroy,
} from '@angular/core';
import { LOBBY_CHANNEL, type LobbyMessage } from '@ah/products/lasertag/domain';
import { BarqSession } from './barq-session';

/** The channel's name; tests give each run its own. */
export const LOBBY_NAME = new InjectionToken<string>('barq lobby channel', {
  factory: () => LOBBY_CHANNEL,
});

/** The demo's own channel, so it never shows on a real venue's TV. */
export const demoLobby = (name: string) => `${name}-demo`;

/**
 * The counter's side of the lobby screen: messages go to the lobby window
 * on the same computer over a BroadcastChannel. Nothing leaves the
 * machine, so the TV keeps working without internet.
 */
@Injectable({ providedIn: 'root' })
export class LobbyLink implements OnDestroy {
  private readonly session = inject(BarqSession);
  private readonly name = inject(LOBBY_NAME);
  private readonly real = this.listen(this.name);
  private demo: Line | null = null;

  private get line(): Line {
    if (!this.session.demo()) return this.real;
    this.demo ??= this.listen(demoLobby(this.name));
    return this.demo;
  }

  private listen(name: string): Line {
    const line: Line = {
      channel:
        typeof BroadcastChannel === 'undefined'
          ? null
          : new BroadcastChannel(name),
      last: null,
    };
    line.channel?.addEventListener('message', (event: MessageEvent) => {
      if ((event.data as { type?: string })?.type === 'hello' && line.last) {
        line.channel?.postMessage(line.last);
      }
    });
    return line;
  }

  send(message: LobbyMessage): void {
    const line = this.line;
    line.last = message;
    line.channel?.postMessage(message);
  }

  /** Opens the lobby screen in its own window, for the second screen. */
  open(): void {
    const demo = this.session.demo() !== null;
    globalThis.open?.(
      demo ? '/lobby?demo=1' : '/lobby',
      demo ? 'barq-lobby-demo' : 'barq-lobby',
      'popup',
    );
  }

  ngOnDestroy(): void {
    this.real.channel?.close();
    this.demo?.channel?.close();
  }
}

interface Line {
  readonly channel: BroadcastChannel | null;
  /** The last message, for a lobby that opens in the middle of a game. */
  last: LobbyMessage | null;
}
