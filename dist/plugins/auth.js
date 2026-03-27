"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fastify_plugin_1 = __importDefault(require("fastify-plugin"));
const jwt_1 = __importDefault(require("@fastify/jwt"));
const config_1 = require("../config");
const app_error_1 = require("../errors/app-error");
exports.default = (0, fastify_plugin_1.default)(async (app) => {
    app.register(jwt_1.default, { secret: config_1.config.jwtSecret });
    app.decorate('authenticate', async (req, _reply) => {
        try {
            await req.jwtVerify();
            req.actor = req.user;
        }
        catch {
            throw app_error_1.Errors.UNAUTHORIZED();
        }
    });
    app.decorate('requireRoles', (...roles) => {
        return async (req, _reply) => {
            if (!req.actor)
                throw app_error_1.Errors.UNAUTHORIZED();
            if (!roles.includes(req.actor.role))
                throw app_error_1.Errors.FORBIDDEN();
        };
    });
});
//# sourceMappingURL=auth.js.map