import {
  inject,
  Injectable,
  InjectionToken,
  type OnDestroy,
} from '@angular/core';
import { LOBBY_CHANNEL, type LobbyMessage } from '@ah/products/lasertag/domain';

/** The channel's name; tests give each run its own. */
export const LOBBY_NAME = new InjectionToken<string>('barq lobby channel', {
  factory: () => LOBBY_CHANNEL,
});

/**
 * The counter's side of the lobby screen: messages go to the lobby window
 * on the same computer over a BroadcastChannel. Nothing leaves the
 * machine, so the TV keeps working without internet.
 */
@Injectable({ providedIn: 'root' })
export class LobbyLink implements OnDestroy {
  private readonly channel =
    typeof BroadcastChannel === 'undefined'
      ? null
      : new BroadcastChannel(inject(LOBBY_NAME));
  /** The last message, for a lobby that opens in the middle of a game. */
  private last: LobbyMessage | null = null;

  constructor() {
    this.channel?.addEventListener('message', (event: MessageEvent) => {
      if ((event.data as { type?: string })?.type === 'hello' && this.last) {
        this.channel?.postMessage(this.last);
      }
    });
  }

  send(message: LobbyMessage): void {
    this.last = message;
    this.channel?.postMessage(message);
  }

  /** Opens the lobby screen in its own window, for the second screen. */
  open(): void {
    globalThis.open?.('/lobby', 'barq-lobby', 'popup');
  }

  ngOnDestroy(): void {
    this.channel?.close();
  }
}
