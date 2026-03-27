"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const client_1 = require("@prisma/client");
const bcrypt_1 = __importDefault(require("bcrypt"));
const prisma = new client_1.PrismaClient();
async function main() {
    const password = await bcrypt_1.default.hash('Admin@1234', 12);
    await prisma.interviewer.upsert({
        where: { email: 'admin@codegate.io' },
        update: {},
        create: {
            name: 'Admin',
            email: 'admin@codegate.io',
            password,
            role: 'HIRING_MANAGER',
            expertiseTags: [],
        },
    });
    console.log('Seed complete');
}
main().finally(() => prisma.$disconnect());
//# sourceMappingURL=seed.js.map