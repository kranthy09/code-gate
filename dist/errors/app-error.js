"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Errors = exports.AppError = void 0;
class AppError extends Error {
    constructor(code, message, statusCode = 400, details) {
        super(message);
        this.code = code;
        this.message = message;
        this.statusCode = statusCode;
        this.details = details;
        this.name = 'AppError';
    }
}
exports.AppError = AppError;
exports.Errors = {
    NOT_FOUND: (msg = 'Resource not found') => new AppError('NOT_FOUND', msg, 404),
    CONFLICT: (msg) => new AppError('CONFLICT', msg, 409),
    FORBIDDEN: (msg = 'Forbidden') => new AppError('FORBIDDEN', msg, 403),
    UNAUTHORIZED: (msg = 'Unauthorized') => new AppError('UNAUTHORIZED', msg, 401),
    UNPROCESSABLE: (code, msg) => new AppError(code, msg, 422),
};
//# sourceMappingURL=app-error.js.map