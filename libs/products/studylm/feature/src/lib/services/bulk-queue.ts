import { type Pause, pauseFor } from './lesson-generator';

/**
 * How long everything waits when the free models are busy. Their budgets are
 * per minute and shared, so trying the next job at once would only use up
 * another refusal. The last wait is for the model that reads the official
 * pages, which can be in high demand for minutes.
 */
export const BUSY_WAITS_MS = [20_000, 45_000, 60_000, 120_000] as const;

export type BulkJobStatus = 'waiting' | 'writing' | 'done' | 'failed';

export interface QueueJob {
  /** A lesson fills both lanes itself; cards and quizzes run two at a time. */
  readonly lanes: 1 | 2;
  run(lane: 0 | 1, signal: AbortSignal): Promise<void>;
}

export interface QueueReport<J> {
  status(job: J, status: BulkJobStatus, error?: unknown): void;
  /** The AI is busy until then; null once work goes on. */
  paused(until: number | null): void;
}

export interface QueueOptions {
  signal: AbortSignal;
  /** Failures that pass by themselves: busy models, a dropped connection. */
  passes(error: unknown): boolean;
  pause?: Pause;
  now?: () => number;
}

/**
 * Runs jobs in order over two lanes. A failure that passes makes every job
 * wait, then the same one goes again; any other failure gets one more try.
 * Returns "busy" when the models stayed busy through every wait: the daily
 * budget is probably used up, so what is left keeps waiting for the learner.
 */
export async function runBulkQueue<J extends QueueJob>(
  jobs: readonly J[],
  report: QueueReport<J>,
  { signal, passes, pause = pauseFor, now = Date.now }: QueueOptions,
): Promise<'finished' | 'cancelled' | 'busy'> {
  const queue = [...jobs];
  const free = new Set<0 | 1>([0, 1]);
  const active = new Set<Promise<void>>();
  const retried = new Set<J>();
  let waits = 0;
  let resume: Promise<void> | null = null;
  let stopped: 'busy' | null = null;

  /** One wait for all, however many jobs were refused at the same moment. */
  const waitForModels = () => {
    if (resume) return;
    const ms = BUSY_WAITS_MS[waits++];
    if (ms === undefined) {
      stopped = 'busy';
      return;
    }
    report.paused(now() + ms);
    resume = pause(ms, signal)
      .catch(() => undefined)
      .then(() => {
        resume = null;
        report.paused(null);
      });
  };

  const run = async (job: J, lane: 0 | 1) => {
    report.status(job, 'writing');
    try {
      await job.run(lane, signal);
      waits = 0;
      report.status(job, 'done');
    } catch (error) {
      if (signal.aborted) {
        report.status(job, 'waiting');
      } else if (passes(error)) {
        report.status(job, 'waiting');
        queue.unshift(job);
        waitForModels();
      } else if (!retried.has(job)) {
        retried.add(job);
        report.status(job, 'waiting');
        queue.unshift(job);
      } else {
        report.status(job, 'failed', error);
      }
    }
  };

  while (!signal.aborted && !stopped) {
    if (resume) {
      await Promise.all([resume, ...active]);
      continue;
    }
    const next = queue[0];
    if (next && free.size >= next.lanes) {
      queue.shift();
      const lanes = [...free].sort().slice(0, next.lanes);
      for (const lane of lanes) free.delete(lane);
      const task = run(next, lanes[0]).finally(() => {
        for (const lane of lanes) free.add(lane);
        active.delete(task);
      });
      active.add(task);
      continue;
    }
    if (active.size === 0) break;
    await Promise.race(active);
  }
  await Promise.all(active);
  return signal.aborted ? 'cancelled' : (stopped ?? 'finished');
}
