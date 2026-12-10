import {renderHook} from '@testing-library/react-native';

import type UseFocusWithoutPan from '@hooks/useFocusWithoutPan/types';

let mockIsMobileSafari = true;
jest.mock('@libs/Browser', () => ({isMobileSafari: () => mockIsMobileSafari}));

type HookModule = {default: UseFocusWithoutPan};

const useFocusWithoutPan = jest.requireActual<HookModule>('@hooks/useFocusWithoutPan/index.web.ts').default;

const input = document.createElement('textarea');
document.body.appendChild(input);
const focusSpy = jest.spyOn(input, 'focus');

const visualViewport = {scale: 1};
Object.defineProperty(window, 'visualViewport', {configurable: true, value: visualViewport});

function dispatchTouch(type: string, point = {x: 10, y: 10}, fingerCount = 1, target: EventTarget = input) {
    const event = new Event(type, {bubbles: true});
    Object.defineProperty(event, 'touches', {value: {length: fingerCount, item: () => ({clientX: point.x, clientY: point.y})}});
    target.dispatchEvent(event);
}

function renderFocusWithoutPan(isEnabled = true) {
    return renderHook(() => useFocusWithoutPan({current: input}, isEnabled));
}

describe('useFocusWithoutPan', () => {
    beforeEach(() => {
        mockIsMobileSafari = true;
        visualViewport.scale = 1;
        input.blur();
        focusSpy.mockClear();
    });

    it('focuses the input without a scroll when it is tapped in iOS Safari, so Safari does not pan the page', () => {
        // Given the hook on an input in iOS Safari
        renderFocusWithoutPan();

        // When the input is tapped
        dispatchTouch('touchstart');
        dispatchTouch('touchend');

        // Then it gets focus before Safari handles the tap, without a scroll
        expect(focusSpy).toHaveBeenCalledWith({preventScroll: true});
    });

    it('leaves a drag that starts on the input to Safari, as the user scrolls the page', () => {
        // Given the hook on an input in iOS Safari
        renderFocusWithoutPan();

        // When a touch on the input moves further than a tap
        dispatchTouch('touchstart');
        dispatchTouch('touchmove', {x: 10, y: 40});
        dispatchTouch('touchend');

        // Then the input doesn't get focus
        expect(focusSpy).not.toHaveBeenCalled();
    });

    it('leaves the focus to Safari on a zoomed page, as only its pan brings the input into the zoomed in view', () => {
        // Given the hook on an input in iOS Safari, and a pinch zoomed page
        renderFocusWithoutPan();
        visualViewport.scale = 2;

        // When the input is tapped
        dispatchTouch('touchstart');
        dispatchTouch('touchend');

        // Then the hook doesn't focus it
        expect(focusSpy).not.toHaveBeenCalled();
    });

    it('does nothing outside iOS Safari or when disabled, as only iOS Safari pans the page', () => {
        // Given the hook disabled in iOS Safari, and enabled in another browser
        renderFocusWithoutPan(false);
        mockIsMobileSafari = false;
        renderFocusWithoutPan();

        // When the input is tapped
        dispatchTouch('touchstart');
        dispatchTouch('touchend');

        // Then the hook doesn't focus it
        expect(focusSpy).not.toHaveBeenCalled();
    });

    it('leaves a pinch to Safari, as lifting one finger of it is not a tap', () => {
        // Given the hook on an input in iOS Safari
        renderFocusWithoutPan();

        // When a second finger touches down and the fingers lift without moving
        dispatchTouch('touchstart');
        dispatchTouch('touchstart', undefined, 2);
        dispatchTouch('touchend');

        // Then the input doesn't get focus
        expect(focusSpy).not.toHaveBeenCalled();
    });

    it('does not focus the input after the system cancels the touch, as the user did not finish a tap', () => {
        // Given the hook on an input in iOS Safari
        renderFocusWithoutPan();

        // When a touch on the input is cancelled before it ends
        dispatchTouch('touchstart');
        dispatchTouch('touchcancel');
        dispatchTouch('touchend');

        // Then the input doesn't get focus
        expect(focusSpy).not.toHaveBeenCalled();
    });

    it('leaves a tap on an input that already has focus to Safari, as the keyboard is already open', () => {
        // Given the hook on an input in iOS Safari that already has focus
        renderFocusWithoutPan();
        input.focus();
        focusSpy.mockClear();

        // When the input is tapped again
        dispatchTouch('touchstart');
        dispatchTouch('touchend');

        // Then the hook doesn't focus it again
        expect(focusSpy).not.toHaveBeenCalled();
    });

    it('stops focusing the input once the caller unmounts, as its listeners are removed', () => {
        // Given the hook on an input in iOS Safari, then unmounted
        const {unmount} = renderFocusWithoutPan();
        unmount();

        // When the input is tapped
        dispatchTouch('touchstart');
        dispatchTouch('touchend');

        // Then the hook doesn't focus it
        expect(focusSpy).not.toHaveBeenCalled();
    });

    it('leaves a pinch to Safari when the second finger lands outside the input, as it is still not a tap', () => {
        // Given the hook on an input in iOS Safari
        renderFocusWithoutPan();

        // When a second finger touches down outside the input and the first finger lifts without moving
        dispatchTouch('touchstart');
        dispatchTouch('touchstart', undefined, 2, document.body);
        dispatchTouch('touchend', undefined, 1);

        // Then the input doesn't get focus
        expect(focusSpy).not.toHaveBeenCalled();
    });
});
