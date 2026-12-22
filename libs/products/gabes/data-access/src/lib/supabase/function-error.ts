import { RemoteError } from '../remote-error';

/** What a failed Edge Function call means, as a `RemoteError`. */
export async function functionError(error: unknown): Promise<RemoteError> {
  const e = error as { name?: string; message?: string; context?: Response };
  if (e.name === 'FunctionsHttpError' && e.context) {
    const status = e.context.status;
    let code = 'failed';
    try {
      code = ((await e.context.json()) as { error?: string }).error ?? code;
    } catch {
      // Not JSON: keep "failed".
    }
    if (status === 401) return new RemoteError('auth', code);
    if (status >= 500) return new RemoteError('server', code);
    return new RemoteError('rejected', code);
  }
  // FunctionsFetchError / FunctionsRelayError: no reply from the function.
  return new RemoteError('offline', e.message ?? String(error));
}
