import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import { fakeCredential } from '@ah/products/lasertag/server/testing';
import { BarqSession } from '../state/barq-session';
import {
  BOOTSTRAP,
  fakeBackend,
  setupBarq,
  setupTeam,
} from '../testing/fake-backend';

type Backend = ReturnType<typeof fakeBackend>;

async function settle(harness: RouterTestingHarness, rounds = 8) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

/** Past the quote's debounce. */
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const ISOLATES = new RegExp(
  `[${String.fromCharCode(0x2066)}-${String.fromCharCode(0x2069)}]`,
  'g',
);
const text = (harness: RouterTestingHarness) =>
  (harness.routeNativeElement?.textContent ?? '')
    .replace(ISOLATES, '')
    .replace(/\s+/g, ' ');

const button = (harness: RouterTestingHarness, name: string) =>
  [...(harness.routeNativeElement?.querySelectorAll('button, a') ?? [])].find(
    (b) => b.textContent?.replace(ISOLATES, '').trim() === name,
  ) as HTMLElement | undefined;

function type(harness: RouterTestingHarness, selector: string, value: string) {
  const field = harness.routeNativeElement?.querySelector(
    selector,
  ) as HTMLInputElement | null;
  if (!field) throw new Error(`No field ${selector}`);
  field.value = value;
  field.dispatchEvent(new Event('input'));
  harness.fixture.detectChanges();
}

async function phoneSignUp(backend: Backend, handle: string) {
  const started = await backend.service.signupStart({
    handle,
    displayName: handle,
    birthYear: 2000,
    language: 'en',
    country: 'TN',
  });
  return backend.service.signupFinish({
    challengeId: started.challengeId,
    credential: fakeCredential(
      `cred-${handle}`,
      backend.passkeys.lastChallenge(),
    ),
  });
}

async function signedIn(handle: string, setup = setupBarq) {
  const backend = setup();
  const session = TestBed.inject(BarqSession);
  await session.signUp({
    handle,
    displayName: handle,
    birthYear: 2000,
    language: 'en',
    country: 'TN',
  });
  return { backend, session };
}

afterEach(() => vi.unstubAllGlobals());

describe('booking a game', () => {
  it('starts on the first day with room, and stays where the reader goes', async () => {
    // Ten to midnight at the venue: today is over.
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date(`${new Date().toISOString().slice(0, 10)}T22:50:00Z`),
    });
    try {
      setupBarq();
      await TestBed.inject(BarqSession).signUp({
        handle: 'nour_7',
        displayName: 'Nour',
        birthYear: 2001,
        language: 'en',
        country: 'TN',
      });
      const harness = await RouterTestingHarness.create('/book');
      await settle(harness, 12);
      const days = () => [
        ...(harness.routeNativeElement?.querySelectorAll<HTMLButtonElement>(
          '.days button',
        ) ?? []),
      ];
      const chosen = () =>
        days().findIndex((d) => d.getAttribute('aria-pressed') === 'true');
      expect(chosen()).toBeGreaterThan(0);
      expect(
        harness.routeNativeElement?.querySelector('.slot:not(:disabled)'),
      ).not.toBeNull();

      days()[0].click();
      await settle(harness, 12);
      expect(chosen()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('picks tomorrow’s first slot, applies a code, books and shows the QR', async () => {
    const { backend } = await signedIn('nour_7');
    const boss = await phoneSignUp(backend, 'boss_1');
    await backend.service.staffClaim(boss.token, FIRST_VENUE_SLUG, {
      code: BOOTSTRAP,
    });
    await backend.service.createCoupon(boss.token, FIRST_VENUE_SLUG, {
      label: 'Ten off',
      kind: 'amount',
      value: 10_000,
      code: 'BARQ-TEN',
    });

    const harness = await RouterTestingHarness.create('/book');
    await settle(harness);
    const days =
      harness.routeNativeElement?.querySelectorAll<HTMLButtonElement>(
        '.days button',
      );
    days?.[1].click();
    await settle(harness);
    const slot = harness.routeNativeElement?.querySelector<HTMLButtonElement>(
      '.slot:not(:disabled)',
    );
    expect(slot?.textContent).toContain('12 seats left');
    slot?.click();
    type(harness, '#book-codes', 'barq-ten nope-code');
    await wait(450);
    await settle(harness);
    const page = text(harness);
    expect(page).toContain('Discount: Ten off');
    expect(page).toContain('Code nope-code: No coupon has this code.');

    // A code that doesn't apply stops the booking, in words.
    button(harness, 'Book it')?.click();
    await settle(harness);
    expect(text(harness)).toContain('No coupon has this code.');
    type(harness, '#book-codes', 'barq-ten');
    await wait(450);
    await settle(harness);
    button(harness, 'Book it')?.click();
    await settle(harness, 12);
    expect(text(harness)).toContain('Show this at the counter');
    expect(
      harness.routeNativeElement?.querySelector('lt-qr-code svg'),
    ).not.toBeNull();
    expect(text(harness)).toMatch(/BQ-[0-9A-Z]{8}/);

    await harness.navigateByUrl('/bookings');
    await settle(harness);
    expect(
      harness.routeNativeElement?.querySelectorAll('a.booking'),
    ).toHaveLength(1);
  });
});

describe('the inbox', () => {
  it('lists what happened and marks it read', async () => {
    const { backend } = await signedIn('nour_7');
    const sami = await phoneSignUp(backend, 'sami_3');
    await backend.service.addFriend(sami.token, { handle: 'nour_7' });
    const harness = await RouterTestingHarness.create('/inbox');
    await settle(harness);
    expect(text(harness)).toContain('@sami_3 wants to be your friend');
    expect(
      harness.routeNativeElement?.querySelectorAll('.notice.unread'),
    ).toHaveLength(1);
    button(harness, 'Mark all as read')?.click();
    await settle(harness);
    expect(
      harness.routeNativeElement?.querySelectorAll('.notice.unread'),
    ).toHaveLength(0);
  });
});

describe('the counter', () => {
  it('lets a manager make a coupon and shows the code once', async () => {
    const { backend, session } = await signedIn('boss_1', setupTeam);
    await backend.service.staffClaim(
      session.session()?.token ?? '',
      FIRST_VENUE_SLUG,
      {
        code: BOOTSTRAP,
      },
    );
    await session.refresh();
    const harness = await RouterTestingHarness.create('/counter');
    await settle(harness, 12);
    expect(text(harness)).toContain('Bookings of the day');
    type(harness, '#coupon-label', 'Birthday game');
    const kind =
      harness.routeNativeElement?.querySelector<HTMLSelectElement>(
        '#coupon-kind',
      );
    if (kind) {
      kind.value = 'free-game';
      kind.dispatchEvent(new Event('change'));
    }
    button(harness, 'Make the coupon')?.click();
    await settle(harness);
    expect(text(harness)).toMatch(
      /Made\. The code, shown only now: [0-9A-Z]{5}-[0-9A-Z]{5}/,
    );
    expect(text(harness)).toContain('One free game');
  });
});
