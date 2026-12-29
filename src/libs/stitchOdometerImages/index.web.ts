import {getOdometerImageUri} from '@libs/OdometerUtils';

import type {FileObject} from '@src/types/utils/Attachment';

import STITCHED_ODOMETER_FILENAME_PREFIX from './constants';
import calculateStitchLayout from './stitchLayout';

// Confirmation remounts when the user goes back and presses Next. Keep just the last output URL
// and the ordered pair of immutable blob URLs that produced it.
let lastStitch: {sources?: {start: string; end: string}; uri: string} | undefined;
let latestRequest = 0;

function getStitchedFile(uri: string): FileObject {
    return {uri, name: `${STITCHED_ODOMETER_FILENAME_PREFIX}.jpg`, type: 'image/jpeg'};
}

async function stitchOdometerImages(image1: FileObject | string | undefined, image2: FileObject | string | undefined): Promise<FileObject | null> {
    const source1 = getOdometerImageUri(image1);
    const source2 = getOdometerImageUri(image2);

    if (!source1 || !source2) {
        return null;
    }

    const request = ++latestRequest;
    const previous = lastStitch;
    if (previous?.sources?.start === source1 && previous.sources.end === source2) {
        // A discarded receipt may have had its URL revoked. Check it without decoding the JPEG.
        const available = await fetch(previous.uri).then(
            (response) => response.ok,
            () => false,
        );
        if (request !== latestRequest) {
            return null;
        }
        if (available) {
            return getStitchedFile(previous.uri);
        }
    }

    const loadImage = (src: string): Promise<HTMLImageElement> =>
        new Promise((resolve, reject) => {
            const img = new window.Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });

    return Promise.all([loadImage(source1), loadImage(source2)]).then(([img1, img2]) => {
        if (request !== latestRequest) {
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
                if (request !== latestRequest) {
                    resolve(null);
                    return;
                }
                if (!blob) {
                    reject(new Error('Canvas toBlob returned null'));
                    return;
                }
                const uri = URL.createObjectURL(blob);
                if (lastStitch) {
                    URL.revokeObjectURL(lastStitch.uri);
                }
                const sources = source1.startsWith('blob:') && source2.startsWith('blob:') ? {start: source1, end: source2} : undefined;
                lastStitch = {sources, uri};
                resolve(getStitchedFile(uri));
            }, 'image/jpeg');
        });
    });
}

export default stitchOdometerImages;
