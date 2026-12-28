import type {ImageRef} from 'expo-image-manipulator';

import {ImageManipulator} from 'expo-image-manipulator';
import ImageSize from 'react-native-image-size';

import type {CropOrRotateImage} from './types';

import getSaveFormat from './getSaveFormat';
import scaleEditToWidth from './scaleEditToWidth';

const cropOrRotateImage: CropOrRotateImage = async (uri, actions, options) => {
    const format = getSaveFormat(options.type);
    const resizeAction = actions.find((action) => 'resize' in action);
    // A resize() action would resample every full-resolution pixel in JavaScript and freeze the page, so the source is loaded smaller instead.
    const scaledEdit = resizeAction ? scaleEditToWidth(actions, await ImageSize.getSize(uri), resizeAction.resize.width) : undefined;
    const context = ImageManipulator.manipulate(uri, scaledEdit && {maxWidth: scaledEdit.maxWidth});
    for (const action of scaledEdit?.actions ?? actions) {
        if ('crop' in action) {
            context.crop(action.crop);
        } else if ('rotate' in action) {
            context.rotate(action.rotate);
        }
    }

    let imageRef: ImageRef | undefined;
    try {
        imageRef = await context.renderAsync();
        const result = await imageRef.saveAsync({compress: options.compress, format});

        // On web, saveAsync returns a blob: URL that nothing else revokes, so it would keep the encoded image alive until the tab closes
        let blob: Blob;
        try {
            const response = await fetch(result.uri);
            blob = await response.blob();
        } finally {
            URL.revokeObjectURL(result.uri);
        }

        // GIF edits use PNG to preserve transparency, so the filename must match.
        const file = new File([blob], options.name?.replace(/\.gif$/i, `.${format}`) || `fileName.${format}`, {type: `image/${format}`});
        file.uri = URL.createObjectURL(file);
        return file;
    } finally {
        // On web, release() is the only thing that revokes the full-resolution PNG blob: URL renderAsync creates, and it frees the canvases
        imageRef?.release();
        context.release();
    }
};

export default cropOrRotateImage;
