import type {ImageRef} from 'expo-image-manipulator';

import {ImageManipulator} from 'expo-image-manipulator';

import type {CropOrRotateImage} from './types';

import getSaveFormat from './getSaveFormat';

const cropOrRotateImage: CropOrRotateImage = async (uri, actions, options) => {
    const format = getSaveFormat(options.type);
    const context = ImageManipulator.manipulate(uri);
    for (const action of actions) {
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

        const file = new File([blob], options.name || 'fileName.jpeg', {type: options.type || 'image/jpeg'});
        file.uri = URL.createObjectURL(file);
        return file;
    } finally {
        // On web, release() is the only thing that revokes the full-resolution PNG blob: URL renderAsync creates, and it frees the canvases
        imageRef?.release();
        context.release();
    }
};

export default cropOrRotateImage;
