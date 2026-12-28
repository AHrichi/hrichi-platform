import { InjectionToken } from '@angular/core';
import { type BrowserLike, WebPushDevice } from '@ah/platform/web-push';

/** What this browser can do for an installed app; tests provide a fake. */
export const PUSH_DEVICE = new InjectionToken<WebPushDevice>('BARQ push', {
  providedIn: 'root',
  factory: () => new WebPushDevice(globalThis as unknown as BrowserLike),
});
