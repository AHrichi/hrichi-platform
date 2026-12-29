/**
 * What the team kept on a device (drawings, prices, a guide's step) belongs
 * to the address it was made at. The team's pages moved to an address of
 * their own (ADR-0072), so the old one hands it over in the link's `#` part,
 * which browsers never send to a server.
 */
const OURS = /^barq\.team\.[a-z-]+\.v\d+$/;
const PART = /[#&]kept=([^&]*)$/;
/** Set here once a link brought something: the next ones bring nothing. */
const TAKEN = 'barq.taken.v1';
/** Longer links aren't safe everywhere; what is left stays where it was. */
const LONGEST = 500_000;

/** `link` with everything kept here in its `#` part, after its section. */
export function withKept(link: string, from: Storage | null): string {
  const kept: Record<string, string> = {};
  try {
    for (let i = 0; i < (from?.length ?? 0); i++) {
      const key = from?.key(i) ?? '';
      const value = OURS.test(key) ? from?.getItem(key) : null;
      if (value) kept[key] = value;
    }
  } catch {
    return link;
  }
  if (Object.keys(kept).length === 0) return link;
  const packed = `kept=${encodeURIComponent(JSON.stringify(kept))}`;
  if (packed.length > LONGEST) return link;
  return `${link}${link.includes('#') ? '&' : '#'}${packed}`;
}

/**
 * Keeps here what a link brought, and gives the `#` part without it; null
 * when it brought nothing. Nothing that is already here is replaced, only
 * the first link counts, so what is deleted later stays deleted, and every
 * page checks what it reads (`team/kept.ts`): a made-up link does no harm.
 */
export function unpackKept(hash: string, to: Storage | null): string | null {
  const brought = PART.exec(hash);
  if (!brought) return null;
  const rest = hash.slice(0, brought.index);
  try {
    if (!to || to.getItem(TAKEN) !== null) return rest;
    const kept: unknown = JSON.parse(decodeURIComponent(brought[1]));
    for (const [key, value] of Object.entries(kept ?? {})) {
      if (
        OURS.test(key) &&
        typeof value === 'string' &&
        to.getItem(key) === null
      ) {
        to.setItem(key, value);
        to.setItem(TAKEN, 'yes');
      }
    }
  } catch {
    // Damaged, or storage is blocked: the pages start from nothing.
  }
  return rest;
}

export function deviceStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
