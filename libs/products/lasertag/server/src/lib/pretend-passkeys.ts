import { newId } from '@ah/products/lasertag/domain';
import type { Ceremony, PasskeyVerifier, StoredPasskey } from './passkeys';

/**
 * A passkey verifier with no cryptography, for the tests and the demo that
 * runs inside the page. A "credential" is
 * `{ id, rawId, type: 'public-key', response: { challenge, signCount? } }`:
 * it passes when it echoes the challenge, which is what a real
 * authenticator's signature proves. The Worker never imports this file.
 */
export function pretendPasskeys(): PasskeyVerifier & {
  readonly lastChallenge: () => string;
} {
  let last = '';
  const ceremony = (): Ceremony => {
    last = `challenge-${newId()}`;
    return { options: { challenge: last }, challenge: last };
  };
  const echo = (credential: unknown, challenge: string) => {
    const c = credential as {
      id?: string;
      response?: { challenge?: string; signCount?: number };
    };
    return c.response?.challenge === challenge && c.id ? c : null;
  };
  return {
    lastChallenge: () => last,
    async registrationOptions() {
      return ceremony();
    },
    async verifyRegistration(credential, challenge) {
      const c = echo(credential, challenge);
      return c?.id
        ? {
            id: c.id,
            publicKey: 'fake-key',
            counter: 0,
            transports: ['internal'],
          }
        : null;
    },
    async authenticationOptions() {
      return ceremony();
    },
    async verifyAuthentication(credential, challenge, stored: StoredPasskey) {
      const c = echo(credential, challenge);
      if (!c || c.id !== stored.id) return null;
      return c.response?.signCount ?? stored.counter + 1;
    },
  };
}

/** What a browser would send back for the last ceremony. */
export function pretendCredential(
  id: string,
  challenge: string,
  signCount?: number,
) {
  return {
    id,
    rawId: id,
    type: 'public-key' as const,
    response: { challenge, ...(signCount === undefined ? {} : { signCount }) },
  };
}
