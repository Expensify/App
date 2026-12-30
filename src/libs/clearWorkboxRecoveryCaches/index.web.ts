import Log from '@libs/Log';
import unregisterServiceWorkers from '@libs/unregisterServiceWorkers';

import type ClearWorkboxRecoveryCaches from './types';

/**
 * Clears all Cache Storage entries for this origin and unregisters every
 * service worker. Used when the user runs Troubleshoot > Clear cache and
 * restart, and during ChunkLoadError recovery, so stale cached assets do
 * not survive those recovery paths and keep re-serving broken chunks.
 */
const clearWorkboxRecoveryCaches: ClearWorkboxRecoveryCaches = async () => {
    if (typeof caches !== 'undefined') {
        try {
            const cacheNames = await caches.keys();
            await Promise.all(cacheNames.map((name) => caches.delete(name)));
        } catch (error) {
            Log.warn('[SW] Failed to clear Cache Storage during app reset', {error});
        }
    }

    try {
        await unregisterServiceWorkers();
    } catch (error) {
        Log.warn('[SW] Failed to unregister service workers during app reset', {error});
    }
};

export default clearWorkboxRecoveryCaches;
