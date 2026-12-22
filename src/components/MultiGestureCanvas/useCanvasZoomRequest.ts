/** Apply optional toolbar commands to the same shared values that gestures manipulate. */
import {useEffect, useRef} from 'react';
import {cancelAnimation} from 'react-native-reanimated';
import {scheduleOnRN, scheduleOnUI} from 'react-native-worklets';

import type {MultiGestureCanvasVariables, ZoomRequest} from './types';

import {clamp} from './utils';

type CanvasZoomRequestParams = Pick<
    MultiGestureCanvasVariables,
    | 'zoomRange'
    | 'canvasSize'
    | 'contentSize'
    | 'minContentScale'
    | 'zoomScale'
    | 'offsetX'
    | 'offsetY'
    | 'panTranslateX'
    | 'panTranslateY'
    | 'pinchTranslateX'
    | 'pinchTranslateY'
    | 'pinchScale'
    | 'onScaleChanged'
> & {zoomRequest?: ZoomRequest};

function useCanvasZoomRequest({
    zoomRequest,
    zoomRange,
    canvasSize,
    contentSize,
    minContentScale,
    zoomScale,
    offsetX,
    offsetY,
    panTranslateX,
    panTranslateY,
    pinchTranslateX,
    pinchTranslateY,
    pinchScale,
    onScaleChanged,
}: CanvasZoomRequestParams) {
    const lastZoomRequest = useRef<ZoomRequest | undefined>(undefined);
    useEffect(() => {
        if (!zoomRequest || lastZoomRequest.current === zoomRequest || !contentSize.width || !contentSize.height) {
            return;
        }
        lastZoomRequest.current = zoomRequest;
        scheduleOnUI(() => {
            'worklet';
            const nextScale = clamp(zoomRequest.scale, zoomRange.min, zoomRange.max);
            const ratio = nextScale / zoomScale.get();
            const x = (offsetX.get() + panTranslateX.get() + pinchTranslateX.get()) * ratio;
            const y = (offsetY.get() + panTranslateY.get() + pinchTranslateY.get()) * ratio;
            const maxX = Math.max(0, (contentSize.width * minContentScale * nextScale - canvasSize.width) / 2);
            const maxY = Math.max(0, (contentSize.height * minContentScale * nextScale - canvasSize.height) / 2);
            cancelAnimation(offsetX);
            cancelAnimation(offsetY);
            cancelAnimation(zoomScale);
            offsetX.set(clamp(x, -maxX, maxX));
            offsetY.set(clamp(y, -maxY, maxY));
            panTranslateX.set(0);
            panTranslateY.set(0);
            pinchTranslateX.set(0);
            pinchTranslateY.set(0);
            pinchScale.set(nextScale);
            zoomScale.set(nextScale);
            if (onScaleChanged) {
                scheduleOnRN(onScaleChanged, nextScale);
            }
        });
    }, [
        zoomRequest,
        zoomRange.min,
        zoomRange.max,
        zoomScale,
        offsetX,
        offsetY,
        panTranslateX,
        panTranslateY,
        pinchTranslateX,
        pinchTranslateY,
        pinchScale,
        contentSize.width,
        contentSize.height,
        minContentScale,
        canvasSize.width,
        canvasSize.height,
        onScaleChanged,
    ]);
}

export default useCanvasZoomRequest;
