import CONST from '@src/CONST';
import type {AvatarCropResult} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';

import type {CustomRNImageManipulatorResult} from './cropOrRotateImage/types';

import {base64ToFile, convertFileObjectOrUriToBase64DataURL} from './fileDownload/FileUtils';
import getPlatform from './getPlatform';
import Log from './Log';
import revokeBlobURL from './revokeBlobURL';

/**
 * Serializes an image for Onyx storage. On web the image is converted to a base64 data URL so it
 * survives a page refresh (blob URLs do not). On native the file URI is persisted as-is.
 */
async function serializeAvatarCropImage(image: FileObject | File | CustomRNImageManipulatorResult): Promise<string | undefined> {
    const uri = image.uri;
    if (!uri) {
        return undefined;
    }

    if (getPlatform() !== CONST.PLATFORM.WEB) {
        return uri;
    }

    let dataURL: string;
    try {
        dataURL = await convertFileObjectOrUriToBase64DataURL(image);
    } catch (error) {
        Log.warn('Failed to serialize avatar crop image to base64', {error});
        return uri;
    }

    // The crop flow only reads the data URL from here on, so the picked image's blob URL can be released. When the
    // conversion fails, the blob URL is kept above because it is what gets stored instead.
    revokeBlobURL(uri);
    return dataURL;
}

/**
 * Serializes an image into the persisted {@link AvatarCropResult} shape (base64 on web, URI on native).
 */
function buildAvatarCropResult(image: File | CustomRNImageManipulatorResult, token = ''): Promise<AvatarCropResult> {
    return serializeAvatarCropImage(image).then((uri) => ({
        token,
        uri: uri ?? '',
        name: image.name ?? '',
        type: image.type ?? '',
        size: image.size,
        ...('width' in image && {width: image.width}),
        ...('height' in image && {height: image.height}),
    }));
}

/**
 * Reconstructs the cropped image from the Onyx result. On web a base64 data URL is turned back into
 * a real File (with a freshly minted blob URI); on native the stored object is returned as-is.
 */
function buildFileFromAvatarCropResult(result: AvatarCropResult): File | CustomRNImageManipulatorResult {
    if (getPlatform() === CONST.PLATFORM.WEB && result.uri.startsWith('data:')) {
        try {
            return base64ToFile(result.uri, result.name);
        } catch (error) {
            Log.warn('Failed to deserialize avatar crop result from base64', {error});
        }
    }

    return {
        uri: result.uri,
        name: result.name,
        type: result.type,
        size: result.size ?? 0,
        width: result.width ?? 0,
        height: result.height ?? 0,
    };
}

export {serializeAvatarCropImage, buildAvatarCropResult, buildFileFromAvatarCropResult};
