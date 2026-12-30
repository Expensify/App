import type {ImageResult} from 'expo-image-manipulator';

type CropOrRotateImageOptions = {
    type: string;
    name: string;
    compress: number;
};

type CropAction = {
    crop: {
        originX: number;
        originY: number;
        width: number;
        height: number;
    };
};

type RotateAction = {rotate: number};

/** Width of the final image. It must be the last action, because on web it is applied while loading the source. */
type ResizeAction = {resize: {width: number}};

type Action = CropAction | RotateAction | ResizeAction;

type CustomRNImageManipulatorResult = ImageResult & {
    size: number;
    type: string;
    name: string;

    /** Set when iOS could not edit the image and handed back the untouched original, which otherwise looks like a success */
    isOriginalFallback?: boolean;
};

type CropOrRotateImage = (uri: string, actions: Action[], options: CropOrRotateImageOptions) => Promise<File | CustomRNImageManipulatorResult>;

export type {Action, CropAction, CropOrRotateImageOptions, RotateAction, CustomRNImageManipulatorResult, CropOrRotateImage};
