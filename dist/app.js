"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildApp = buildApp;
const fastify_1 = __importDefault(require("fastify"));
const error_handler_1 = require("./errors/error-handler");
const auth_1 = __importDefault(require("./plugins/auth"));
const swagger_1 = __importDefault(require("./plugins/swagger"));
const health_1 = require("./routes/health");
const auth_2 = require("./routes/auth");
const skills_1 = require("./routes/skills");
const roles_1 = require("./routes/roles");
const templates_1 = require("./routes/templates");
const interviewers_1 = require("./routes/interviewers");
const candidates_1 = require("./routes/candidates");
const applications_1 = require("./routes/applications");
const sessions_1 = require("./routes/sessions");
const takehome_1 = require("./routes/takehome");
const scorecards_1 = require("./routes/scorecards");
const communications_1 = require("./routes/communications");
const code_editor_1 = require("./routes/code-editor");
async function buildApp() {
    const app = (0, fastify_1.default)({ logger: true });
    app.setErrorHandler(error_handler_1.errorHandler);
    await app.register(auth_1.default);
    await app.register(swagger_1.default);
    await app.register(health_1.healthRoutes);
    await app.register(auth_2.authRoutes, { prefix: '/v1' });
    await app.register(skills_1.skillRoutes, { prefix: '/v1' });
    await app.register(roles_1.roleRoutes, { prefix: '/v1' });
    await app.register(templates_1.templateRoutes, { prefix: '/v1' });
    await app.register(interviewers_1.interviewerRoutes, { prefix: '/v1' });
    await app.register(candidates_1.candidateRoutes, { prefix: '/v1' });
    await app.register(applications_1.applicationRoutes, { prefix: '/v1' });
    await app.register(sessions_1.sessionRoutes, { prefix: '/v1' });
    await app.register(takehome_1.takeHomeRoutes, { prefix: '/v1' });
    await app.register(scorecards_1.scorecardRoutes, { prefix: '/v1' });
    await app.register(communications_1.communicationRoutes, { prefix: '/v1' });
    await app.register(code_editor_1.codeEditorRoutes, { prefix: '/v1' });
    return app;
}
//# sourceMappingURL=app.js.map