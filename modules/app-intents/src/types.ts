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
    /** Calls `listener` for each invocation queued while JavaScript runs. The ones queued earlier come from `getPendingInvocations`. */
    addInvocationListener: (listener: (invocation: AppIntentInvocation) => void) => AppIntentSubscription;

    /** Returns the queued invocations, oldest first */
    getPendingInvocations: () => Promise<AppIntentInvocation[]>;
    removePendingInvocation: (invocationID: string) => Promise<void>;

    /** Empties the queue, so Siri requests of a signed-out account are not run for the next one */
    clearAll: () => void;
};

export type {AppIntentInvocation, AppIntentsModule, AppIntentSubscription};
