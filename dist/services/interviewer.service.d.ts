import { InterviewerRole } from '@prisma/client';
export declare const interviewerService: {
    list(expertise?: string): Promise<{
        id: string;
        name: string;
        email: string;
        role: InterviewerRole;
        expertiseTags: string[];
        isActive: boolean;
    }[]>;
    create(data: {
        name: string;
        email: string;
        password: string;
        role: InterviewerRole;
        expertiseTags?: string[];
    }): Promise<{
        id: string;
        name: string;
        email: string;
        role: InterviewerRole;
        expertiseTags: string[];
        isActive: boolean;
    }>;
    getById(id: string): Promise<{
        id: string;
        name: string;
        email: string;
        role: InterviewerRole;
        expertiseTags: string[];
        isActive: boolean;
    }>;
    update(id: string, data: Partial<{
        expertiseTags: string[];
        role: InterviewerRole;
        isActive: boolean;
    }>): Promise<{
        id: string;
        name: string;
        email: string;
        role: InterviewerRole;
        expertiseTags: string[];
        isActive: boolean;
    }>;
    getAvailability(id: string, from: Date, to: Date): Promise<{
        interviewerId: string;
        bookedSlots: {
            from: Date;
            to: Date;
        }[];
    }>;
    isAvailableAt(id: string, scheduledAt: Date, durationMins: number): Promise<boolean>;
    suggest(data: {
        stageId: string;
        scheduledAt: Date;
        durationMins: number;
        candidateId?: string;
    }): Promise<{
        interviewer: import("@prisma/client/runtime").GetResult<{
            id: string;
            name: string;
            email: string;
            password: string;
            expertiseTags: string[];
            role: InterviewerRole;
            isActive: boolean;
        }, unknown> & {};
        matchScore: number;
        hasConflict: boolean;
        interviewedCandidateBefore: boolean;
    }[]>;
};
//# sourceMappingURL=interviewer.service.d.ts.map