"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = authRoutes;
const zod_1 = require("zod");
const bcrypt_1 = __importDefault(require("bcrypt"));
const prisma_1 = require("../repositories/prisma");
const app_error_1 = require("../errors/app-error");
const config_1 = require("../config");
const LoginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(1),
});
async function authRoutes(app) {
    app.post('/auth/login', async (req) => {
        const { email, password } = LoginSchema.parse(req.body);
        const interviewer = await prisma_1.prisma.interviewer.findUnique({ where: { email } });
        if (!interviewer || !interviewer.isActive)
            throw app_error_1.Errors.UNAUTHORIZED('Invalid credentials');
        const valid = await bcrypt_1.default.compare(password, interviewer.password);
        if (!valid)
            throw app_error_1.Errors.UNAUTHORIZED('Invalid credentials');
        const token = app.jwt.sign({ interviewerId: interviewer.id, role: interviewer.role }, { expiresIn: config_1.config.jwtExpiresIn });
        return { token, interviewer: { id: interviewer.id, name: interviewer.name, role: interviewer.role } };
    });
}
//# sourceMappingURL=auth.js.map