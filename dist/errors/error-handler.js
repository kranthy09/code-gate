"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const app_error_1 = require("./app-error");
function errorHandler(error, _req, reply) {
    if (error instanceof app_error_1.AppError) {
        return reply.status(error.statusCode).send({
            code: error.code,
            message: error.message,
            details: error.details ?? null,
        });
    }
    if ('statusCode' in error && error.statusCode === 400) {
        return reply.status(400).send({ code: 'VALIDATION_ERROR', message: error.message });
    }
    console.error(error);
    return reply.status(500).send({ code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' });
}
//# sourceMappingURL=error-handler.js.map