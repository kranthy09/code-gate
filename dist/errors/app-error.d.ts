export declare class AppError extends Error {
    readonly code: string;
    readonly message: string;
    readonly statusCode: number;
    readonly details?: unknown | undefined;
    constructor(code: string, message: string, statusCode?: number, details?: unknown | undefined);
}
export declare const Errors: {
    NOT_FOUND: (msg?: string) => AppError;
    CONFLICT: (msg: string) => AppError;
    FORBIDDEN: (msg?: string) => AppError;
    UNAUTHORIZED: (msg?: string) => AppError;
    UNPROCESSABLE: (code: string, msg: string) => AppError;
};
//# sourceMappingURL=app-error.d.ts.map