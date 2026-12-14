/** Storage access itself throws in hardened browser configurations, not just the write */
function getLocalStorage(): Storage | null {
    if (typeof window === 'undefined') {
        return null;
    }
    try {
        return window.localStorage ?? null;
    } catch {
        return null;
    }
}

export default getLocalStorage;
