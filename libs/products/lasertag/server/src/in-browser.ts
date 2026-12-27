/**
 * What a page needs to run BARQ's service inside itself, with nothing sent
 * anywhere: the in-browser demo (ADR-0069). It leaves out the real passkey
 * verifier, so `@simplewebauthn/server` never reaches a browser bundle.
 */
export * from './lib/first-venue';
export * from './lib/in-memory-fetch';
export * from './lib/memory-repository';
export * from './lib/pretend-passkeys';
export { createService, type LasertagService } from './lib/service';
