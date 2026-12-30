import canvasFallback from '@libs/fileDownload/canvasFallback';
import {hasHeicOrHeifExtension} from '@libs/fileDownload/FileUtils';

import CONST from '@src/CONST';
import type {FileObject} from '@src/types/utils/Attachment';

import type {HeicConverterFunction} from './types';

type HeicConverter = {
    heicTo: (options: {blob: Blob; type: string}) => Promise<Blob>;
};

const getHeicConverter = async (): Promise<HeicConverter> => {
    // Use the CSP variant to ensure the library is loaded in a secure context. See https://github.com/hoppergee/heic-to?tab=readme-ov-file#cotent-security-policy
    // Use webpackMode: "eager" to ensure the library is loaded immediately without evaluating the code. See https://github.com/Expensify/App/pull/68727#issuecomment-3227196372
    const {heicTo}: HeicConverter = await import(/* webpackMode: "eager" */ 'heic-to/csp');
    return {heicTo};
};

/**
 * Converts a HEIC/HEIF image to JPEG, trying the fastest way first
 * @param file - The original file object
 * @param sourceUri - URI of the image to convert
 * @param callbacks - Callback functions for the conversion process
 */
const convertImageToJpeg = async (
    file: FileObject,
    sourceUri: string,
    {
        onSuccess,
        onError,
        onFinish,
    }: {
        onSuccess: (convertedFile: FileObject) => void;
        onError: (error: unknown, originalFile: FileObject) => void;
        onFinish: () => void;
    },
) => {
    // Start loading the conversion library in parallel with fetching the file
    const libraryPromise = getHeicConverter().catch((importError) => {
        console.error('Error loading heic-to library:', importError);
        // Re-throw a normalized error so the outer catch can handle it uniformly
        throw new Error('HEIC conversion library unavailable');
    });

    try {
        const [heicConverter, blob] = await Promise.all([libraryPromise, fetch(sourceUri).then((response) => response.blob())]);
        const fileName = file.name ?? 'temp-file.heic';
        const fileFromBlob = new File([blob], fileName, {type: blob.type});

        // Strategy 1: Safari decodes HEIC itself, several times faster than heic-to, so try the browser first at full size.
        // Browsers that can't decode HEIC reject right away and we go on with the library.
        const browserConvertedFile = await canvasFallback(fileFromBlob, fileName, false).catch(() => undefined);
        if (browserConvertedFile) {
            onSuccess(browserConvertedFile);
            return;
        }

        // Strategy 2: heic-to decodes the photo in JavaScript, so it also works in browsers that can't open HEIC, like Chrome
        try {
            const convertedBlob = await heicConverter.heicTo({blob, type: CONST.IMAGE_FILE_FORMAT.JPEG});
            const jpegFile = Object.assign(new File([convertedBlob], fileName.replaceAll(/\.(heic|heif)$/gi, '.jpg'), {type: CONST.IMAGE_FILE_FORMAT.JPEG}), {
                uri: URL.createObjectURL(convertedBlob),
            });
            onSuccess(jpegFile as FileObject);
        } catch {
            // Strategy 3: The photo may be too large to convert at full size, so try a smaller copy
            try {
                onSuccess(await canvasFallback(fileFromBlob, fileName));
            } catch (err) {
                console.error('Canvas fallback failed:', err);
                onError(err, file);
            }
        }
    } catch (err) {
        console.error('Error processing the file:', err);
        onError(err, file);
    } finally {
        onFinish();
    }
};

/**
 * Web implementation for converting HEIC/HEIF images to JPEG
 * @param file - The file to check and potentially convert
 * @param callbacks - Object containing callback functions for different stages of conversion
 */
const convertHeicImage: HeicConverterFunction = (file, {onSuccess = () => {}, onError = () => {}, onStart = () => {}, onFinish = () => {}} = {}) => {
    if (!file.uri || !hasHeicOrHeifExtension(file)) {
        onSuccess(file);
        return;
    }

    onStart();

    convertImageToJpeg(file, file.uri, {onSuccess, onError, onFinish});
};

export default convertHeicImage;
