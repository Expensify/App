/** A request an App Intent queued for NewDot, such as "log an expense", with the values Siri collected */
type AppIntentInvocation = {
    id: string;
    name: string;
    params: Record<string, unknown>;

    /** Milliseconds since the epoch */
    createdAt: number;
};

/** One entry of a catalog the App Intents read natively, for example an expense they can find or edit */
type AppIntentEntity = {
    id: string;
    title: string;
    subtitle?: string;
    metadata?: Record<string, string>;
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

    /** Replaces the catalog of the given kind */
    setEntityCatalog: (kind: string, entities: AppIntentEntity[]) => Promise<void>;

    /** Removes the queue and every catalog, so nothing of a signed-out account is left for Siri to read or run */
    clearAll: () => void;
};

export type {AppIntentEntity, AppIntentInvocation, AppIntentsModule, AppIntentSubscription};
