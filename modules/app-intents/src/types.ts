/** A request an App Intent queued for NewDot, such as "log an expense", with the values Siri collected */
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
    /** Calls `listener` for each invocation queued while JavaScript runs, and for the ones `emitPendingInvocations` sends again */
    addInvocationListener: (listener: (invocation: AppIntentInvocation) => void) => AppIntentSubscription;

    /**
     * Sends every invocation still in the queue to the listeners, oldest first, the same way a new one is sent. Call it
     * after adding a listener, for the invocations queued before JavaScript listened. One already sent can come again.
     */
    emitPendingInvocations: () => void;
    removePendingInvocation: (invocationID: string) => Promise<void>;

    /** Empties the queue, so Siri requests of a signed-out account are not run for the next one */
    clearAll: () => void;
};

export type {AppIntentInvocation, AppIntentsModule, AppIntentSubscription};
