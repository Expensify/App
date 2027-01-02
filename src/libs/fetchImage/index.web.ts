import canSendAuthTokenToURL from '@libs/canSendAuthTokenToURL';
import getSavedAuthImage from '@libs/getSavedAuthImage';

import CONST from '@src/CONST';

export default async function fetchImage(source: string, authToken: string) {
    const savedImage = await getSavedAuthImage(source);
    if (savedImage) {
        return URL.createObjectURL(savedImage);
    }

    const response = await fetch(source, {
        headers: canSendAuthTokenToURL(source) ? {[CONST.CHAT_ATTACHMENT_TOKEN_KEY]: authToken} : undefined,
    });
    if (!response.ok) {
        throw new Error(`Failed to download receipt image (HTTP ${response.status})`);
    }

    const blob = await response.blob();
    return URL.createObjectURL(blob);
}
