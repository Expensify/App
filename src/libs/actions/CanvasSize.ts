import * as Browser from '@libs/Browser';
import Log from '@libs/Log';

import ONYXKEYS from '@src/ONYXKEYS';

import canvasSize from 'canvas-size';
import Onyx from 'react-native-onyx';

let isRetrievingMaxCanvasArea = false;

/**
 * Calculate the max area of canvas on this specific platform and save it in onyx
 */
async function retrieveMaxCanvasArea() {
    // Multiple PDF views can mount before the first worker saves its result in Onyx.
    if (isRetrievingMaxCanvasArea) {
        return;
    }
    isRetrievingMaxCanvasArea = true;

    // We're limiting the maximum value on mobile web to prevent a crash related to rendering large canvas elements.
    // More information at: https://github.com/jhildenbiddle/canvas-size/issues/13
    try {
        const options = {
            max: Browser.isMobile() ? 8192 : undefined,
            usePromise: true as const,
            useWorker: true,
            onWorkerFallback: (reason: string) => Log.warn('Canvas area probe falling back to the main thread', {reason}),
        };
        const {width, height} = await canvasSize.maxArea(options);
        await Onyx.merge(ONYXKEYS.MAX_CANVAS_AREA, width * height);
    } catch (error) {
        Log.warn('Unable to determine the maximum canvas area', {error});
    } finally {
        isRetrievingMaxCanvasArea = false;
    }
}

/**
 * Calculate the max height of canvas on this specific platform and save it in onyx
 */
function retrieveMaxCanvasHeight() {
    canvasSize.maxHeight({
        onSuccess: (width, height) => {
            Onyx.merge(ONYXKEYS.MAX_CANVAS_HEIGHT, height);
        },
    });
}

/**
 * Calculate the max width of canvas on this specific platform and save it in onyx
 */
function retrieveMaxCanvasWidth() {
    canvasSize.maxWidth({
        onSuccess: (width) => {
            Onyx.merge(ONYXKEYS.MAX_CANVAS_WIDTH, width);
        },
    });
}

export {retrieveMaxCanvasArea, retrieveMaxCanvasHeight, retrieveMaxCanvasWidth};
