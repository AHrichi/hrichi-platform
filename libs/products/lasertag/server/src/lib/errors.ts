import * as v from 'valibot';
import type { ErrorCode, ErrorDetail } from '@ah/products/lasertag/domain';

/** A refusal the Worker turns into `{ ok: false, code, message }`. */
export class ServiceError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    message: string,
    readonly detail?: ErrorDetail,
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}

export function fail(
  code: ErrorCode,
  status: number,
  message: string,
  detail?: ErrorDetail,
): never {
  throw new ServiceError(code, status, message, detail);
}

export function parse<S extends v.GenericSchema>(
  schema: S,
  body: unknown,
): v.InferOutput<S> {
  const result = v.safeParse(schema, body);
  if (!result.success) fail('BAD_REQUEST', 400, 'The request is malformed');
  return result.output;
}
