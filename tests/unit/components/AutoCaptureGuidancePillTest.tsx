import {render, screen} from '@testing-library/react-native';

import {AUTO_CAPTURE_GUIDANCE} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/autoCaptureGate';
import AutoCaptureGuidancePill from '@pages/iou/request/step/IOURequestStepScan/documentDetection/AutoCaptureGuidancePill';

import type ReactNative from 'react-native';

import React from 'react';

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useAccessibilityAnnouncement', () => jest.fn());

jest.mock('@pages/iou/request/step/IOURequestStepScan/documentDetection/ReceiptStatusPill', () => {
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return ({message}: {message: string}) => <Text>{message}</Text>;
});

describe('AutoCaptureGuidancePill', () => {
    it('shows the hint auto-capture is waiting for', () => {
        // Given a receipt that is too small in the frame, so auto-capture waits for the user to move closer
        // When the pill renders that hint
        render(
            <AutoCaptureGuidancePill
                guidance={AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER}
                isPending={false}
            />,
        );

        // Then the user is told to move closer
        expect(screen.getByText('receipt.autoCaptureMoveCloser')).toBeTruthy();
    });

    it('asks the user to move back when a corner of the receipt is off screen', () => {
        // Given a receipt that is outlined but too close, with a corner cut off
        // When the pill renders that hint
        render(
            <AutoCaptureGuidancePill
                guidance={AUTO_CAPTURE_GUIDANCE.MOVE_BACK}
                isPending={false}
            />,
        );

        // Then the user is told to move back, not to look for a receipt that is already in view
        expect(screen.getByText('receipt.autoCaptureMoveBack')).toBeTruthy();
    });

    it('asks the user to hold still while auto-capture is about to take the photo', () => {
        // Given a receipt that has settled, so the photo is about to be taken
        // When the pill renders while pending, with the last hint still set
        render(
            <AutoCaptureGuidancePill
                guidance={AUTO_CAPTURE_GUIDANCE.HOLD_STEADY}
                isPending
            />,
        );

        // Then the hold-still message replaces the hint, since moving now would spoil the photo
        expect(screen.getByText('receipt.autoCaptureHoldStill')).toBeTruthy();
        expect(screen.queryByText('receipt.autoCaptureHoldSteady')).toBeNull();
    });

    it('renders nothing before the first hint has held', () => {
        // Given a camera that just opened, so no hint has held yet
        // When the pill renders without guidance and without a pending capture
        render(
            <AutoCaptureGuidancePill
                guidance={null}
                isPending={false}
            />,
        );

        // Then nothing is drawn, so the camera doesn't open on a hint the receipt may already meet
        expect(screen.toJSON()).toBeNull();
    });

    it('asks the user to move the camera away after a receipt was taken', () => {
        // Given the user came back to the camera after a capture, with the same receipt still in view
        // When the pill renders while auto-capture waits for that receipt to leave the frame
        render(
            <AutoCaptureGuidancePill
                guidance={AUTO_CAPTURE_GUIDANCE.HOLD_STEADY}
                isPending={false}
                isWaitingForNewReceipt
            />,
        );

        // Then the user is told how to scan again, instead of a hold-steady hint that would never lead to a photo
        expect(screen.getByText('receipt.autoCaptureMoveAway')).toBeTruthy();
    });
});
