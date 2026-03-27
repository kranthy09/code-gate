import { CommunicationType } from '@prisma/client';
export declare const communicationService: {
    list(filter: {
        applicationId?: string;
        candidateId?: string;
    }): Promise<(import("@prisma/client/runtime").GetResult<{
        id: string;
        candidateId: string;
        applicationId: string | null;
        type: CommunicationType;
        subject: string;
        body: string;
        status: import(".prisma/client").CommunicationStatus;
        sentAt: Date;
    }, unknown> & {})[]>;
    send(data: {
        candidateId: string;
        applicationId?: string;
        type: CommunicationType;
        subject: string;
        body: string;
    }): Promise<void>;
};
//# sourceMappingURL=communication.service.d.ts.map