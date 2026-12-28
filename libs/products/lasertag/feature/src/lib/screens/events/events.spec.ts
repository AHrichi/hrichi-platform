import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import {
  drawGames,
  type Tournament,
  withScore,
} from '@ah/products/lasertag/domain/tournament';
import { BarqSession } from '../../state/barq-session';
import { phoneFlag } from '../../state/phone-flag';
import { PhoneNews } from '../../state/phone-news';
import {
  announced,
  managerElsewhere,
  page,
  press,
  pressable,
  seen,
  shows,
  signUpElsewhere,
} from '../../testing/evenings';
import { setupBarq } from '../../testing/fake-backend';
import { FakePhone } from '../../testing/fake-phone';

const PUSH = { publicKey: 'the-key', send: async () => 'sent' as const };

/** Saturday 1 May 2027, eleven in the morning at the venue. */
beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['Date', 'setInterval', 'clearInterval'],
    now: new Date('2027-05-01T10:00:00Z'),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function venue(more: Parameters<typeof setupBarq>[1] = {}) {
  const backend = setupBarq(undefined, more);
  return { ...backend, boss: await managerElsewhere(backend) };
}

/** Nour, signed in on this phone. */
async function nour() {
  const session = TestBed.inject(BarqSession);
  await session.signUp({
    handle: 'nour_7',
    displayName: 'Nour',
    birthYear: 2001,
    language: 'en',
    country: 'TN',
  });
  return { session, token: session.session()?.token ?? '' };
}

describe('the events', () => {
  it('meets a visitor at the door, then shows them all', async () => {
    const v = await venue();
    await announced(v, v.boss, {
      title: 'First evening',
      start: '2027-05-03T18:00:00.000Z',
    });
    await announced(v, v.boss, {
      title: 'Cup night',
      kind: 'tournament',
      start: '2027-05-20T18:00:00.000Z',
    });
    const off = await announced(v, v.boss, {
      title: 'Rained off',
      start: '2027-05-04T18:00:00.000Z',
    });
    await v.service.cancelEvent(v.boss, off, { text: 'Too much wind' });
    vi.setSystemTime(new Date('2027-05-10T10:00:00Z'));

    const h = await RouterTestingHarness.create('/');
    await shows(h, 'Cup night');
    expect(page(h)).not.toContain('First evening');

    await h.navigateByUrl('/events');
    await shows(h, 'Past events');
    const titles = h.routeNativeElement?.querySelectorAll('.title') ?? [];
    expect([...titles].map(seen)).toEqual(['Cup night', 'First evening']);
    // A visitor can only be told after making a badge, and comes back here.
    expect(pressable(h, 'Create my badge')?.getAttribute('href')).toBe(
      '/join?next=%2Fevents',
    );
  });

  it('says so when nothing is planned', async () => {
    await venue();
    const h = await RouterTestingHarness.create('/events');
    await shows(h, 'No evening is planned yet.');
    expect(page(h)).not.toContain('Past events');
  });

  it('reads again after a lost connection', async () => {
    const v = await venue();
    await announced(v, v.boss);
    let online = false;
    vi.stubGlobal('fetch', (...call: Parameters<typeof fetch>) =>
      online ? v.fetcher(...call) : Promise.reject(new TypeError('offline')),
    );
    const h = await RouterTestingHarness.create('/events');
    await shows(h, 'Try again');
    online = true;
    await press(h, 'Try again');
    await shows(h, 'Evening by the sea');
  });
});

describe('one event', () => {
  it('keeps a place with one press, and gives it back', async () => {
    const v = await venue();
    const id = await announced(v, v.boss, {
      price: 15_000,
      note: 'Bring water.',
      theme: 'neon',
    });
    const { token } = await nour();
    const h = await RouterTestingHarness.create(`/events/${id}`);
    await shows(h, '12 seats left');
    expect(page(h)).toMatch(/Price: TND\s?15\.000/);
    expect(page(h)).toContain('Bring water.');
    expect(page(h)).toContain('Neon');

    await press(h, 'I’m coming');
    await shows(h, 'You’re coming');
    expect(page(h)).toContain('11 seats left');
    const mine = async () =>
      (await v.service.events(token, FIRST_VENUE_SLUG)).mine?.going;
    expect(await mine()).toEqual([id]);
    // The same button, so whoever uses a keyboard stays where they were.
    expect(seen(document.activeElement)).toBe('I can’t come');

    await press(h, 'I can’t come');
    await shows(h, '12 seats left');
    expect(await mine()).toEqual([]);
  });

  it('says when someone else took the last place', async () => {
    const v = await venue();
    const id = await announced(v, v.boss, { places: 2 });
    await nour();
    const h = await RouterTestingHarness.create(`/events/${id}`);
    await shows(h, '2 seats left');
    for (const handle of ['sami_3', 'lina_4']) {
      const { token } = await signUpElsewhere(v, handle);
      await v.service.setGoing(token, id, { on: true });
    }
    await press(h, 'I’m coming');
    await shows(h, 'Every place is taken.');
    expect(pressable(h, 'I’m coming')).toBeUndefined();
    expect(page(h)).not.toContain('seats left');
  });

  it('signs a visitor in on the spot, or sends them for a badge and back', async () => {
    const v = await venue();
    const id = await announced(v, v.boss);
    const { session } = await nour();
    session.signOut();
    const h = await RouterTestingHarness.create(`/events/${id}`);
    await shows(h, 'To keep a place you need a badge.');
    expect(pressable(h, 'Create my badge')?.getAttribute('href')).toBe(
      `/join?next=%2Fevents%2F${id}`,
    );
    await press(h, 'Sign in with a passkey');
    await press(h, 'I’m coming');
    await shows(h, 'You’re coming');
  });

  it('has nothing to press once cancelled or over', async () => {
    const v = await venue();
    const off = await announced(v, v.boss, { title: 'Rained off' });
    await v.service.cancelEvent(v.boss, off, { text: 'Too much wind' });
    const done = await announced(v, v.boss, {
      title: 'First evening',
      start: '2027-05-02T18:00:00.000Z',
    });
    await nour();
    const h = await RouterTestingHarness.create(`/events/${off}`);
    await shows(h, 'Cancelled');
    expect(pressable(h, 'I’m coming')).toBeUndefined();
    vi.setSystemTime(new Date('2027-05-03T10:00:00Z'));
    await h.navigateByUrl('/events');
    await h.navigateByUrl(`/events/${done}`);
    await shows(h, 'It’s over.');
    expect(pressable(h, 'I’m coming')).toBeUndefined();
    await h.navigateByUrl('/events');
    await h.navigateByUrl('/events/00000000-0000-4000-8000-000000000999');
    await shows(h, 'This event isn’t here any more.');
  });

  it('follows the tournament while it is on, and stops with the page', async () => {
    const v = await venue();
    const start = '2027-05-01T10:30:00.000Z';
    const id = await announced(v, v.boss, { kind: 'tournament', start });
    const teams = ['Wolves', 'Foxes', 'Hawks'];
    const cup: Tournament = {
      v: 1,
      format: 'league',
      teams,
      start,
      gameMin: 8,
      breakMin: 4,
      games: drawGames('league', teams.length, 1),
    };
    await v.service.saveTournament(v.boss, id, { rev: 0, tournament: cup });
    const asked = vi.fn(v.fetcher);
    vi.stubGlobal('fetch', asked);
    const h = await RouterTestingHarness.create(`/events/${id}`);
    await shows(h, 'The tournament');
    expect(page(h)).toContain('The scores follow by themselves');
    expect(page(h)).not.toContain('16 – 7');

    const scored = withScore(cup, cup.games[0].id, [16, 7]);
    await v.service.saveTournament(v.boss, id, { rev: 1, tournament: scored });
    vi.advanceTimersByTime(60_000);
    await shows(h, '16 – 7');

    await h.navigateByUrl('/events');
    const before = asked.mock.calls.length;
    vi.advanceTimersByTime(10 * 60_000);
    expect(asked.mock.calls.length).toBe(before);
  });
});

describe('hearing about the next evenings', () => {
  const told = async (v: Awaited<ReturnType<typeof venue>>) => {
    const { followers, phones } = await v.service.teamEvents(
      v.boss,
      FIRST_VENUE_SLUG,
    );
    return { followers, phones };
  };

  it('is asked for, then the phone is asked, then both stop', async () => {
    const v = await venue({ push: PUSH });
    await nour();
    const h = await RouterTestingHarness.create('/events');
    await press(h, 'Tell me about new events');
    await shows(h, 'You follow the events');
    expect(await told(v)).toEqual({ followers: 1, phones: 0 });
    expect(v.phone.asked).toBe(0);

    await press(h, 'Yes, on this phone');
    await shows(h, 'This phone tells you');
    expect(v.phone).toMatchObject({ asked: 1, key: 'the-key' });
    expect(await told(v)).toEqual({ followers: 1, phones: 1 });

    await press(h, 'Not on this phone any more');
    await shows(h, 'Should this phone tell you too');
    expect(await told(v)).toEqual({ followers: 1, phones: 0 });
    await press(h, 'Stop following');
    await shows(h, 'Tell me about new events');
    expect(await told(v)).toEqual({ followers: 0, phones: 0 });
  });

  it('waits for a phone that takes its time, and asks it once', async () => {
    const phone = new FakePhone();
    const { subscribe } = phone;
    let ready: () => void = () => undefined;
    const slow = new Promise<void>((resolve) => (ready = resolve));
    vi.spyOn(phone, 'subscribe').mockImplementation(async (key) => {
      await slow;
      return subscribe(key);
    });
    await venue({ push: PUSH, phone });
    await nour();
    const h = await RouterTestingHarness.create('/events');
    await press(h, 'Tell me about new events');
    await press(h, 'Yes, on this phone');
    await shows(h, 'One moment…');
    expect(pressable(h, 'One moment…')).toHaveProperty('disabled', true);
    ready();
    await shows(h, 'This phone tells you');
    expect(phone.asked).toBe(1);
  });

  it('takes no for an answer', async () => {
    const phone = new FakePhone();
    phone.answer = 'default';
    const v = await venue({ push: PUSH, phone });
    await nour();
    const h = await RouterTestingHarness.create('/events');
    await press(h, 'Tell me about new events');
    // The question closed without an answer: it can be asked again.
    await press(h, 'Yes, on this phone');
    await shows(h, 'Yes, on this phone');
    expect(page(h)).not.toContain('That didn’t work');
    phone.answer = 'denied';
    await press(h, 'Yes, on this phone');
    await shows(h, 'Notifications are switched off for BARQ');
    expect(await told(v)).toEqual({ followers: 1, phones: 0 });
  });

  it('explains what an iPhone needs first, and is silent without keys', async () => {
    const phone = new FakePhone();
    phone.supported = 'install-first';
    await venue({ push: PUSH, phone });
    await nour();
    const h = await RouterTestingHarness.create('/events');
    await press(h, 'Tell me about new events');
    await shows(h, 'An iPhone only tells apps on its Home Screen.');

    TestBed.resetTestingModule();
    await venue();
    await nour();
    const quiet = await RouterTestingHarness.create('/events');
    await press(quiet, 'Tell me about new events');
    await shows(quiet, 'You follow the events');
    expect(page(quiet)).not.toContain('phone');
  });

  it('leaves children to their parents', async () => {
    await venue({ push: PUSH });
    const { session } = await nour();
    session.session.update(
      (s) => s && { ...s, player: { ...s.player, minor: true } },
    );
    const h = await RouterTestingHarness.create('/events');
    await shows(h, 'BARQ writes to adults only.');
    expect(pressable(h, 'Tell me about new events')).toBeUndefined();
  });

  it('is told again once a day, and never after signing out', async () => {
    const v = await venue({ push: PUSH });
    const { session } = await nour();
    const h = await RouterTestingHarness.create('/events');
    await press(h, 'Tell me about new events');
    await press(h, 'Yes, on this phone');
    await shows(h, 'This phone tells you');

    const news = TestBed.inject(PhoneNews);
    const told1 = phoneFlag(v.storage)?.at ?? 0;
    vi.setSystemTime(new Date('2027-05-01T20:00:00Z'));
    await news.keepUp();
    expect(phoneFlag(v.storage)?.at).toBe(told1);
    // Its browser changed the address by itself since.
    v.phone.address = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/another',
      keys: { p256dh: 'C'.repeat(87), auth: 'c'.repeat(22) },
    };
    vi.setSystemTime(new Date('2027-05-02T20:00:00Z'));
    await news.keepUp();
    expect(phoneFlag(v.storage)?.at).toBeGreaterThan(told1);
    expect((await told(v)).phones).toBe(2);

    document.querySelector<HTMLElement>('.sign-out')?.click();
    await vi.waitFor(() => expect(session.player()).toBeNull());
    expect(v.phone.address).toBeNull();
    expect(phoneFlag(v.storage)).toBeNull();
    // The old address answers "gone" at the next news and is dropped then.
    expect((await told(v)).phones).toBe(1);
    expect(TestBed.inject(Router).url).toBe('/');
  });
});
