import { RoleLevel, RoleStatus } from '@prisma/client';
export declare const roleService: {
    list(status?: RoleStatus): Promise<({
        skills: ({
            skill: import("@prisma/client/runtime").GetResult<{
                id: string;
                name: string;
                domain: import(".prisma/client").SkillDomain;
            }, unknown> & {};
        } & import("@prisma/client/runtime").GetResult<{
            roleId: string;
            skillId: string;
            isMustHave: boolean;
        }, unknown> & {})[];
        template: (import("@prisma/client/runtime").GetResult<{
            id: string;
            name: string;
            isActive: boolean;
            clonedFrom: string | null;
            createdAt: Date;
        }, unknown> & {}) | null;
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        templateId: string | null;
        title: string;
        department: string;
        level: RoleLevel;
        status: RoleStatus;
        createdAt: Date;
    }, unknown> & {})[]>;
    create(data: {
        title: string;
        department: string;
        level: RoleLevel;
        templateId?: string;
        skills?: {
            skillId: string;
            isMustHave: boolean;
        }[];
    }): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        templateId: string | null;
        title: string;
        department: string;
        level: RoleLevel;
        status: RoleStatus;
        createdAt: Date;
    }, unknown> & {}>;
    getById(id: string): Promise<{
        skills: ({
            skill: import("@prisma/client/runtime").GetResult<{
                id: string;
                name: string;
                domain: import(".prisma/client").SkillDomain;
            }, unknown> & {};
        } & import("@prisma/client/runtime").GetResult<{
            roleId: string;
            skillId: string;
            isMustHave: boolean;
        }, unknown> & {})[];
        template: (import("@prisma/client/runtime").GetResult<{
            id: string;
            name: string;
            isActive: boolean;
            clonedFrom: string | null;
            createdAt: Date;
        }, unknown> & {}) | null;
    } & import("@prisma/client/runtime").GetResult<{
        id: string;
        templateId: string | null;
        title: string;
        department: string;
        level: RoleLevel;
        status: RoleStatus;
        createdAt: Date;
    }, unknown> & {}>;
    update(id: string, data: Partial<{
        title: string;
        department: string;
        status: RoleStatus;
        templateId: string;
    }>): Promise<import("@prisma/client/runtime").GetResult<{
        id: string;
        templateId: string | null;
        title: string;
        department: string;
        level: RoleLevel;
        status: RoleStatus;
        createdAt: Date;
    }, unknown> & {}>;
    addSkill(roleId: string, skillId: string, isMustHave?: boolean): Promise<import("@prisma/client/runtime").GetResult<{
        roleId: string;
        skillId: string;
        isMustHave: boolean;
    }, unknown> & {}>;
    removeSkill(roleId: string, skillId: string): Promise<import("@prisma/client/runtime").GetResult<{
        roleId: string;
        skillId: string;
        isMustHave: boolean;
    }, unknown> & {}>;
    listSkills(roleId: string): Promise<({
        skill: import("@prisma/client/runtime").GetResult<{
            id: string;
            name: string;
            domain: import(".prisma/client").SkillDomain;
        }, unknown> & {};
    } & import("@prisma/client/runtime").GetResult<{
        roleId: string;
        skillId: string;
        isMustHave: boolean;
    }, unknown> & {})[]>;
};
//# sourceMappingURL=role.service.d.ts.map