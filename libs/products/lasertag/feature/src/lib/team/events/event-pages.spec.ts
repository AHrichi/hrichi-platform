import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { type EventBody, FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import type { PushSender } from '@ah/products/lasertag/server';
import { BarqSession } from '../../state/barq-session';
import {
  announced,
  field,
  managerElsewhere,
  page,
  press,
  pressable,
  shows,
  signUpElsewhere,
  write,
} from '../../testing/evenings';
import { asManager, setupTeam, signUpHere } from '../../testing/fake-backend';

/** Saturday 1 May 2027, eleven in the morning at the venue. */
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-05-01T10:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const LIST = '/venue/events';
const DRAFT: EventBody = {
  kind: 'demo',
  title: 'A first try',
  place: 'The garden',
  mapUrl: null,
  start: '2027-05-08T18:00:00.000Z',
  hours: 2,
  places: 6,
  price: null,
  theme: null,
  note: '',
};

describe('an evening, from its draft to the day', () => {
  it('says what is missing, keeps a draft, then tells everyone', async () => {
    const { service } = await asManager();
    const everyone = async () =>
      (await service.events(null, FIRST_VENUE_SLUG)).events;
    const h = await RouterTestingHarness.create(LIST);
    await shows(h, 'No event yet.');
    await press(h, 'New event');
    // The first one is for friends, a week from now, once it is dark.
    await shows(h, 'People you know try the game');
    expect(field(h, '#event-day').value).toBe('2027-05-08');
    expect(field(h, '#event-time').value).toBe('19:00');
    expect(page(h)).not.toContain('Say where it is.');

    await press(h, 'Save the draft');
    await shows(h, 'Give it a name of three letters or more.');
    expect(page(h)).toContain('Say where it is.');
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(field(h, '#event-name')),
    );

    write(h, '#event-name', 'Laser tag under the stars');
    write(h, '#event-place', 'The beach car park');
    await press(h, 'Save the draft');
    await shows(h, 'Only the team sees this draft.');
    expect(await everyone()).toEqual([]);

    await press(h, 'Announce it');
    await shows(h, 'Announce this event?');
    await press(h, 'Announce it');
    await shows(h, 'Share it');
    const [event] = await everyone();
    expect(event).toMatchObject({
      kind: 'demo',
      title: 'Laser tag under the stars',
      place: 'The beach car park',
      start: '2027-05-08T18:00:00.000Z',
      end: '2027-05-08T21:00:00.000Z',
    });
    expect(page(h)).toContain(`/events/${event.id}`);
    expect(pressable(h, 'See it as a player')?.getAttribute('href')).toBe(
      `http://localhost:4315/events/${event.id}`,
    );

    // The next one is open to all, where this one is.
    await h.navigateByUrl(`${LIST}/new`);
    await shows(h, 'Anyone comes and plays');
    expect(field(h, '#event-place').value).toBe('The beach car park');
  }, 20_000);

  it('deletes a draft once someone is sure', async () => {
    const { service, token } = await asManager();
    await service.createEvent(token, FIRST_VENUE_SLUG, DRAFT);
    const h = await RouterTestingHarness.create(LIST);
    await shows(h, 'A first try');
    await press(h, 'A first try');
    await shows(h, 'Only the team sees this draft.');
    await press(h, 'Delete the draft');
    await shows(h, 'It can’t be brought back.');
    await press(h, 'Not now');
    await press(h, 'Delete the draft');
    await press(h, 'Delete the draft');
    await shows(h, 'No event yet.');
  }, 20_000);

  it('keeps what was typed when a change is refused', async () => {
    const v = await asManager();
    const id = await announced(v, v.token);
    for (const handle of ['nour_7', 'sami_8', 'lina_9']) {
      const { token } = await signUpElsewhere(v, handle);
      await v.service.setGoing(token, id, { on: true });
    }
    const h = await RouterTestingHarness.create(`${LIST}/${id}`);
    await shows(h, '3 of 12 places taken');
    await press(h, 'Change it');
    write(h, '#event-name', 'A smaller evening');
    write(h, '#event-places', '2');
    await press(h, 'Save the changes');
    await shows(h, 'More people are coming than that. Keep more places.');
    expect(field(h, '#event-name').value).toBe('A smaller evening');

    write(h, '#event-places', '3');
    await press(h, 'Save the changes');
    await shows(h, '3 of 3 places taken');
    expect(page(h)).toContain('A smaller evening');
    expect(page(h)).toContain('Saved.');
  }, 20_000);

  it('writes to the people who are coming, and says why it is off', async () => {
    const v = await asManager();
    const id = await announced(v, v.token);
    const nour = await signUpElsewhere(v, 'nour_7');
    const read = async () =>
      (await v.service.inbox(nour.token)).items.map((i) => i.data);
    const h = await RouterTestingHarness.create(`${LIST}/${id}`);
    await shows(h, 'Nobody said they are coming yet.');
    await v.service.setGoing(nour.token, id, { on: true });
    await h.navigateByUrl(LIST);
    await h.navigateByUrl(`${LIST}/${id}`);

    await shows(h, '1 of 12 places taken');
    write(h, '#event-message', 'Bring water.');
    await press(h, 'Send to 1 person');
    await shows(h, 'In the inbox of 1 person');
    expect(await read()).toEqual([
      expect.objectContaining({ eventId: id, text: 'Bring water.' }),
    ]);
    expect(field(h, '#event-message').value).toBe('');

    await press(h, 'Cancel the event');
    await shows(h, 'The people who are coming read why: 1 person.');
    // Nobody is left wondering: it needs a reason.
    expect(pressable(h, 'Cancel the event')).toHaveProperty('disabled', true);
    write(h, '#event-why', 'Too much wind tonight.');
    await press(h, 'Cancel the event');
    await vi.waitFor(async () =>
      expect(await read()).toContainEqual(
        expect.objectContaining({ text: 'Too much wind tonight.' }),
      ),
    );
    await shows(h, 'Too much wind tonight.');
    expect(pressable(h, 'Change it')).toBeUndefined();
    expect(pressable(h, 'Cancel the event')).toBeUndefined();
  }, 20_000);

  it('lets a game master read them, and change nothing', async () => {
    const v = setupTeam();
    const boss = await managerElsewhere(v);
    const id = await announced(v, boss);
    await signUpHere('helper_1');
    await v.service.addStaff(boss, FIRST_VENUE_SLUG, {
      handle: 'helper_1',
      role: 'game-master',
    });
    await TestBed.inject(BarqSession).refresh();
    const h = await RouterTestingHarness.create(LIST);
    await shows(h, 'Evening by the sea');
    expect(pressable(h, 'New event')).toBeUndefined();
    await h.navigateByUrl(`${LIST}/${id}`);
    await shows(h, '0 of 12 places taken');
    for (const name of ['Change it', 'Cancel the event']) {
      expect(pressable(h, name)).toBeUndefined();
    }
  }, 20_000);
});

describe('making phones ring', () => {
  /** Eleven phones of three people who follow the events; one is gone. */
  async function followed(send: PushSender['send']) {
    const v = await asManager(undefined, {
      push: { publicKey: 'the-key', send },
    });
    let phone = 0;
    for (const [handle, phones] of [
      ['nour_7', 5],
      ['sami_8', 5],
      ['lina_9', 1],
    ] as const) {
      const { token } = await signUpElsewhere(v, handle);
      await v.service.follow(token, FIRST_VENUE_SLUG, { on: true });
      for (let i = 0; i < phones; i++) {
        phone += 1;
        await v.service.pushOn(token, {
          endpoint: `https://web.push.apple.com/${String(phone).padStart(2, '0')}`,
          keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
        });
      }
    }
    return v;
  }

  it('rings them all, goes on after a lost connection, and counts', async () => {
    const rang: string[] = [];
    const v = await followed(async ({ endpoint }) => {
      if (endpoint.endsWith('/03')) return 'gone';
      rang.push(endpoint);
      return 'sent';
    });
    const { events } = await v.service.createEvent(
      v.token,
      FIRST_VENUE_SLUG,
      DRAFT,
    );
    // The first eight are tried, then the connection is lost once.
    const { pushNews } = v.service;
    let calls = 0;
    vi.spyOn(v.service, 'pushNews').mockImplementation((...call) => {
      calls += 1;
      return calls === 2
        ? Promise.reject(new TypeError('offline'))
        : pushNews(...call);
    });

    const h = await RouterTestingHarness.create(LIST);
    await shows(h, 'Phones that ring');
    expect(page(h)).toMatch(/Follow your events ?3/);
    expect(page(h)).toMatch(/Phones that ring ?11/);
    await h.navigateByUrl(`${LIST}/${events[0].id}`);
    await press(h, 'Announce it');
    await shows(h, 'find it in their inbox: 3. Phones that ring: 11.');
    await press(h, 'Announce it');
    await shows(h, 'Sent to 7 phones · 1 couldn’t be reached');
    await press(h, 'Send to the other phones');
    await shows(h, 'Sent to 10 phones · 1 couldn’t be reached');
    expect(new Set(rang).size).toBe(10);
    expect(rang).toHaveLength(10);
    expect(page(h)).toContain('In the inbox of 3 people');
    expect(pressable(h, 'Send to the other phones')).toBeUndefined();
  }, 20_000);
});

describe('does an evening pay?', () => {
  const MONEY = `${LIST}#money`;
  const type = (h: RouterTestingHarness, label: string, value: string) => {
    const box = [
      ...(h.routeNativeElement?.querySelectorAll('ah-number-field') ?? []),
    ].find((f) => f.textContent?.includes(label));
    const input = box?.querySelector('input');
    if (!input) throw new Error(`No number ${label}`);
    input.value = value;
    for (const kind of ['input', 'blur']) input.dispatchEvent(new Event(kind));
    h.detectChanges();
  };

  it('answers with someone’s own numbers, and keeps them here', async () => {
    await asManager();
    const h = await RouterTestingHarness.create(MONEY);
    await shows(h, 'Type a price and a number of players.');
    type(h, 'What a player pays', '10');
    type(h, 'Players that evening', '20');
    type(h, 'The place', '50');
    type(h, 'What each player costs you', '2');
    await shows(h, 'An evening like this leaves you');
    expect(page(h)).toMatch(/leaves you TND\s?110\.000/);
    expect(page(h)).toContain('It pays for itself from 7 players.');
    type(h, 'Spent so far', '100');
    await shows(h, 'What you spent is back after 1 evening like this.');
    // A partner who lends the place keeps a part of each ticket.
    type(h, 'What the place keeps of each ticket', '30');
    await shows(h, 'It pays for itself from 10 players.');
    expect(page(h)).toMatch(/leaves you TND\s?50\.000/);
    type(h, 'The place', '500');
    await shows(h, 'more than it brings.');

    await h.navigateByUrl('/venue');
    await h.navigateByUrl(MONEY);
    await shows(h, 'more than it brings.');
    expect(
      JSON.parse(localStorage.getItem('barq.team.evening.v1') ?? ''),
    ).toEqual({
      price: 10,
      players: 20,
      each: 2,
      share: 30,
      place: 500,
      spent: 100,
    });
  }, 20_000);
});
