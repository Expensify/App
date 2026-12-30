/**
 * Checks whether a protected image is already in the disk cache of expo-image.
 * It never downloads the image, so it works while the app waits for a new session.
 */
import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';

import {Image} from 'expo-image';
import {useEffect, useState} from 'react';

import type UseCachedAuthImage from './types';

const useCachedAuthImage: UseCachedAuthImage = (uri, isEnabled) => {
    const [result, setResult] = useState<{uri: string; isCached: boolean}>();
    const hasResult = !!uri && result?.uri === uri;
    const isChecking = isEnabled && !!uri && !hasResult;

    useEffect(() => {
        if (!isChecking || !uri) {
            return;
        }

        let isCancelled = false;
        const findCachedCopy = async () => {
            let path: string | null = null;
            try {
                path = await Image.getCachePathAsync(uri);
            } catch (error) {
                Log.hmmm('[AuthImageCache] Could not look up a cached image', {message: getErrorMessage(error)});
            }
            if (isCancelled) {
                return;
            }
            setResult({uri, isCached: !!path});
        };
        findCachedCopy();

        return () => {
            isCancelled = true;
        };
    }, [uri, isChecking]);

    // The stored copy can be deleted while another image is shown, so an image that comes back is looked up again
    useEffect(() => () => setResult(undefined), [uri]);

    useEffect(() => {
        if (!isEnabled) {
            return;
        }
        // The image can be downloaded once the session is refreshed, so look again if that session expires too
        return () => setResult((current) => (current?.isCached ? current : undefined));
    }, [isEnabled]);

    // getImageSource uses the address as the cache key, so the address alone finds the copy and no token is needed
    return {cachedUri: hasResult && result?.isCached ? uri : undefined, isChecking};
};

export default useCachedAuthImage;
