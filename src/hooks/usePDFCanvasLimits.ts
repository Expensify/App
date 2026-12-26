// The receipt thumbnail can start the browser measurement before the full PDF viewer opens.
import {retrieveMaxCanvasArea, retrieveMaxCanvasHeight, retrieveMaxCanvasWidth} from '@userActions/CanvasSize';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect} from 'react';

import useOnyx from './useOnyx';

function usePDFCanvasLimits() {
    const [maxCanvasArea] = useOnyx(ONYXKEYS.MAX_CANVAS_AREA);
    const [maxCanvasHeight] = useOnyx(ONYXKEYS.MAX_CANVAS_HEIGHT);
    const [maxCanvasWidth] = useOnyx(ONYXKEYS.MAX_CANVAS_WIDTH);

    useEffect(() => {
        if (!maxCanvasArea) {
            retrieveMaxCanvasArea();
        }
        if (!maxCanvasHeight) {
            retrieveMaxCanvasHeight();
        }
        if (!maxCanvasWidth) {
            retrieveMaxCanvasWidth();
        }
    }, [maxCanvasArea, maxCanvasHeight, maxCanvasWidth]);

    return {maxCanvasArea, maxCanvasHeight, maxCanvasWidth};
}

export default usePDFCanvasLimits;
