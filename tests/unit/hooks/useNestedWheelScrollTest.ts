import {act, renderHook} from '@testing-library/react-native';

import type * as UseNestedWheelScrollModule from '@hooks/useNestedWheelScroll/index.web.ts';

import CONST from '@src/CONST';

import {DeviceEventEmitter} from 'react-native';

// Jest resolves the native no-op, so the web implementation is loaded by its path.
const {default: useNestedWheelScroll} = jest.requireActual<typeof UseNestedWheelScrollModule>('@hooks/useNestedWheelScroll/index.web.ts');

const VISIBLE_HEIGHT = 120;

/** A scroller inside a stand-in for the report's list, which counts the wheel events that reach it */
function renderScroller(contentHeight: number) {
    const list = document.createElement('div');
    const scroller = document.createElement('div');
    const text = document.createElement('span');
    scroller.appendChild(text);
    list.appendChild(scroller);
    // jsdom does no layout, so the sizes the hook reads are set by hand
    Object.defineProperty(scroller, 'scrollHeight', {value: contentHeight});
    Object.defineProperty(scroller, 'clientHeight', {value: VISIBLE_HEIGHT});

    const listWheel = jest.fn();
    list.addEventListener('wheel', listWheel);

    const hook = renderHook(() => useNestedWheelScroll());
    act(() => hook.result.current(scroller));

    // The wheel starts on the text, as it does when the pointer is over the description
    const wheelOverText = () => text.dispatchEvent(new WheelEvent('wheel', {deltaY: 40, bubbles: true}));
    return {listWheel, wheelOverText, unmount: hook.unmount};
}

describe('useNestedWheelScroll', () => {
    afterEach(() => {
        DeviceEventEmitter.emit(CONST.EVENTS.SCROLLING, false);
    });

    it('keeps the wheel in a scroller that has more to show', () => {
        // Given a scroller whose content is taller than it is, in a list that is not moving
        const {listWheel, wheelOverText} = renderScroller(VISIBLE_HEIGHT * 3);

        // When the wheel turns over its text
        wheelOverText();

        // Then the list never hears it, so it can't scroll itself instead of the scroller
        expect(listWheel).not.toHaveBeenCalled();
    });

    it('leaves the wheel to the list while the list is scrolling', () => {
        // Given a scroller with more to show, in a list that is already scrolling
        const {listWheel, wheelOverText} = renderScroller(VISIBLE_HEIGHT * 3);
        DeviceEventEmitter.emit(CONST.EVENTS.SCROLLING, true);

        // When the scroller passes under the pointer mid-scroll and the wheel keeps turning
        wheelOverText();

        // Then the list keeps the wheel, so only one of them scrolls at a time
        expect(listWheel).toHaveBeenCalledTimes(1);
    });

    it('leaves the wheel to the list when the content fits', () => {
        // Given a scroller whose content fits, so it has nothing to scroll
        const {listWheel, wheelOverText} = renderScroller(VISIBLE_HEIGHT);

        // When the wheel turns over its text
        wheelOverText();

        // Then the list scrolls as if the scroller weren't there
        expect(listWheel).toHaveBeenCalledTimes(1);
    });

    it('stops keeping the wheel once it unmounts', () => {
        // Given a scroller with more to show that has gone away
        const {listWheel, wheelOverText, unmount} = renderScroller(VISIBLE_HEIGHT * 3);
        unmount();

        // When the wheel turns over what is left of it
        wheelOverText();

        // Then the list hears it again, since no listener is left behind
        expect(listWheel).toHaveBeenCalledTimes(1);
    });
});
