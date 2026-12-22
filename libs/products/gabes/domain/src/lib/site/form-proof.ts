/**
 * The puzzle the website's forms solve before they are sent (feature 35,
 * ADR-0048). The database hands out a signed puzzle, `form_challenge()`:
 * find the number below `max` whose SHA-256 with the salt is `challenge`.
 * The browser tries them in turn, while the visitor fills in the form, and
 * sends the answer with it. It costs a visitor a second; it costs a bot
 * the same for every form it sends.
 */

export interface FormChallenge {
  /** Random, then `.` and the second it runs out. */
  readonly salt: string;
  /** SHA-256 of salt + answer, in hex. */
  readonly challenge: string;
  /** The answer is below this. */
  readonly max: number;
  /** The database's signature of salt and challenge. */
  readonly signature: string;
}

/** A puzzle with its answer, as the forms send it. */
export interface FormProof extends FormChallenge {
  readonly number: number;
}

/** Hashes a text: SHA-256, as bytes. */
export type Sha256 = (text: string) => Promise<ArrayBuffer>;

const encoder = new TextEncoder();

const webCryptoSha256: Sha256 = (text) =>
  crypto.subtle.digest('SHA-256', encoder.encode(text));

/** A puzzle from the server's answer, or null when it isn't one. */
export function readChallenge(value: unknown): FormChallenge | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const ok =
    typeof v['salt'] === 'string' &&
    /^[0-9a-f]{24}\.[0-9]{10}$/.test(v['salt']) &&
    typeof v['challenge'] === 'string' &&
    /^[0-9a-f]{64}$/.test(v['challenge']) &&
    typeof v['signature'] === 'string' &&
    /^[0-9a-f]{64}$/.test(v['signature']) &&
    typeof v['max'] === 'number' &&
    Number.isInteger(v['max']) &&
    v['max'] >= 1 &&
    v['max'] <= 5_000_000;
  return ok
    ? {
        salt: v['salt'] as string,
        challenge: v['challenge'] as string,
        max: v['max'] as number,
        signature: v['signature'] as string,
      }
    : null;
}

/** When the puzzle runs out, in milliseconds since 1970. */
export function runsOutAt(c: FormChallenge): number {
  return Number(c.salt.split('.')[1]) * 1000;
}

function bytesOf(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function same(a: ArrayBuffer, b: Uint8Array): boolean {
  const x = new Uint8Array(a);
  if (x.length !== b.length) return false;
  for (let i = 0; i < x.length; i++) if (x[i] !== b[i]) return false;
  return true;
}

/**
 * Tries every number below `max`, 64 at a time (the hashes of a batch run
 * together, so the page stays free). Null if none fits: a puzzle that was
 * changed on the way.
 */
export async function solveChallenge(
  c: FormChallenge,
  sha256: Sha256 = webCryptoSha256,
): Promise<FormProof | null> {
  const target = bytesOf(c.challenge);
  const batch = 64;
  for (let start = 0; start < c.max; start += batch) {
    const end = Math.min(start + batch, c.max);
    const tries: Promise<ArrayBuffer>[] = [];
    for (let n = start; n < end; n++) tries.push(sha256(`${c.salt}${n}`));
    const hashes = await Promise.all(tries);
    const found = hashes.findIndex((h) => same(h, target));
    if (found >= 0) return { ...c, number: start + found };
  }
  return null;
}

/**
 * One form's puzzle: started when the form shows (`warm`), handed over
 * solved when it is sent (`take`). Each answer works once, so `take`
 * forgets it; a puzzle about to run out is replaced.
 */
export class FormProver {
  private pending: Promise<FormProof | null> | null = null;

  constructor(
    /** The server's `form_challenge()`; it may throw (no such function). */
    private readonly fetchChallenge: () => Promise<unknown>,
    private readonly sha256: Sha256 = webCryptoSha256,
    private readonly now: () => number = Date.now,
  ) {}

  /** Starts solving a puzzle, if none is under way. */
  warm(): void {
    this.pending ??= this.solve();
  }

  /** A solved puzzle, or null when the server hands out none. */
  async take(): Promise<FormProof | null> {
    const pending = this.pending ?? this.solve();
    this.pending = null;
    const proof = await pending;
    if (proof && runsOutAt(proof) - this.now() < 60_000) return this.solve();
    return proof;
  }

  private async solve(): Promise<FormProof | null> {
    let challenge: FormChallenge | null;
    try {
      challenge = readChallenge(await this.fetchChallenge());
    } catch {
      return null;
    }
    return challenge ? solveChallenge(challenge, this.sha256) : null;
  }
}

/**
 * Why a send with a proof failed, as the caller reads its error:
 * - `refused`: the server refused the proof (`check-failed`): it ran out
 *   or was used; one more try, with a new one;
 * - `no-proof`: the server has the form but takes no proof yet (the
 *   website is deployed before the database is migrated);
 * - `other`: anything else, for the page to show.
 */
export type ProofFailure = 'refused' | 'no-proof' | 'other';

/**
 * Sends a form with a solved puzzle. Sends it without one when the server
 * hands out no puzzle or takes none yet, so the website works on either
 * side of the database's migration.
 */
export async function sendWithProof<T>(
  prover: FormProver,
  send: (proof: FormProof | null) => Promise<T>,
  why: (error: unknown) => ProofFailure,
): Promise<T> {
  const proof = await prover.take();
  try {
    return await send(proof);
  } catch (error) {
    const reason = why(error);
    if (reason === 'no-proof' && proof) return send(null);
    if (reason === 'refused') {
      const again = await prover.take();
      if (again) return send(again);
    }
    throw error;
  }
}
