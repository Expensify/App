import CONST from '@src/CONST';

import {getErrorMessage} from './ErrorUtils';
import Log from './Log';

/**
 * Returns the copy of a protected image that the browser saved when the app showed it, or undefined. It never asks the server.
 * Images are saved under their address without the token that `addEncryptedAuthTokenToURL` puts at the end of a download address.
 */
async function getSavedAuthImage(url: string): Promise<Blob | undefined> {
    if (!('caches' in window)) {
        return undefined;
    }

    try {
        const response = await caches.match(url.replace(/[?&]encryptedAuthToken=[^&]*$/, ''), {cacheName: CONST.CACHE_NAME.AUTH_IMAGES});
        // An error page or an empty answer that was sent with a success status can be saved too. It must be asked for again.
        if (!response?.headers.get('content-type')?.startsWith('image/')) {
            return undefined;
        }
        const image = await response.blob();
        return image.size > 0 ? image : undefined;
    } catch (error) {
        Log.hmmm('[AuthImageCache] Could not read a saved image', {message: getErrorMessage(error)});
        return undefined;
    }
}

export default getSavedAuthImage;
