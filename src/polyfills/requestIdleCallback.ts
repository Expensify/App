/**
 * Polyfill for requestIdleCallback / cancelIdleCallback.
 * https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback
 *
 * Falls back to setTimeout/clearTimeout where the API is unavailable (e.g. Safari < 16.4).
 * The fallback runs the callback on the next tick rather than during true idle time —
 * not perfect, but good enough to keep work off the synchronous render path on platforms
 * that lack native idle scheduling.
 */
type GlobalWithIdleCallback = typeof globalThis & {
    requestIdleCallback?: (callback: IdleRequestCallback, options?: IdleRequestOptions) => number;
    cancelIdleCallback?: (handle: number) => void;
};

const g = globalThis as GlobalWithIdleCallback;

// requestIdleCallback hands out number handles, but setTimeout's handle type depends on the platform's typings,
// so the fallback hands out its own numbers and keeps each one's timer here
const fallbackTimers = new Map<number, ReturnType<typeof setTimeout>>();
let lastFallbackHandle = 0;

// Both are installed together, so a handle is always cancelled by the function that handed it out
if (typeof g.requestIdleCallback !== 'function' || typeof g.cancelIdleCallback !== 'function') {
    Object.defineProperty(g, 'requestIdleCallback', {
        value(callback: IdleRequestCallback): number {
            lastFallbackHandle += 1;
            const handle = lastFallbackHandle;
            fallbackTimers.set(
                handle,
                setTimeout(() => {
                    fallbackTimers.delete(handle);
                    callback({
                        didTimeout: false,
                        timeRemaining: () => 0,
                    });
                }, 1),
            );
            return handle;
        },
        configurable: true,
        writable: true,
    });
    Object.defineProperty(g, 'cancelIdleCallback', {
        value(handle: number) {
            clearTimeout(fallbackTimers.get(handle));
            fallbackTimers.delete(handle);
        },
        configurable: true,
        writable: true,
    });
}
