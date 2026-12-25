import { PAGES_WAITS_MS, whenPagesOpen } from './pages-wait';

const busy = () => Object.assign(new Error('Busy.'), { pagesBusy: true });

function setup(failures: Error[]) {
  const pauses: number[] = [];
  const told: (number | null)[] = [];
  let tries = 0;
  const run = (signal?: AbortSignal) =>
    whenPagesOpen(
      async () => {
        tries++;
        const failure = failures.shift();
        if (failure) throw failure;
        return 'written';
      },
      {
        signal,
        waiting: (until) => void told.push(until),
        pause: async (ms) => void pauses.push(ms),
        now: () => 1000,
      },
    );
  return { run, pauses, told, tries: () => tries };
}

describe('Waiting for the official pages', () => {
  it('writes at once when they can be read', async () => {
    const { run, pauses, told } = setup([]);
    await expect(run()).resolves.toBe('written');
    expect(pauses).toEqual([]);
    expect(told).toEqual([]);
  });

  it('says when it tries again, and goes on once they open', async () => {
    const { run, pauses, told } = setup([busy(), busy()]);
    await expect(run()).resolves.toBe('written');
    expect(pauses).toEqual(PAGES_WAITS_MS.slice(0, 2));
    expect(told).toEqual([
      1000 + PAGES_WAITS_MS[0],
      null,
      1000 + PAGES_WAITS_MS[1],
      null,
    ]);
  });

  it('gives up after a few minutes, and leaves it to the caller', async () => {
    const { run, pauses, tries } = setup(Array.from({ length: 9 }, busy));
    await expect(run()).rejects.toMatchObject({ pagesBusy: true });
    expect(pauses).toEqual([...PAGES_WAITS_MS]);
    expect(tries()).toBe(PAGES_WAITS_MS.length + 1);
  });

  it('doesn’t wait after any other failure', async () => {
    const { run, pauses } = setup([busy(), new Error('No usable cards.')]);
    await expect(run()).rejects.toThrow('No usable cards.');
    expect(pauses).toHaveLength(1);
  });

  it('stops waiting when cancelled', async () => {
    const controller = new AbortController();
    let tries = 0;
    const told: (number | null)[] = [];
    const running = whenPagesOpen(
      async () => {
        tries++;
        throw busy();
      },
      {
        signal: controller.signal,
        waiting: (until) => {
          told.push(until);
          // Cancelled while it waits, for real this time: no fake pause.
          if (until) setTimeout(() => controller.abort());
        },
      },
    );
    await expect(running).rejects.toMatchObject({ name: 'AbortError' });
    expect(tries).toBe(1);
    expect(told.at(-1)).toBeNull();
  });
});
