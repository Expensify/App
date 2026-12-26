import canSendAuthTokenToURL from '@libs/canSendAuthTokenToURL';

import CONST from '@src/CONST';

/** The copy that the browser saved when the app showed this image, if there is one */
async function getSavedImage(source: string) {
    try {
        const cache = await caches.open(CONST.CACHE_NAME.AUTH_IMAGES);
        return await cache.match(source);
    } catch {
        // Without a cache, for example in a private window, the image is downloaded
        return undefined;
    }
}

export default async function fetchImage(source: string, authToken: string) {
    const response =
        (await getSavedImage(source)) ??
        (await fetch(source, {
            headers: canSendAuthTokenToURL(source) ? {[CONST.CHAT_ATTACHMENT_TOKEN_KEY]: authToken} : undefined,
        }));
    if (!response.ok) {
        throw new Error(`Failed to download receipt image (HTTP ${response.status})`);
    }

    const blob = await response.blob();
    return URL.createObjectURL(blob);
}
