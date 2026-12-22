/** Numeric image zoom with mouse panning and scroll anchoring after layout. */
import {clampZoom, CLICK_ZOOM, MIN_ZOOM} from '@components/AttachmentZoomControls/constants';

import type {Dimensions} from '@src/types/utils/Layout';

import type {ComponentRef, RefObject} from 'react';
import type {GestureResponderEvent, View} from 'react-native';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';

type ReceiptZoomPanParams = {
    scrollableRef: RefObject<(ComponentRef<typeof View> & HTMLDivElement) | null>;
    imageSize: Dimensions;
    fitScale: number;
};

function useReceiptZoomPan({scrollableRef, imageSize, fitScale}: ReceiptZoomPanParams) {
    const [zoom, setZoom] = useState(MIN_ZOOM);
    const [isDragging, setIsDragging] = useState(false);
    const dragRef = useRef<{x: number; y: number; left: number; top: number; hasMoved: boolean} | null>(null);
    const isMouseDownRef = useRef(false);
    const anchorRef = useRef<{x: number; y: number} | null>(null);
    const width = imageSize.width * fitScale * zoom;
    const height = imageSize.height * fitScale * zoom;

    const changeZoom = (value: number, point?: {x: number; y: number}) => {
        const nextZoom = clampZoom(value);
        if (nextZoom === zoom) {
            return;
        }
        const container = scrollableRef.current;
        if (container && width && height) {
            anchorRef.current = {
                x: point ? point.x / width : (container.scrollLeft + container.clientWidth / 2 - Math.max(0, (container.clientWidth - width) / 2)) / width,
                y: point ? point.y / height : (container.scrollTop + container.clientHeight / 2 - Math.max(0, (container.clientHeight - height) / 2)) / height,
            };
        }
        setZoom(nextZoom);
    };

    useLayoutEffect(() => {
        const container = scrollableRef.current;
        const anchor = anchorRef.current;
        if (!container || !anchor) {
            return;
        }
        container.scrollLeft = Math.max(0, Math.min(container.scrollWidth - container.clientWidth, anchor.x * width - container.clientWidth / 2));
        container.scrollTop = Math.max(0, Math.min(container.scrollHeight - container.clientHeight, anchor.y * height - container.clientHeight / 2));
        anchorRef.current = null;
    }, [width, height, scrollableRef]);

    useEffect(() => {
        const move = (event: MouseEvent) => {
            const drag = dragRef.current;
            const container = scrollableRef.current;
            if (!isMouseDownRef.current || !drag || !container || (event.pageX === drag.x && event.pageY === drag.y)) {
                return;
            }
            drag.hasMoved = true;
            setIsDragging(true);
            container.scrollLeft = drag.left + drag.x - event.pageX;
            container.scrollTop = drag.top + drag.y - event.pageY;
        };
        const release = (event: MouseEvent) => {
            isMouseDownRef.current = false;
            setIsDragging(false);
            if (!(event.target instanceof Node) || !scrollableRef.current?.contains(event.target)) {
                dragRef.current = null;
            }
        };
        document.addEventListener('mousemove', move);
        document.addEventListener('mouseup', release);
        return () => {
            document.removeEventListener('mousemove', move);
            document.removeEventListener('mouseup', release);
        };
    }, [scrollableRef]);

    const startPan = (event: GestureResponderEvent) => {
        isMouseDownRef.current = true;
        dragRef.current = {x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, left: scrollableRef.current?.scrollLeft ?? 0, top: scrollableRef.current?.scrollTop ?? 0, hasMoved: false};
    };
    const toggleZoom = (event?: GestureResponderEvent | KeyboardEvent) => {
        const hasMoved = dragRef.current?.hasMoved;
        dragRef.current = null;
        isMouseDownRef.current = false;
        setIsDragging(false);
        if (hasMoved || !fitScale) {
            return;
        }
        changeZoom(
            zoom > MIN_ZOOM ? MIN_ZOOM : Math.max(CLICK_ZOOM, 1 / fitScale),
            event && 'nativeEvent' in event ? {x: event.nativeEvent.locationX, y: event.nativeEvent.locationY} : undefined,
        );
    };
    const resetZoom = () => {
        setZoom(MIN_ZOOM);
        isMouseDownRef.current = false;
        dragRef.current = null;
        setIsDragging(false);
        anchorRef.current = null;
        const container = scrollableRef.current;
        if (container) {
            container.scrollLeft = 0;
            container.scrollTop = 0;
        }
    };
    return {zoom, changeZoom, resetZoom, isDragging, toggleZoom, startPan, width, height};
}

export default useReceiptZoomPan;
