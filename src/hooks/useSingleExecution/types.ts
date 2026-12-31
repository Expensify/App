type Action<T extends unknown[]> = (...params: T) => void | Promise<void>;

type SingleExecutionOptions = {
    /** Disable render updates when only the synchronous guard is needed. */
    shouldTrackExecution?: boolean;
};

type UseSingleExecution = (options?: SingleExecutionOptions) => {
    /** Whether an action passed to `singleExecution` is still running */
    isExecuting: boolean;

    /** Wraps `action` so it runs at most once at a time */
    singleExecution: <T extends unknown[]>(action: Action<T>) => (...params: T) => void;
};

export default Action;
export type {UseSingleExecution};
