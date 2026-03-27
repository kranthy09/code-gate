import { SkillDomain } from '@prisma/client';
export declare const skillService: {
    list(domain?: SkillDomain): Promise<(import("@prisma/client/runtime").GetResult<{
        id: string;
        name: string;
        domain: SkillDomain;
    }, unknown> & {})[]>;
    create(data: {
        name: string;
        domain: SkillDomain;
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        name: string;
        domain: SkillDomain;
    }, unknown> & {}>;
    getById(id: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        name: string;
        domain: SkillDomain;
    }, unknown> & {}>;
    delete(id: string): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        name: string;
        domain: SkillDomain;
    }, unknown> & {}>;
};
//# sourceMappingURL=skill.service.d.ts.map