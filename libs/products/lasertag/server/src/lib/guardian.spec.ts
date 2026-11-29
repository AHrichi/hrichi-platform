import { CONSENT_VERSION } from '@ah/products/lasertag/domain';
import { fakeCredential, fakePasskeys } from '../testing';
import { MemoryRepository } from './memory-repository';
import { createService, ServiceError } from './service';

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
    return 'resolved';
  } catch (error) {
    if (error instanceof ServiceError) {
      return error.detail ? `${error.code}:${error.detail}` : error.code;
    }
    throw error;
  }
}

function world() {
  const repo = new MemoryRepository();
  const passkeys = fakePasskeys();
  const service = createService({
    repo,
    passkeys,
    secret: 'a-test-secret-that-is-long-enough-for-hmac',
    bootstrapCode: null,
    now: () => new Date('2026-11-29T12:00:00Z'),
  });
  const signUp = async (handle: string, birthYear = 1985) => {
    const started = await service.signupStart({
      handle,
      displayName: handle,
      birthYear,
      language: 'ar',
      country: 'TN',
    });
    const done = await service.signupFinish({
      challengeId: started.challengeId,
      credential: fakeCredential(`cred-${handle}`, passkeys.lastChallenge()),
    });
    return done;
  };
  return { service, repo, passkeys, signUp };
}

const child = (over: Record<string, unknown> = {}) => ({
  handle: 'yassine_10',
  displayName: 'Yassine',
  birthYear: 2016,
  language: 'ar',
  consent: true,
  consentVersion: CONSENT_VERSION,
  ...over,
});

describe('the guardian flow', () => {
  it('lets a guardian make a ten-year-old’s account, with consent recorded', async () => {
    const w = world();
    // Alone, a ten-year-old is sent to a guardian.
    expect(
      await refusal(
        w.service.signupStart({
          handle: 'yassine_10',
          displayName: 'Yassine',
          birthYear: 2016,
          language: 'ar',
          country: 'TN',
        }),
      ),
    ).toBe('GUARDIAN_REQUIRED');
    const mama = await w.signUp('mama_1');
    const made = await w.service.addChild(mama.token, child());
    expect(made).toMatchObject({
      handle: 'yassine_10',
      birthYear: 2016,
      games: 0,
    });
    expect(made.badgeKey).toMatch(/^[\w-]{43}$/);
    expect((await w.repo.playerById(made.id))?.minor).toBe(true);
    expect(w.repo.audits.map((a) => a.action)).toContain('guardian.consent');
    expect((await w.service.children(mama.token)).map((c) => c.handle)).toEqual(
      ['yassine_10'],
    );
  });

  it('refuses without consent, for a teenage guardian, or an insulting handle', async () => {
    const w = world();
    const mama = await w.signUp('mama_1');
    expect(
      await refusal(w.service.addChild(mama.token, child({ consent: false }))),
    ).toBe('GUARDIAN_REFUSED:no-consent');
    expect(
      await refusal(w.service.addChild(mama.token, child({ handle: 'zebi' }))),
    ).toBe('HANDLE_INVALID:reserved');
    const teen = await w.signUp('teen_1', 2010);
    expect(await refusal(w.service.addChild(teen.token, child()))).toBe(
      'GUARDIAN_REFUSED:not-adult',
    );
    expect(
      await refusal(
        w.service.addChild(mama.token, child({ consentVersion: 'old' })),
      ),
    ).toBe('BAD_REQUEST');
  });

  it('gives the child’s phone a passkey with a one-time code', async () => {
    const w = world();
    const mama = await w.signUp('mama_1');
    const made = await w.service.addChild(mama.token, child());
    const { code } = await w.service.childDeviceCode(mama.token, made.id);
    const started = await w.service.recoveryStart({ code });
    const signedIn = await w.service.recoveryFinish({
      challengeId: started.challengeId,
      credential: fakeCredential('cred-yassine', w.passkeys.lastChallenge()),
    });
    expect(signedIn.player).toMatchObject({
      handle: 'yassine_10',
      minor: true,
    });
    // The child's chat stays off.
    expect((await w.service.myClan(signedIn.token)).chat).toBe(false);
  });

  it('shows the guardian the child’s progress, and only theirs', async () => {
    const w = world();
    const mama = await w.signUp('mama_1');
    const other = await w.signUp('other_1');
    const made = await w.service.addChild(mama.token, child());
    expect((await w.service.childProgress(mama.token, made.id)).level).toBe(1);
    expect(await w.service.childGames(mama.token, made.id)).toEqual([]);
    expect(await refusal(w.service.childProgress(other.token, made.id))).toBe(
      'NOT_FOUND',
    );
    expect(await refusal(w.service.childDeviceCode(other.token, made.id))).toBe(
      'NOT_FOUND',
    );
  });

  it('erases the child’s account when the guardian withdraws consent', async () => {
    const w = world();
    const mama = await w.signUp('mama_1');
    const made = await w.service.addChild(mama.token, child());
    expect(await w.service.removeChild(mama.token, made.id)).toEqual({
      erased: true,
    });
    expect(await w.repo.playerById(made.id)).toBeNull();
    expect(await w.service.children(mama.token)).toEqual([]);
    expect(w.repo.audits.map((a) => a.action)).toContain('guardian.erase');
  });
});
