import type {ImageRef, ImageResult} from 'expo-image-manipulator';

import {ImageManipulator, SaveFormat} from 'expo-image-manipulator';

import type ImageManipulatorConfig from './type';

export default async function getImageManipulator({fileUri, width, height, fileName}: ImageManipulatorConfig): Promise<File> {
    // Passing the bounds as load options makes Expo draw the image at the target size in one canvas draw.
    // A resize() action would instead resample every full-resolution pixel in JavaScript and freeze the page.
    // Both bounds use the longest side because the caller can read the size from the file header before EXIF rotation,
    // so width and height may be swapped for rotated photos. Expo keeps the displayed aspect ratio within these bounds.
    const maxDimension = Math.max(width, height);
    const context = ImageManipulator.manipulate(fileUri ?? '', {maxWidth: maxDimension, maxHeight: maxDimension});
    let image: ImageRef | undefined;
    let savedImage: ImageResult | undefined;
    try {
        image = await context.renderAsync();
        savedImage = await image.saveAsync({format: SaveFormat.JPEG});
        const response = await fetch(savedImage.uri);
        const blob = await response.blob();
        const resizedFile = new File([blob], `${fileName}.jpeg`, {type: 'image/jpeg'});
        resizedFile.uri = URL.createObjectURL(resizedFile);
        return resizedFile;
    } finally {
        // The returned File holds its own copy of the bytes, so the saved JPEG's URL and Expo's canvases can be freed.
        if (savedImage?.uri.startsWith('blob:')) {
            URL.revokeObjectURL(savedImage.uri);
        }
        image?.release();
        context.release();
    }
}
