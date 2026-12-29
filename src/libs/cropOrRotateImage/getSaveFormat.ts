import CONST from '@src/CONST';

import {SaveFormat} from 'expo-image-manipulator';

function getSaveFormat(type: string): SaveFormat {
    switch (type) {
        // GIF edits use PNG to preserve transparent pixels.
        case CONST.RECEIPT_ALLOWED_FILE_TYPES.GIF:
        case CONST.IMAGE_FILE_FORMAT.PNG:
            return SaveFormat.PNG;
        case CONST.IMAGE_FILE_FORMAT.WEBP:
            return SaveFormat.WEBP;
        case CONST.IMAGE_FILE_FORMAT.JPEG:
            return SaveFormat.JPEG;
        default:
            return SaveFormat.JPEG;
    }
}

export default getSaveFormat;
