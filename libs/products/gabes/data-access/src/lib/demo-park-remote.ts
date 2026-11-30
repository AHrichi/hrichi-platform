import {
  type CheckEvent,
  type ChecklistItem,
  type ChecklistKind,
  type Localized,
  sampleDay,
} from '@ah/products/gabes/domain';
import type { ParkDay, ParkRemote } from './park-remote';
import { RemoteError } from './remote-error';

/**
 * The made-up park, kept in memory: the build with no server (ADR-0034,
 * demo first). Checks behave as the server's will: one per id, never
 * edited. A "no signal" switch shows what the phone does offline.
 */
export class DemoParkRemote implements ParkRemote {
  readonly isDemo = true;
  private day: ParkDay;
  private online = true;
  private nextItem = 0;

  constructor(
    now: () => Date = () => new Date(),
    private readonly delayMs = 0,
  ) {
    this.day = sampleDay(now());
  }

  /** The demo's "no signal" switch. */
  setOnline(online: boolean): void {
    this.online = online;
  }

  /** Today as last loaded: a phone with no signal still shows it. */
  async today(): Promise<ParkDay> {
    await this.wait();
    return this.day;
  }

  async recordCheck(check: CheckEvent): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (this.day.checks.some((c) => c.id === check.id)) return;
    this.day = { ...this.day, checks: [...this.day.checks, check] };
  }

  async saveChecklist(
    activityId: string,
    kind: ChecklistKind,
    lines: readonly Localized[],
  ): Promise<readonly ChecklistItem[]> {
    await this.wait();
    this.ensureOnline();
    const items: ChecklistItem[] = lines.map((text, position) => ({
      id: `demo-item-${++this.nextItem}`,
      activityId,
      kind,
      position,
      text,
    }));
    this.day = {
      ...this.day,
      checklists: [
        ...this.day.checklists.filter(
          (i) => !(i.activityId === activityId && i.kind === kind),
        ),
        ...items,
      ],
    };
    return items;
  }

  private ensureOnline(): void {
    if (!this.online) throw new RemoteError('offline', 'No signal (demo)');
  }

  private wait(): Promise<void> {
    return this.delayMs > 0
      ? new Promise((resolve) => setTimeout(resolve, this.delayMs))
      : Promise.resolve();
  }
}
