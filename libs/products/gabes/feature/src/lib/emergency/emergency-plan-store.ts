import { inject, Injectable, signal } from '@angular/core';
import type { EmergencyPlan } from '@ah/products/gabes/domain';
import { PARK_REMOTE } from '../park/park-remote.token';

const KEY = 'gabes.emergency-plan';

/**
 * The emergency plan, kept on the phone (feature 14): an accident at the
 * far end of the zip line may have no signal, and that's when the plan
 * matters. Loaded from the server when it can be; otherwise the last copy.
 * It holds the venue's procedures and numbers, no personal data, so it
 * stays after sign-out.
 */
@Injectable({ providedIn: 'root' })
export class EmergencyPlanStore {
  private readonly remote = inject(PARK_REMOTE);

  /** The plan to show; null until loaded once, here or ever. */
  readonly plan = signal<EmergencyPlan | null>(read());
  /** True when the server couldn't be reached and this is the kept copy. */
  readonly fromPhone = signal(false);
  readonly loaded = signal(false);

  async load(): Promise<void> {
    try {
      const plan = await this.remote.emergencyPlan();
      this.plan.set(plan);
      this.fromPhone.set(false);
      write(plan);
    } catch {
      this.fromPhone.set(true);
    } finally {
      this.loaded.set(true);
    }
  }
}

function read(): EmergencyPlan | null {
  try {
    const kept = globalThis.localStorage?.getItem(KEY);
    return kept ? (JSON.parse(kept) as EmergencyPlan) : null;
  } catch {
    return null;
  }
}

function write(plan: EmergencyPlan): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(plan));
  } catch {
    // Storage full or blocked: the plan still shows while online.
  }
}
