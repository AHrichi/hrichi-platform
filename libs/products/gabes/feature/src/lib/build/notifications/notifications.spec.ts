import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  DemoParkRemote,
  DemoSiteAdmin,
  type NoticeChoice,
  type NoticeRemote,
  ParkDatabase,
  type PushAddress,
  RemoteError,
} from '@ah/products/gabes/data-access';
import type { NoticeDevice } from '@ah/products/gabes/domain';
import { WebPushDevice } from '@ah/platform/web-push';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../../gabes.routes';
import { PARK_DATABASE, PARK_REMOTE } from '../../park/park-remote.token';
import { ParkSession } from '../../park/park-session';
import { SITE_ADMIN } from '../website/site-admin.token';
import { NOTIFICATIONS_COPY } from './notifications-i18n';
import {
  NOTICE_REMOTE,
  PUSH_BROWSER,
  TeamNotifications,
} from './team-notifications';

const KEPT = 'gabes-notifications';
const HERE = 'https://fcm.googleapis.com/fcm/send/here';

/** A phone's browser, as far as notifications go. */
class FakePhone {
  answer: NotificationPermission = 'granted';
  allowed: NotificationPermission = 'default';
  address: PushAddress | null = null;
  asked = 0;
  supported: ReturnType<WebPushDevice['support']> = 'ready';
  support = () => this.supported;
  permission = () => this.allowed;
  registration = async () => ({});
  current = async () => this.address;
  subscribe = async (key: string) => {
    if (this.allowed === 'default') {
      this.asked++;
      this.allowed = this.answer;
    }
    if (this.allowed !== 'granted') throw new Error('refused');
    expect(key).toBe('server-key');
    this.address ??= { endpoint: HERE, keys: { p256dh: 'p', auth: 'a' } };
    return this.address;
  };
  unsubscribe = async () => {
    const old = this.address?.endpoint ?? null;
    this.address = null;
    return old;
  };
}

class FakeServer implements NoticeRemote {
  readonly demo = false;
  list: NoticeDevice[] = [];
  langs: string[] = [];
  tests: string[] = [];
  failing: RemoteError | null = null;
  async key() {
    return 'server-key';
  }
  async devices() {
    if (this.failing) throw this.failing;
    return this.list;
  }
  async save(address: PushAddress, choice: NoticeChoice) {
    if (this.failing) throw this.failing;
    this.langs.push(choice.lang);
    this.list = [
      device(address.endpoint, choice.topics, choice.label),
      ...this.list.filter((d) => d.endpoint !== address.endpoint),
    ];
  }
  async remove(endpoint: string) {
    if (this.failing) throw this.failing;
    this.list = this.list.filter((d) => d.endpoint !== endpoint);
  }
  async test(endpoint: string) {
    if (this.failing) throw this.failing;
    this.tests.push(endpoint);
  }
}

const device = (
  endpoint: string,
  topics: NoticeDevice['topics'] = ['requests'],
  label = 'Chrome 143 · Windows',
): NoticeDevice => ({
  id: endpoint,
  endpoint,
  topics,
  label,
  createdAt: '2026-12-20T10:00:00Z',
  sentAt: null,
});

let phone: FakePhone;
let server: FakeServer;
let harness: RouterTestingHarness;
let n = 0;

async function settle(rounds = 30) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

async function open(path: string): Promise<HTMLElement> {
  const park = new DemoParkRemote();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: park },
      {
        provide: PARK_DATABASE,
        useValue: new ParkDatabase(`notifications-test-${++n}`),
      },
      {
        provide: SITE_ADMIN,
        useValue: new DemoSiteAdmin(
          new Date(),
          async () => (await park.screenings()).screenings,
        ),
      },
      { provide: NOTICE_REMOTE, useValue: server },
      { provide: PUSH_BROWSER, useValue: phone },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  harness = await RouterTestingHarness.create(path);
  await settle();
  return harness.fixture.nativeElement as HTMLElement;
}

const INVITE = 'ga-notification-invite .invite';

const button = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll<HTMLElement>('button, a')].find(
    (b) => b.textContent?.trim() === text,
  );
const state = (root: HTMLElement) =>
  root.querySelector('.state')?.textContent?.trim();

beforeEach(() => {
  localStorage.clear();
  phone = new FakePhone();
  server = new FakeServer();
});

describe('the Notifications page', () => {
  it('turns this phone on in one tap, sends a test, and turns it off', async () => {
    const root = await open('/notifications');
    expect(state(root)).toBe('Off for this device');
    button(root, 'Turn on notifications')?.click();
    await settle();
    expect(phone.asked).toBe(1);
    expect(state(root)).toBe('On for this device');
    expect(server.list[0]).toMatchObject({
      endpoint: HERE,
      topics: ['requests', 'cinema', 'open-day', 'camps', 'courses', 'nudges'],
    });

    button(root, 'Send a test')?.click();
    await settle();
    expect(server.tests).toEqual([HERE]);
    expect(root.textContent).toContain('Test sent');

    button(root, 'Turn off')?.click();
    await settle();
    expect(state(root)).toBe('Off for this device');
    expect(server.list).toEqual([]);
    expect(phone.address).toBeNull();
    expect(localStorage.getItem(KEPT)).toBeNull();
  });

  it('says how to allow them once they are blocked', async () => {
    phone.answer = 'denied';
    const root = await open('/notifications');
    button(root, 'Turn on notifications')?.click();
    await settle();
    expect(state(root)).toBe('Blocked in the settings');
    expect(root.querySelectorAll('ol li').length).toBe(3);
    expect(server.list).toEqual([]);
  });

  it('nothing went wrong when the question is closed unanswered', async () => {
    phone.answer = 'default';
    const root = await open('/notifications');
    button(root, 'Turn on notifications')?.click();
    await settle();
    expect(state(root)).toBe('Off for this device');
    expect(root.querySelector('[role="alert"]')).toBeNull();
  });

  it('leaves the phone as it was when the server can’t be told', async () => {
    const root = await open('/notifications');
    server.failing = new RemoteError('offline', 'x');
    button(root, 'Turn on notifications')?.click();
    await settle();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'No connection',
    );
    expect(state(root)).toBe('Off for this device');
    expect(phone.address).toBeNull();
  });

  it('chooses what to hear about, and keeps at least one', async () => {
    const root = await open('/notifications');
    button(root, 'Turn on notifications')?.click();
    await settle();
    const flips = () => [
      ...root.querySelectorAll<HTMLElement>('[role="switch"]'),
    ];
    flips()[0].click();
    await settle();
    expect(server.list[0].topics).toEqual([
      'cinema',
      'open-day',
      'camps',
      'courses',
      'nudges',
    ]);
    for (const n of [2, 3, 4, 5]) {
      flips()[n].click();
      await settle();
    }
    expect(server.list[0].topics).toEqual(['cinema']);
    flips()[1].click();
    await settle();
    expect(server.list[0].topics).toEqual(['cinema']);
    expect(root.textContent).toContain('Keep at least one');
  });

  it('on an iPhone, says to add the app to the Home Screen first', async () => {
    phone.supported = 'install-first';
    const root = await open('/notifications');
    expect(root.textContent).toContain('Add to Home Screen');
    expect(button(root, 'Turn on notifications')).toBeUndefined();
  });

  it('lists this person’s other devices, and stops a lost one', async () => {
    server.list = [device('https://fcm.googleapis.com/fcm/send/lost')];
    const root = await open('/notifications');
    expect(root.querySelector('.devices .name')?.textContent).toBe(
      'Chrome 143 · Windows',
    );
    button(root, 'Remove')?.click();
    await settle();
    expect(server.list).toEqual([]);
    expect(root.textContent).toContain('gets no more notifications');
  });
});

describe('the invitation on Requests', () => {
  it('turns them on where bookings are answered, then goes', async () => {
    const root = await open('/requests');
    const invite = () => root.querySelector(INVITE);
    expect(invite()?.textContent).toContain('Know as soon as someone books');
    button(root, 'Turn on notifications')?.click();
    await settle();
    expect(server.list).toHaveLength(1);
    expect(invite()).toBeNull();
  });

  it('stays away after “Not now”, and comes back only if the phone drops them', async () => {
    const root = await open('/requests');
    button(
      root.querySelector('ga-notification-invite') as HTMLElement,
      'Not now',
    )?.click();
    await settle();
    expect(root.querySelector(INVITE)).toBeNull();
    // They were on, and the browser let go of them by itself.
    localStorage.setItem(
      KEPT,
      JSON.stringify({ topics: ['requests'], lang: 'en', at: Date.now() }),
    );
    await TestBed.inject(TeamNotifications).check();
    await settle();
    expect(root.querySelector(INVITE)?.textContent).toContain(
      'stopped getting notifications',
    );
  });

  it('opens on the tab the notification is about', async () => {
    const root = await open('/requests?view=bookings');
    expect(
      root.querySelector('[role="tab"][aria-selected="true"]')?.textContent,
    ).toContain('Cinema');
  });
});

describe('keeping in step', () => {
  const kept = (at: number, lang = 'en') =>
    localStorage.setItem(
      KEPT,
      JSON.stringify({ topics: ['cinema'], lang, at }),
    );

  it('tells the server again once a day, or in a new language', async () => {
    phone.allowed = 'granted';
    kept(Date.now());
    await open('/today');
    const service = TestBed.inject(TeamNotifications);
    await service.keep();
    expect(server.langs).toEqual([]);
    await service.keep(Date.now() + 25 * 3_600_000);
    expect(server.langs).toEqual(['en']);
    // What was chosen, and nudges, which didn't exist when it was.
    expect(server.list[0].topics).toEqual(['cinema', 'nudges']);
    TestBed.inject(PreferencesStore).setLanguage('ar');
    await service.keep(Date.now() + 26 * 3_600_000);
    expect(server.langs).toEqual(['en', 'ar']);
  });

  it('doesn’t turn nudges back on for who turned them off', async () => {
    phone.allowed = 'granted';
    kept(Date.now());
    await open('/notifications');
    const service = TestBed.inject(TeamNotifications);
    await service.keep(Date.now() + 25 * 3_600_000);
    await service.check();
    await service.setTopic('nudges', false);
    expect(server.list[0].topics).toEqual(['cinema']);
    await service.keep(Date.now() + 60 * 3_600_000);
    expect(server.list[0].topics).toEqual(['cinema']);
  });

  it('signing out stops them: a phone with nobody on it hears nothing', async () => {
    const root = await open('/notifications');
    button(root, 'Turn on notifications')?.click();
    await settle();
    await TestBed.inject(ParkSession).signOut();
    expect(server.list).toEqual([]);
    expect(phone.address).toBeNull();
    expect(localStorage.getItem(KEPT)).toBeNull();
  });
});

describe('the words', () => {
  const keys = (value: unknown, path = ''): string[] =>
    typeof value === 'object' && value !== null
      ? Object.entries(value).flatMap(([k, v]) => keys(v, `${path}.${k}`))
      : [path];

  it('are complete in every language', () => {
    const en = keys(NOTIFICATIONS_COPY.en).sort();
    for (const copy of Object.values(NOTIFICATIONS_COPY)) {
      expect(keys(copy).sort()).toEqual(en);
    }
  });
});
