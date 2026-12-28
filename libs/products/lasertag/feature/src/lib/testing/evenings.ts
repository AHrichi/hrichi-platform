import type { RouterTestingHarness } from '@angular/router/testing';
import { type EventBody, FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import { fakeCredential } from '@ah/products/lasertag/server/testing';
import { expect, vi } from 'vitest';
import { BOOTSTRAP, type fakeBackend } from './fake-backend';

type Backend = Pick<ReturnType<typeof fakeBackend>, 'service' | 'passkeys'>;

/** Direction marks around names, which nobody sees. */
const ISOLATES = new RegExp(
  `[${String.fromCharCode(0x2066)}-${String.fromCharCode(0x2069)}]`,
  'g',
);
export const seen = (node: Element | null | undefined) =>
  (node?.textContent ?? '').replace(ISOLATES, '').replace(/\s+/g, ' ').trim();

export const page = (h: RouterTestingHarness) => seen(h.routeNativeElement);

/**
 * The button or link that says exactly this, or the card with this title.
 * While a question is open, only what is inside it: a browser lets nobody
 * press the page behind it.
 */
export function pressable(h: RouterTestingHarness, name: string) {
  const root = h.routeNativeElement;
  const within = root?.querySelector('dialog[open]') ?? root;
  const all = within?.querySelectorAll<HTMLElement>('button, a') ?? [];
  return [...all].find((b) =>
    [b, b.querySelector('strong')].some((words) => seen(words) === name),
  );
}

/** A field of the page; it must be there. */
export function field(h: RouterTestingHarness, selector: string) {
  const found = h.routeNativeElement?.querySelector<HTMLInputElement>(selector);
  if (!found) throw new Error(`No field ${selector}`);
  return found;
}

/** Types over what a field holds, and stays in it. */
export function type(h: RouterTestingHarness, selector: string, words: string) {
  const found = field(h, selector);
  found.value = words;
  found.dispatchEvent(new Event('input', { bubbles: true }));
  h.detectChanges();
  return found;
}

/** Types over what a field holds, then leaves it. */
export function write(
  h: RouterTestingHarness,
  selector: string,
  words: string,
) {
  const found = type(h, selector, words);
  for (const event of ['change', 'blur']) {
    found.dispatchEvent(new Event(event, { bubbles: true }));
  }
  h.detectChanges();
}

export async function shows(h: RouterTestingHarness, words: string) {
  await vi.waitFor(
    () => {
      h.detectChanges();
      expect(page(h)).toContain(words);
    },
    { timeout: 10_000 },
  );
}

/** Presses it once it is there and can be. */
export async function press(h: RouterTestingHarness, name: string) {
  const found = await vi.waitFor(() => {
    h.detectChanges();
    const button = pressable(h, name) as HTMLButtonElement | undefined;
    if (!button || button.disabled) throw new Error(`Can’t press ${name}`);
    return button;
  });
  found.focus();
  found.click();
  h.detectChanges();
}

/** Someone signing up on their own phone, straight through the service. */
export async function signUpElsewhere(
  { service, passkeys }: Backend,
  handle: string,
) {
  const started = await service.signupStart({
    handle,
    displayName: handle,
    birthYear: 1990,
    language: 'en',
    country: 'TN',
  });
  return service.signupFinish({
    challengeId: started.challengeId,
    credential: fakeCredential(`cred-${handle}`, passkeys.lastChallenge()),
  });
}

/** The venue's manager, on another phone. */
export async function managerElsewhere(backend: Backend): Promise<string> {
  const { token } = await signUpElsewhere(backend, 'boss_1');
  await backend.service.staffClaim(token, FIRST_VENUE_SLUG, {
    code: BOOTSTRAP,
  });
  return token;
}

/** An evening the manager made and announced; its id. */
export async function announced(
  { service }: Backend,
  boss: string,
  change: Partial<EventBody> = {},
): Promise<string> {
  const { events } = await service.createEvent(boss, FIRST_VENUE_SLUG, {
    kind: 'open',
    title: 'Evening by the sea',
    place: 'The beach car park',
    mapUrl: null,
    start: '2027-05-08T18:00:00.000Z',
    hours: 3,
    places: 12,
    price: null,
    theme: null,
    note: '',
    ...change,
  });
  const id = events.find((e) => e.status === 'draft')?.id ?? '';
  await service.announce(boss, id);
  return id;
}
