import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SyncEngine } from '@ah/platform/sync';
import type { SyncDevice } from '@ah/shared/sync';
import { text } from '../testing/open-screen';
import { SyncPanel } from './sync-panel';

const device = (
  over: Partial<SyncDevice> & Pick<SyncDevice, 'id' | 'name'>,
) => ({
  createdAt: '2026-10-01T09:00:00.000Z',
  lastSeenAt: '2026-10-01T09:00:00.000Z',
  current: false,
  ...over,
});

/** The panel with sync on, these devices, and this answer to a new key. */
async function panel(
  devices: readonly SyncDevice[],
  answer: object = { ok: false, code: 'OFFLINE' },
) {
  const removeDevice = vi.fn(async () => ({ v: 1, ok: true }));
  const listed = vi.fn(async () => ({ v: 1, ok: true, devices }));
  TestBed.configureTestingModule({
    providers: [
      {
        provide: SyncEngine,
        useValue: {
          on: signal(true),
          status: signal('synced'),
          problem: signal(null),
          usage: signal(null),
          lastSyncAt: signal(null),
          devices: listed,
          removeDevice,
          createConnector: async () => answer,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(SyncPanel);
  const root = fixture.nativeElement as HTMLElement;
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await settle();
  await settle();
  return {
    root,
    listed,
    removeDevice,
    press: async (name: string) => {
      const button = Array.from(root.querySelectorAll('button')).find(
        (b) => text(b) === name,
      );
      if (!button) throw new Error(`no button ${name}`);
      button.click();
      await settle();
    },
  };
}

describe('Your devices, with a key for Claude', () => {
  afterEach(() => vi.restoreAllMocks());

  it('says how each key stands, and that a device syncs', async () => {
    const { root } = await panel([
      device({ id: 'a', name: 'Laptop', current: true }),
      device({ id: 'b', name: 'New', keyUntil: '2999-04-01T09:00:00.000Z' }),
      device({
        id: 'c',
        name: 'Used',
        keyUntil: '2999-04-01T09:00:00.000Z',
        lastSeenAt: '2026-11-02T09:00:00.000Z',
      }),
      device({ id: 'd', name: 'Old', keyUntil: '2026-10-02T09:00:00.000Z' }),
    ]);
    const rows = Array.from(root.querySelectorAll('.devices li')).map(text);
    expect(rows[0]).toContain('Last synced');
    expect(rows[1]).toContain('Not used yet, its key works until 1 Apr 2999');
    expect(rows[2]).toContain('Last used');
    expect(rows[3]).toContain('Its key has expired');
    expect(text(root)).toContain('Make another key');
  });

  it('warns that removing a key cuts it off, and keeps it when not confirmed', async () => {
    const { press, removeDevice } = await panel([
      device({ id: 'b', name: 'Claude', keyUntil: '2999-04-01T09:00:00.000Z' }),
    ]);
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await press('Remove Claude');
    expect(ask).toHaveBeenCalledWith(
      expect.stringContaining('Its key stops working at once'),
    );
    expect(removeDevice).not.toHaveBeenCalled();
  });

  it('shows the key until it is put away, and lists it at once', async () => {
    const { root, press, listed } = await panel([], {
      v: 1,
      ok: true,
      deviceId: 'b',
      address: 'https://sync.example/mcp',
      key: 'c1.made-up',
      expiresAt: '2027-06-23T09:00:00.000Z',
    });
    const fields = () =>
      Array.from(root.querySelectorAll<HTMLInputElement>('input')).map(
        (i) => i.value,
      );
    await press('Connect Claude');
    expect(fields()).toEqual([
      'https://sync.example/mcp',
      'c1.made-up',
      'claude mcp add --transport http --scope user study-track https://sync.example/mcp --header "Authorization: Bearer c1.made-up"',
    ]);
    expect(text(root)).toContain('The key works until 23 Jun 2027');
    expect(listed).toHaveBeenCalledTimes(2);
    await press('I added it');
    expect(fields()).toEqual([]);
  });

  it.each([
    ['BAD_REQUEST', 'Too many devices and keys'],
    ['OFFLINE', /reach|offline|connection/i],
    ['RATE_LIMITED', /minute|again/i],
  ])('says why there is no key: %s', async (code, words) => {
    const { root, press } = await panel([], { ok: false, code });
    await press('Connect Claude');
    expect(text(root.querySelector('[role=alert]'))).toMatch(words);
  });
});
