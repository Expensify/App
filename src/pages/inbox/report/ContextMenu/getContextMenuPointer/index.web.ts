import type GetContextMenuPointer from './types';

const getContextMenuPointer: GetContextMenuPointer = (event) => {
    const {pageX, pageY} = 'nativeEvent' in event ? event.nativeEvent : event;
    // The target is whichever element was pressed (a text span, an image, an icon), not only a div.
    return {pageX, pageY, target: event.target instanceof Element ? event.target : null};
};

export default getContextMenuPointer;
