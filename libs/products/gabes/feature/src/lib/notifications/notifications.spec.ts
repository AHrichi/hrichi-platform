import { TestBed } from '@angular/core/testing';
import { SwPush } from '@angular/service-worker';
import { DemoParkRemote } from '@ah/products/gabes/data-access';
import { PreferencesStore } from '@ah/shared/state';
import { BehaviorSubject } from 'rxjs';
import { GABES_SUPABASE } from '../park/park-client';
import { PARK_REMOTE } from '../park/park-remote.token';
import { NotificationsScreen } from './notifications-screen';

const settle = async (fixture: {
  whenStable(): Promise<unknown>;
  detectChanges(): void;
}) => {
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  }
};

/** A phone's subscription, as the browser gives it. */
const fakeSubscription = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/test-phone',
  toJSON: () => ({
    endpoint: 'https://fcm.googleapis.com/fcm/send/test-phone',
    keys: { p256dh: 'B'.padEnd(87, 'x'), auth: 'a'.repeat(22) },
  }),
} as unknown as PushSubscription;

function setUp(options: {
  config: object | null;
  swPush?: Partial<SwPush> | null;
}) {
  const remote = new DemoParkRemote();
  TestBed.configureTestingModule({
    providers: [
      { provide: PARK_REMOTE, useValue: remote },
      { provide: GABES_SUPABASE, useValue: options.config },
      ...(options.swPush
        ? [{ provide: SwPush, useValue: options.swPush }]
        : []),
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('fr');
  const fixture = TestBed.createComponent(NotificationsScreen);
  return { fixture, remote, root: fixture.nativeElement as HTMLElement };
}

const CONFIG = { url: 'http://x', anonKey: 'k', vapidPublicKey: 'BKey' };

afterEach(() => {
  TestBed.resetTestingModule();
  vi.unstubAllGlobals();
});

describe('notifications on this phone', () => {
  it('says the demo park sends none', async () => {
    const { fixture, root } = setUp({ config: null });
    await settle(fixture);
    expect(root.textContent).toContain('n’a pas de serveur');
    expect(root.querySelector('button')).toBeNull();
  });

  it('says when the server isn’t set up, or the browser can’t', async () => {
    const a = setUp({ config: { url: 'http://x', anonKey: 'k' } });
    await settle(a.fixture);
    expect(a.root.textContent).toContain('pas encore configurées');
    TestBed.resetTestingModule();
    const b = setUp({ config: CONFIG, swPush: null });
    await settle(b.fixture);
    expect(b.root.textContent).toContain('ne peut pas recevoir');
  });

  it('turns them on, saving the phone in its language, and off again', async () => {
    vi.stubGlobal('Notification', { permission: 'default' });
    const current = new BehaviorSubject<PushSubscription | null>(null);
    const swPush: Partial<SwPush> = {
      isEnabled: true,
      subscription: current.asObservable(),
      requestSubscription: vi.fn(async () => {
        current.next(fakeSubscription);
        return fakeSubscription;
      }),
      unsubscribe: vi.fn(async () => current.next(null)),
    };
    const { fixture, remote, root } = setUp({ config: CONFIG, swPush });
    const save = vi.spyOn(remote, 'savePushSubscription');
    const forget = vi.spyOn(remote, 'deletePushSubscription');
    await settle(fixture);
    (root.querySelector('.status button') as HTMLButtonElement).click();
    await settle(fixture);
    expect(swPush.requestSubscription).toHaveBeenCalledWith({
      serverPublicKey: 'BKey',
    });
    expect(save).toHaveBeenCalledWith({
      endpoint: fakeSubscription.endpoint,
      p256dh: 'B'.padEnd(87, 'x'),
      auth: 'a'.repeat(22),
      lang: 'fr',
    });
    expect(root.textContent).toContain('activées sur ce téléphone');
    (root.querySelector('.status button') as HTMLButtonElement).click();
    await settle(fixture);
    expect(forget).toHaveBeenCalledWith(fakeSubscription.endpoint);
    expect(root.textContent).toContain('désactivées sur ce téléphone');
  });

  it('says so when the phone refuses', async () => {
    const state = { permission: 'default' };
    vi.stubGlobal('Notification', state);
    const swPush: Partial<SwPush> = {
      isEnabled: true,
      subscription: new BehaviorSubject<PushSubscription | null>(null),
      requestSubscription: vi.fn(async () => {
        state.permission = 'denied';
        throw new Error('Permission denied');
      }),
    };
    const { fixture, root } = setUp({ config: CONFIG, swPush });
    await settle(fixture);
    (root.querySelector('.status button') as HTMLButtonElement).click();
    await settle(fixture);
    expect(root.querySelector('.problem')?.textContent).toContain(
      'n’a pas autorisé',
    );
    expect(root.textContent).toContain('sont bloquées');
  });
});
