import {JPEG_QUALITY} from '@libs/fileDownload/FileUtils';

import colors from '@styles/theme/colors';

import CONST from '@src/CONST';

import type RenderThumbnail from './types';

/** Expo's resize action reads every pixel of the full photo in JavaScript on web, so the browser draws the photo at preview size instead. */
const renderThumbnail: RenderThumbnail = async (sourceUri, maxWidth) => {
    const image = new Image();
    const canvas = document.createElement('canvas');
    try {
        await new Promise<void>((resolve, reject) => {
            image.onload = () => resolve();
            image.onerror = () => reject(new Error('Could not load the photo'));
            image.src = sourceUri;
        });

        const scale = Math.min(1, maxWidth / image.naturalWidth);
        canvas.width = Math.round(image.naturalWidth * scale);
        // The height of a very wide image can round down to zero, and an empty canvas can't be encoded
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('Could not get canvas context');
        }
        // The default quality loses more of the small text when a phone photo shrinks to a sixth of its size
        context.imageSmoothingQuality = 'high';
        // JPEG has no transparency, so a transparent PNG would get a black background that hides dark text
        context.fillStyle = colors.white;
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        // A data URL would put the receipt picture in the page markup, which FullStory records
        const preview = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob(resolve, CONST.IMAGE_FILE_FORMAT.JPEG, JPEG_QUALITY);
        });
        if (!preview) {
            throw new Error('Could not encode the preview');
        }
        return URL.createObjectURL(preview);
    } finally {
        // Free the decoded photo and the canvas now, since the garbage collector can't see how much memory they hold
        image.removeAttribute('src');
        canvas.width = 0;
        canvas.height = 0;
    }
};

export default renderThumbnail;
