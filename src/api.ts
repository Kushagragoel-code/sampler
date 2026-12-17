/** Calls to Sampler's own server. Errors come back as readable messages. */

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly data: Record<string, unknown>,
  ) {
    super(message);
  }
}

export async function api<T>(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Could not reach the Sampler server. Check your connection.', 0, {});
  }
  let data: Record<string, unknown> = {};
  try {
    const parsed: unknown = await res.json();
    if (typeof parsed === 'object' && parsed !== null) data = parsed as Record<string, unknown>;
  } catch {
    /* not JSON: keep the empty object */
  }
  if (!res.ok) {
    const message = typeof data.error === 'string' ? data.error : `The server said no (${res.status}).`;
    throw new ApiError(message, res.status, data);
  }
  return data as T;
}
