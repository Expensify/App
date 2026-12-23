type AppIntentInvocation = {
    id: string;
    name: string;
    params: Record<string, unknown>;

    /** Milliseconds since the epoch */
    createdAt: number;
};

type AppIntentSubscription = {
    remove: () => void;
};

type AppIntentsModule = {
    addInvocationListener: (listener: (invocation: AppIntentInvocation) => void) => AppIntentSubscription;

    /** Sends the queued invocations to the listeners again, oldest first. Call it after adding a listener. */
    emitPendingInvocations: () => void;
    removePendingInvocation: (invocationID: string) => Promise<void>;

    /** Keeps the requests of a signed-out account from running for the next one */
    clearAll: () => void;
};

export type {AppIntentInvocation, AppIntentsModule, AppIntentSubscription};
