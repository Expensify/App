/** Works out how to get a smaller edited image by loading the source smaller, so a retry never edits the full-resolution pixels. */
import type {Action, CropAction, RotateAction} from './types';

type ImageDimensions = {width: number; height: number};

type ScaledEdit = {
    /** Width to load the source image at */
    maxWidth: number;

    /** The same edit, with its crop coordinates matching the smaller source */
    actions: Array<CropAction | RotateAction>;
};

function scaleEditToWidth(actions: Action[], sourceSize: ImageDimensions, targetWidth: number): ScaledEdit {
    let editedSize = sourceSize;
    for (const action of actions) {
        if ('crop' in action) {
            const {originX, originY, width, height} = action.crop;
            // Expo cuts a crop off at the image edges, so the scale has to come from the size it really gives
            editedSize = {width: Math.min(width, editedSize.width - originX), height: Math.min(height, editedSize.height - originY)};
        } else if ('rotate' in action) {
            const angle = (action.rotate * Math.PI) / 180;
            const cos = Math.abs(Math.cos(angle));
            const sin = Math.abs(Math.sin(angle));
            editedSize = {width: editedSize.width * cos + editedSize.height * sin, height: editedSize.width * sin + editedSize.height * cos};
        }
    }

    const maxWidth = Math.max(1, Math.floor((sourceSize.width * targetWidth) / editedSize.width));
    const scale = maxWidth / sourceSize.width;

    const scaledActions: ScaledEdit['actions'] = [];
    for (const action of actions) {
        if ('crop' in action) {
            const {originX, originY, width, height} = action.crop;
            // Rounding down keeps the crop inside the smaller image
            scaledActions.push({
                crop: {
                    originX: Math.floor(originX * scale),
                    originY: Math.floor(originY * scale),
                    width: Math.max(1, Math.floor(width * scale)),
                    height: Math.max(1, Math.floor(height * scale)),
                },
            });
        } else if ('rotate' in action) {
            scaledActions.push(action);
        }
    }

    return {maxWidth, actions: scaledActions};
}

export default scaleEditToWidth;
