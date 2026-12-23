import canSendAuthTokenToURL from '@libs/canSendAuthTokenToURL';
import {splitExtensionFromFileName} from '@libs/fileDownload/FileUtils';

import CONST from '@src/CONST';

import RNFetchBlob from 'react-native-blob-util';

export default async function fetchImage(source: string, authToken: string) {
    // Create a unique filename based on timestamp
    const timestamp = Date.now();
    const extension = splitExtensionFromFileName(source).fileExtension || CONST.IMAGE_FILE_FORMAT.JPG;
    const filename = `temp_image_${timestamp}.${extension}`;
    const path = `${RNFetchBlob.fs.dirs.CacheDir}/${filename}`;

    const response = await RNFetchBlob.config({
        fileCache: true,
        path,
    }).fetch('GET', source, canSendAuthTokenToURL(source) ? {[CONST.CHAT_ATTACHMENT_TOKEN_KEY]: authToken} : {});
    const {status} = response.info();
    // Blob util also caches non-2xx responses. Discard the error body before retrying.
    if (status < 200 || status >= 300) {
        await response.flush();
        throw new Error(`Failed to download receipt image (HTTP ${status})`);
    }

    // Return the file URI with file:// prefix for expo-image-manipulator
    return `file://${response.path()}`;
}
