export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly message: string,
    public readonly statusCode: number = 400,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export const Errors = {
  NOT_FOUND:    (msg = 'Resource not found') => new AppError('NOT_FOUND', msg, 404),
  CONFLICT:     (msg: string)                => new AppError('CONFLICT', msg, 409),
  FORBIDDEN:    (msg = 'Forbidden')          => new AppError('FORBIDDEN', msg, 403),
  UNAUTHORIZED: (msg = 'Unauthorized')       => new AppError('UNAUTHORIZED', msg, 401),
  UNPROCESSABLE:(code: string, msg: string)  => new AppError(code, msg, 422),
}
