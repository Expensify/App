import {getOdometerImageUri} from '@libs/OdometerUtils';

import type {FileObject} from '@src/types/utils/Attachment';

import STITCHED_ODOMETER_FILENAME_PREFIX from './constants';
import calculateStitchLayout from './stitchLayout';

// Keep the previous URL only to revoke it when a new JPEG replaces it.
let previousBlobUrl: string | null = null;
let latestRequest = 0;

function stitchOdometerImages(image1: FileObject | string | undefined, image2: FileObject | string | undefined, signal?: AbortSignal): Promise<FileObject | null> {
    const source1 = getOdometerImageUri(image1);
    const source2 = getOdometerImageUri(image2);

    if (!source1 || !source2) {
        return Promise.resolve(null);
    }

    const request = ++latestRequest;

    const loadImage = (src: string): Promise<HTMLImageElement> =>
        new Promise((resolve, reject) => {
            const img = new window.Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });

    return Promise.all([loadImage(source1), loadImage(source2)]).then(([img1, img2]) => {
        if (signal?.aborted || request !== latestRequest) {
            return null;
        }

        const {width, height, img1Dest, img2Dest} = calculateStitchLayout(img1.width, img1.height, img2.width, img2.height);

        const offscreenCanvas = document.createElement('canvas');
        offscreenCanvas.width = width;
        offscreenCanvas.height = height;
        const ctx = offscreenCanvas.getContext('2d');
        if (!ctx) {
            throw new Error('Failed to get canvas context');
        }

        ctx.drawImage(img1, img1Dest.x, img1Dest.y, img1Dest.w, img1Dest.h);
        ctx.drawImage(img2, img2Dest.x, img2Dest.y, img2Dest.w, img2Dest.h);

        return new Promise<FileObject | null>((resolve, reject) => {
            offscreenCanvas.toBlob((blob) => {
                // An older encode can finish after the user has already returned to a different pair.
                if (signal?.aborted || request !== latestRequest) {
                    resolve(null);
                    return;
                }
                if (!blob) {
                    reject(new Error('Canvas toBlob returned null'));
                    return;
                }
                if (previousBlobUrl) {
                    URL.revokeObjectURL(previousBlobUrl);
                }
                const uri = URL.createObjectURL(blob);
                previousBlobUrl = uri;
                resolve({uri, name: `${STITCHED_ODOMETER_FILENAME_PREFIX}.jpg`, type: 'image/jpeg'});
            }, 'image/jpeg');
        });
    });
}

export default stitchOdometerImages;
