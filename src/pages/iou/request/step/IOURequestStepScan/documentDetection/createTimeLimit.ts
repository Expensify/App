/**
 * A time limit for the receipt clean-up, which must never hold up a scan for long. Work raced against it resolves with its
 * own result, or with the fallback once the limit passes; hasExpired tells work that finishes later not to be used.
 */
type TimeLimit = {
    hasExpired: () => boolean;
    remainingMs: () => number;
    race: <T>(work: Promise<T>, getFallback: () => T) => Promise<T>;
};

function createTimeLimit(timeoutMs: number): TimeLimit {
    let hasExpired = false;
    const startedAt = performance.now();
    return {
        hasExpired: () => hasExpired,
        remainingMs: () => Math.max(0, Math.round(timeoutMs - (performance.now() - startedAt))),
        race: <T>(work: Promise<T>, getFallback: () => T) => {
            let timeout: ReturnType<typeof setTimeout> | undefined;
            const deadline = new Promise<T>((resolve) => {
                timeout = setTimeout(() => {
                    hasExpired = true;
                    resolve(getFallback());
                }, timeoutMs);
            });
            return Promise.race([work, deadline]).finally(() => clearTimeout(timeout));
        },
    };
}

export default createTimeLimit;
export type {TimeLimit};
