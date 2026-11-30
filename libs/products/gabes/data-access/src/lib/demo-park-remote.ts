import {
  type CheckEvent,
  type ChecklistItem,
  type ChecklistKind,
  type Duty,
  type Localized,
  sampleDay,
  type WindReading,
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

  async recordWind(reading: WindReading): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (this.day.wind.some((w) => w.id === reading.id)) return;
    this.day = { ...this.day, wind: [...this.day.wind, reading] };
  }

  /** The demo keeps one day: the rota saved is today's. */
  async saveRota(_day: string, duties: readonly Duty[]): Promise<void> {
    await this.wait();
    this.ensureOnline();
    const posts = new Set<string>();
    for (const d of duties) {
      const key = `${d.activityId}|${d.staffId}`;
      if (posts.has(key)) {
        // As the database's unique key does (one person, one post).
        throw new RemoteError('rejected', 'One person holds two posts');
      }
      posts.add(key);
    }
    this.day = { ...this.day, duties: [...duties] };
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
