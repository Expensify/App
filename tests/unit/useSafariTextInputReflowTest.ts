import {renderHook} from '@testing-library/react-native';

import useSafariTextInputReflow from '@hooks/useSafariTextInputReflow/index.web';

jest.mock('@libs/Browser', () => ({isMobileSafari: () => true, isSafari: () => false}));

describe('useSafariTextInputReflow', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('restores the original wrapping and scroll position after a reflow', () => {
        // Given a scrolled input that wraps long text.
        const input = {current: document.createElement('input')};
        input.current.style.whiteSpace = 'pre-wrap';
        input.current.scrollTop = 120;

        // When Safari resets the scroll position while the text is on one line.
        renderHook(() => useSafariTextInputReflow(input, 160));
        expect(input.current.style.whiteSpace).toBe('nowrap');
        input.current.scrollTop = 0;
        jest.runOnlyPendingTimers();

        // Then the next frame restores both properties.
        expect(input.current.style.whiteSpace).toBe('pre-wrap');
        expect(input.current.scrollTop).toBe(120);
    });

    it('restores wrapping and cancels the scroll update on unmount', () => {
        // Given an input waiting for the next frame.
        const input = {current: document.createElement('input')};
        input.current.scrollTop = 120;
        const {unmount} = renderHook(() => useSafariTextInputReflow(input, 160));

        // When the input unmounts before the frame runs.
        unmount();
        input.current.scrollTop = 0;
        jest.runOnlyPendingTimers();

        // Then cleanup has removed nowrap and the canceled frame leaves the input alone.
        expect(input.current.style.whiteSpace).toBe('');
        expect(input.current.scrollTop).toBe(0);
    });
});
