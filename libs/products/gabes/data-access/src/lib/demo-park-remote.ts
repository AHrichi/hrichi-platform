import { type CheckEvent, sampleDay } from '@ah/products/gabes/domain';
import type { ParkDay, ParkRemote } from './park-remote';

/**
 * The made-up park, kept in memory: the build with no server (ADR-0034,
 * demo first). Checks behave as the server's will: one per id, never
 * edited.
 */
export class DemoParkRemote implements ParkRemote {
  readonly isDemo = true;
  private day: ParkDay;

  constructor(
    now: () => Date = () => new Date(),
    private readonly delayMs = 0,
  ) {
    this.day = sampleDay(now());
  }

  async today(): Promise<ParkDay> {
    await this.wait();
    return this.day;
  }

  async recordCheck(check: CheckEvent): Promise<void> {
    await this.wait();
    if (this.day.checks.some((c) => c.id === check.id)) return;
    this.day = { ...this.day, checks: [...this.day.checks, check] };
  }

  private wait(): Promise<void> {
    return this.delayMs > 0
      ? new Promise((resolve) => setTimeout(resolve, this.delayMs))
      : Promise.resolve();
  }
}
