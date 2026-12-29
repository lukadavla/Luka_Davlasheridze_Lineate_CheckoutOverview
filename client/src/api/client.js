export class ApiError extends Error {
  constructor({ status, code, message, details }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** The server got this request and said no, so sending it again unchanged is pointless. */
  get isRefusal() {
    return this.status >= 400 && this.status < 500;
  }
}

const NO_ANSWER = {
  status: 0,
  code: 'NO_ANSWER',
  message: 'The store is not answering. Check your connection and try again.',
};

const TIMEOUT_MS = 15_000;

const UNEXPECTED = {
  code: 'UNEXPECTED',
  message: 'Something went wrong on our side. Try again in a moment.',
};

async function request(method, path, { body, headers, signal, timeoutMs = TIMEOUT_MS } = {}) {
  const timeout = AbortSignal.timeout(timeoutMs);
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json', ...headers } : headers,
      body: body && JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(NO_ANSWER);
  }

  const data = await response.json().catch(() => null);
  // A success whose body never arrived, for example cut off by the timeout, is no answer.
  if (response.ok && data === null) throw new ApiError(NO_ANSWER);
  if (!response.ok) throw new ApiError({ ...UNEXPECTED, ...data?.error, status: response.status });
  return data;
}

export const api = {
  get: (path, options) => request('GET', path, options),
  post: (path, body, options) => request('POST', path, { ...options, body }),
  patch: (path, body, options) => request('PATCH', path, { ...options, body }),
};
