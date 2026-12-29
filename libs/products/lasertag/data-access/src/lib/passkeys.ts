import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';

/** `elsewhere`: this browser won't use a passkey made at another address. */
export type PasskeyFailure =
  'unsupported' | 'cancelled' | 'elsewhere' | 'failed';

export class PasskeyError extends Error {
  constructor(readonly reason: PasskeyFailure) {
    super(`Passkey ${reason}`);
    this.name = 'PasskeyError';
  }
}

/**
 * The browser's side of a passkey: make one, or use one. Behind an interface
 * so screens can be tested without a real authenticator.
 */
export interface PasskeyDevice {
  supported(): boolean;
  create(options: Record<string, unknown>): Promise<unknown>;
  get(options: Record<string, unknown>): Promise<unknown>;
}

export function reasonOf(error: unknown): PasskeyFailure {
  switch (error instanceof Error ? error.name : '') {
    // The user closed the browser's dialog, or the time ran out.
    case 'NotAllowedError':
    case 'AbortError':
      return 'cancelled';
    // The team's app uses the players' passkeys (ADR-0072), which needs a
    // browser that reads `/.well-known/webauthn`.
    case 'SecurityError':
      return 'elsewhere';
    default:
      return 'failed';
  }
}

export const browserPasskeys: PasskeyDevice = {
  supported: () => browserSupportsWebAuthn(),
  async create(options) {
    if (!browserSupportsWebAuthn()) throw new PasskeyError('unsupported');
    try {
      return await startRegistration({
        optionsJSON: options as unknown as Parameters<
          typeof startRegistration
        >[0]['optionsJSON'],
      });
    } catch (error) {
      throw new PasskeyError(reasonOf(error));
    }
  },
  async get(options) {
    if (!browserSupportsWebAuthn()) throw new PasskeyError('unsupported');
    try {
      return await startAuthentication({
        optionsJSON: options as unknown as Parameters<
          typeof startAuthentication
        >[0]['optionsJSON'],
      });
    } catch (error) {
      throw new PasskeyError(reasonOf(error));
    }
  },
};
