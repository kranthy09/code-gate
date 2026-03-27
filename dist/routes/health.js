"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.healthRoutes = healthRoutes;
async function healthRoutes(app) {
    app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));
}
//# sourceMappingURL=health.js.map