import {act, render} from '@testing-library/react-native';

import ReceiptEnhancementToast from '@pages/iou/request/step/IOURequestStepScan/documentDetection/ReceiptEnhancementToast';

import CONST from '@src/CONST';

import React from 'react';

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => ({Sparkles: () => null}),
}));

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));

describe('ReceiptEnhancementToast', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('keeps its original expiry when it is hidden for a while and shown again', () => {
        // Given a toast that was just shown
        const onHide = jest.fn();
        const {rerender} = render(<ReceiptEnhancementToast onHide={onHide} />);

        // When auto-capture hides it for part of its time and a broken-off hold shows it again
        act(() => {
            jest.advanceTimersByTime(CONST.GROWL.DURATION / 2);
        });
        rerender(
            <ReceiptEnhancementToast
                isHidden
                onHide={onHide}
            />,
        );
        rerender(<ReceiptEnhancementToast onHide={onHide} />);
        act(() => {
            jest.advanceTimersByTime(CONST.GROWL.DURATION / 2);
        });

        // Then it still goes away on time, so it can't stay up and keep hiding the guidance hints
        expect(onHide).toHaveBeenCalledTimes(1);
    });

    it('renders nothing while hidden', () => {
        // Given auto-capture is about to fire, so the toast has to give way to the hold-still message
        // When the toast renders hidden
        const {toJSON} = render(
            <ReceiptEnhancementToast
                isHidden
                onHide={jest.fn()}
            />,
        );

        // Then nothing is drawn, so the hold-still message shows on its own
        expect(toJSON()).toBeNull();
    });
});
