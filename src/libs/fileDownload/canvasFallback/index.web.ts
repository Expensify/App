import {JPEG_QUALITY} from '@libs/fileDownload/FileUtils';

import CONST from '@src/CONST';

import type CanvasFallback from './types';

const MAX_CANVAS_SIZE = 4096;

const canvasFallback: CanvasFallback = (blob, fileName, shouldReduceSize = true) => {
    if (typeof createImageBitmap === 'undefined') {
        return Promise.reject(new Error('Canvas fallback not supported in this browser'));
    }

    return createImageBitmap(blob).then((imageBitmap) => {
        const canvas = document.createElement('canvas');

        const scale = shouldReduceSize ? Math.min(1, MAX_CANVAS_SIZE / Math.max(imageBitmap.width, imageBitmap.height)) : 1;

        canvas.width = Math.floor(imageBitmap.width * scale);
        canvas.height = Math.floor(imageBitmap.height * scale);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            // A full-size photo can take hundreds of MB, so don't keep it in memory while the caller tries another way to convert it
            imageBitmap.close();
            throw new Error('Could not get canvas context');
        }

        ctx.drawImage(imageBitmap, 0, 0, canvas.width, canvas.height);
        imageBitmap.close();

        return new Promise<File>((resolve, reject) => {
            canvas.toBlob(
                (convertedBlob) => {
                    // Free the canvas memory right away, as heic-to does, since a full-size photo can take hundreds of MB and mobile Safari limits the total canvas memory
                    canvas.width = 0;
                    canvas.height = 0;

                    if (!convertedBlob) {
                        reject(new Error('Canvas conversion failed - returned null blob'));
                        return;
                    }

                    const jpegFileName = fileName.replaceAll(/\.(heic|heif)$/gi, '.jpg');
                    const jpegFile = Object.assign(new File([convertedBlob], jpegFileName, {type: CONST.IMAGE_FILE_FORMAT.JPEG}), {uri: URL.createObjectURL(convertedBlob)});
                    resolve(jpegFile);
                },
                CONST.IMAGE_FILE_FORMAT.JPEG,
                // At full size, use the browser's default quality like heic-to does, so the JPEG matches what heic-to would produce
                shouldReduceSize ? JPEG_QUALITY : undefined,
            );
        });
    });
};

export default canvasFallback;
