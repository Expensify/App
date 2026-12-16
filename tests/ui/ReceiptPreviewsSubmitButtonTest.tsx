import {render} from '@testing-library/react-native';

import Button from '@components/Button';

import ReceiptPreviews from '@pages/iou/request/step/IOURequestStepScan/components/ReceiptPreviews';

import React from 'react';

let mockPages: Array<{source: string; filename: string; type: string}> = [];

jest.mock('@components/Button', () => {
    function MockIcon() {
        return null;
    }
    return Object.assign(
        jest.fn(() => null),
        {Icon: MockIcon},
    );
});

function getSubmitButtonProps() {
    return jest.mocked(Button).mock.lastCall?.at(0);
}

jest.mock('@components/FlatList/FlatList', () => () => null);

jest.mock('@pages/iou/request/step/IOURequestStepScan/components/ReceiptPageCaptureContext', () => ({
    useReceiptPageCapture: () => ({pages: mockPages}),
}));

jest.mock('@hooks/useTransactionDraftReceipts', () => () => []);

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));

function renderPreviews(isCapturingPhoto: boolean) {
    render(
        <ReceiptPreviews
            submit={jest.fn()}
            isMultiScanEnabled
            isCapturingPhoto={isCapturingPhoto}
        />,
    );
}

describe('ReceiptPreviews submit arrow', () => {
    beforeEach(() => {
        jest.mocked(Button).mockClear();
    });

    it('keeps its look while a new photo is saved', () => {
        // Given the Add image screen already holds a photo
        mockPages = [{source: 'file:///page-1.jpg', filename: 'page-1.jpg', type: 'image/jpeg'}];

        // When the next photo is being saved
        renderPreviews(true);

        // Then the arrow is blocked so the photo can't be lost, but it isn't dimmed, so it doesn't blink on every shot
        expect(getSubmitButtonProps()?.isDisabled).toBe(true);
        expect(getSubmitButtonProps()?.stayNormalOnDisable).toBe(true);
    });

    it('looks disabled when there is no photo to save', () => {
        // Given no photo has been taken yet
        mockPages = [];

        // When the strip is drawn
        renderPreviews(false);

        // Then the arrow is blocked and dimmed, since there is nothing to save
        expect(getSubmitButtonProps()?.isDisabled).toBe(true);
        expect(getSubmitButtonProps()?.stayNormalOnDisable).toBe(false);
    });
});
