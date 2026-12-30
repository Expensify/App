import type GetContextMenuPointer from './types';

const getContextMenuPointer: GetContextMenuPointer = (event) => {
    const pointerEvent = 'nativeEvent' in event ? event.nativeEvent : event;
    return {
        pageX: 'pageX' in pointerEvent && typeof pointerEvent.pageX === 'number' ? pointerEvent.pageX : undefined,
        pageY: 'pageY' in pointerEvent && typeof pointerEvent.pageY === 'number' ? pointerEvent.pageY : undefined,
        // The image check can't match a native view and the native popover ignores its anchor.
        target: null,
    };
};

export default getContextMenuPointer;
