import {act, renderHook} from '@testing-library/react-native';

import useReceiptZoomPan from '@hooks/useReceiptZoomPan.web';

import type {ComponentRef, RefObject} from 'react';
import type {GestureResponderEvent, View} from 'react-native';

import createMock from '../utils/createMock';

function setup() {
    const container = document.createElement('div');
    document.body.appendChild(container);
    Object.defineProperties(container, {clientWidth: {value: 400}, clientHeight: {value: 300}, scrollWidth: {value: 4000}, scrollHeight: {value: 3000}});
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- On web a native View ref is a DOM element; jsdom cannot provide its unused native measurement methods.
    const scrollableRef = {current: container} as unknown as RefObject<ComponentRef<typeof View> & HTMLDivElement>;
    return {...renderHook(() => useReceiptZoomPan({scrollableRef, imageSize: {width: 1600, height: 1200}, fitScale: 0.25})), container};
}

afterEach(() => {
    document.body.innerHTML = '';
});

describe('receipt image zoom', () => {
    it('keeps the visible center while zooming, clamps both bounds, and resets the pan', () => {
        // Given a fitted 400 by 300 receipt
        const {result, container} = setup();
        // When the toolbar doubles the magnification
        act(() => result.current.changeZoom(2));
        // Then the center stays visible and both limits are enforced
        expect(result.current.width).toBe(800);
        expect(container.scrollLeft).toBe(200);
        expect(container.scrollTop).toBe(150);
        act(() => result.current.changeZoom(100));
        expect(result.current.zoom).toBe(5);
        act(() => result.current.changeZoom(-100));
        expect(result.current.zoom).toBe(1);
        act(() => result.current.resetZoom());
        expect(container.scrollLeft).toBe(0);
        expect(container.scrollTop).toBe(0);
    });

    it('centers the clicked point and toggles back to fit', () => {
        // Given a fitted receipt and a click near its lower-right corner
        const {result, container} = setup();
        const event = createMock<GestureResponderEvent>({nativeEvent: {locationX: 300, locationY: 200}});
        // When click-to-zoom opens the receipt at natural size
        act(() => result.current.toggleZoom(event));
        // Then the clicked point is centered
        expect(result.current.zoom).toBe(4);
        expect(container.scrollLeft).toBe(1000);
        expect(container.scrollTop).toBe(650);
        act(() => result.current.toggleZoom(event));
        expect(result.current.zoom).toBe(1);
    });

    it('does not interpret dragging as clicking and stops panning on release', () => {
        // Given an enlarged receipt
        const {result, container} = setup();
        act(() => result.current.changeZoom(2));
        const event = createMock<GestureResponderEvent>({nativeEvent: {pageX: 100, pageY: 100}});
        // When the user drags and releases inside the viewer
        act(() => result.current.startPan(event));
        act(() => {
            document.dispatchEvent(new MouseEvent('mousemove', {clientX: 50, clientY: 50}));
            container.dispatchEvent(new MouseEvent('mouseup', {bubbles: true}));
        });
        act(() => result.current.toggleZoom(event));
        // Then zoom is unchanged and later movement no longer drags the receipt
        expect(result.current.zoom).toBe(2);
        expect(container.scrollLeft).toBe(250);
        expect(container.scrollTop).toBe(200);
        act(() => document.dispatchEvent(new MouseEvent('mousemove', {clientX: 0, clientY: 0})));
        expect(container.scrollLeft).toBe(250);
        expect(result.current.isDragging).toBe(false);
    });
});
