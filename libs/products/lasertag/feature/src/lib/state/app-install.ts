import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { BarqSession, SESSION_STORAGE } from './barq-session';
import { PUSH_DEVICE } from './push-device';

/** Chrome's own offer, held back until someone presses our button. */
interface InstallOffer extends Event {
  prompt(): Promise<unknown>;
}

const LATER = 'barq.install-later.v1';

/**
 * Adding BARQ to the phone's Home Screen: it opens like any app, works
 * without a connection, and an iPhone gives it notifications only then.
 * Made with the shell, since the browser offers it once, early.
 */
@Injectable({ providedIn: 'root' })
export class AppInstall {
  private readonly session = inject(BarqSession);
  private readonly storage = inject(SESSION_STORAGE);
  private readonly device = inject(PUSH_DEVICE);

  private readonly offer = signal<InstallOffer | null>(null);
  private readonly installed = signal(this.device.installed());
  private readonly later = signal(this.saidLater());

  /** How this phone does it, or null when there is nothing to offer. */
  readonly way = computed<'button' | 'by-hand' | null>(() => {
    if (this.installed() || this.later() || this.session.demo()) return null;
    if (this.offer()) return 'button';
    // An iPhone has no button for it: its owner goes through Share.
    return this.device.support() === 'install-first' ? 'by-hand' : null;
  });

  constructor() {
    const offered = (event: Event) => {
      event.preventDefault();
      this.offer.set(event as InstallOffer);
    };
    const done = () => this.installed.set(true);
    globalThis.addEventListener?.('beforeinstallprompt', offered);
    globalThis.addEventListener?.('appinstalled', done);
    inject(DestroyRef).onDestroy(() => {
      globalThis.removeEventListener?.('beforeinstallprompt', offered);
      globalThis.removeEventListener?.('appinstalled', done);
    });
  }

  /** The browser asks its own question; an offer can be used once. */
  async add(): Promise<void> {
    const offer = this.offer();
    this.offer.set(null);
    await offer?.prompt();
  }

  notNow(): void {
    this.later.set(true);
    try {
      this.storage.setItem(LATER, '1');
    } catch {
      // Blocked storage: it is offered again on the next visit.
    }
  }

  private saidLater(): boolean {
    try {
      return this.storage.getItem(LATER) !== null;
    } catch {
      return false;
    }
  }
}
