import { InjectionToken } from '@angular/core';
import { LOBBY_CHANNEL } from '@ah/products/lasertag/domain';

/** The channel's name; tests give each run its own. */
export const LOBBY_NAME = new InjectionToken<string>('barq lobby channel', {
  factory: () => LOBBY_CHANNEL,
});

/** The demo's own channel, so it never shows on a real venue's TV. */
export const demoLobby = (name: string) => `${name}-demo`;
