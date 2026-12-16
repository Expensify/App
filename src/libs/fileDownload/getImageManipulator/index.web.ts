import type ImageManipulatorConfig from './type';

const RESIZE_JPEG_QUALITY = 0.9;

type DecodedImage = {
    source: ImageBitmap | HTMLImageElement;
    close?: () => void;
};

function loadImageElement(fileUri: string): Promise<DecodedImage> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        // Without CORS, a cross-origin image taints the canvas and toBlob throws a SecurityError.
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve({source: image});
        image.onerror = () => reject(new Error('Failed to load image for resizing'));
        image.src = fileUri;
    });
}

async function decodeImage(fileUri: string): Promise<DecodedImage> {
    // createImageBitmap decodes off the main thread, so a large photo does not freeze the page while it decodes.
    // Browsers without it, or that cannot decode the format this way, still get the resize through an <img> element.
    if (typeof createImageBitmap === 'function') {
        try {
            const response = await fetch(fileUri);
            if (!response.ok) {
                throw new Error(`Failed to fetch image (${response.status})`);
            }
            const sourceBlob = await response.blob();
            // Applying the EXIF orientation keeps phone photos upright after the resize, as the <img> path does.
            const imageBitmap = await createImageBitmap(sourceBlob, {
                imageOrientation: 'from-image',
            });
            return {
                source: imageBitmap,
                close: () => imageBitmap.close(),
            };
        } catch {
            return loadImageElement(fileUri);
        }
    }

    return loadImageElement(fileUri);
}

/**
 * Resizes an image on web with one native canvas draw and one JPEG encode. expo-image-manipulator's web resize runs a
 * pixel loop in JavaScript on the main thread and encodes an unused PNG first, which froze the page for large receipts.
 */
export default async function getImageManipulator({fileUri, width, height, fileName}: ImageManipulatorConfig): Promise<File> {
    if (!fileUri) {
        throw new Error('Missing file URI for image resize');
    }

    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        throw new Error('Invalid dimensions for image resize');
    }

    const targetWidth = Math.max(1, Math.round(width));
    const targetHeight = Math.max(1, Math.round(height));
    const decoded = await decodeImage(fileUri);
    const canvas = document.createElement('canvas');

    try {
        try {
            canvas.width = targetWidth;
            canvas.height = targetHeight;

            const ctx = canvas.getContext('2d');
            if (!ctx) {
                throw new Error('Failed to create 2D canvas context');
            }

            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(decoded.source, 0, 0, targetWidth, targetHeight);
        } finally {
            // The full-size decoded image is no longer needed once it is drawn, so free it before the slower encode.
            decoded.close?.();
        }

        const resizedBlob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
                (blob) => {
                    if (!blob || blob.size === 0) {
                        reject(new Error('Failed to encode resized image'));
                        return;
                    }
                    resolve(blob);
                },
                'image/jpeg',
                RESIZE_JPEG_QUALITY,
            );
        });

        const resizedFile = new File([resizedBlob], `${fileName}.jpeg`, {
            type: 'image/jpeg',
        });
        resizedFile.uri = URL.createObjectURL(resizedFile);
        return resizedFile;
    } finally {
        // Setting the size to zero releases the canvas pixel buffer now instead of waiting for garbage collection,
        // which matters on mobile Safari where the total canvas memory is capped.
        canvas.width = 0;
        canvas.height = 0;
    }
}
