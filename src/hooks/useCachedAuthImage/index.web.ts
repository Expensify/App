/**
 * Finds the copy of a protected image that is already in the browser cache.
 * It never downloads the image, so it works while the app waits for a new session.
 */
import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';

import CONST from '@src/CONST';

import {useEffect, useRef, useState} from 'react';

import type UseCachedAuthImage from './types';

const useCachedAuthImage: UseCachedAuthImage = (uri, isEnabled) => {
    const [result, setResult] = useState<{uri: string; cachedUri?: string}>();
    // Kept outside the state because the image can unmount before React renders with the copy, and it still has to be released
    const createdUriRef = useRef<string>(undefined);
    const cachedUri = result?.cachedUri;
    const hasResult = !!uri && result?.uri === uri;
    const isChecking = isEnabled && !!uri && !hasResult;

    useEffect(() => {
        if (!isChecking || !uri) {
            return;
        }

        let isCancelled = false;
        const findCachedCopy = async () => {
            let blob: Blob | undefined;
            try {
                const cache = await caches.open(CONST.CACHE_NAME.AUTH_IMAGES);
                const response = await cache.match(uri);
                blob = await response?.blob();
            } catch (error) {
                Log.hmmm('[AuthImageCache] Could not read a cached image', {message: getErrorMessage(error)});
            }
            if (isCancelled) {
                return;
            }
            createdUriRef.current = blob && URL.createObjectURL(blob);
            setResult({uri, cachedUri: createdUriRef.current});
        };
        findCachedCopy();

        return () => {
            isCancelled = true;
        };
    }, [uri, isChecking]);

    useEffect(
        () => () => {
            const createdUri = createdUriRef.current;
            if (!createdUri) {
                return;
            }
            createdUriRef.current = undefined;
            URL.revokeObjectURL(createdUri);
            // React can hide a screen and show it again with its old state, so don't leave the released URL in it
            setResult((current) => (current?.cachedUri === createdUri ? undefined : current));
        },
        [uri],
    );

    useEffect(() => {
        if (!isEnabled) {
            return;
        }
        // The image can be downloaded once the session is refreshed, so look again if that session expires too
        return () => setResult((current) => (current?.cachedUri ? current : undefined));
    }, [isEnabled]);

    return {cachedUri: hasResult ? cachedUri : undefined, isChecking};
};

export default useCachedAuthImage;
