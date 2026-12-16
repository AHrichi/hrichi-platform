import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { SwPush } from '@angular/service-worker';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import { AhButton } from '@ah/ui';
import { of } from 'rxjs';
import { GabesI18n } from '../i18n/gabes-i18n';
import { GABES_SUPABASE } from '../park/park-client';
import { ParkSession } from '../park/park-session';
import { PARK_REMOTE } from '../park/park-remote.token';

export type PushState =
  'demo' | 'not-set-up' | 'unsupported' | 'blocked' | 'on' | 'off';

const permission = (): NotificationPermission | 'unsupported' =>
  typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;

/** An iPhone or iPad not running the app from the Home Screen. */
function iosInBrowser(): boolean {
  const nav = globalThis.navigator as
    (Navigator & { standalone?: boolean }) | undefined;
  if (!nav || !/iPhone|iPad|iPod/.test(nav.userAgent)) return false;
  const standalone =
    nav.standalone === true ||
    globalThis.matchMedia?.('(display-mode: standalone)').matches === true;
  return !standalone;
}

/**
 * Feature 17: push notifications for staff, turned on per phone. The
 * server decides what each person hears about (their permissions, the
 * rota); this screen subscribes the phone (Web Push, through the
 * browser's own push service) and says what to expect.
 */
@Component({
  selector: 'ga-notifications-screen',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notifications-screen.html',
  styleUrls: ['../inputs/inputs.scss', './notifications-screen.scss'],
})
export class NotificationsScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly session = inject(ParkSession);
  private readonly remote = inject(PARK_REMOTE);
  private readonly config = inject(GABES_SUPABASE);
  private readonly swPush = inject(SwPush, { optional: true });

  private readonly subscription = toSignal(
    this.swPush?.isEnabled ? this.swPush.subscription : of(null),
    { initialValue: null },
  );
  private readonly permission = signal(permission());
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly failure = signal('');
  protected readonly iphone = iosInBrowser();

  protected readonly state = computed<PushState>(() => {
    if (!this.config) return 'demo';
    if (!this.config.vapidPublicKey) return 'not-set-up';
    if (!this.swPush?.isEnabled || this.permission() === 'unsupported') {
      return 'unsupported';
    }
    if (this.permission() === 'denied') return 'blocked';
    return this.subscription() ? 'on' : 'off';
  });

  constructor() {
    // Already on: keep the server's copy in the language used now.
    effect(() => {
      const sub = this.subscription();
      if (sub) untracked(() => void this.save(sub).catch(() => undefined));
    });
  }

  protected async turnOn(): Promise<void> {
    const key = this.config?.vapidPublicKey;
    if (!this.swPush || !key || this.busy()) return;
    const t = this.i18n.t().notifications;
    this.busy.set(true);
    this.message.set('');
    this.failure.set('');
    try {
      const sub = await this.swPush.requestSubscription({
        serverPublicKey: key,
      });
      await this.save(sub);
      this.message.set(t.turnedOn);
    } catch (error) {
      this.permission.set(permission());
      this.failure.set(
        this.permission() === 'denied'
          ? t.refused
          : remoteErrorKind(error) === 'offline'
            ? t.offline
            : t.failed,
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected async turnOff(): Promise<void> {
    const sub = this.subscription();
    if (!this.swPush || !sub || this.busy()) return;
    const t = this.i18n.t().notifications;
    this.busy.set(true);
    this.message.set('');
    this.failure.set('');
    try {
      // The server forgets the phone first; were it offline, the push
      // service would refuse the next message anyway and the server would
      // forget it then.
      await this.remote
        .deletePushSubscription(sub.endpoint)
        .catch(() => undefined);
      await this.swPush.unsubscribe();
      this.message.set(t.turnedOff);
    } catch {
      this.failure.set(t.failed);
    } finally {
      this.busy.set(false);
    }
  }

  private async save(sub: PushSubscription): Promise<void> {
    const json = sub.toJSON();
    await this.remote.savePushSubscription({
      endpoint: sub.endpoint,
      p256dh: json.keys?.['p256dh'] ?? '',
      auth: json.keys?.['auth'] ?? '',
      lang: this.i18n.lang(),
    });
  }
}
