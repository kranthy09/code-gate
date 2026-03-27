type NotificationPayload = {
    to: string;
    subject: string;
    body: string;
    candidateId: string;
    applicationId?: string;
};
export declare const notificationService: {
    send(payload: NotificationPayload): Promise<void>;
};
export {};
//# sourceMappingURL=notification.service.d.ts.map