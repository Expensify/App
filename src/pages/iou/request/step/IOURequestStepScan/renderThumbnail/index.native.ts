import releaseQuietly from '@libs/cameraCapture/releaseQuietly';
import {JPEG_QUALITY} from '@libs/fileDownload/FileUtils';

import {ImageManipulator, SaveFormat} from 'expo-image-manipulator';

import type RenderThumbnail from './types';

/** Frees the full-size decode and the thumbnail bitmap as soon as the file is written, since the garbage collector can't see native memory. */
const renderThumbnail: RenderThumbnail = (sourceUri, maxWidth) => {
    const manipulatorContext = ImageManipulator.manipulate(sourceUri).resize({width: maxWidth});
    return manipulatorContext
        .renderAsync()
        .then((image) => image.saveAsync({compress: JPEG_QUALITY, format: SaveFormat.JPEG}).finally(() => releaseQuietly(image)))
        .then((result) => result.uri)
        .finally(() => releaseQuietly(manipulatorContext));
};

export default renderThumbnail;
