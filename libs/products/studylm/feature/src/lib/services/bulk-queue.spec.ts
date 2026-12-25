import { type BulkJobStatus, BUSY_WAITS_MS, runBulkQueue } from './bulk-queue';

class Busy extends Error {}
type Run = (lane: 0 | 1, signal: AbortSignal) => Promise<void>;

function setup(runs: Record<string, Run>, lanes: Record<string, 1 | 2> = {}) {
  const jobs = Object.entries(runs).map(([id, run]) => ({
    id,
    lanes: lanes[id] ?? (1 as const),
    run,
  }));
  const status: Record<string, BulkJobStatus> = {};
  const pauses: number[] = [];
  const controller = new AbortController();
  return {
    status,
    pauses,
    controller,
    run: () =>
      runBulkQueue(
        jobs,
        {
          status: (job, next) => void (status[job.id] = next),
          paused: () => undefined,
        },
        {
          signal: controller.signal,
          passes: (error) => error instanceof Busy,
          pause: async (ms) => void pauses.push(ms),
        },
      ),
  };
}
const tick = () => new Promise<void>((resolve) => setTimeout(resolve));
const ok: Run = async () => undefined;

describe('The bulk queue', () => {
  it('writes two at a time on different lanes, and starts the next at once', async () => {
    const started: string[] = [];
    let atOnce = 0;
    let most = 0;
    const job =
      (id: string, ticks: number): Run =>
      async (lane) => {
        started.push(`${id}:${lane}`);
        most = Math.max(most, ++atOnce);
        for (let i = 0; i < ticks; i++) await tick();
        atOnce--;
      };
    const { run, status } = setup({
      slow: job('slow', 6),
      a: job('a', 1),
      b: job('b', 1),
      c: job('c', 1),
    });
    expect(await run()).toBe('finished');
    // The slow job doesn't hold up the others, as fixed batches did.
    expect(started).toEqual(['slow:0', 'a:1', 'b:1', 'c:1']);
    expect(most).toBe(2);
    expect(Object.values(status)).toEqual(['done', 'done', 'done', 'done']);
  });

  it('gives a lesson both lanes', async () => {
    const log: string[] = [];
    const job =
      (id: string): Run =>
      async () => {
        log.push(`+${id}`);
        await tick();
        log.push(`-${id}`);
      };
    const { run } = setup(
      { cards: job('cards'), lesson: job('lesson'), quiz: job('quiz') },
      { lesson: 2 },
    );
    await run();
    expect(log).toEqual([
      '+cards',
      '-cards',
      '+lesson',
      '-lesson',
      '+quiz',
      '-quiz',
    ]);
  });

  it('waits once for all when the models are busy, then goes on', async () => {
    let refusals = 2;
    const refused: Run = async () => {
      if (refusals-- > 0) throw new Busy();
    };
    const { run, status, pauses } = setup({ a: refused, b: refused, c: ok });
    expect(await run()).toBe('finished');
    expect(pauses).toEqual([BUSY_WAITS_MS[0]]);
    expect(status).toEqual({ a: 'done', b: 'done', c: 'done' });
  });

  it('stops when the models stay busy, and leaves the rest waiting', async () => {
    let calls = 0;
    const busy: Run = async () => {
      calls++;
      throw new Busy();
    };
    const { run, status, pauses } = setup({ a: busy }, { a: 2 });
    expect(await run()).toBe('busy');
    expect(pauses).toEqual([...BUSY_WAITS_MS]);
    expect(calls).toBe(BUSY_WAITS_MS.length + 1);
    expect(status).toEqual({ a: 'waiting' });
  });

  it('tries a bad reply once more, then moves on without it', async () => {
    let calls = 0;
    const { run, status, pauses } = setup({
      bad: async () => {
        calls++;
        throw new Error('not usable');
      },
      good: ok,
    });
    expect(await run()).toBe('finished');
    expect(calls).toBe(2);
    expect(pauses).toEqual([]);
    expect(status).toEqual({ bad: 'failed', good: 'done' });
  });

  it('stops at once when cancelled, also during a wait', async () => {
    const { run, controller, status } = setup({
      a: (_, signal) =>
        new Promise((_resolve, reject) =>
          signal.addEventListener('abort', () => reject(signal.reason)),
        ),
      b: ok,
      c: ok,
    });
    const running = run();
    await tick();
    controller.abort();
    expect(await running).toBe('cancelled');
    expect(status['a']).toBe('waiting');
  });
});
