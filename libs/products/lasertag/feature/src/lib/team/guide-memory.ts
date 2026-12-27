import { Injectable } from '@angular/core';
import { GUIDES, type GuideId } from '@ah/products/lasertag/domain/gear';
import { kept } from './kept';

type Steps = Partial<Record<GuideId, number>>;

function readSteps(stored: unknown): Steps {
  const from = (stored ?? {}) as Record<string, unknown>;
  const steps: Steps = {};
  for (const { id } of GUIDES) {
    const step = from[id];
    if (typeof step === 'number' && Number.isInteger(step) && step >= 0) {
      steps[id] = step;
    }
  }
  return steps;
}

/** The step someone stopped at in each guide, on this device. */
@Injectable({ providedIn: 'root' })
export class GuideMemory {
  private readonly store = kept('guides', readSteps);
  readonly steps = this.store.value.asReadonly();

  remember(id: GuideId, step: number): void {
    this.store.save({ ...this.steps(), [id]: step });
  }

  forget(id: GuideId): void {
    const next = { ...this.steps() };
    delete next[id];
    this.store.save(next);
  }
}
