import { TestBed } from '@angular/core/testing';
import { SESSION_STORAGE_KEY } from '@ah/products/lasertag/data-access';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import { DemoMode } from '../demo/demo-mode';
import { BOOTSTRAP, setupBarq, signUpHere } from '../testing/fake-backend';
import { BarqSession } from './barq-session';

/** Someone signed in, and a server that keeps "who am I?" waiting. */
async function asking() {
  const backend = setupBarq();
  let reached: () => void = () => undefined;
  let release: () => void = () => undefined;
  const asked = new Promise<void>((resolve) => (reached = resolve));
  const gate = new Promise<void>((resolve) => (release = resolve));
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    if (/\/me$/.test(String(args[0]))) {
      reached();
      await gate;
    }
    return backend.fetcher(...args);
  });
  const token = await signUpHere('boss_1', 'Boss');
  return { ...backend, token, asked, answer: () => release() };
}

const kept = (storage: { getItem(key: string): string | null }) =>
  JSON.parse(storage.getItem(SESSION_STORAGE_KEY) ?? 'null');

describe('who is signed in, asked again', () => {
  it('keeps a role given since they signed in, for the next visit too', async () => {
    const v = setupBarq();
    const token = await signUpHere('boss_1', 'Boss');
    await v.service.staffClaim(token, FIRST_VENUE_SLUG, { code: BOOTSTRAP });
    const session = TestBed.inject(BarqSession);
    expect(session.staffVenues()).toEqual([]);
    await session.refresh();
    const role = [{ venue: FIRST_VENUE_SLUG, role: 'manager' }];
    expect(session.staffVenues()).toEqual(role);
    expect(kept(v.storage).player.staff).toEqual(role);
  });

  it('leaves someone signed out who left before the answer came', async () => {
    const v = await asking();
    const session = TestBed.inject(BarqSession);
    const refreshed = session.refresh();
    await v.asked;
    session.signOut();
    v.answer();
    await refreshed;
    expect(session.player()).toBeNull();
    expect(kept(v.storage)).toBeNull();
  });

  it('leaves the demo alone when the answer is about the real account', async () => {
    const v = await asking();
    const session = TestBed.inject(BarqSession);
    const refreshed = session.refresh();
    await v.asked;
    await TestBed.inject(DemoMode).start('manager');
    const madeUp = session.player()?.handle;
    v.answer();
    await refreshed;
    expect(session.player()?.handle).toBe(madeUp);
    expect(madeUp).not.toBe('boss_1');
    expect(kept(v.storage).player.handle).toBe('boss_1');
  });
});
