import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote, ParkDatabase } from '@ah/products/gabes/data-access';
import { loginOf, type Me } from '@ah/products/gabes/domain';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../gabes.routes';
import { ParkClient } from '../park/park-client';
import { PARK_DATABASE, PARK_REMOTE } from '../park/park-remote.token';

async function until(
  harness: RouterTestingHarness,
  done: () => boolean = () => false,
  rounds = 40,
) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    if (done()) return;
  }
}

function type(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

const byText = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll('button, a')].find(
    (b) => b.textContent?.trim() === text,
  ) as HTMLElement | undefined;

interface FakeUser {
  id: string;
  password: string;
  temporary: boolean;
}

/** Just enough of supabase-js's auth for the session to run. */
function fakeSupabase(users: Record<string, FakeUser>) {
  let session: {
    user: { id: string; user_metadata: Record<string, unknown> };
  } | null = null;
  let current: FakeUser | null = null;
  return {
    auth: {
      getSession: async () => ({ data: { session } }),
      signInWithPassword: async (c: { email: string; password: string }) => {
        const user = users[c.email];
        if (!user || user.password !== c.password) {
          return {
            data: { session: null },
            error: { message: 'Invalid login credentials', status: 400 },
          };
        }
        current = user;
        session = {
          user: {
            id: user.id,
            user_metadata: { temporary_password: user.temporary },
          },
        };
        return { data: { session }, error: null };
      },
      updateUser: async (c: {
        password: string;
        data: { temporary_password: boolean };
      }) => {
        if (!current || !session) return { error: { message: 'no session' } };
        current.password = c.password;
        current.temporary = c.data.temporary_password;
        session.user.user_metadata = {
          temporary_password: c.data.temporary_password,
        };
        return { error: null };
      },
      signOut: async () => {
        session = null;
        return { error: null };
      },
    },
  };
}

const OPERATOR: Me = {
  staffId: 'demo-staff-2',
  fullName: 'Ines K.',
  roleId: 'operator',
  permissions: ['checks.record', 'wind.record'],
};

let n = 0;
let db: ParkDatabase;
let remote: DemoParkRemote;

async function open(url = '/') {
  db = new ParkDatabase(`account-test-${++n}`);
  remote = new DemoParkRemote();
  remote.me = async () => OPERATOR;
  const fake = fakeSupabase({
    [loginOf('ines')]: {
      id: OPERATOR.staffId,
      password: 'one-time-1234',
      temporary: true,
    },
  });
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: remote },
      { provide: PARK_DATABASE, useValue: db },
      {
        provide: ParkClient,
        useValue: { enabled: true, get: async () => fake },
      },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create(url);
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => !!root.querySelector('h1'));
  return { harness, root };
}

async function signIn(
  harness: RouterTestingHarness,
  root: HTMLElement,
  name: string,
  password: string,
) {
  type(root.querySelector('#sign-in-name') as HTMLInputElement, name);
  type(root.querySelector('#sign-in-password') as HTMLInputElement, password);
  await until(harness);
  (root.querySelector('button[type=submit]') as HTMLButtonElement).click();
}

afterEach(async () => {
  TestBed.resetTestingModule();
  localStorage.clear();
  await db?.delete();
});

describe('signing in', () => {
  it('sends someone not signed in to the sign-in page', async () => {
    const { root } = await open('/rota');
    expect(TestBed.inject(Router).url).toBe('/sign-in');
    expect(root.querySelector('h1')?.textContent).toContain('Sign in');
    expect(root.querySelector('nav')).toBeNull();
  });

  it('says so when the name or password is wrong', async () => {
    const { harness, root } = await open();
    await signIn(harness, root, 'ines', 'nope');
    await until(harness, () => !!root.querySelector('[role=alert]'));
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'The name or password is wrong.',
    );
  });

  it('makes the person choose a password after a one-time one', async () => {
    const { harness, root } = await open();
    await signIn(harness, root, 'Ines', 'one-time-1234');
    await until(harness, () => TestBed.inject(Router).url === '/password');
    expect(root.querySelector('h1')?.textContent).toContain(
      'Choose your password',
    );

    type(root.querySelector('#new-password') as HTMLInputElement, 'short');
    type(
      root.querySelector('#new-password-again') as HTMLInputElement,
      'short',
    );
    await until(harness);
    (root.querySelector('button[type=submit]') as HTMLButtonElement).click();
    await until(harness, () => !!root.querySelector('[role=alert]'));
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Use at least 10 characters.',
    );

    type(
      root.querySelector('#new-password') as HTMLInputElement,
      'palm-tower-42',
    );
    type(
      root.querySelector('#new-password-again') as HTMLInputElement,
      'palm-tower-42',
    );
    await until(harness);
    (root.querySelector('button[type=submit]') as HTMLButtonElement).click();
    await until(harness, () => !!root.querySelector('article'));
    expect(TestBed.inject(Router).url).toBe('/');
    expect(root.textContent).toContain('Signed in: Ines K.');
  });
});

describe('screens by permission', () => {
  async function asOperator() {
    const opened = await open();
    const { harness, root } = opened;
    await signIn(harness, root, 'ines', 'one-time-1234');
    await until(harness, () => !!root.querySelector('#new-password'));
    type(
      root.querySelector('#new-password') as HTMLInputElement,
      'palm-tower-42',
    );
    type(
      root.querySelector('#new-password-again') as HTMLInputElement,
      'palm-tower-42',
    );
    await until(harness);
    (root.querySelector('button[type=submit]') as HTMLButtonElement).click();
    await until(harness, () => !!root.querySelector('article'));
    return opened;
  }

  it('shows an operator only what they may do', async () => {
    const { root } = await asOperator();
    const nav = root.querySelector('nav')?.textContent ?? '';
    expect(nav).toContain('Status board');
    expect(nav).not.toContain('Rota');
    expect(nav).not.toContain('Checklists');
    expect(nav).not.toContain('Staff');
    expect(byText(root, 'Record a gust')).toBeDefined();
    expect(root.querySelectorAll('button.fault').length).toBe(5);
  });

  it('turns an operator away from the rota', async () => {
    const { harness } = await asOperator();
    await TestBed.inject(Router).navigateByUrl('/rota');
    await until(harness);
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('won’t sign out while a check waits to be sent', async () => {
    const { harness, root } = await asOperator();
    remote.setOnline(false);
    (root.querySelector('button.fault') as HTMLButtonElement).click();
    await until(
      harness,
      () => root.textContent?.includes('Waiting to send: 1') ?? false,
    );
    byText(root, 'Sign out')?.click();
    await until(
      harness,
      () => root.textContent?.includes('Send what’s waiting') ?? false,
    );
    expect(TestBed.inject(Router).url).toBe('/');

    remote.setOnline(true);
    byText(root, 'Send now')?.click();
    await until(harness, () => !root.textContent?.includes('Waiting to send'));
    byText(root, 'Sign out')?.click();
    await until(harness, () => TestBed.inject(Router).url === '/sign-in');
    expect(TestBed.inject(Router).url).toBe('/sign-in');
  });
});

describe('the staff screen (demo)', () => {
  async function openStaff() {
    db = new ParkDatabase(`account-test-${++n}`);
    remote = new DemoParkRemote();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(GABES_ROUTES),
        { provide: PARK_REMOTE, useValue: remote },
        { provide: PARK_DATABASE, useValue: db },
      ],
    });
    TestBed.inject(PreferencesStore).setLanguage('en');
    const harness = await RouterTestingHarness.create('/admin/staff');
    const root = harness.fixture.nativeElement as HTMLElement;
    await until(harness, () => root.querySelectorAll('.team li').length > 0);
    return { harness, root };
  }

  it('makes an account and shows its one-time password once', async () => {
    const { harness, root } = await openStaff();
    type(root.querySelector('#staff-name') as HTMLInputElement, 'Nour Z.');
    type(root.querySelector('#staff-sign-in') as HTMLInputElement, 'Nour.Z');
    await until(harness);
    byText(root, 'Make the account')?.click();
    await until(harness, () => !!root.querySelector('.hand-over'));
    expect(root.querySelector('.hand-over')?.textContent).toContain(
      'One-time password for Nour Z., shown once:',
    );
    expect(root.querySelector('.hand-over')?.textContent).toContain(
      'They sign in as nour.z.',
    );
    expect(root.querySelector('.team')?.textContent).toContain('Nour Z.');
  });

  it('refuses a bad or taken sign-in name', async () => {
    const { harness, root } = await openStaff();
    type(root.querySelector('#staff-name') as HTMLInputElement, 'Someone');
    type(root.querySelector('#staff-sign-in') as HTMLInputElement, 'has space');
    await until(harness);
    byText(root, 'Make the account')?.click();
    await until(harness, () => !!root.querySelector('[role=alert]'));
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'Use 2 to 31 letters, digits, dots or dashes.',
    );

    type(root.querySelector('#staff-sign-in') as HTMLInputElement, 'ines');
    await until(harness);
    byText(root, 'Make the account')?.click();
    await until(
      harness,
      () => root.textContent?.includes('That sign-in name is taken.') ?? false,
    );
    expect(root.textContent).toContain('That sign-in name is taken.');
  });

  it('keeps one active owner', async () => {
    const { harness, root } = await openStaff();
    byText(root, 'Deactivate Yassine B.')?.click();
    await until(harness, () => !!root.querySelector('[role=alert]'));
    expect(root.querySelector('[role=alert]')?.textContent).toContain(
      'The park always keeps one active owner.',
    );

    byText(root, 'Deactivate Ines K.')?.click();
    await until(harness, () => !!byText(root, 'Reactivate Ines K.'));
    expect(byText(root, 'Reactivate Ines K.')).toBeDefined();
  });
});
