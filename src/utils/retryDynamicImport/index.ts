import type RetryDynamicImport from './types';

// Used on native and by the chart renderer. Neither has sessionStorage to count attempts in, so a failed import is rejected without a retry.
const retryDynamicImport: RetryDynamicImport = async (moduleImport) => {
    try {
        return await moduleImport();
    } catch (error) {
        console.error('Failed to import a module and sessionStorage is unavailable, so it cannot be retried safely.', error);
        throw error instanceof Error ? error : new Error(String(error));
    }
};

export default retryDynamicImport;
