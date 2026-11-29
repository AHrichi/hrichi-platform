import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { fakeCredential } from '@ah/products/lasertag/server/testing';
import { BarqSession } from '../state/barq-session';
import {
  fakeBackend,
  FakeLiveSocket,
  setupBarq,
} from '../testing/fake-backend';

type Backend = ReturnType<typeof fakeBackend>;

/** Tuesday 1 December 2026: a transfer window is open. */
const NOW = () => new Date('2026-12-01T10:00:00Z');

async function settle(harness: RouterTestingHarness, rounds = 8) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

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
  const field = harness.routeNativeElement?.querySelector(selector) as
    HTMLInputElement | HTMLTextAreaElement | null;
  if (!field) throw new Error(`No field ${selector}`);
  field.value = value;
  field.dispatchEvent(new Event('input'));
  harness.fixture.detectChanges();
}

/** Someone signing up on their own phone, straight through the service. */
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

async function signedIn(handle: string) {
  const backend = setupBarq(NOW);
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

describe('friends', () => {
  it('asks by handle and shows friends once they accept', async () => {
    const { backend } = await signedIn('nour_7');
    const sami = await phoneSignUp(backend, 'sami_3');
    const harness = await RouterTestingHarness.create('/friends');
    await settle(harness);
    type(harness, '#friend-handle', '@sami_3');
    button(harness, 'Send a request')?.click();
    await settle(harness);
    expect(text(harness)).toContain('Request sent to @sami_3.');
    expect(text(harness)).toContain('Waiting for an answer');

    await backend.service.addFriend(sami.token, { handle: 'nour_7' });
    await harness.navigateByUrl('/');
    await harness.navigateByUrl('/friends');
    await settle(harness);
    expect(text(harness)).toContain('@sami_3');
    expect(button(harness, 'Remove')?.getAttribute('aria-label')).toBe(
      'Remove @sami_3',
    );
  });
});

describe('a clan', () => {
  it('is founded, invites, chats and plans a meeting', async () => {
    const { backend } = await signedIn('nour_7');
    const sami = await phoneSignUp(backend, 'sami_3');
    const harness = await RouterTestingHarness.create('/clan');
    await settle(harness);
    expect(text(harness)).toContain('Transfer window open until');
    type(harness, '#clan-name', 'Lightning Wolves');
    type(harness, '#clan-tag', 'wlf');
    button(harness, 'Found the clan')?.click();
    await settle(harness, 12);
    expect(text(harness)).toContain('[WLF]Lightning Wolves');
    expect(text(harness)).toContain('Leader');

    type(harness, '#invite-handle', 'sami_3');
    button(harness, 'Invite')?.click();
    await settle(harness);
    expect(text(harness)).toContain('sami_3 is invited.');
    const { invites } = await backend.service.myClan(sami.token);
    await backend.service.answerRequest(sami.token, invites[0].id, true);

    button(harness, 'Chat')?.click();
    await settle(harness);
    expect(text(harness)).toContain('No messages yet.');
    type(harness, '#chat-text', 'Saturday at 5?');
    button(harness, 'Send')?.click();
    await settle(harness);
    expect(
      harness.routeNativeElement?.querySelector('[role=log]')?.textContent,
    ).toContain('Saturday at 5?');
    type(harness, '#chat-text', 'call me 22 345 678');
    button(harness, 'Send')?.click();
    await settle(harness);
    expect(text(harness)).toContain(
      'No phone numbers, links or social handles in chat.',
    );

    button(harness, 'Meetings')?.click();
    await settle(harness);
    type(harness, '#meeting-title', 'Saturday plan');
    type(harness, '#meeting-at', '2026-12-05T18:00');
    button(harness, 'Plan it')?.click();
    await settle(harness);
    expect(text(harness)).toContain('Saturday plan');
    expect(text(harness)).toContain('1 yes, 0 maybe, 0 no');
    expect(button(harness, 'Open the tactic board')).toBeDefined();
  });
});

describe('the tactic board', () => {
  it('adds a marker live and moves it with the arrow keys', async () => {
    const { backend, session } = await signedIn('nour_7');
    const token = session.session()?.token ?? '';
    const founded = await backend.service.createClan(token, {
      name: 'Lightning Wolves',
      tag: 'wlf',
      venue: 'barq-warehouse',
    });
    const meeting = await backend.service.createMeeting(
      token,
      founded.clan.id,
      {
        title: 'Plan',
        startsAt: '2026-12-05T17:00:00Z',
        durationMin: 30,
      },
    );

    const harness = await RouterTestingHarness.create(
      `/meetings/${meeting.id}`,
    );
    await settle(harness, 12);
    expect(text(harness)).toContain('Live, 1 here');
    button(harness, 'Add in the middle')?.click();
    await settle(harness);
    expect(text(harness)).toContain(
      '1 markers, 0 arrows and 0 zones on the board.',
    );
    const item = button(harness, '1. Us: Marker');
    expect(item).toBeDefined();
    item?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    await settle(harness);
    const room = [...FakeLiveSocket.rooms.values()][0];
    expect(room.state.items[0]).toMatchObject({ x: 525, y: 500 });
    expect(
      harness.routeNativeElement?.querySelectorAll('svg .item'),
    ).toHaveLength(1);
  });
});
