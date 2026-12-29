import {act, render} from '@testing-library/react-native';

import type {AutoCaptureGuidance} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/autoCaptureGate';
import {AUTO_CAPTURE_GUIDANCE} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/autoCaptureGate';
import DocumentDetection from '@pages/iou/request/step/IOURequestStepScan/documentDetection/DocumentDetection';
import type {DocumentEdgeDetection} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/DocumentDetection';

import React from 'react';

type GuidanceChangeHandler = (guidance: AutoCaptureGuidance | null) => void;

let mockReportGuidance: GuidanceChangeHandler = () => {};
let mockOnReceiptOutOfView: (() => void) | undefined;
let mockIsStretchUsed = false;

jest.mock('@pages/iou/request/step/IOURequestStepScan/documentDetection/useDocumentEdgeDetection', () => ({
    __esModule: true,
    default: ({onAutoCaptureGuidanceChange, onReceiptOutOfView}: {onAutoCaptureGuidanceChange: GuidanceChangeHandler; onReceiptOutOfView?: () => void}) => {
        mockReportGuidance = onAutoCaptureGuidanceChange;
        mockOnReceiptOutOfView = onReceiptOutOfView;
        return {frameOutput: {}, edge: {get: () => null}, isMoving: {get: () => false}, setPreviewSize: jest.fn(), setPreviewContainerSize: jest.fn()};
    },
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/documentDetection/useAutoCapture', () => ({
    __esModule: true,
    default: () => ({isPending: false, isStretchUsed: mockIsStretchUsed}),
    useAutoCaptureGate: () => ({gate: {phase: 'idle', episode: 0, centre: {x: 0, y: 0}}, updateGate: jest.fn()}),
}));

function renderDocumentDetection(onReceiptOutOfView = jest.fn()) {
    const children = jest.fn<null, [DocumentEdgeDetection]>(() => null);
    render(
        <DocumentDetection
            cameraRef={{current: null}}
            isEnabled
            canAutoCapture
            canFocus
            getMsSinceFocusTap={() => Infinity}
            waitForFocusTap={() => Promise.resolve()}
            onAutoCapture={jest.fn()}
            onReceiptOutOfView={onReceiptOutOfView}
        >
            {children}
        </DocumentDetection>,
    );
    return {children, onReceiptOutOfView};
}

function getLastGuidance(children: jest.Mock<null, [DocumentEdgeDetection]>) {
    return children.mock.calls.at(-1)?.at(0)?.autoCaptureGuidance;
}

describe('DocumentDetection', () => {
    beforeEach(() => {
        mockIsStretchUsed = false;
    });

    it('drops the hold-steady hint once the steady stretch was used', () => {
        // Given a stretch that auto-capture already fired on, so holding the receipt where it is can't take another photo
        mockIsStretchUsed = true;
        const {children} = renderDocumentDetection();

        // When the frame thread asks the user to hold steady
        act(() => mockReportGuidance(AUTO_CAPTURE_GUIDANCE.HOLD_STEADY));

        // Then no hint is passed to the camera, so the user isn't kept waiting for a photo that never comes
        expect(getLastGuidance(children)).toBeNull();
    });

    it('keeps the hold-steady hint while the stretch is unused', () => {
        // Given a stretch that auto-capture has not fired on yet
        const {children} = renderDocumentDetection();

        // When the frame thread asks the user to hold steady
        act(() => mockReportGuidance(AUTO_CAPTURE_GUIDANCE.HOLD_STEADY));

        // Then the hint reaches the camera, since holding still will take the photo
        expect(getLastGuidance(children)).toBe(AUTO_CAPTURE_GUIDANCE.HOLD_STEADY);
    });

    it('keeps other hints once the steady stretch was used', () => {
        // Given a stretch that auto-capture already fired on
        mockIsStretchUsed = true;
        const {children} = renderDocumentDetection();

        // When the frame thread asks the user to move closer
        act(() => mockReportGuidance(AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER));

        // Then the hint still reaches the camera, since only hold-steady depends on the stretch
        expect(getLastGuidance(children)).toBe(AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER);
    });

    it('hands the out-of-view callback to the edge detection', () => {
        // Given a camera that waits for the captured receipt to leave the frame
        const {onReceiptOutOfView} = renderDocumentDetection();

        // When the frame thread finds no receipt for long enough and calls back
        act(() => mockOnReceiptOutOfView?.());

        // Then the callback reaches the camera, which decides whether auto-capture may take the next receipt
        expect(onReceiptOutOfView).toHaveBeenCalledTimes(1);
    });
});
