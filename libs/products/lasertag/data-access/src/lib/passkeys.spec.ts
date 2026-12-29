import { WebAuthnError } from '@simplewebauthn/browser';
import { reasonOf } from './passkeys';

const thrown = (name: string) => new DOMException('no', name);

describe('why a passkey didn’t work', () => {
  it('tells a closed dialog from a browser that can’t use it here', () => {
    expect(reasonOf(thrown('NotAllowedError'))).toBe('cancelled');
    expect(reasonOf(thrown('AbortError'))).toBe('cancelled');
    // The team's app in a browser without Related Origin Requests.
    expect(reasonOf(thrown('SecurityError'))).toBe('elsewhere');
    expect(reasonOf(thrown('UnknownError'))).toBe('failed');
    expect(reasonOf('?')).toBe('failed');
  });

  it('sees through the library’s own error', () => {
    const wrapped = new WebAuthnError({
      message: 'The RP ID is invalid for this domain',
      code: 'ERROR_INVALID_RP_ID',
      cause: thrown('SecurityError'),
    });
    expect(reasonOf(wrapped)).toBe('elsewhere');
  });
});
