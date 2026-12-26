import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';

import CONST from '@src/CONST';

/**
 * Returns the copy of a protected image that the browser saved when the app showed it, or undefined. It never asks the server.
 * Images are saved under their address without the token that `addEncryptedAuthTokenToURL` puts at the end of a download address.
 */
async function getSavedAuthImage(url: string): Promise<Response | undefined> {
    if (!('caches' in window)) {
        return undefined;
    }

    try {
        const response = await caches.match(url.replace(/[?&]encryptedAuthToken=[^&]*$/, ''), {cacheName: CONST.CACHE_NAME.AUTH_IMAGES});
        // An error page that was sent with a success status can be saved too. It must be asked for again.
        return response?.headers.get('content-type')?.startsWith('image/') ? response : undefined;
    } catch (error) {
        Log.hmmm('[AuthImageCache] Could not read an image to download', {message: getErrorMessage(error)});
        return undefined;
    }
}

export default getSavedAuthImage;
