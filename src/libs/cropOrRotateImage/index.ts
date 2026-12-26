import {ImageManipulator} from 'expo-image-manipulator';

import type {CropOrRotateImage} from './types';

import discardImage from './discardImage';
import getSaveFormat from './getSaveFormat';

const cropOrRotateImage: CropOrRotateImage = async (uri, actions, options) => {
    const format = getSaveFormat(options.type);
    const context = ImageManipulator.manipulate(uri);
    try {
        for (const action of actions) {
            if ('crop' in action) {
                context.crop(action.crop);
            } else if ('rotate' in action) {
                context.rotate(action.rotate);
            } else if ('resize' in action) {
                context.resize(action.resize);
            }
        }
        const imageRef = await context.renderAsync();
        try {
            const result = await imageRef.saveAsync({compress: options.compress, format});
            try {
                const response = await fetch(result.uri);
                const blob = await response.blob();
                // GIF edits use PNG to preserve transparency, so the filename must match.
                const file = new File([blob], options.name?.replace(/\.gif$/i, `.${format}`) || `fileName.${format}`, {type: `image/${format}`});
                file.uri = URL.createObjectURL(file);
                return file;
            } finally {
                await discardImage(result.uri);
            }
        } finally {
            // Expo also owns a rendered PNG blob and canvases, separate from the returned File.
            imageRef.release();
        }
    } finally {
        context.release();
    }
};

export default cropOrRotateImage;
