import { FastifyInstance } from 'fastify';
export interface JwtPayload {
    interviewerId: string;
    role: 'INTERVIEWER' | 'HIRING_MANAGER' | 'RECRUITER' | 'BAR_RAISER';
}
declare module 'fastify' {
    interface FastifyInstance {
        authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
        requireRoles: (...roles: JwtPayload['role'][]) => (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
    }
    interface FastifyRequest {
        actor: JwtPayload;
    }
}
declare const _default: (app: FastifyInstance) => Promise<void>;
export default _default;
//# sourceMappingURL=auth.d.ts.map