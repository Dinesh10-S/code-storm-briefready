export class AppError extends Error {
  constructor(message, { status = 500, code = 'INTERNAL_ERROR', cause = null, details = null } = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    if (cause) this.cause = cause;
    if (details) this.details = details;
  }
}
