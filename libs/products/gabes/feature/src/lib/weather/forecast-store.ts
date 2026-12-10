import { inject, Injectable, signal } from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import { type Forecast, forecastFromServer } from '@ah/products/gabes/domain';
import { PARK_REMOTE } from '../park/park-remote.token';

const KEY = 'gabes.forecast';

/**
 * The weather forecast, kept on the phone: planning happens in the
 * office and on the move, not always with signal. It holds no personal
 * data, so it stays after sign-out.
 */
@Injectable({ providedIn: 'root' })
export class ForecastStore {
  private readonly remote = inject(PARK_REMOTE);

  /** The forecast to show; null until loaded once, here or ever. */
  readonly forecast = signal<Forecast | null>(read());
  /** True when the server couldn't be reached and this is the kept copy. */
  readonly fromPhone = signal(false);
  /** The server answered with an error (not a lack of signal). */
  readonly failed = signal(false);
  readonly loading = signal(false);

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const forecast = await this.remote.forecast();
      this.forecast.set(forecast);
      this.fromPhone.set(false);
      this.failed.set(false);
      write(forecast);
    } catch (error) {
      const offline = remoteErrorKind(error) === 'offline';
      this.fromPhone.set(offline && this.forecast() !== null);
      this.failed.set(!offline);
    } finally {
      this.loading.set(false);
    }
  }
}

function read(): Forecast | null {
  try {
    const kept = globalThis.localStorage?.getItem(KEY);
    // Checked like the server's answer: an old app's copy can't break it.
    return kept ? forecastFromServer(JSON.parse(kept)) : null;
  } catch {
    return null;
  }
}

function write(forecast: Forecast): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(forecast));
  } catch {
    // Storage full or blocked: the forecast still shows while online.
  }
}
