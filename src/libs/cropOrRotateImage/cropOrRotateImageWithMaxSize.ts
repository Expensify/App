/** Keeps edited receipts within the upload limit without recompressing ordinary receipts. */
import getImageResolution from '@libs/fileDownload/getImageResolution';

import type {Action, CropOrRotateImageOptions} from './types';

import discardImage from './discardImage';
import ImageEditError from './ImageEditError';
import cropOrRotateImage from './index';

const MAX_RESIZE_ATTEMPTS = 4;
const MAX_DIMENSION_SCALE = 0.8;
const SIZE_SAFETY_MARGIN = 0.9;

function hasUri<T extends {uri?: string}>(image: T): image is T & {uri: string} {
    return !!image.uri;
}

async function cropOrRotateImageWithMaxSize(uri: string, actions: Action[], options: CropOrRotateImageOptions, maxSize: number) {
    let resizeAction: Action[] = [];

    for (let attempt = 0; attempt <= MAX_RESIZE_ATTEMPTS; attempt++) {
        // Reapply the edit to its input, not a rejected encoding, to avoid accumulating quality loss.
        // eslint-disable-next-line no-await-in-loop -- each retry depends on the previous output's measured size
        const image = await cropOrRotateImage(uri, [...actions, ...resizeAction], options);
        let isAccepted = false;
        try {
            if (!hasUri(image)) {
                throw new ImageEditError('Edited receipt has no URI', 'emptyResult');
            }
            if (!Number.isFinite(image.size) || image.size <= 0) {
                throw new ImageEditError('Cannot determine edited receipt size', 'missingSize');
            }
            const isOriginalFallback = 'isOriginalFallback' in image && !!image.isOriginalFallback;
            // After a resize, an iOS fallback is the unedited original, so accepting it would silently drop the user's edit.
            if (isOriginalFallback && attempt > 0) {
                throw new ImageEditError('Edited receipt could not be resized', 'resizeFailed');
            }
            if (image.size <= maxSize) {
                isAccepted = true;
                return image;
            }
            // An iOS fallback is the untouched original, so resizing it again would fail the same way.
            if (attempt === MAX_RESIZE_ATTEMPTS || isOriginalFallback) {
                throw new ImageEditError('Edited receipt exceeds upload limit', 'exceedsMaxSize');
            }

            // eslint-disable-next-line no-await-in-loop -- the next dimensions depend on this output, not just the requested resize
            const {width, height} = await getImageResolution(image);
            // A 1px-wide image cannot be resized any narrower, because the target width is at least 1.
            if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 1 || height <= 0) {
                throw new ImageEditError('Cannot determine edited receipt dimensions', 'missingSize');
            }
            // Encoded size is not proportional to pixel count, so measure again after each reduction.
            const scale = Math.min(MAX_DIMENSION_SCALE, Math.sqrt(maxSize / image.size) * SIZE_SAFETY_MARGIN);
            resizeAction = [{resize: {width: Math.max(1, Math.floor(width * scale))}}];
        } finally {
            if (!isAccepted && image.uri && image.uri !== uri) {
                // eslint-disable-next-line no-await-in-loop -- release large rejected files before allocating the next output
                await discardImage(image.uri);
            }
        }
    }

    throw new ImageEditError('Edited receipt exceeds upload limit', 'exceedsMaxSize');
}

export default cropOrRotateImageWithMaxSize;
