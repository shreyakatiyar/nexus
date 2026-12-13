/** Normalized error thrown by the HTTP client for every failed request. */
export class ApiError extends Error {
  constructor({ status = 0, code = 'UNKNOWN', message = 'Something went wrong', fields = null, retryAfter = null }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields; // { fieldName: 'message' } for validation errors
    this.retryAfter = retryAfter; // seconds, from a Retry-After header (429/503)
  }

  get isNetwork() { return this.status === 0; }
  get isAuth() { return this.status === 401; }
  get isForbidden() { return this.status === 403; }
  /** Only transient failures are worth retrying. */
  get isRetryable() { return this.status === 0 || this.status >= 500 || this.status === 429; }
}
