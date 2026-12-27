import type { ErrorCode } from '@ah/products/lasertag/domain';
import { ServiceError } from './errors';
import { dispatch, NO_ROUTE } from './routes';
import type { LasertagService } from './service';

/**
 * A `fetch` answered by a service in this page, in the Worker's words: the
 * same routes and the same envelope. Nothing leaves the device. The demo
 * and the screen tests use it in place of the network.
 */
export function inMemoryFetch(service: LasertagService): typeof fetch {
  const answer = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  const refuse = (status: number, code: ErrorCode, message: string) =>
    answer(status, { ok: false, code, message });

  return async (input, init) => {
    const url = new URL(
      typeof input === 'string' || input instanceof URL ? input : input.url,
    );
    const headers = new Headers(init?.headers);
    const token =
      headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1] ?? null;
    try {
      const data = await dispatch(init?.method ?? 'GET', url.pathname, {
        service,
        token,
        body: async () => JSON.parse(String(init?.body ?? 'null')) as unknown,
        query: url.searchParams,
        // The raw log is dropped: there is no bucket in a page.
        storeLog: async () => undefined,
        logsOn: true,
      });
      return data === NO_ROUTE
        ? refuse(404, 'NOT_FOUND', 'Not found')
        : answer(200, { ok: true, data });
    } catch (error) {
      if (!(error instanceof ServiceError)) throw error;
      return answer(error.status, {
        ok: false,
        code: error.code,
        message: error.message,
        ...(error.detail ? { detail: error.detail } : {}),
      });
    }
  };
}
