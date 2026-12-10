import { inject, Injectable, signal } from '@angular/core';
import type { ParkInfo } from '@ah/products/gabes/domain';
import { PARK_REMOTE } from '../park/park-remote.token';

const KEY = 'gabes.park-info';

/**
 * Prices, opening hours and the park's texts, kept on the phone: a
 * visitor asks at the gate, where the signal may be gone. No personal
 * data, so it stays after sign-out.
 */
@Injectable({ providedIn: 'root' })
export class ParkInfoStore {
  private readonly remote = inject(PARK_REMOTE);

  /** Null until loaded once, here or ever. */
  readonly info = signal<ParkInfo | null>(read());
  /** True when the server couldn't be reached and this is the kept copy. */
  readonly fromPhone = signal(false);
  readonly failed = signal(false);
  readonly loaded = signal(false);

  async load(): Promise<void> {
    try {
      const info = await this.remote.parkInfo();
      this.info.set(info);
      this.fromPhone.set(false);
      this.failed.set(false);
      write(info);
    } catch {
      if (this.info()) this.fromPhone.set(true);
      else this.failed.set(true);
    } finally {
      this.loaded.set(true);
    }
  }
}

function read(): ParkInfo | null {
  try {
    const kept = globalThis.localStorage?.getItem(KEY);
    const info = kept ? (JSON.parse(kept) as ParkInfo) : null;
    return info && Array.isArray(info.prices) && Array.isArray(info.week)
      ? info
      : null;
  } catch {
    return null;
  }
}

function write(info: ParkInfo): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(info));
  } catch {
    // Storage full or blocked: it still shows while online.
  }
}
