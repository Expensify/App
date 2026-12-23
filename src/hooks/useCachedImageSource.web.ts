import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';

import CONST from '@src/CONST';

import type {ImageSource} from 'expo-image';

import {useEffect, useState} from 'react';

const clearAuthImagesCache = async () => {
    if (!('caches' in window)) {
        return;
    }

    try {
        await caches.delete(CONST.CACHE_NAME.AUTH_IMAGES);
    } catch (error) {
        Log.alert('[AuthImageCache] Error clearing auth image cache:', {message: getErrorMessage(error)});
    }
};

function useCachedImageSource(source: ImageSource | undefined): ImageSource | null | undefined {
    const uri = typeof source === 'object' ? source.uri : undefined;
    const hasHeaders = typeof source === 'object' && !!source.headers;
    // The image builds a new headers object on every render, so the effect follows their content: a new object with the same
    // token would fetch the whole file again while the first download is still running
    const headersKey = typeof source === 'object' && source.headers ? JSON.stringify(source.headers) : undefined;
    const [cachedUri, setCachedUri] = useState<string | null>(null);
    // A failed download runs again when the image gets a new source object after the failure, which it builds when the network
    // comes back or the session changes, even with the same token, as it did before the effect followed the headers' content.
    // The source seen in the first render after the failure is the one to compare with, so a source that arrived while the
    // download was still running doesn't trigger a retry.
    const [hasError, setHasError] = useState(false);
    const [sourceAfterFailure, setSourceAfterFailure] = useState<{source: ImageSource | undefined}>();
    const [retryCount, setRetryCount] = useState(0);
    if (hasError && !sourceAfterFailure) {
        setSourceAfterFailure({source});
    } else if (hasError && sourceAfterFailure && sourceAfterFailure.source !== source) {
        setHasError(false);
        setSourceAfterFailure(undefined);
        setRetryCount((count) => count + 1);
    }

    useEffect(() => {
        setCachedUri(null);
        setHasError(false);
        setSourceAfterFailure(undefined);

        if (!hasHeaders || !uri) {
            return;
        }

        let revoked = false;
        let objectURL: string | undefined;

        (async () => {
            try {
                const cache = await caches.open(CONST.CACHE_NAME.AUTH_IMAGES);
                const cachedResponse = await cache.match(uri);

                if (cachedResponse) {
                    const blob = await cachedResponse.blob();
                    objectURL = URL.createObjectURL(blob);
                    if (!revoked) {
                        setCachedUri(objectURL);
                    } else {
                        URL.revokeObjectURL(objectURL);
                    }
                    return;
                }

                const response = await fetch(uri, {headers: source.headers});

                if (!response.ok) {
                    if (!revoked) {
                        setHasError(true);
                    }
                    return;
                }

                // Store in cache before consuming
                await cache.put(uri, response.clone());

                const blob = await response.blob();
                objectURL = URL.createObjectURL(blob);
                if (!revoked) {
                    setCachedUri(objectURL);
                } else {
                    URL.revokeObjectURL(objectURL);
                }
            } catch (error) {
                if (error instanceof DOMException && error.name === 'QuotaExceededError') {
                    await clearAuthImagesCache();
                }
                if (!revoked) {
                    setHasError(true);
                }
            }
        })();

        return () => {
            revoked = true;
            if (objectURL) {
                URL.revokeObjectURL(objectURL);
            }
        };
        // `headersKey` stands for `source.headers` and `retryCount` for a new source after a failure, so a new headers object
        // with the same token doesn't fetch the file again while it loads
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [uri, hasHeaders, headersKey, retryCount]);

    // Images without headers are cached natively by the browser,
    // so pass them through as-is — no Cache API needed
    if (!hasHeaders) {
        return source;
    }

    // If caching failed, fall back to the original source so expo-image
    // handles it normally (including error reporting via onError)
    if (hasError) {
        return source;
    }

    // Cache fetch is still in progress — return null so expo-image doesn't
    // render the image with headers (which would bypass our cache)
    if (!cachedUri) {
        return null;
    }

    return {uri: cachedUri};
}

export default useCachedImageSource;
export {clearAuthImagesCache};
