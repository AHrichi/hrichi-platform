/**
 * The step-by-step guides (the shape Gabes Adventure uses, ADR-0040): what
 * to have ready, one step at a time, what to check after. The words live
 * with the app's languages; this is the order and the way through.
 */
export type GuideKind = 'run' | 'arena' | 'build' | 'care';
export const GUIDES = [
  { id: 'open-day', kind: 'run' },
  { id: 'run-match', kind: 'run' },
  { id: 'close-day', kind: 'run' },
  { id: 'run-tournament', kind: 'run' },
  { id: 'arena-up', kind: 'arena' },
  { id: 'arena-down', kind: 'arena' },
  { id: 'measure-light', kind: 'arena' },
  { id: 'build-blaster', kind: 'build' },
  { id: 'build-vest', kind: 'build' },
  { id: 'load-firmware', kind: 'build' },
  { id: 'connect-gateway', kind: 'build' },
  { id: 'print-shell', kind: 'build' },
  { id: 'blender-claude', kind: 'build' },
  { id: 'range-test', kind: 'care' },
  { id: 'battery-care', kind: 'care' },
  { id: 'broken-kit', kind: 'care' },
] as const satisfies readonly {
  readonly id: string;
  readonly kind: GuideKind;
}[];
export type GuideId = (typeof GUIDES)[number]['id'];

export interface GuideWords {
  readonly title: string;
  /** When you need it, in one line. */
  readonly use: string;
  /** Ticked before starting. */
  readonly before: readonly string[];
  readonly steps: readonly string[];
  /** Ticked after the last step. */
  readonly check: readonly string[];
  readonly never: readonly string[];
}

export type RunStage =
  | { readonly at: 'ready' }
  | { readonly at: 'step'; readonly index: number }
  | { readonly at: 'check' }
  | { readonly at: 'done' };

type Length = Pick<GuideWords, 'steps' | 'check'>;

export function nextStage(guide: Length, stage: RunStage): RunStage {
  if (stage.at === 'ready') return { at: 'step', index: 0 };
  if (stage.at === 'step') {
    if (stage.index + 1 < guide.steps.length) {
      return { at: 'step', index: stage.index + 1 };
    }
    return guide.check.length > 0 ? { at: 'check' } : { at: 'done' };
  }
  return { at: 'done' };
}

export function previousStage(guide: Length, stage: RunStage): RunStage {
  const last: RunStage = { at: 'step', index: guide.steps.length - 1 };
  if (stage.at === 'step') {
    return stage.index > 0
      ? { at: 'step', index: stage.index - 1 }
      : { at: 'ready' };
  }
  if (stage.at === 'check') return last;
  if (stage.at === 'done') {
    return guide.check.length > 0 ? { at: 'check' } : last;
  }
  return stage;
}

/** From 0 (getting ready) to 1 (done). */
export function runProgress(guide: Length, stage: RunStage): number {
  const all = guide.steps.length + (guide.check.length > 0 ? 1 : 0) + 1;
  if (stage.at === 'ready') return 0;
  if (stage.at === 'step') return (stage.index + 1) / all;
  return stage.at === 'check' ? (all - 1) / all : 1;
}
