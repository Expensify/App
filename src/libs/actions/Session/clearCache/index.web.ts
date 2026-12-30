import {clearAuthImageObjectURLs, clearAuthImagesCache} from '@hooks/useCachedImageSource';

import {USER_MEDIA_CACHE_NAME} from '@libs/UserMediaCache';

import type ClearCache from './types';

const clearStorage: ClearCache = async () => {
    clearAuthImageObjectURLs();
    await clearAuthImagesCache();

    // Clear the service worker's user-media cache so receipts and attachments
    // from one user's session cannot be served to a subsequent user on the
    // same browser (shared device / account switching).
    if (typeof caches !== 'undefined') {
        await caches.delete(USER_MEDIA_CACHE_NAME);
    }
};

export default clearStorage;
