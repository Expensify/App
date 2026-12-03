import {canvasFallback, hasHeicOrHeifExtension} from '@libs/fileDownload/FileUtils';

import CONST from '@src/CONST';
import type {FileObject} from '@src/types/utils/Attachment';

import type {HeicConverterFunction} from './types';

type HeicConverter = {
    heicTo: (options: {blob: Blob; type: string}) => Promise<Blob>;
    isHeic: (file: File) => Promise<boolean>;
};

const getHeicConverter = () => {
    // Use the CSP variant to ensure the library is loaded in a secure context. See https://github.com/hoppergee/heic-to?tab=readme-ov-file#cotent-security-policy
    // Loaded from its own `heicTo` chunk (see rsbuild.common.ts), so its ~2.5 MB stays off the initial load.
    // prefetchDeferredAssets downloads the chunk once the app has started and the service worker caches it, so conversion works offline.
    return import('heic-to/csp').then(({heicTo, isHeic}: HeicConverter) => ({heicTo, isHeic}));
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

    if (!file.uri) {
        onError(new Error('File URI is undefined'), file);
        onFinish();
        return;
    }

    // Start loading the conversion library in parallel with fetching the file
    // The library is its own chunk, which can fail to load, for example offline before it was downloaded. Fall back to
    // the canvas conversion below instead of failing, because some browsers (Safari) can decode HEIC themselves.
    const libraryPromise = getHeicConverter().catch((importError: unknown) => {
        console.error('Error loading heic-to library:', importError);
        return undefined;
    });

    const fetchBlobPromise = fetch(file.uri).then((response) => response.blob());

    Promise.all([libraryPromise, fetchBlobPromise])
        .then(([heicConverter, blob]) => {
            const fileName = file.name ?? 'temp-file.heic';
            const fileFromBlob = new File([blob], fileName, {type: blob.type});

            // Strategy 1: Try heic-to library
            if (heicConverter && typeof heicConverter.heicTo === 'function') {
                return (heicConverter.isHeic as (file: File) => Promise<boolean>)(fileFromBlob).then((isHEIC) => {
                    if (isHEIC || hasHeicOrHeifExtension(file)) {
                        return heicConverter
                            .heicTo({blob, type: CONST.IMAGE_FILE_FORMAT.JPEG})
                            .then((convertedBlob) => {
                                const jpegFile = Object.assign(new File([convertedBlob], fileName.replaceAll(/\.(heic|heif)$/gi, '.jpg'), {type: CONST.IMAGE_FILE_FORMAT.JPEG}), {
                                    uri: URL.createObjectURL(convertedBlob),
                                });
                                onSuccess(jpegFile as FileObject);
                            })
                            .catch(() => {
                                // Strategy 2: Canvas fallback
                                return canvasFallback(fileFromBlob, fileName)
                                    .then(onSuccess)
                                    .catch((err) => {
                                        console.error('Canvas fallback failed:', err);
                                        onError(err, file);
                                    });
                            });
                    }
                    // Not a HEIC file, return original
                    onSuccess(file);
                });
            }

            // No library - use canvas fallback
            return canvasFallback(fileFromBlob, fileName)
                .then(onSuccess)
                .catch((err) => {
                    console.error('Canvas fallback failed:', err);
                    onError(err, file);
                });
        })
        .catch((err) => {
            console.error('Error processing the file:', err);
            onError(err, file);
        })
        .finally(() => {
            onFinish();
        });
};

export default convertHeicImage;
