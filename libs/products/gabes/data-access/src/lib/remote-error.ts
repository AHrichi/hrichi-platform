/**
 * Why a call to the server failed, which decides what the outbox does next
 * (the same kinds as Greenhouse's, ADR-0026):
 * - `offline`: no network or no reply; try again later;
 * - `auth`: the session expired; sign in again, then retry;
 * - `rejected`: the server refused the data itself; retrying won't help;
 * - `server`: anything else on the server's side; try again later.
 */
export type RemoteErrorKind = 'offline' | 'auth' | 'rejected' | 'server';

export class RemoteError extends Error {
  override readonly name = 'RemoteError';

  constructor(
    readonly kind: RemoteErrorKind,
    message: string,
  ) {
    super(message);
  }
}

/** The kind of any error: unknown ones count as `server`, so they retry. */
export function remoteErrorKind(error: unknown): RemoteErrorKind {
  return error instanceof RemoteError ? error.kind : 'server';
}
