import { Injectable, signal } from '@angular/core';
import type { RunStage } from '@ah/products/gabes/domain/howto';

/** One guide in progress on this phone. */
export interface GuideRun {
  readonly id: string;
  readonly stage: RunStage;
  /** Indexes ticked in the "get ready" list and in the checks. */
  readonly ready: readonly number[];
  readonly checked: readonly number[];
  readonly updatedAt: string;
  readonly doneAt?: string;
}

const KEY = 'gabes.guides.runs';
/** The phone keeps the most recent runs only. */
const KEEP = 20;

function read(): readonly GuideRun[] {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list)
      ? list.filter(
          (r): r is GuideRun =>
            typeof r?.id === 'string' && typeof r?.stage?.at === 'string',
        )
      : [];
  } catch {
    return [];
  }
}

/**
 * Where each guide was left on this phone (ADR-0040), so a crew member who
 * puts the phone away at height picks up at the same step. It stays on the
 * phone: recording who did what for the team comes with tasks.
 */
@Injectable({ providedIn: 'root' })
export class RunMemory {
  private readonly runs = signal<readonly GuideRun[]>(read());

  get(id: string): GuideRun | undefined {
    return this.runs().find((r) => r.id === id);
  }

  /** The guide last touched and not finished, for "carry on". */
  latest(): GuideRun | undefined {
    return (
      this.runs().find((r) => !r.doneAt && r.stage.at !== 'ready') ??
      this.runs().find((r) => !r.doneAt && r.ready.length > 0)
    );
  }

  save(run: GuideRun): void {
    const rest = this.runs().filter((r) => r.id !== run.id);
    this.write([run, ...rest].slice(0, KEEP));
  }

  forget(id: string): void {
    this.write(this.runs().filter((r) => r.id !== id));
  }

  private write(list: readonly GuideRun[]): void {
    this.runs.set(list);
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(list));
    } catch {
      // Storage full or blocked: the run still works until the page closes.
    }
  }
}
